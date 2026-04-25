import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { loadConfig } from "../config.ts";
import { getConfigPath, getLogDir } from "../platform.ts";

export async function run(): Promise<void> {
  const configPath = getConfigPath();
  console.log(`Config:        ${configPath}`);
  if (!existsSync(configPath)) {
    console.log("Status:        not initialized — run `zed-models-sync init`");
    process.exit(1);
  }

  let config;
  try {
    config = loadConfig();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`Config invalid: ${msg}`);
    process.exit(1);
  }

  console.log(`Zed settings:  ${config.zed_settings_path}`);
  if (!existsSync(config.zed_settings_path)) {
    console.log("               (file not found)");
  }

  const logFile = join(getLogDir(), "log.txt");
  if (existsSync(logFile)) {
    const st = statSync(logFile);
    console.log(`Log:           ${logFile} (${st.size} bytes)`);
    const last = lastRefreshDoneLine(logFile);
    console.log(`Last refresh:  ${last ?? "<none recorded>"}`);
  } else {
    console.log(`Log:           <none>`);
    console.log(`Last refresh:  <none recorded>`);
  }

  const settingsContent = existsSync(config.zed_settings_path)
    ? readFileSync(config.zed_settings_path, "utf-8")
    : "";

  console.log(`\nProviders (${config.providers.length}):`);
  for (const p of config.providers) {
    const open = `// <zed-models-sync:${p.name}>`;
    const close = `// </zed-models-sync:${p.name}>`;
    const hasMarkers = settingsContent.includes(open) && settingsContent.includes(close);
    const auth = p.api_key_env ? `auth via ${p.api_key_env}` : "no auth";
    console.log(`  ${p.name}  (${auth})`);
    console.log(`    url:     ${p.url}`);
    console.log(`    markers: ${hasMarkers ? "found" : "MISSING"}`);
  }
}

function lastRefreshDoneLine(file: string): string | null {
  let content: string;
  try {
    content = readFileSync(file, "utf-8");
  } catch {
    return null;
  }
  const lines = content.split("\n");
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (line && line.includes("refresh done")) return line;
  }
  return null;
}
