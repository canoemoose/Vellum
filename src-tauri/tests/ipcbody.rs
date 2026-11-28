//! A raw-body command's path travels in the body, so a path outside ASCII arrives whole
//! (docs/review-full.md, 17). The body is framed here as src/lib/platform.ts `pathBody` does.

use vellum_lib::ipcbody::split_path_body;

fn frame(path: &str, bytes: &[u8]) -> Vec<u8> {
    let p = path.as_bytes();
    let mut out = (p.len() as u32).to_le_bytes().to_vec();
    out.extend_from_slice(p);
    out.extend_from_slice(bytes);
    out
}

#[test]
fn a_path_with_an_en_dash_and_an_accented_folder_round_trips() {
    let path = "C:\\Users\\Zo\u{eb}\\Jobs\\Site plan \u{2013} Rev C p1.png";
    let body = frame(path, &[0x89, b'P', b'N', b'G', 0, 1, 2]);
    let (got, bytes) = split_path_body(&body).unwrap();
    assert_eq!(got, path);
    assert_eq!(bytes, &[0x89, b'P', b'N', b'G', 0, 1, 2]);
    // And it writes there.
    let dir = std::env::temp_dir().join(format!("vellum-ipcbody-{}", std::process::id())).join("Zo\u{eb}");
    std::fs::create_dir_all(&dir).unwrap();
    let target = dir.join("Site plan \u{2013} Rev C.png");
    let body = frame(&target.to_string_lossy(), b"pixels");
    let (p, b) = split_path_body(&body).unwrap();
    std::fs::write(&p, b).unwrap();
    assert_eq!(std::fs::read(&target).unwrap(), b"pixels");
    let _ = std::fs::remove_dir_all(dir.parent().unwrap());
}

#[test]
fn refuses_a_body_too_short_or_without_a_path() {
    assert!(split_path_body(&[1, 0]).is_err());
    assert!(split_path_body(&[10, 0, 0, 0, b'a']).is_err());
    assert!(split_path_body(&frame("", b"x")).is_err());
    assert!(split_path_body(&[2, 0, 0, 0, 0xff, 0xfe]).is_err());
}
