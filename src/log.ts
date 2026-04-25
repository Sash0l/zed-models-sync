import { existsSync, mkdirSync, renameSync, statSync } from "node:fs";
import { appendFile } from "node:fs/promises";
import { join } from "node:path";
import { getLogDir } from "./platform.ts";

const MAX_LOG_BYTES = 1_000_000;
const ROTATED_KEEP = 3;

let cachedLogFile: string | null = null;

function getLogFile(): string {
  if (cachedLogFile) return cachedLogFile;
  const dir = getLogDir();
  mkdirSync(dir, { recursive: true });
  cachedLogFile = join(dir, "log.txt");
  return cachedLogFile;
}

function rotateIfNeeded(file: string): void {
  if (!existsSync(file)) return;
  let size: number;
  try {
    size = statSync(file).size;
  } catch {
    return;
  }
  if (size < MAX_LOG_BYTES) return;
  for (let i = ROTATED_KEEP - 1; i >= 1; i--) {
    const src = `${file}.${i}`;
    const dst = `${file}.${i + 1}`;
    if (existsSync(src)) {
      try {
        renameSync(src, dst);
      } catch {
        /* swallow */
      }
    }
  }
  try {
    renameSync(file, `${file}.1`);
  } catch {
    /* swallow */
  }
}

export type LogLevel = "info" | "warn" | "error";

export async function log(level: LogLevel, msg: string): Promise<void> {
  const file = getLogFile();
  rotateIfNeeded(file);
  const ts = new Date().toISOString();
  const line = `${ts} [${level}] ${msg}\n`;
  try {
    await appendFile(file, line, "utf-8");
  } catch {
    /* swallow — logging must not crash the process */
  }
  if (level === "info") {
    console.log(msg);
  } else {
    console.error(`[${level}] ${msg}`);
  }
}
