//! Baking a signature (or any stamp) into a page: drawing it as part of the page's own content
//! instead of as an annotation, so it can't be moved or lifted off.
//!
//! Done without rewriting the file, as an incremental update like every markup save
//! (docs/editing-phase5-scope.md, "Bake in, or keep movable"). PDFium's flatten would take every
//! annotation on the page, not one, and needs a full rewrite. Instead:
//!
//! - The annotation's appearance is written as a form XObject (the same stream an annotation
//!   would carry).
//! - The page is copied forward. Its /Contents becomes `[open, ...existing streams..., close]`:
//!   `open` is `q`, `close` is `Q` and then a `Do` of the form at the annotation's place. The
//!   wrap means whatever graphics state the original content leaves behind (a `cm` never
//!   undone, a clip, a colour) can't move or hide the signature. The existing streams are
//!   referred to, not copied: the original bytes stay where they were.
//! - The wrap only works if the content's own `q` and `Q` balance, and not every page's do: a
//!   `q` left open would take the wrap's `Q`, and a stray `Q` would pop the wrap's `q`, so
//!   either way the stamp would be drawn through the content's leftover `cm`
//!   (docs/review-full.md, 145). So the existing streams are decoded and their `q` and `Q`
//!   counted ([`QCount`]): `open` pushes one more `q` for every level the content pops below
//!   where it started, and `close` pops every level still open, which brings the stamp back to
//!   the page's default user space. A stream that can't be decoded is taken as balanced, as
//!   before.
//! - The page gets its own copy of its resources (inherited ones resolved from the page tree,
//!   indirect ones copied, so a dictionary other pages share is never changed), with the form
//!   added under a name the page doesn't already use.

use lopdf::{Dictionary, Object, ObjectId, Stream};

use super::spec::AnnotSpec;
use super::writer::Writer;

/// Name prefix for baked stamps in a page's /XObject resources.
const NAME_PREFIX: &str = "VellumStamp";
/// The most of one content stream decoded to count its `q` and `Q` (a drawing's content runs
/// to tens of MB; past this, the stream is taken as balanced).
const MAX_CONTENT_BYTES: usize = 512 << 20;

/// The graphics state stack depth through a page's content, relative to where it started:
/// `q` pushes, `Q` pops. Counts operators only, not the same letters in a string, a comment,
/// a name or an inline image's data (docs/review-full.md, 145). Content streams are fed in
/// order; an operator never spans two of them.
#[derive(Debug, Default, Clone, Copy, PartialEq, Eq)]
pub struct QCount {
    /// Depth at the end: levels left open (negative: more `Q` than `q`).
    pub depth: i64,
    /// The lowest depth reached (0 or below): how far the content pops below its start.
    pub min: i64,
}

fn is_white(c: u8) -> bool {
    matches!(c, b'\0' | b'\t' | b'\n' | 0x0c | b'\r' | b' ')
}

fn is_delim(c: u8) -> bool {
    matches!(c, b'(' | b')' | b'<' | b'>' | b'[' | b']' | b'{' | b'}' | b'/' | b'%')
}

impl QCount {
    /// Count the operators in one content stream's decoded bytes.
    pub fn feed(&mut self, c: &[u8]) {
        let n = c.len();
        let mut i = 0;
        while i < n {
            let ch = c[i];
            if is_white(ch) {
                i += 1;
            } else if ch == b'%' {
                while i < n && c[i] != b'\n' && c[i] != b'\r' {
                    i += 1;
                }
            } else if ch == b'(' {
                // A literal string: brackets nest, a backslash escapes the next byte.
                let mut level = 0usize;
                while i < n {
                    match c[i] {
                        b'\\' => i += 1,
                        b'(' => level += 1,
                        b')' => {
                            level -= 1;
                            if level == 0 {
                                i += 1;
                                break;
                            }
                        }
                        _ => {}
                    }
                    i += 1;
                }
            } else if (ch == b'<' || ch == b'>') && c.get(i + 1) == Some(&ch) {
                i += 2; // << or >>
            } else if ch == b'<' {
                // A hex string.
                while i < n && c[i] != b'>' {
                    i += 1;
                }
                i += 1;
            } else if ch == b'/' {
                i += 1;
                while i < n && !is_white(c[i]) && !is_delim(c[i]) {
                    i += 1;
                }
            } else if is_delim(ch) {
                i += 1;
            } else {
                let start = i;
                while i < n && !is_white(c[i]) && !is_delim(c[i]) {
                    i += 1;
                }
                match &c[start..i] {
                    b"q" => self.depth += 1,
                    b"Q" => {
                        self.depth -= 1;
                        self.min = self.min.min(self.depth);
                    }
                    b"ID" => {
                        // An inline image's data: from after the one white-space byte that
                        // follows ID, up to an `EI` between white space.
                        i += 1;
                        while i < n {
                            if c[i..].starts_with(b"EI")
                                && is_white(c[i - 1])
                                && c.get(i + 2).is_none_or(|&b| is_white(b) || is_delim(b))
                            {
                                i += 2;
                                break;
                            }
                            i += 1;
                        }
                    }
                    _ => {}
                }
            }
        }
    }

    /// How many `q` to push before the content, so it never pops below them, and how many `Q`
    /// after it, to come back to where the page started.
    pub fn wrap(&self) -> (usize, usize) {
        let open = 1 + (-self.min).max(0);
        (open as usize, (open + self.depth).max(0) as usize)
    }
}

fn num(v: f64) -> String {
    // Short, exact enough for a content stream (1/10000 pt), no exponent.
    let s = format!("{:.4}", v);
    let s = s.trim_end_matches('0').trim_end_matches('.');
    if s == "-0" { "0".into() } else { s.into() }
}

/// The matrix that takes the appearance's /BBox onto the annotation's /Rect, as a viewer does
/// when it draws an annotation (PDF 32000 12.5.5, for a form with no /Matrix).
pub fn bbox_to_rect(bbox: [f64; 4], rect: [f64; 4]) -> [f64; 6] {
    let (bw, bh) = (bbox[2] - bbox[0], bbox[3] - bbox[1]);
    let (rw, rh) = (rect[2] - rect[0], rect[3] - rect[1]);
    let sx = if bw.abs() > 1e-9 { rw / bw } else { 1.0 };
    let sy = if bh.abs() > 1e-9 { rh / bh } else { 1.0 };
    [sx, 0.0, 0.0, sy, rect[0] - bbox[0] * sx, rect[1] - bbox[1] * sy]
}

impl Writer {
    /// The page's effective /Resources as a direct dictionary: its own, or the nearest one up
    /// the page tree, resolved (an empty one when there is none).
    fn effective_resources(&self, pid: ObjectId) -> Dictionary {
        let mut id = pid;
        for _ in 0..64 {
            let Some(d) = self.get(id).and_then(|o| o.as_dict().ok()) else { break };
            if let Ok(r) = d.get(b"Resources") {
                if let Ok(rd) = self.resolve(r).as_dict() {
                    return rd.clone();
                }
            }
            match d.get(b"Parent").ok().and_then(|o| o.as_reference().ok()) {
                Some(p) => id = p,
                None => break,
            }
        }
        Dictionary::new()
    }

    /// The page's content streams in order, as references (or direct objects, kept as they are).
    fn content_list(&self, pid: ObjectId) -> Vec<Object> {
        let Some(d) = self.get(pid).and_then(|o| o.as_dict().ok()) else { return vec![] };
        match d.get(b"Contents") {
            Ok(Object::Array(a)) => a.clone(),
            Ok(Object::Reference(r)) => match self.get(*r) {
                // /Contents pointing at an array of streams.
                Some(Object::Array(a)) => a.clone(),
                Some(_) => vec![Object::Reference(*r)],
                None => vec![],
            },
            _ => vec![],
        }
    }

    /// Count the `q` and `Q` through these content streams. None if one can't be decoded.
    fn q_count(&self, streams: &[Object]) -> Option<QCount> {
        let mut q = QCount::default();
        for o in streams {
            let st = self.resolve(o).as_stream().ok()?;
            let bytes = if st.dict.has(b"Filter") {
                st.decompressed_content_with_limit(MAX_CONTENT_BYTES).ok()?
            } else {
                st.content.clone()
            };
            q.feed(&bytes);
        }
        Some(q)
    }

    /// Draw the spec's appearance into its page's content, appended as part of this update.
    /// An annotation with the same /NM already on the page is removed (it is now part of the
    /// page). Returns the form XObject's object number.
    pub fn bake(&mut self, s: &AnnotSpec) -> Result<ObjectId, String> {
        if self.annots(s.page)?.iter().any(|e| e.nm.as_deref() == Some(s.nm.as_str())) {
            self.delete(s.page, &s.nm, None)?;
        }
        let pid = self.page_id(s.page)?;
        let form = self.appearance_stream(&s.appearance)?;

        // Resources: the page's own copy, with the form under a fresh name.
        let mut res = self.effective_resources(pid);
        let mut xo = match res.get(b"XObject") {
            Ok(o) => self.resolve(o).as_dict().cloned().unwrap_or_default(),
            Err(_) => Dictionary::new(),
        };
        let name = (0..)
            .map(|i| format!("{NAME_PREFIX}{i}"))
            .find(|n| !xo.has(n.as_bytes()))
            .expect("a free name");
        xo.set(name.as_bytes().to_vec(), Object::Reference(form));
        res.set("XObject", Object::Dictionary(xo));

        // Contents: wrapped in q/Q, enough of each to undo whatever the content leaves open
        // or pops (docs/review-full.md, 145), then the stamp.
        let existing = self.content_list(pid);
        let (opens, closes) = self.q_count(&existing).unwrap_or_default().wrap();
        let m = super::bake::bbox_to_rect(s.appearance.bbox, s.rect);
        let open = self.inc.new_document.add_object(Stream::new(Dictionary::new(), "q\n".repeat(opens).into_bytes()));
        let draw = format!(
            "\n{}q {} {} {} {} {} {} cm /{} Do Q\n",
            "Q\n".repeat(closes),
            num(m[0]),
            num(m[1]),
            num(m[2]),
            num(m[3]),
            num(m[4]),
            num(m[5]),
            name
        );
        let close = self.inc.new_document.add_object(Stream::new(Dictionary::new(), draw.into_bytes()));
        let mut contents = Vec::with_capacity(existing.len() + 2);
        contents.push(Object::Reference(open));
        contents.extend(existing);
        contents.push(Object::Reference(close));

        self.inc.opt_clone_object_to_new_document(pid).map_err(|e| e.to_string())?;
        let page = self.inc.new_document.get_dictionary_mut(pid).map_err(|e| e.to_string())?;
        page.set("Resources", Object::Dictionary(res));
        page.set("Contents", Object::Array(contents));
        Ok(form)
    }
}
