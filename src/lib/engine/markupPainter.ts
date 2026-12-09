// Draws a markup's operations (src/lib/markup/ops.ts) on the canvas, through the viewer's page
// transform (Viewer.setPainter). The same operations become the saved appearance stream, so
// what's drawn here is what other apps show. Text is drawn in the Windows font with the same
// widths as the PDF's (fonts.ts), so lines break in the same places; what the file writes in
// the standard Symbol font is placed by Symbol's widths, a character at a time.

import type { Op } from "../markup/ops";
import { cssFont, cssSymbolFont, runs, textWidth, unwritable } from "../markup/fonts";
import type { Rgb } from "../markup/types";
import { pinScale } from "../markup/pin"; // Text markups
// Stamps
import { paintImage } from "./stampImages";

const css = (c: Rgb, a = 1) => `rgba(${Math.round(c[0] * 255)}, ${Math.round(c[1] * 255)}, ${Math.round(c[2] * 255)}, ${a})`;

/**
 * Paint operations with page points mapped by `m` (a canvas transform from page points to
 * device pixels). `hideText` leaves text out (a text box being edited shows its editor instead).
 * `minPx` is the thinnest a line is drawn, in device pixels: a thumbnail or the mini map draws
 * a page so small that a 1 pt line would otherwise fade to nothing.
 */
export function paintOps(ctx: CanvasRenderingContext2D, ops: Op[], m: [number, number, number, number, number, number], hideText = false, minPx = 0): void {
  const minWidth = minPx > 0 ? minPx / Math.max(1e-6, Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]))) : 0;
  for (const op of ops) {
    ctx.save();
    ctx.setTransform(...m);
    // Stamps
    if (op.t === "image") {
      paintImage(ctx, op);
      ctx.restore();
      continue;
    }

    // Text markups
    if (op.t === "path" && op.blend) ctx.globalCompositeOperation = op.blend;
    if (op.t === "path" && op.pin) {
      const k = pinScale(m);
      ctx.translate(op.pin[0], op.pin[1]);
      ctx.scale(k, k);
      ctx.translate(-op.pin[0], -op.pin[1]);
    }
    if (op.t === "path") {
      if (op.decoration && hideText) {
        ctx.restore();
        continue;
      }
      ctx.beginPath();
      for (const s of op.segs) {
        if (s[0] === "M") ctx.moveTo(s[1], s[2]);
        else if (s[0] === "L") ctx.lineTo(s[1], s[2]);
        else if (s[0] === "C") ctx.bezierCurveTo(s[1], s[2], s[3], s[4], s[5], s[6]);
        else ctx.closePath();
      }
      if (op.fill) {
        ctx.globalAlpha = op.fillOpacity;
        ctx.fillStyle = css(op.fill);
        ctx.fill();
      }
      if (op.stroke) {
        ctx.globalAlpha = op.strokeOpacity;
        ctx.strokeStyle = css(op.stroke);
        ctx.lineWidth = Math.max(op.width, minWidth);
        ctx.lineCap = op.decoration ? "butt" : "round";
        ctx.lineJoin = "round";
        ctx.setLineDash(op.dash ?? []);
        ctx.stroke();
      }
    } else if (!hideText) {
      if (op.clip) {
        ctx.beginPath();
        ctx.moveTo(op.clip[0][0], op.clip[0][1]);
        for (const p of op.clip.slice(1)) ctx.lineTo(p[0], p[1]);
        ctx.closePath();
        ctx.clip();
      }
      ctx.fillStyle = css(op.colour);
      if (op.opacity !== undefined) ctx.globalAlpha = op.opacity; // Stage 8: a stamp's opacity
      ctx.textBaseline = "alphabetic";
      const ang = Math.atan2(op.dir[1], op.dir[0]);
      const face = cssFont(op.face, op.size), symbol = cssSymbolFont(op.size);
      op.lines.forEach((line, i) => {
        ctx.save();
        ctx.translate(op.origin[0] - op.dir[1] * i * op.leading, op.origin[1] + op.dir[0] * i * op.leading);
        if (ang) ctx.rotate(ang);
        const x0 = op.offsets[i] ?? 0;
        // Run by run, as the file writes it (pdf.ts): what goes in the standard Symbol font is
        // drawn a character at a time where Symbol's widths put it, so the rest of the line
        // lands where it does in the file (docs/0.2.2-scope.md, B).
        // A character neither font has is "?" in the file but drawn as typed here, in whatever
        // width the screen's font gives it, so what follows it moves along by the difference.
        let shift = 0;
        for (const r of runs(line, op.size, op.face)) {
          if (!r.symbol) {
            ctx.font = face;
            ctx.fillText(r.text, x0 + r.at + shift, 0);
            if (unwritable(r.text).length) shift += ctx.measureText(r.text).width - textWidth(r.text, op.size, op.face);
            continue;
          }
          ctx.font = symbol;
          let x = x0 + r.at + shift;
          for (const ch of r.text) {
            ctx.fillText(ch, x, 0);
            x += textWidth(ch, op.size, op.face);
          }
        }
        ctx.restore();
      });
    }
    ctx.restore();
  }
}
