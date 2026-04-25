import { existsSync } from "node:fs";
import { readFile, rename, unlink, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import type { ZedModelEntry } from "./fetch.ts";

const RETRYABLE_RENAME_CODES = new Set(["EPERM", "EACCES", "EBUSY", "ENOENT"]);
const RENAME_RETRY_DELAYS_MS = [50, 150, 400, 800, 1500];

const MARKER_OPEN_PREFIX = "// <zed-models-sync:";
const MARKER_CLOSE_PREFIX = "// </zed-models-sync:";
const MARKER_SUFFIX = ">";

export type PatchResult =
  | { patched: true; changed: boolean }
  | { patched: false; reason: string };

export async function patchSettings(
  settingsPath: string,
  providerName: string,
  models: ZedModelEntry[],
): Promise<PatchResult> {
  if (!existsSync(settingsPath)) {
    return { patched: false, reason: `Zed settings.json not found at ${settingsPath}` };
  }

  const open = `${MARKER_OPEN_PREFIX}${providerName}${MARKER_SUFFIX}`;
  const close = `${MARKER_CLOSE_PREFIX}${providerName}${MARKER_SUFFIX}`;

  const content = await readFile(settingsPath, "utf-8");

  const openIdx = content.indexOf(open);
  if (openIdx === -1) {
    return {
      patched: false,
      reason: `Marker '${open}' not found in ${settingsPath}. Add markers around the available_models block, or run \`zed-models-sync init\`.`,
    };
  }
  const closeIdx = content.indexOf(close, openIdx + open.length);
  if (closeIdx === -1) {
    return {
      patched: false,
      reason: `Marker '${close}' not found after opening marker in ${settingsPath}.`,
    };
  }

  const lineStart = content.lastIndexOf("\n", openIdx) + 1;
  const indent = content.slice(lineStart, openIdx);

  const inner = renderInner(models, indent);
  const before = content.slice(0, openIdx + open.length);
  const after = content.slice(closeIdx);
  const next = `${before}\n${inner}${indent}${after}`;

  if (next === content) {
    return { patched: true, changed: false };
  }

  await atomicWrite(settingsPath, next);
  return { patched: true, changed: true };
}

function renderInner(models: ZedModelEntry[], indent: string): string {
  const itemIndent = `${indent}  `;
  const fieldIndent = `${itemIndent}  `;
  if (models.length === 0) {
    return `${indent}"available_models": [],\n`;
  }
  const items = models.map((m) => renderModel(m, itemIndent, fieldIndent));
  return `${indent}"available_models": [\n${items.join(",\n")},\n${indent}],\n`;
}

function renderModel(m: ZedModelEntry, itemIndent: string, fieldIndent: string): string {
  const capIndent = `${fieldIndent}  `;
  const caps = [
    `${capIndent}"tools": ${m.capabilities.tools}`,
    `${capIndent}"images": ${m.capabilities.images}`,
    `${capIndent}"parallel_tool_calls": ${m.capabilities.parallel_tool_calls}`,
    `${capIndent}"prompt_cache_key": ${m.capabilities.prompt_cache_key}`,
  ].join(",\n");
  return [
    `${itemIndent}{`,
    `${fieldIndent}"name": ${JSON.stringify(m.name)},`,
    `${fieldIndent}"max_tokens": ${m.max_tokens},`,
    `${fieldIndent}"max_output_tokens": ${m.max_output_tokens},`,
    `${fieldIndent}"max_completion_tokens": ${m.max_completion_tokens},`,
    `${fieldIndent}"capabilities": {`,
    caps,
    `${fieldIndent}}`,
    `${itemIndent}}`,
  ].join("\n");
}

async function atomicWrite(path: string, content: string): Promise<void> {
  const dir = dirname(path);
  const base = basename(path);
  const tmp = join(dir, `.${base}.zed-models-sync.tmp`);
  await writeFile(tmp, content, "utf-8");

  for (;;) {
    try {
      await renameWithRetry(tmp, path);
      return;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      const lockLike = typeof code === "string" && RETRYABLE_RENAME_CODES.has(code);

      if (lockLike && isInteractive()) {
        printLockMessage(path);
        const ans = (prompt("Try again? [Y/n] ") ?? "").trim().toLowerCase();
        if (ans === "n" || ans === "no") {
          await unlink(tmp).catch(() => {});
          throw err;
        }
        continue;
      }

      // Non-interactive or non-recoverable error: bail out.
      // No silent fallback to a non-atomic direct write — that needs explicit consent.
      await unlink(tmp).catch(() => {});
      throw err;
    }
  }
}

function isInteractive(): boolean {
  return Boolean(process.stdin.isTTY && process.stdout.isTTY);
}

function printLockMessage(path: string): void {
  console.error(`\nCannot write ${path}: file is locked by another process.`);
  console.error(`Likely cause:`);
  console.error(`  - Zed is running and holding settings.json open`);
  console.error(`  - An editor (VS Code, Notepad++, etc.) has the file open`);
  console.error(`  - Windows Defender is scanning the temp file`);
  console.error(`Close Zed and any open editors of this file, then retry.`);
}

async function renameWithRetry(src: string, dst: string): Promise<void> {
  let lastErr: unknown;
  for (let i = 0; i <= RENAME_RETRY_DELAYS_MS.length; i++) {
    try {
      await rename(src, dst);
      return;
    } catch (err) {
      lastErr = err;
      const code = (err as NodeJS.ErrnoException).code;
      const lastAttempt = i === RENAME_RETRY_DELAYS_MS.length;
      if (!code || !RETRYABLE_RENAME_CODES.has(code) || lastAttempt) throw err;
      await new Promise((resolve) => setTimeout(resolve, RENAME_RETRY_DELAYS_MS[i]));
    }
  }
  throw lastErr;
}
