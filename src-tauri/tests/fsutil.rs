//! Writing a file over another through a temporary file and a rename (fsutil.rs), and telling
//! two spellings of one path apart from two files. docs/review-full.md, 9.

use std::path::Path;
use vellum_lib::fsutil::{same_path, write_replacing};

#[test]
fn same_path_ignores_case_and_slashes() {
    assert!(same_path(Path::new("C:/Jobs/Site Plan.pdf"), Path::new("c:\\jobs\\site plan.PDF")));
    assert!(!same_path(Path::new("C:/Jobs/a.pdf"), Path::new("C:/Jobs/b.pdf")));
}

/// docs/review-full.md, 9: a failed write leaves the old file, and no temporary file.
#[cfg(windows)]
#[test]
fn a_failed_replace_leaves_the_old_file() {
    use std::os::windows::fs::OpenOptionsExt;
    let dir = std::env::temp_dir().join(format!("vellum-fsutil-replace-{}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    let p = dir.join("print.pdf");
    write_replacing(&p, b"old").unwrap();
    write_replacing(&p, b"new").unwrap();
    assert_eq!(std::fs::read(&p).unwrap(), b"new");
    {
        // Held open with no sharing (as another program might): the rename fails.
        let _lock = std::fs::OpenOptions::new().read(true).share_mode(0).open(&p).unwrap();
        assert!(write_replacing(&p, b"newer").is_err());
    }
    assert_eq!(std::fs::read(&p).unwrap(), b"new");
    let left: Vec<_> = std::fs::read_dir(&dir).unwrap().map(|e| e.unwrap().file_name()).collect();
    assert_eq!(left, vec![std::ffi::OsString::from("print.pdf")]);
    let _ = std::fs::remove_dir_all(&dir);
}

