// Thin wrappers over Tauri commands and plugins, so components stay free of IPC detail.

import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { open as openDialog, save as saveDialog } from "@tauri-apps/plugin-dialog";
import { IMAGE_EXTENSIONS } from "./render/imageRenderer";

export interface LaunchArgs {
  file: string | null;
  bench: boolean;
  benchOut: string | null;
  debug: boolean;
  dpr: number | null;
  /** Benchmark this page (zero-based) instead of the first. */
  benchPage?: number | null;
  /** Zoom by a flight and time landing to sharp (see bench.ts). */
  benchFlight?: boolean;
  /** Zoom by this many wheel notches and time landing to sharp (see bench.ts). */
  benchWheel?: number | null;
  /** Spin the wheel at fixed gaps and time every frame (see bench.ts). */
  benchSpin?: boolean;
  /** With benchSpin: in and out in turn (see bench.ts). */
  benchAlternate?: boolean;
  processStartEpochMs: number;
  /** VELLUM_PERF_LOG: log settle-to-sharp events without the debug overlay. */
  perfLog?: boolean;
}

export interface MemSample {
  privateWsMb: number;
  workingSetMb: number;
  commitMb: number;
  processes: number;
}

export interface MemStats {
  current: MemSample;
  peak: MemSample;
}

export const launchArgs = () => invoke<LaunchArgs>("launch_args");
export const memoryStats = () => invoke<MemStats>("memory_stats");
export const resetMemoryPeak = () => invoke<void>("reset_memory_peak");
export const writeTextFile = (path: string, contents: string) =>
  invoke<void>("write_text_file", { path, contents });
/**
 * A raw body carrying the target path and the bytes (src-tauri/src/ipcbody.rs): the path's
 * UTF-8 length as four bytes, little-endian, the path, then the bytes. Not a header, which
 * can't carry a path outside ASCII (docs/review-full.md, 17).
 */
export function pathBody(path: string, bytes: Uint8Array): Uint8Array {
  const p = new TextEncoder().encode(path);
  const out = new Uint8Array(4 + p.length + bytes.length);
  new DataView(out.buffer).setUint32(0, p.length, true);
  out.set(p, 4);
  out.set(bytes, 4 + p.length);
  return out;
}

export const writeBinaryFile = (path: string, bytes: Uint8Array) => invoke<void>("write_binary_file", pathBody(path, bytes));
export const exitApp = (code = 0) => invoke<void>("exit_app", { code });
/** Delete the stored page previews, the signature and stamp libraries, or both (Help > About > Reset). */
export const resetProfile = (previews: boolean, library: boolean) => invoke<void>("reset_profile", { previews, library });
export const revealInExplorer = (path: string) => invoke<void>("reveal_in_explorer", { path });
/** Open THIRD-PARTY-NOTICES.txt (installed beside the exe) in the default text editor. */
export const openNotices = () => invoke<void>("open_notices");
/** Open a link from a document in the default browser (http, https and mailto only). */
export const openUrl = (url: string) => invoke<void>("open_url", { url });

/** Every extension Vellum opens (PDF plus the image types). */
export const OPEN_EXTENSIONS = ["pdf", ...IMAGE_EXTENSIONS];

export function isOpenablePath(path: string): boolean {
  const ext = /\.([^.\\/]+)$/.exec(path)?.[1]?.toLowerCase();
  return !!ext && OPEN_EXTENSIONS.includes(ext);
}

/** File > Open: any number of PDFs and images. */
export async function pickFiles(): Promise<string[]> {
  const r = await openDialog({
    multiple: true,
    directory: false,
    filters: [
      { name: "PDFs and images", extensions: OPEN_EXTENSIONS },
      { name: "PDF documents", extensions: ["pdf"] },
      { name: "Images", extensions: IMAGE_EXTENSIONS },
    ],
  });
  if (!r) return [];
  return Array.isArray(r) ? r : [r];
}

/** Ask where to save a PDF; null if cancelled. */
export async function pickSavePdf(defaultPath: string, title: string): Promise<string | null> {
  const r = await saveDialog({ defaultPath, title, filters: [{ name: "PDF", extensions: ["pdf"] }] });
  return typeof r === "string" ? r : null;
}

export async function pickFolder(title: string): Promise<string | null> {
  const r = await openDialog({ directory: true, multiple: false, title });
  return typeof r === "string" ? r : null;
}

/**
 * Files forwarded by later launches (single instance). Listens first, then collects anything
 * that arrived before the listener existed, so nothing is lost at start-up.
 */
export async function onForwardedFiles(cb: (paths: string[]) => void): Promise<UnlistenFn> {
  const un = await listen<string[]>("vellum://open-files", (e) => cb(e.payload));
  try {
    const pending = await invoke<string[]>("shell_take_pending");
    if (pending.length) cb(pending);
  } catch (e) {
    console.warn("shell_take_pending failed", String(e));
  }
  return un;
}

/** Append rows to %LOCALAPPDATA%\Vellum\perf-log.csv. Returns the file path. */
export function appendPerfLog(header: string[], rows: (string | number | null)[][]): Promise<string> {
  const csv = (v: string | number | null) => {
    const s = v === null ? "" : typeof v === "number" ? (Number.isFinite(v) ? String(Math.round(v * 100) / 100) : "") : v;
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return invoke<string>("append_perf_log", {
    header: header.join(","),
    rows: rows.map((r) => r.map(csv).join(",")),
  });
}

/** Chromium-only JS heap figure; undefined elsewhere. */
export function jsHeapMb(): number | null {
  const m = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
  return m ? m.usedJSHeapSize / 1048576 : null;
}
