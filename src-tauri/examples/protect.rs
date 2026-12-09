//! Write a password-protected copy of a PDF, for trying the password dialog by hand.
//!
//! cargo run --example protect -- <in.pdf> <out.pdf> [password]
//!
//! The password defaults to "vellum"; the owner password is the same with "-owner" after it.
//! 128-bit RC4 (the same as the print tests' protected fixture), every permission allowed.

use lopdf::{Document, EncryptionState, EncryptionVersion, Permissions};

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    if args.len() < 2 {
        eprintln!("usage: cargo run --example protect -- <in.pdf> <out.pdf> [password]");
        std::process::exit(2);
    }
    let password = args.get(2).map(String::as_str).unwrap_or("vellum");
    let owner = format!("{password}-owner");
    let mut doc = Document::load(&args[0]).unwrap_or_else(|e| {
        eprintln!("could not read {}: {e}", args[0]);
        std::process::exit(1);
    });
    if doc.is_encrypted() {
        eprintln!("{} is already protected", args[0]);
        std::process::exit(1);
    }
    // Encryption keys are made from the file's ID; a file written without one gets one.
    if doc.trailer.get(b"ID").is_err() {
        let id = lopdf::Object::String(b"vellum-protect-1".to_vec(), lopdf::StringFormat::Hexadecimal);
        doc.trailer.set("ID", vec![id.clone(), id]);
    }
    let state = EncryptionState::try_from(EncryptionVersion::V2 {
        document: &doc,
        owner_password: &owner,
        user_password: password,
        key_length: 128,
        permissions: Permissions::all(),
    })
    .expect("encryption state");
    doc.encrypt(&state).expect("encrypt");
    doc.save(&args[1]).unwrap_or_else(|e| {
        eprintln!("could not write {}: {e}", args[1]);
        std::process::exit(1);
    });
    println!("wrote {} (password: {password})", args[1]);
}
