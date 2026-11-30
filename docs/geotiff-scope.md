# GeoTIFF and world files: the scale from the georeferencing

Scoped 29 November 2026. Not started: nothing is built until Matt says start.

## Objective

Site plans and map data often arrive as a GeoTIFF, or as an ordinary image with a world file
beside it. Both say how big a pixel is on the ground. Vellum should open them as it opens any
image today and take the drawing scale from that, the way it takes one from a title block, so
measuring works without Calibrate.

## What Vellum does today

- TIFFs open through the `image` crate (`src-tauri/src/imagedoc.rs`, `EXTENSIONS`). A plain
  8-bit RGB or grey GeoTIFF shows like any other image; the geo tags are ignored.
- An image becomes one page whose size comes from its DPI (`geom::page_size_pt`, defaulting
  when the file has none). Images over 120 MP open at half resolution (`should_halve`); the
  page size is taken from the original pixels, so that doesn't affect the scale.
- The scale has to be set by hand (Drawing scale or Calibrate).

## The one real sample

`Downloads\AZ34_GeoTifv2-04.tif`: a LINZ New Zealand Topo50 sheet, edition 2.04 (not in
the repo; copy it to `test-files/` if it's to be kept).

- 5671 x 8505 px, 8-bit RGB, uncompressed strips, 144 MB, 300 dpi. Decodes with the `image`
  crate as it stands. About 190 MB decoded to RGBA.
- ModelPixelScale 4.2333 m; ModelTiepoint pixel (0.5, 0.5) at 1804000 E, 5982000 N.
- **No EPSG code.** ProjectedCSTypeGeoKey is 32767 (user-defined): Transverse Mercator
  parameters in the file (central meridian 173, false easting 1600000, false northing
  10000000, scale factor 0.9996), GRS80 ellipsoid, linear units 9001 (metre), citation
  "New Zealand Transverse Mercator 2000; NZGD 2000".
- 4.2333 m per pixel at 300 dpi is 1:50,000 exactly, the sheet's printed scale: the page
  model gives the right answer with no special case.

## What to build

1. **Read the GeoTIFF tags** in `imagedoc.rs`, with the `tiff` crate the `image` crate already
   uses (no new dependency): ModelPixelScale (33550), ModelTiepoint (33922),
   ModelTransformation (34264), GeoKeyDirectory (34735), GeoDoubleParams (34736),
   GeoAsciiParams (34737).
2. **Decide whether the units can be trusted.** Accept a projected coordinate system
   (GTModelTypeGeoKey 1) whose linear units are metres or feet: by EPSG code, or
   user-defined (32767) with ProjLinearUnitsGeoKey (3076) present. Refuse:
   - geographic (lat/long, model type 2, e.g. EPSG 4326): a pixel is in degrees, and its
     size on the ground varies across the sheet;
   - Web Mercator (EPSG 3857, 900913, or a Mercator "Pseudo"/"Popular Visualisation"
     citation): its "metres" are about 1.6x too long in the UK;
   - a transformation with rotation or shear, or x and y pixel sizes that differ by more
     than a rounding error.
   A refused file opens as now, with no scale, and the bar says why ("Its georeferencing
   is in latitude and longitude: set the scale by hand").
3. **Turn the pixel size into the page's scale**: ground metres per pixel divided by the
   page's millimetres per pixel (from the DPI used for the page). Feet: 0.3048, or 1200/3937
   for US survey feet (9003). Shown as "Scale 1:50000 (from the file's georeferencing)".
   It takes the place of a title-block read; a scale set by hand still wins, as today.
4. **World files.** Beside `site.tif`/`.jpg`/`.png`: `.tfw`, `.tifw`, `.jgw`, `.jpgw`, `.pgw`,
   `.pngw`, or `.wld`. Six lines: x pixel size, two rotation terms, y pixel size (negative),
   then the centre of the top-left pixel. A world file doesn't say which coordinate system,
   so use it only when an `.aux.xml` or `.prj` beside it names a projected one in metres or
   feet. With neither, take a guess only if Matt agrees (see the questions).
5. **Tests**: tag reading and the accept/refuse rules on small TIFFs written in the test (the
   `tiff` crate can write the tags), world file parsing, and the scale sum against the AZ34
   numbers (4.2333 m at 300 dpi gives 1:50000).

## Not in scope

- **Vector map data** (shapefiles, GeoPackage, KML, DXF with coordinates). Matt's sample, a
  zip of the electricity transmission network on British National Grid (overhead lines,
  cables, substations, 22,142 towers), would need a GIS to draw: a reader, clipping, styling
  and attribute look-up. QGIS does it; it can export a GeoTIFF or a PDF that Vellum then
  opens. Cut.
- **Reprojection.** No converting lat/long or Web Mercator into metres.
- **GeoPDF** (a PDF's own georeferencing, /VP /Measure /GEO). A separate job, if wanted:
  [measuring-scales-scope.md](measuring-scales-scope.md) already reads viewports.

## Open questions

1. **Decoder coverage.** Only one real file has been tried, and it's the easy kind. GIS and
   CAD exports are often tiled, Deflate, LZW, JPEG or ZSTD compressed, 16-bit, or have a
   fourth band. The `image` crate handles most of that but not ZSTD or float elevation data.
   Needs an OS or Digimap tile and a client's export before building.
2. **Cursor coordinates** (eastings and northings under the pointer, in the status bar).
   Cheap once the tags are read. Worth it only if checking a position against site
   coordinates is something Matt would do; otherwise cut.
3. **A world file with no `.prj`.** Assume metres (nearly always true for a UK site plan) and
   say so in the bar, or leave it unscaled?
4. **Huge mosaics.** A BigTIFF over 4 GB, or a county-wide ortho photo, won't fit the
   120 MP half-resolution rule gracefully. Refuse with a clear message, or leave as it is?

## Files in play

`src-tauri/src/imagedoc.rs` (tags, world files, the note), `src-tauri/src/scale.rs` or a new
`georef.rs` beside it (the rules, pure and tested), the front end's scale source label
(`src/lib/shell/scale.ts`), tests in `src-tauri/tests/`.
