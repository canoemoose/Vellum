//! A save clears temporary files an earlier crash left beside the drawing, but never one that
//! may still be in use (the roadmap's 0.2.1 list).

use std::time::{Duration, SystemTime};
use vellum_lib::annot::{STALE_TEMP_AGE, clear_stale_temps};

fn touch(path: &std::path::Path, age: Duration) {
    std::fs::write(path, b"x").unwrap();
    let f = std::fs::OpenOptions::new().write(true).open(path).unwrap();
    f.set_modified(SystemTime::now() - age).unwrap();
}

#[test]
fn clears_old_temporary_files_from_other_processes_only() {
    let dir = std::env::temp_dir().join(format!("vellum-stale-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    std::fs::create_dir_all(&dir).unwrap();
    let hour = Duration::from_secs(3600);
    let other = std::process::id().wrapping_add(1);
    let old_save = dir.join(format!(".Site plan.pdf.vellum-save-{other}.tmp"));
    let old_write = dir.join(format!(".vellum-write-{other}-0.tmp"));
    let fresh = dir.join(format!(".Site plan.pdf.vellum-save-{}.tmp", other.wrapping_add(1)));
    let ours = dir.join(format!(".Site plan.pdf.vellum-save-{}.tmp", std::process::id()));
    let drawing = dir.join("Site plan.pdf");
    let lookalike = dir.join("notes.vellum-save-12.tmp"); // not hidden: not ours to remove
    touch(&old_save, hour);
    touch(&old_write, hour);
    touch(&fresh, Duration::from_secs(5));
    touch(&ours, hour);
    touch(&drawing, hour);
    touch(&lookalike, hour);
    assert_eq!(clear_stale_temps(&dir, STALE_TEMP_AGE), 2);
    assert!(!old_save.exists() && !old_write.exists(), "old ones from a crash go");
    assert!(fresh.exists(), "a recent one may be a save under way");
    assert!(ours.exists(), "this process's own is never touched");
    assert!(drawing.exists() && lookalike.exists());
    let _ = std::fs::remove_dir_all(&dir);
}
