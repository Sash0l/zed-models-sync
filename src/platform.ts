import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export type OS = "macos" | "windows" | "linux";

export function getOS(): OS {
  switch (process.platform) {
    case "darwin":
      return "macos";
    case "win32":
      return "windows";
    case "linux":
      return "linux";
    default:
      throw new Error(`Unsupported platform: ${process.platform}`);
  }
}

export function getConfigPath(): string {
  const os = getOS();
  if (os === "macos") {
    return join(homedir(), "Library", "Application Support", "zed-models-sync", "config.toml");
  }
  if (os === "windows") {
    const appdata = process.env["APPDATA"];
    if (!appdata) throw new Error("APPDATA env var is not set");
    return join(appdata, "zed-models-sync", "config.toml");
  }
  const xdg = process.env["XDG_CONFIG_HOME"] ?? join(homedir(), ".config");
  return join(xdg, "zed-models-sync", "config.toml");
}

export function getLogDir(): string {
  const os = getOS();
  if (os === "macos") {
    return join(homedir(), "Library", "Logs", "zed-models-sync");
  }
  if (os === "windows") {
    const localappdata = process.env["LOCALAPPDATA"];
    if (!localappdata) throw new Error("LOCALAPPDATA env var is not set");
    return join(localappdata, "zed-models-sync", "logs");
  }
  const xdg = process.env["XDG_CACHE_HOME"] ?? join(homedir(), ".cache");
  return join(xdg, "zed-models-sync");
}

export function getDefaultZedSettingsPath(): string {
  const os = getOS();
  if (os === "windows") {
    const appdata = process.env["APPDATA"];
    if (!appdata) throw new Error("APPDATA env var is not set");
    return join(appdata, "Zed", "settings.json");
  }
  if (os === "macos") {
    const xdgPath = join(homedir(), ".config", "zed", "settings.json");
    if (existsSync(xdgPath)) return xdgPath;
    return join(homedir(), "Library", "Application Support", "Zed", "settings.json");
  }
  return join(homedir(), ".config", "zed", "settings.json");
}
