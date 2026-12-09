//! Saving markups (annot/): specs become annotations appended to the file, the save is
//! prepared beside the file and moved into place, PDFium sees the result, and annotations can
//! be hidden in PDFium so the overlay draws them instead. Fixtures are built with PDFium.

mod print_common;

use print_common::*;
use std::path::Path;
use std::sync::Arc;
use vellum_lib::annot::spec::Appearance;
use vellum_lib::annot::{self, AnnotSpec, Change, commands};

/// A red square at (x0, y0)-(x1, y1) in user space, drawn by its appearance stream.
fn square(page: usize, nm: &str, r: [f64; 4]) -> AnnotSpec {
    AnnotSpec {
        page,
        nm: nm.into(),
        subtype: "Square".into(),
        rect: r,
        appearance: Appearance {
            ops: format!("1 0 0 RG 1 0 0 rg {} {} {} {} re f", r[0], r[1], r[2] - r[0], r[3] - r[1]),
            bbox: r,
            ..Default::default()
        },
        author: Some("Test".into()),
        modified: Some("D:20261114120000Z".into()),
        created: Some("D:20261114120000Z".into()),
        contents: Some("note".into()),
        colour: Some([1.0, 0.0, 0.0]),
        interior: Some([1.0, 0.0, 0.0]),
        border_width: Some(1.0),
        ..Default::default()
    }
}

/// /NM of every annotation on page 0, as PDFium reads them.
fn nms(bytes: Vec<u8>) -> Vec<String> {
    pdfium()
        .run_on_worker(move |ctx| {
            let b = ctx.bindings();
            unsafe {
                let doc = b.FPDF_LoadMemDocument64(&bytes, None);
                assert!(!doc.is_null());
                let page = b.FPDF_LoadPage(doc, 0);
                let mut out = Vec::new();
                for i in 0..b.FPDFPage_GetAnnotCount(page) {
                    let a = b.FPDFPage_GetAnnot(page, i);
                    let mut buf = vec![0u16; 256];
                    let n = b.FPDFAnnot_GetStringValue(a, "NM", buf.as_mut_ptr(), 512) as usize;
                    out.push(String::from_utf16_lossy(&buf[..(n / 2).saturating_sub(1)]));
                    b.FPDFPage_CloseAnnot(a);
                }
                b.FPDF_ClosePage(page);
                b.FPDF_CloseDocument(doc);
                out
            }
        })
        .unwrap()
}

/// Ink bbox in points (y down), rendered with annotations on (FPDF_ANNOT), as Vellum shows it.
fn ink_with_annots(bytes: Vec<u8>) -> Option<(f64, f64, f64, f64)> {
    let r = vellum_lib::print::raster::SheetRenderer::open(pdfium(), Arc::new(bytes)).unwrap();
    let ppp = 4.0;
    let (w, h) = (1200, 800);
    let px = r.render_band(0, w, h, 0, 0, w, h, 0x01).unwrap();
    ink_bbox(&px, w, h).map(|(a, b, c, d)| (a as f64 / ppp, b as f64 / ppp, c as f64 / ppp, d as f64 / ppp))
}

fn blank() -> Vec<u8> {
    make_pdf(vec![page(300.0, 200.0, &[])])
}

#[test]
fn appended_annotations_keep_the_original_bytes_and_read_back() {
    let orig = blank();
    let out = annot::apply(orig.clone(), "", &[Change::Add { spec: square(0, "a", [10.0, 10.0, 60.0, 40.0]) }, Change::Add { spec: square(0, "b", [100.0, 100.0, 150.0, 140.0]) }]).unwrap();
    assert_eq!(&out[..orig.len()], &orig[..]);
    assert_eq!(nms(out.clone()), vec!["a", "b"]);
    // Drawn where the appearances say: red from the first square (y-down 160..190) to the
    // second (60..100).
    let bb = ink_with_annots(out).expect("ink");
    assert_near(bb, (10.0, 60.0, 150.0, 190.0), 0.6, "squares");
}

#[test]
fn replace_keeps_the_annotation_and_delete_removes_it() {
    let one = annot::apply(blank(), "", &[Change::Add { spec: square(0, "a", [10.0, 10.0, 60.0, 40.0]) }, Change::Add { spec: square(0, "b", [100.0, 100.0, 150.0, 140.0]) }]).unwrap();
    let two = annot::apply(one.clone(), "", &[Change::Replace { spec: square(0, "a", [20.0, 20.0, 80.0, 50.0]) }, Change::Delete { page: 0, nm: "b".into(), at: None }]).unwrap();
    assert_eq!(&two[..one.len()], &one[..]);
    assert_eq!(nms(two.clone()), vec!["a"]);
    let bb = ink_with_annots(two).expect("ink");
    assert_near(bb, (20.0, 150.0, 80.0, 180.0), 0.6, "moved square");
    assert!(annot::apply(one, "", &[Change::Delete { page: 0, nm: "missing".into(), at: None }]).is_err());
}

#[test]
fn a_save_is_prepared_beside_the_file_and_moved_into_place_once_pdfium_lets_go() {
    let (id, path) = open_fixture("annot-save", &blank());
    let path = Path::new(&path).to_path_buf();
    let before = annot::stamp(&path).unwrap();
    let p = annot::prepare(pdfium(), &path, "", &[Change::Add { spec: square(0, "s", [10.0, 10.0, 60.0, 40.0]) }], None, Some(before)).unwrap();
    assert!(Path::new(&p.temp).exists() && !p.rebuilt && p.added > 0);
    assert_eq!(Path::new(&p.temp).parent(), path.parent());
    // Close the document in PDFium, wait for every worker, then replace the file.
    docs().close(pdfium(), id);
    pdfium().wait_idle().unwrap();
    annot::commit(Path::new(&p.temp), &path).unwrap();
    assert!(!Path::new(&p.temp).exists());
    assert_eq!(nms(std::fs::read(&path).unwrap()), vec!["s"]);
    // The file changed, so a save that expects the old stamp is refused.
    let err = annot::prepare(pdfium(), &path, "", &[], None, Some(before)).unwrap_err();
    assert!(err.starts_with("[changed_on_disk]"), "{err}");
}

#[test]
fn hidden_annotations_stop_drawing_in_pdfium() {
    let bytes = annot::apply(blank(), "", &[Change::Add { spec: square(0, "h", [10.0, 10.0, 60.0, 40.0]) }]).unwrap();
    let (id, _) = open_fixture("annot-hide", &bytes);
    let ink = |id: u64| -> bool {
        pdfium()
            .run_on_worker_index(0, move |ctx| {
                let b = ctx.bindings();
                let p = ctx.page(id, 0).unwrap();
                unsafe {
                    let bmp = b.FPDFBitmap_Create(300, 200, 0);
                    b.FPDFBitmap_FillRect(bmp, 0, 0, 300, 200, 0xFFFFFFFF);
                    b.FPDF_RenderPageBitmap(bmp, p, 0, 0, 300, 200, 0, 1);
                    let buf = std::slice::from_raw_parts(b.FPDFBitmap_GetBuffer(bmp) as *const u8, 300 * 200 * 4);
                    let any = buf.chunks(4).any(|px| px[1] < 128);
                    b.FPDFBitmap_Destroy(bmp);
                    any
                }
            })
            .unwrap()
    };
    assert!(ink(id));
    assert_eq!(docs().hide_annots(pdfium(), id, 0, vec!["h".into()], vec![], true).unwrap(), 1);
    assert!(!ink(id), "hidden annotation still drawn");
    docs().hide_annots(pdfium(), id, 0, vec!["h".into()], vec![], false).unwrap();
    assert!(ink(id));
    docs().close(pdfium(), id);
}

#[test]
fn a_malformed_file_is_rebuilt_before_the_update_is_appended() {
    // Point startxref at nothing: readers recover by scanning the file, but an update appended
    // to it would chain back to a cross-reference table that isn't there.
    let mut bytes = blank();
    let at = bytes.windows(9).rposition(|w| w == b"startxref").unwrap() + 9;
    let end = at + bytes[at..].iter().position(|&c| c == b'%').unwrap();
    bytes.splice(at..end, b"
12
".iter().copied());
    let dir = temp_dir("annot-broken");
    let path = dir.join("broken.pdf");
    std::fs::write(&path, &bytes).unwrap();
    let p = annot::prepare(pdfium(), &path, "", &[Change::Add { spec: square(0, "r", [10.0, 10.0, 60.0, 40.0]) }], None, None).unwrap();
    assert!(p.rebuilt);
    annot::commit(Path::new(&p.temp), &path).unwrap();
    let out = std::fs::read(&path).unwrap();
    assert_eq!(nms(out.clone()), vec!["r"]);
    // The result reads without repair.
    assert!(!annot::Writer::open(out, "").unwrap().info.recovered);
}

#[test]
fn recovery_keys_are_kept_to_safe_names() {
    let d = Path::new("C:/x");
    assert!(commands::recovery_file(d, "abc-123_DEF").is_ok());
    for bad in ["", "../x", "a b", "a/b", "a.json", &"k".repeat(121)] {
        assert!(commands::recovery_file(d, bad).is_err(), "{bad:?}");
    }
}

/// The fonts of the first annotation's normal appearance on the first page, or (`baked`) of
/// the form a bake drew into it.
fn appearance_fonts(out: &[u8], baked: bool) -> lopdf::Dictionary {
    let doc = lopdf::Document::load_mem(out).unwrap();
    let page = *doc.get_pages().get(&1).unwrap();
    let pd = doc.get_dictionary(page).unwrap();
    let form = if baked {
        let res = match pd.get(b"Resources").unwrap() {
            lopdf::Object::Reference(id) => doc.get_dictionary(*id).unwrap(),
            o => o.as_dict().unwrap(),
        };
        let xo = res.get(b"XObject").unwrap().as_dict().unwrap();
        xo.iter().last().unwrap().1.as_reference().unwrap()
    } else {
        let annots = match pd.get(b"Annots").unwrap() {
            lopdf::Object::Reference(id) => doc.get_object(*id).unwrap().as_array().unwrap().clone(),
            o => o.as_array().unwrap().clone(),
        };
        let annot = doc.get_dictionary(annots[0].as_reference().unwrap()).unwrap();
        annot.get(b"AP").unwrap().as_dict().unwrap().get(b"N").unwrap().as_reference().unwrap()
    };
    let stream = doc.get_object(form).unwrap().as_stream().unwrap();
    stream.dict.get(b"Resources").unwrap().as_dict().unwrap().get(b"Font").unwrap().as_dict().unwrap().clone()
}

/// Characters WinAnsi lacks go through the standard Symbol font, which must keep its own
/// encoding (Δ is byte 0x44 in it): with /WinAnsiEncoding, 0x44 would ask Symbol for "D",
/// which it hasn't got. Saved and baked alike (docs/0.2.2-scope.md, B, D2).
#[test]
fn the_symbol_font_keeps_its_own_encoding() {
    let mut spec = square(0, "t", [10.0, 10.0, 160.0, 40.0]);
    spec.appearance.ops = "BT 0 0 0 rg 1 0 0 1 20 20 Tm /Helv 12 Tf (span ) Tj /Symb 12 Tf (\\263 D) Tj ET".into();
    spec.appearance.fonts.insert("Helv".into(), "Helvetica".into());
    spec.appearance.fonts.insert("Symb".into(), "Symbol".into());
    for baked in [false, true] {
        let change = if baked { Change::Bake { spec: spec.clone() } } else { Change::Add { spec: spec.clone() } };
        let out = annot::apply(blank(), "", &[change]).unwrap();
        let fonts = appearance_fonts(&out, baked);
        let sym = fonts.get(b"Symb").unwrap().as_dict().unwrap();
        assert_eq!(sym.get(b"BaseFont").unwrap().as_name().unwrap(), b"Symbol");
        assert!(sym.get(b"Encoding").is_err(), "baked {baked}: Symbol has no /Encoding");
        let helv = fonts.get(b"Helv").unwrap().as_dict().unwrap();
        assert_eq!(helv.get(b"Encoding").unwrap().as_name().unwrap(), b"WinAnsiEncoding", "baked {baked}");
    }
}

#[test]
fn appearances_name_the_standard_fonts_they_use() {
    let mut spec = square(0, "t", [10.0, 10.0, 160.0, 40.0]);
    spec.appearance.ops = "BT 0 0 0 rg /TiBo 12 Tf 1 0 0 1 20 20 Tm (Hello) Tj ET".into();
    spec.appearance.fonts.insert("TiBo".into(), "Times-Bold".into());
    let out = annot::apply(blank(), "", &[Change::Add { spec }]).unwrap();
    let doc = lopdf::Document::load_mem(&out).unwrap();
    let page = *doc.get_pages().get(&1).unwrap();
    let annots = doc.get_dictionary(page).unwrap().get(b"Annots").unwrap();
    let annots = match annots {
        lopdf::Object::Reference(id) => doc.get_object(*id).unwrap().as_array().unwrap().clone(),
        o => o.as_array().unwrap().clone(),
    };
    let annot = doc.get_dictionary(annots[0].as_reference().unwrap()).unwrap();
    let ap = annot.get(b"AP").unwrap().as_dict().unwrap();
    let stream = doc.get_object(ap.get(b"N").unwrap().as_reference().unwrap()).unwrap().as_stream().unwrap();
    let res = stream.dict.get(b"Resources").unwrap().as_dict().unwrap();
    let font = res.get(b"Font").unwrap().as_dict().unwrap().get(b"TiBo").unwrap().as_dict().unwrap();
    assert_eq!(font.get(b"BaseFont").unwrap().as_name().unwrap(), b"Times-Bold");
    assert_eq!(font.get(b"Encoding").unwrap().as_name().unwrap(), b"WinAnsiEncoding");
    // PDFium draws it.
    assert!(ink_with_annots(out).is_some());
}

#[test]
fn the_private_reedit_entry_is_written_and_reads_back() {
    // JSON with what a literal PDF string has to escape, and text outside ASCII.
    let model = r#"{"v":1,"m":"D:20261114120000Z","markup":{"kind":"text","text":"Check (this) \ bolt, 5° off"}}"#;
    let mut spec = square(0, "r", [10.0, 10.0, 60.0, 40.0]);
    spec.vellum = Some(model.into());
    let out = annot::apply(blank(), "", &[Change::Add { spec }, Change::Add { spec: square(0, "plain", [100.0, 100.0, 150.0, 140.0]) }]).unwrap();

    // lopdf: the key sits beside the standard ones, only where it was given.
    let doc = lopdf::Document::load_mem(&out).unwrap();
    let page = *doc.get_pages().get(&1).unwrap();
    let annots = match doc.get_dictionary(page).unwrap().get(b"Annots").unwrap() {
        lopdf::Object::Reference(id) => doc.get_object(*id).unwrap().as_array().unwrap().clone(),
        o => o.as_array().unwrap().clone(),
    };
    let first = doc.get_dictionary(annots[0].as_reference().unwrap()).unwrap();
    assert!(first.has(annot::writer::REEDIT_KEY.as_bytes()));
    assert!(first.has(b"M") && first.has(b"NM") && first.has(b"AP"));
    let second = doc.get_dictionary(annots[1].as_reference().unwrap()).unwrap();
    assert!(!second.has(annot::writer::REEDIT_KEY.as_bytes()));

    // PDFium, as phase 7b will read it: the whole JSON comes back unchanged.
    let read = out.clone();
    let got = pdfium()
        .run_on_worker(move |ctx| {
            let b = ctx.bindings();
            unsafe {
                let doc = b.FPDF_LoadMemDocument64(&read, None);
                let page = b.FPDF_LoadPage(doc, 0);
                let a = b.FPDFPage_GetAnnot(page, 0);
                let n = b.FPDFAnnot_GetStringValue(a, annot::writer::REEDIT_KEY, std::ptr::null_mut(), 0) as usize;
                let mut buf = vec![0u16; n / 2];
                b.FPDFAnnot_GetStringValue(a, annot::writer::REEDIT_KEY, buf.as_mut_ptr(), n as _);
                b.FPDFPage_CloseAnnot(a);
                b.FPDF_ClosePage(page);
                b.FPDF_CloseDocument(doc);
                String::from_utf16_lossy(&buf[..buf.len().saturating_sub(1)])
            }
        })
        .unwrap();
    assert_eq!(got, model);

    // And PDFium still draws both annotations.
    let bb = ink_with_annots(out).expect("ink");
    assert_near(bb, (10.0, 60.0, 150.0, 190.0), 0.6, "squares");
}

/// How many annotations PDFium finds on each page (the file must open).
fn annot_counts(bytes: Vec<u8>) -> Vec<i32> {
    pdfium()
        .run_on_worker(move |ctx| {
            let b = ctx.bindings();
            unsafe {
                let doc = b.FPDF_LoadMemDocument64(&bytes, None);
                assert!(!doc.is_null(), "the file opens");
                let out = (0..b.FPDF_GetPageCount(doc))
                    .map(|i| {
                        let page = b.FPDF_LoadPage(doc, i);
                        let n = b.FPDFPage_GetAnnotCount(page);
                        b.FPDF_ClosePage(page);
                        n
                    })
                    .collect();
                b.FPDF_CloseDocument(doc);
                out
            }
        })
        .unwrap()
}

/// Two pages whose /Annots is one indirect array, holding `inside` (from page 0 of `bytes`).
fn sharing_annots(bytes: &[u8]) -> Vec<u8> {
    let mut doc = lopdf::Document::load_mem(bytes).unwrap();
    let pages: Vec<_> = doc.get_pages().values().copied().collect();
    let inside = match doc.get_dictionary(pages[0]).unwrap().get(b"Annots") {
        Ok(lopdf::Object::Array(a)) => a.clone(),
        Ok(lopdf::Object::Reference(r)) => doc.get_object(*r).unwrap().as_array().unwrap().clone(),
        _ => vec![],
    };
    let shared = doc.add_object(lopdf::Object::Array(inside));
    for p in &pages {
        doc.get_dictionary_mut(*p).unwrap().set("Annots", lopdf::Object::Reference(shared));
    }
    let mut out = Vec::new();
    doc.save_to(&mut out).unwrap();
    out
}

#[test]
fn a_markup_added_to_a_page_sharing_its_annots_array_stays_on_that_page() {
    // docs/review-0.2.0.md, 6. Two pages pointing at one empty /Annots array.
    let file = sharing_annots(&make_pdf(vec![page(300.0, 200.0, &[]), page(300.0, 200.0, &[])]));
    assert_eq!(annot_counts(file.clone()), vec![0, 0]);
    let out = annot::apply(file, "", &[Change::Add { spec: square(0, "a", [10.0, 10.0, 60.0, 40.0]) }]).unwrap();
    assert_eq!(annot_counts(out.clone()), vec![1, 0]);
    assert_eq!(nms(out.clone()), vec!["a"]);
    // A second save adds to page 1: page 0 keeps its own.
    let more = annot::apply(out, "", &[Change::Add { spec: square(1, "b", [10.0, 10.0, 60.0, 40.0]) }]).unwrap();
    assert_eq!(annot_counts(more), vec![1, 1]);
}

#[test]
fn a_delete_on_a_page_sharing_its_annots_array_leaves_the_others_alone() {
    // The shared array already lists "a": deleting it from page 0 takes it off page 0 only.
    let one = annot::apply(make_pdf(vec![page(300.0, 200.0, &[]), page(300.0, 200.0, &[])]), "", &[Change::Add { spec: square(0, "a", [10.0, 10.0, 60.0, 40.0]) }]).unwrap();
    let file = sharing_annots(&one);
    assert_eq!(annot_counts(file.clone()), vec![1, 1]);
    let out = annot::apply(file, "", &[Change::Delete { page: 0, nm: "a".into(), at: None }]).unwrap();
    assert_eq!(annot_counts(out), vec![0, 1]);
}

/// The annotation dictionary with this /NM in a saved file (the latest copy, as lopdf reads it).
fn annot_dict(bytes: &[u8], nm: &str) -> lopdf::Dictionary {
    let doc = lopdf::Document::load_mem(bytes).unwrap();
    doc.objects
        .values()
        .filter_map(|o| o.as_dict().ok())
        .find(|d| d.get(b"NM").ok().and_then(|v| v.as_str().ok()) == Some(nm.as_bytes()))
        .cloned()
        .expect("annotation")
}

#[test]
fn redrawing_another_apps_annotation_keeps_what_vellum_doesnt_edit() {
    // docs/review-0.2.0.md, 9. Another app's comment: locked and not printing, on a layer,
    // with a subject, a language and rich text.
    let one = annot::apply(blank(), "", &[Change::Add { spec: square(0, "a", [10.0, 10.0, 60.0, 40.0]) }]).unwrap();
    let mut doc = lopdf::Document::load_mem(&one).unwrap();
    let ocg = doc.add_object(lopdf::dictionary! { "Type" => "OCG", "Name" => lopdf::Object::string_literal("Comments") });
    let id = *doc
        .objects
        .iter()
        .find(|(_, o)| o.as_dict().ok().and_then(|d| d.get(b"NM").ok()).and_then(|v| v.as_str().ok()) == Some(b"a"))
        .unwrap()
        .0;
    let d = doc.get_object_mut(id).unwrap().as_dict_mut().unwrap();
    d.set("F", 128); // Locked, no Print
    d.set("OC", lopdf::Object::Reference(ocg));
    d.set("Subj", lopdf::Object::string_literal("Check"));
    d.set("Lang", lopdf::Object::string_literal("en-GB"));
    d.set("RC", lopdf::Object::string_literal("<body><p>note</p></body>"));
    let mut theirs = Vec::new();
    doc.save_to(&mut theirs).unwrap();

    // Moved in Vellum, text as it was: everything kept.
    let moved = annot::apply(theirs.clone(), "", &[Change::Replace { spec: square(0, "a", [20.0, 20.0, 80.0, 50.0]) }]).unwrap();
    let d = annot_dict(&moved, "a");
    assert_eq!(d.get(b"F").unwrap().as_i64().unwrap(), 128, "flags");
    assert_eq!(d.get(b"OC").unwrap().as_reference().unwrap(), ocg);
    assert_eq!(d.get(b"Subj").unwrap().as_str().unwrap(), b"Check");
    assert_eq!(d.get(b"Lang").unwrap().as_str().unwrap(), b"en-GB");
    assert!(d.has(b"RC"), "rich text kept while the text is the same");

    // Its text changed: the old rich text would show the old words, so it goes; the rest stays.
    let mut spec = square(0, "a", [20.0, 20.0, 80.0, 50.0]);
    spec.contents = Some("changed".into());
    let edited = annot::apply(theirs, "", &[Change::Replace { spec }]).unwrap();
    let d = annot_dict(&edited, "a");
    assert!(!d.has(b"RC"), "stale rich text dropped");
    assert_eq!(d.get(b"F").unwrap().as_i64().unwrap(), 128);
    assert_eq!(d.get(b"OC").unwrap().as_reference().unwrap(), ocg);
}

/// Put `extra` (annotation dictionaries) at the front of page 0's /Annots, saved in full.
fn with_annots_first(bytes: &[u8], extra: Vec<lopdf::Dictionary>) -> Vec<u8> {
    let mut doc = lopdf::Document::load_mem(bytes).unwrap();
    let page = *doc.get_pages().get(&1).unwrap();
    let ids: Vec<lopdf::Object> = extra.into_iter().map(|d| lopdf::Object::Reference(doc.add_object(d))).collect();
    let annots = doc.get_dictionary(page).unwrap().get(b"Annots").unwrap().clone();
    let arr = match annots {
        lopdf::Object::Reference(r) => doc.get_object_mut(r).unwrap().as_array_mut().unwrap(),
        _ => doc.get_dictionary_mut(page).unwrap().get_mut(b"Annots").unwrap().as_array_mut().unwrap(),
    };
    for (i, o) in ids.into_iter().enumerate() {
        arr.insert(i, o);
    }
    let mut out = Vec::new();
    doc.save_to(&mut out).unwrap();
    out
}

#[test]
fn finding_by_nm_skips_what_the_reader_skips() {
    // docs/review-0.2.0.md, 10. Before the square Vellum shows as "a": a hidden annotation, a
    // reply and a pop-up, all also named "a". Moving "a" moves the square, and only it.
    let one = annot::apply(blank(), "", &[Change::Add { spec: square(0, "a", [10.0, 10.0, 60.0, 40.0]) }]).unwrap();
    let named = |subtype: &str, f: i64| {
        lopdf::dictionary! { "Type" => "Annot", "Subtype" => lopdf::Object::Name(subtype.as_bytes().to_vec()), "NM" => lopdf::Object::string_literal("a"),
        "Rect" => vec![200.into(), 150.into(), 210.into(), 160.into()], "F" => f }
    };
    let mut reply = named("Text", 4);
    reply.set("IRT", lopdf::Object::Reference((1, 0)));
    let file = with_annots_first(&one, vec![named("Square", 2), reply, named("Popup", 4)]);
    let moved = annot::apply(file, "", &[Change::Replace { spec: square(0, "a", [20.0, 20.0, 80.0, 50.0]) }]).unwrap();
    let doc = lopdf::Document::load_mem(&moved).unwrap();
    let mut rects: Vec<(Vec<u8>, i64)> = doc
        .objects
        .values()
        .filter_map(|o| o.as_dict().ok())
        .filter(|d| d.get(b"NM").ok().and_then(|v| v.as_str().ok()) == Some(b"a"))
        .map(|d| (d.get(b"Subtype").unwrap().as_name().unwrap().to_vec(), d.get(b"Rect").unwrap().as_array().unwrap()[0].as_float().unwrap() as i64))
        .collect();
    rects.sort();
    // The three it must not touch are still at x 200; the square moved to x 20.
    assert_eq!(rects, vec![(b"Popup".to_vec(), 200), (b"Square".to_vec(), 20), (b"Square".to_vec(), 200), (b"Text".to_vec(), 200)]);
}

/// A page with unnamed annotations told apart by /Contents ("a" to "e", a Popup and a Link
/// among them), its /Annots an object of its own, then `update` appended as raw bytes, and
/// startxref pointed at nothing so every reader has to repair the file.
fn broken_with_annots(update: impl Fn(lopdf::ObjectId, &[lopdf::ObjectId]) -> String) -> Vec<u8> {
    use lopdf::{Document, Object, dictionary};
    let mut doc = Document::load_mem(&blank()).unwrap();
    let pid = *doc.get_pages().values().next().unwrap();
    let rect = || Object::Array(vec![10.into(), 10.into(), 40.into(), 40.into()]);
    let mut ids = vec![];
    for (sub, c) in [("Square", "a"), ("Text", "b"), ("Popup", "p"), ("Square", "c"), ("Link", "l"), ("Circle", "d"), ("Square", "e")] {
        ids.push(doc.add_object(dictionary! { "Type" => "Annot", "Subtype" => sub, "Rect" => rect(), "Contents" => Object::string_literal(c) }));
    }
    let arr = doc.add_object(Object::Array(ids.iter().map(|&i| Object::Reference(i)).collect()));
    doc.get_dictionary_mut(pid).unwrap().set("Annots", Object::Reference(arr));
    let mut bytes = Vec::new();
    doc.save_to(&mut bytes).unwrap();
    bytes.extend_from_slice(update(arr, &ids).as_bytes());
    let at = bytes.windows(9).rposition(|w| w == b"startxref").unwrap() + 9;
    let end = at + bytes[at..].iter().position(|&c| c == b'%').unwrap();
    bytes.splice(at..end, b"\n12\n".iter().copied());
    bytes
}

/// What each reader-read annotation on page 1 says, in order, with its position.
fn read_contents(bytes: &[u8]) -> Vec<(usize, String)> {
    annot::read::read(bytes, "").unwrap().pages[0].annots.iter().map(|a| (a.index, a.contents.clone().unwrap_or_default())).collect()
}

/// Delete the one saying `which`, found by its position as read, through a rebuilt save.
fn delete_through_rebuild(tag: &str, bytes: Vec<u8>, which: &str) -> Vec<u8> {
    let before = read_contents(&bytes);
    let at = before.iter().find(|(_, c)| c == which).unwrap().0;
    let dir = temp_dir(tag);
    let path = dir.join("broken.pdf");
    std::fs::write(&path, &bytes).unwrap();
    let p = annot::prepare(pdfium(), &path, "", &[Change::Delete { page: 0, nm: String::new(), at: Some(at) }], None, None).unwrap();
    assert!(p.rebuilt);
    annot::commit(Path::new(&p.temp), &path).unwrap();
    std::fs::read(&path).unwrap()
}

#[test]
fn positions_read_from_a_broken_file_still_point_at_the_same_annotations_after_its_rebuild() {
    // docs/review-full.md, 144: the positions are read from lopdf's repair of the file, and the
    // change is applied to PDFium's rewrite of it.
    let bytes = broken_with_annots(|_, _| String::new());
    assert_eq!(read_contents(&bytes).iter().map(|(_, c)| c.as_str()).collect::<Vec<_>>(), ["a", "b", "c", "d", "e"]);
    let out = delete_through_rebuild("annot-144-plain", bytes, "c");
    assert_eq!(read_contents(&out).iter().map(|(_, c)| c.as_str()).collect::<Vec<_>>(), ["a", "b", "d", "e"], "c went, and only c");
}

#[test]
fn positions_agree_when_a_broken_file_has_an_update_that_rewrote_annots() {
    // The harder case: an update appended after the original rewrote /Annots (dropping "a",
    // moving "e" first), and the file's cross-reference data is broken. Both repairs must take
    // the later copy for the positions to agree.
    let bytes = broken_with_annots(|arr, ids| {
        let refs = [ids[6], ids[1], ids[2], ids[3], ids[4], ids[5]].iter().map(|i| format!("{} {} R", i.0, i.1)).collect::<Vec<_>>().join(" ");
        format!("\n{} {} obj\n[{refs}]\nendobj\n", arr.0, arr.1)
    });
    let order: Vec<String> = read_contents(&bytes).into_iter().map(|(_, c)| c).collect();
    assert_eq!(order, ["e", "b", "c", "d"], "lopdf takes the later /Annots");
    let out = delete_through_rebuild("annot-144-update", bytes, "c");
    assert_eq!(read_contents(&out).iter().map(|(_, c)| c.as_str()).collect::<Vec<_>>(), ["e", "b", "d"], "c went, and only c");
}
