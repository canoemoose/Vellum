//! A raw-body command's target path and bytes in one body: the path's length as four bytes
//! (little-endian), the path in UTF-8, then the bytes. The path used to travel in an HTTP
//! header, where the web view refuses anything above U+00FF and `to_str()` anything above
//! ASCII: "Site plan – Rev C.pdf" or a folder under C:\Users\Zoë couldn't be exported
//! (docs/review-full.md, 17). The front end's half is src/lib/platform.ts `pathBody`.

/// The path and the bytes from a body framed as above.
pub fn split_path_body(body: &[u8]) -> Result<(String, &[u8]), String> {
    let len = body.get(..4).ok_or("body too short for its path length")?;
    let len = u32::from_le_bytes([len[0], len[1], len[2], len[3]]) as usize;
    let path = body.get(4..4 + len).ok_or("body too short for its path")?;
    let path = std::str::from_utf8(path).map_err(|_| "the path isn't UTF-8")?;
    if path.is_empty() {
        return Err("no path".into());
    }
    Ok((path.to_string(), &body[4 + len..]))
}
