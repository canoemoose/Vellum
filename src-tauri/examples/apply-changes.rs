//! Apply a save's changes (annotation specs as the front end sends them, JSON) to a PDF through
//! the app's own writer (`annot::apply`), for tools that make test files from the front end's
//! spec builders (tools/make-symbol-markups.mjs).
//!
//!   cargo run --example apply-changes -- in.pdf changes.json out.pdf

use vellum_lib::annot::{self, Change};

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    if args.len() != 3 {
        eprintln!("usage: apply-changes in.pdf changes.json out.pdf");
        std::process::exit(2);
    }
    let run = || -> Result<(), String> {
        let bytes = std::fs::read(&args[0]).map_err(|e| format!("{}: {e}", args[0]))?;
        let json = std::fs::read_to_string(&args[1]).map_err(|e| format!("{}: {e}", args[1]))?;
        let changes: Vec<Change> = serde_json::from_str(&json).map_err(|e| format!("{}: {e}", args[1]))?;
        let out = annot::apply(bytes, "", &changes)?;
        std::fs::write(&args[2], out).map_err(|e| format!("{}: {e}", args[2]))
    };
    if let Err(e) = run() {
        eprintln!("apply-changes: {e}");
        std::process::exit(1);
    }
}
