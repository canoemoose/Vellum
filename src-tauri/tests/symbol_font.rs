//! The standard Symbol font in Vellum's saved appearances (docs/0.2.2-scope.md, B, D5): what
//! the front end writes in it (src/lib/markup/fonts.ts, the table in symbolFont.ts) is drawn by
//! PDFium as the character, not as "?", both in the viewer and after composition (Print, Save
//! as PDF and Export pages flatten the saved appearances through PDFium); and the table's widths
//! are the ones PDFium's own Symbol advances by. Fixtures are written by the app's writer.

mod print_common;

use print_common::*;
use serde_json::json;
use std::sync::Arc;
use vellum_lib::annot::spec::Appearance;
use vellum_lib::annot::{self, AnnotSpec, Change};
use vellum_lib::print::job::Job;
use vellum_lib::print::jobs;

const W: f64 = 200.0;
const H: f64 = 100.0;
const PPP: f64 = 4.0;

/// The table the front end writes from: (code point, Symbol byte, width in 1/1000 em).
fn table() -> Vec<(u32, u8, u32)> {
    let src = include_str!("../../src/lib/markup/symbolFont.ts");
    let num = |s: &str| u32::from_str_radix(s.trim().trim_start_matches("0x"), 16).unwrap();
    src.lines()
        .filter_map(|l| l.trim().strip_prefix('['))
        .filter_map(|l| {
            let f: Vec<&str> = l.splitn(4, ',').collect();
            (f.len() == 4).then(|| (num(f[0]), num(f[1]) as u8, f[2].trim().parse().unwrap()))
        })
        .collect()
}

/// A blank page, W x H, as the writer's input.
fn blank() -> Vec<u8> {
    make_pdf(vec![page(W, H, &[])])
}

/// A FreeText whose appearance draws `text` (a PDF string's bytes, escaped) at 60 pt in font
/// resource `res`, as fonts.ts writes a run: Helvetica (WinAnsi) or Symbol (its own encoding).
fn text_annot(res: &str, text: &str) -> AnnotSpec {
    let r = [20.0, 10.0, 180.0, 90.0];
    let mut appearance = Appearance { ops: format!("BT 0 0 0 rg /{res} 60 Tf 1 0 0 1 60 30 Tm ({text}) Tj ET"), bbox: r, ..Default::default() };
    appearance.fonts.insert("Helv".into(), "Helvetica".into());
    if res == "Symb" {
        appearance.fonts.insert("Symb".into(), "Symbol".into());
    }
    AnnotSpec { page: 0, nm: "t".into(), subtype: "FreeText".into(), rect: r, appearance, contents: Some("Δ".into()), ..Default::default() }
}

fn saved(res: &str, text: &str) -> Vec<u8> {
    annot::apply(blank(), "", &[Change::Add { spec: text_annot(res, text) }]).unwrap()
}

/// The page rendered at PPP pixels per point; `annots` draws annotations, as the viewer does.
fn render(bytes: Vec<u8>, annots: bool) -> Vec<u8> {
    let r = vellum_lib::print::raster::SheetRenderer::open(pdfium(), Arc::new(bytes)).unwrap();
    let (w, h) = ((W * PPP) as i32, (H * PPP) as i32);
    r.render_band(0, w, h, 0, 0, w, h, if annots { 0x01 } else { 0 }).unwrap()
}

fn ink(px: &[u8]) -> Vec<bool> {
    px.chunks(4).map(|p| p[0].min(p[1]).min(p[2]) < 128).collect()
}

/// Pixels that are ink in one and not the other.
fn differ(a: &[u8], b: &[u8]) -> usize {
    ink(a).iter().zip(ink(b)).filter(|(x, y)| **x != *y).count()
}

fn count(px: &[u8]) -> usize {
    ink(px).iter().filter(|x| **x).count()
}

/// Compose page 0 of `bytes` onto one sheet of the same size, as Print and Save as PDF do.
fn composed(tag: &str, bytes: &[u8]) -> Vec<u8> {
    let (id, path) = open_fixture(tag, bytes);
    let job: Job = serde_json::from_value(json!({ "sheets": [{ "w": W, "h": H, "items": [
        { "docId": id, "page": 0, "path": path, "srcW": W, "srcH": H, "x": 0, "y": 0, "scale": 1 }
    ]}]}))
    .unwrap();
    let info = jobs().compose(pdfium(), job).unwrap();
    let out = jobs().bytes(info.job_id).unwrap();
    jobs().release(info.job_id);
    out.to_vec()
}

#[test]
fn pdfium_draws_a_saved_symbol_run_as_the_character() {
    let delta = render(saved("Symb", "D"), true);
    let question = render(saved("Helv", "?"), true);
    let latin_d = render(saved("Helv", "D"), true);
    // Ink, a glyph's worth (a 60 pt letter is thousands of pixels at 4 px per point).
    assert!(count(&delta) > 2000, "Δ drew {} pixels", count(&delta));
    // Not the "?" other apps used to show, and not the Latin D byte 0x44 would be in WinAnsi.
    assert!(differ(&delta, &question) > 1500, "Δ and ? differ by {}", differ(&delta, &question));
    assert!(differ(&delta, &latin_d) > 1000, "Δ and D differ by {}", differ(&delta, &latin_d));
    // And it's Symbol's Δ: the same as the page drawing it in Symbol itself.
    let reference = render(make_symbol_page(&[0x44], 60.0, 60.0, 30.0), false);
    assert!(differ(&delta, &reference) < 50, "Δ against a reference Δ: {}", differ(&delta, &reference));
}

#[test]
fn composition_keeps_the_symbol_run() {
    let bytes = saved("Symb", "D");
    let direct = render(bytes.clone(), true);
    let sheet = composed("symbol-delta", &bytes);
    // The composed sheet has its markups flattened: rendered without annotations it matches.
    let flat = render(sheet.clone(), false);
    assert!(differ(&flat, &direct) < 50, "composed against direct: {}", differ(&flat, &direct));
    let question = render(composed("symbol-question", &saved("Helv", "?")), false);
    assert!(differ(&flat, &question) > 1500);
    // The font came through as Symbol with its own encoding, not re-encoded as WinAnsi.
    let doc = lopdf::Document::load_mem(&sheet).unwrap();
    fn walk<'a>(o: &'a lopdf::Object, out: &mut Vec<&'a lopdf::Dictionary>) {
        let d = match o {
            lopdf::Object::Dictionary(d) => d,
            lopdf::Object::Stream(s) => &s.dict,
            lopdf::Object::Array(a) => return a.iter().for_each(|x| walk(x, out)),
            _ => return,
        };
        if d.get(b"BaseFont").and_then(|b| b.as_name()).map(|n| n == b"Symbol").unwrap_or(false) {
            out.push(d);
        }
        d.iter().for_each(|(_, v)| walk(v, out));
    }
    let mut fonts = Vec::new();
    doc.objects.values().for_each(|o| walk(o, &mut fonts));
    assert!(!fonts.is_empty(), "no Symbol font in the composed sheet");
    for f in fonts {
        let enc = f.get(b"Encoding").ok().and_then(|e| e.as_name().ok());
        assert_ne!(enc, Some(&b"WinAnsiEncoding"[..]), "Symbol re-encoded: {f:?}");
    }
}

/// One page drawing `bytes` in Symbol at `size`, from (x, y), and nothing else.
fn make_symbol_page(bytes: &[u8], size: f64, x: f64, y: f64) -> Vec<u8> {
    let mut s = String::new();
    for b in bytes {
        s.push_str(&format!("\\{b:03o}"));
    }
    let content = format!("BT /S {size} Tf 1 0 0 1 {x} {y} Tm ({s}) Tj ET\n");
    let objs = [
        "<< /Type /Catalog /Pages 2 0 R >>".to_string(),
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>".to_string(),
        format!("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {W} {H}] /Resources << /Font << /S 4 0 R >> >> /Contents 5 0 R >>"),
        "<< /Type /Font /Subtype /Type1 /BaseFont /Symbol >>".to_string(),
        format!("<< /Length {} >>\nstream\n{content}endstream", content.len()),
    ];
    let mut pdf = b"%PDF-1.7\n".to_vec();
    let mut at = Vec::new();
    for (i, o) in objs.iter().enumerate() {
        at.push(pdf.len());
        pdf.extend_from_slice(format!("{} 0 obj\n{o}\nendobj\n", i + 1).as_bytes());
    }
    let xref = pdf.len();
    pdf.extend_from_slice(format!("xref\n0 {}\n0000000000 65535 f \n", objs.len() + 1).as_bytes());
    for o in at {
        pdf.extend_from_slice(format!("{o:010} 00000 n \n").as_bytes());
    }
    pdf.extend_from_slice(format!("trailer\n<< /Size {} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n", objs.len() + 1).as_bytes());
    pdf
}

/// Every width in the table is what PDFium's Symbol advances by: two of each glyph in a row,
/// at 1000 pt, are their width apart. And PDFium reads each byte back as one of the characters
/// the table writes with it (its own glyph list, independent of the one the table came from).
#[test]
fn the_table_has_pdfiums_symbol_widths() {
    let t = table();
    assert!(t.len() > 100, "table has {} entries", t.len());
    let mut seen: std::collections::BTreeMap<u8, (u32, Vec<u32>)> = std::collections::BTreeMap::new();
    for (cp, b, w) in &t {
        seen.entry(*b).or_insert((*w, Vec::new())).1.push(*cp);
    }
    let pages: Vec<(u8, u32, Vec<u32>, Vec<u8>)> = seen.into_iter().map(|(b, (w, cps))| (b, w, cps, make_symbol_page(&[b, b], 1000.0, 0.0, 0.0))).collect();
    let wrong: Vec<String> = pdfium()
        .run_on_worker(move |ctx| {
            let p = ctx.bindings();
            let mut wrong = Vec::new();
            for (b, w, cps, pdf) in &pages {
                unsafe {
                    let doc = p.FPDF_LoadMemDocument64(pdf, None);
                    assert!(!doc.is_null());
                    let page = p.FPDF_LoadPage(doc, 0);
                    let text = p.FPDFText_LoadPage(page);
                    let n = p.FPDFText_CountChars(text);
                    let (mut x0, mut y0, mut x1, mut y1) = (0.0, 0.0, 0.0, 0.0);
                    let ok = n >= 2 && p.FPDFText_GetCharOrigin(text, 0, &mut x0, &mut y0) != 0 && p.FPDFText_GetCharOrigin(text, 1, &mut x1, &mut y1) != 0;
                    let got = (x1 - x0).round() as i64;
                    if !ok || (got - *w as i64).abs() > 1 {
                        wrong.push(format!("byte 0x{b:02x}: table {w}, PDFium {got} ({n} chars)"));
                    }
                    let u = if n >= 1 { p.FPDFText_GetUnicode(text, 0) } else { 0 };
                    // Symbol's "mu" reads back as the micro sign, the glyph list's first value for it;
                    // WinAnsi has that one, so it stays in the text's own font, and the table writes
                    // the Greek letter (U+03BC) with this byte.
                    let micro = *b == 0x6d && u == 0xb5;
                    if !cps.contains(&u) && !micro {
                        wrong.push(format!("byte 0x{b:02x}: table U+{:04X}, PDFium reads U+{u:04X}", cps[0]));
                    }
                    p.FPDFText_ClosePage(text);
                    p.FPDF_ClosePage(page);
                    p.FPDF_CloseDocument(doc);
                }
            }
            wrong
        })
        .unwrap();
    assert!(wrong.is_empty(), "{}", wrong.join("\n"));
}
