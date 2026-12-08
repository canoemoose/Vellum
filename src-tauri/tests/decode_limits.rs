//! Decoding an image whose header claims a huge size must not allocate for that size first:
//! an allocation that fails aborts the process and closes every tab. A counting allocator
//! records the largest single allocation each test makes, so a test can say "nothing big was
//! asked for" without the machine having to run out of memory to show it.
//! (docs/review-full.md, 46 and 47.)

use std::alloc::{GlobalAlloc, Layout, System};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Mutex;

struct Counting;

static LARGEST: AtomicUsize = AtomicUsize::new(0);

unsafe impl GlobalAlloc for Counting {
    unsafe fn alloc(&self, l: Layout) -> *mut u8 {
        LARGEST.fetch_max(l.size(), Ordering::Relaxed);
        unsafe { System.alloc(l) }
    }
    unsafe fn alloc_zeroed(&self, l: Layout) -> *mut u8 {
        LARGEST.fetch_max(l.size(), Ordering::Relaxed);
        unsafe { System.alloc_zeroed(l) }
    }
    unsafe fn realloc(&self, p: *mut u8, l: Layout, new: usize) -> *mut u8 {
        LARGEST.fetch_max(new, Ordering::Relaxed);
        unsafe { System.realloc(p, l, new) }
    }
    unsafe fn dealloc(&self, p: *mut u8, l: Layout) {
        unsafe { System.dealloc(p, l) }
    }
}

#[global_allocator]
static A: Counting = Counting;

/// One test at a time: the record is process-wide (decoders may allocate on worker threads).
static SERIAL: Mutex<()> = Mutex::new(());

/// Run `f` and return its result with the largest single allocation made meanwhile.
fn largest_during<T>(f: impl FnOnce() -> T) -> (T, usize) {
    LARGEST.store(0, Ordering::Relaxed);
    let r = f();
    (r, LARGEST.load(Ordering::Relaxed))
}

const BIG: usize = 64 << 20;

fn crc32(data: &[u8]) -> u32 {
    let mut c = 0xFFFF_FFFFu32;
    for &b in data {
        c ^= b as u32;
        for _ in 0..8 {
            c = if c & 1 != 0 { 0xEDB8_8320 ^ (c >> 1) } else { c >> 1 };
        }
    }
    !c
}

fn png_chunk(ty: &[u8; 4], data: &[u8]) -> Vec<u8> {
    let mut v = (data.len() as u32).to_be_bytes().to_vec();
    v.extend_from_slice(ty);
    v.extend_from_slice(data);
    let mut c = ty.to_vec();
    c.extend_from_slice(data);
    v.extend_from_slice(&crc32(&c).to_be_bytes());
    v
}

/// A PNG whose header says `w` x `h` 8-bit grey, with a scrap of image data (a zlib stored
/// block of a few zero bytes): enough for a decoder to start, far too little to finish.
fn crafted_png(w: u32, h: u32) -> Vec<u8> {
    let mut ihdr = w.to_be_bytes().to_vec();
    ihdr.extend_from_slice(&h.to_be_bytes());
    ihdr.extend_from_slice(&[8, 0, 0, 0, 0]); // 8 bits, grey, deflate, no filter, no interlace
    let data = [0u8; 16];
    let mut z = vec![0x78, 0x01, 0x01];
    z.extend_from_slice(&(data.len() as u16).to_le_bytes());
    z.extend_from_slice(&(!(data.len() as u16)).to_le_bytes());
    z.extend_from_slice(&data);
    z.extend_from_slice(&((data.len() as u32) << 16 | 1).to_be_bytes()); // adler32 of zeros
    let mut out = b"\x89PNG\r\n\x1a\n".to_vec();
    out.extend(png_chunk(b"IHDR", &ihdr));
    out.extend(png_chunk(b"IDAT", &z));
    out.extend(png_chunk(b"IEND", &[]));
    out
}

#[test]
fn an_image_over_the_limit_is_refused_before_it_is_allocated() {
    // docs/review-full.md, 46. 30000 x 30000 is 900 MP, over the 600 MP limit; the old code
    // asked for the whole 900 MB buffer before finding there was no data to fill it.
    let _g = SERIAL.lock().unwrap_or_else(|e| e.into_inner());
    let png = crafted_png(30_000, 30_000);
    let (r, largest) = largest_during(|| vellum_lib::imagedoc::ImageDoc::from_bytes(&png).map(|_| ()));
    assert!(largest < BIG, "nothing big allocated, but {largest} bytes were asked for at once");
    let e = r.expect_err("a crafted 900 MP header can't open");
    assert!(e.starts_with("[image_too_large]"), "refused as too large, not as {e:?}");
}

#[test]
fn an_image_under_the_limit_still_gets_as_far_as_decoding() {
    // 20000 x 20000 (400 MP) is under the limit: it gets past the size check and fails only on
    // the missing data, as "damaged".
    let _g = SERIAL.lock().unwrap_or_else(|e| e.into_inner());
    let png = crafted_png(20_000, 20_000);
    let e = vellum_lib::imagedoc::ImageDoc::from_bytes(&png).map(|_| ()).expect_err("no data");
    assert!(!e.starts_with("[image_too_large]"), "under the limit, so not refused for size: {e:?}");
}

/// A real 16 x 16 grey JPEG whose frame header (SOF0) is changed to claim `w` x `h`.
fn crafted_jpeg(w: u16, h: u16) -> Vec<u8> {
    use image::ImageEncoder;
    let grey = vec![128u8; 16 * 16];
    let mut j = Vec::new();
    image::codecs::jpeg::JpegEncoder::new_with_quality(&mut j, 90)
        .write_image(&grey, 16, 16, image::ExtendedColorType::L8)
        .unwrap();
    let sof = j.windows(2).position(|m| m == [0xFF, 0xC0]).expect("a baseline frame header");
    // FF C0, length (2), precision (1), height (2), width (2).
    j[sof + 5..sof + 7].copy_from_slice(&h.to_be_bytes());
    j[sof + 7..sof + 9].copy_from_slice(&w.to_be_bytes());
    j
}

#[test]
fn a_jpeg_in_a_pdf_is_checked_against_its_size_before_it_is_decoded() {
    // docs/review-full.md, 47. The PDF says 16 x 16; the JPEG's own header says 9000 x 9000
    // (81 MB of grey). The old code decoded first, allocating for the header's size, and only
    // then compared.
    let _g = SERIAL.lock().unwrap_or_else(|e| e.into_inner());
    let j = crafted_jpeg(9000, 9000);
    let (r, largest) = largest_during(|| vellum_lib::pdfium_swap::decode_jpeg(&j, 16, 16));
    assert!(largest < BIG, "nothing big allocated, but {largest} bytes were asked for at once");
    assert!(r.is_none(), "not the size the PDF says");
}
