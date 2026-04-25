import { existsSync, readFileSync } from "node:fs";
import { parse as parseToml } from "smol-toml";
import { getConfigPath, getDefaultZedSettingsPath } from "./platform.ts";

export type Capabilities = {
  tools: boolean;
  images: boolean;
  parallel_tool_calls: boolean;
  prompt_cache_key: boolean;
};

export type ProviderConfig = {
  name: string;
  url: string;
  api_key_env?: string;
  default_max_tokens: number;
  default_max_output_tokens: number;
  default_max_completion_tokens: number;
  default_capabilities: Capabilities;
};

export type Config = {
  zed_settings_path: string;
  providers: ProviderConfig[];
};

const DEFAULT_CAPABILITIES: Capabilities = {
  tools: true,
  images: false,
  parallel_tool_calls: false,
  prompt_cache_key: false,
};

const DEFAULT_MAX_TOKENS = 200_000;

export function loadConfig(): Config {
  const path = getConfigPath();
  if (!existsSync(path)) {
    throw new Error(`Config not found at ${path}. Run \`zed-models-sync init\` first.`);
  }
  const raw = readFileSync(path, "utf-8");
  let parsed: Record<string, unknown>;
  try {
    parsed = parseToml(raw) as Record<string, unknown>;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to parse config at ${path}: ${msg}`);
  }

  const zedRaw = parsed["zed_settings_path"];
  const zed_settings_path =
    typeof zedRaw === "string" && zedRaw.length > 0 && zedRaw !== "auto"
      ? zedRaw
      : getDefaultZedSettingsPath();

  const providersRaw = parsed["provider"];
  if (!Array.isArray(providersRaw) || providersRaw.length === 0) {
    throw new Error(`Config at ${path} has no [[provider]] entries`);
  }

  const providers = providersRaw.map((p, idx) => parseProvider(p, idx));

  const seen = new Set<string>();
  for (const p of providers) {
    if (seen.has(p.name)) {
      throw new Error(`Duplicate provider name: ${p.name}`);
    }
    seen.add(p.name);
  }

  return { zed_settings_path, providers };
}

function parseProvider(raw: unknown, idx: number): ProviderConfig {
  if (typeof raw !== "object" || raw === null) {
    throw new Error(`provider[${idx}] is not a table`);
  }
  const p = raw as Record<string, unknown>;
  const name = requireString(p, "name", idx);
  const url = requireString(p, "url", idx);
  const api_key_env = optionalString(p, "api_key_env");
  const default_max_tokens = optionalNumber(p, "default_max_tokens") ?? DEFAULT_MAX_TOKENS;
  const default_max_output_tokens =
    optionalNumber(p, "default_max_output_tokens") ?? default_max_tokens;
  const default_max_completion_tokens =
    optionalNumber(p, "default_max_completion_tokens") ?? default_max_tokens;
  const default_capabilities = parseCapabilities(p["default_capabilities"]);
  return {
    name,
    url,
    api_key_env,
    default_max_tokens,
    default_max_output_tokens,
    default_max_completion_tokens,
    default_capabilities,
  };
}

function requireString(p: Record<string, unknown>, key: string, idx: number): string {
  const v = p[key];
  if (typeof v !== "string" || v.length === 0) {
    throw new Error(`provider[${idx}].${key} is required and must be a non-empty string`);
  }
  return v;
}

function optionalString(p: Record<string, unknown>, key: string): string | undefined {
  const v = p[key];
  if (v === undefined) return undefined;
  if (typeof v !== "string" || v.length === 0) {
    throw new Error(`${key} must be a non-empty string when set`);
  }
  return v;
}

function optionalNumber(p: Record<string, unknown>, key: string): number | undefined {
  const v = p[key];
  if (v === undefined) return undefined;
  if (typeof v !== "number" || !Number.isFinite(v)) {
    throw new Error(`${key} must be a finite number, got ${typeof v}`);
  }
  return v;
}

function parseCapabilities(raw: unknown): Capabilities {
  if (raw === undefined) return { ...DEFAULT_CAPABILITIES };
  if (typeof raw !== "object" || raw === null) {
    throw new Error("default_capabilities must be a table");
  }
  const c = raw as Record<string, unknown>;
  return {
    tools: typeof c["tools"] === "boolean" ? c["tools"] : DEFAULT_CAPABILITIES.tools,
    images: typeof c["images"] === "boolean" ? c["images"] : DEFAULT_CAPABILITIES.images,
    parallel_tool_calls:
      typeof c["parallel_tool_calls"] === "boolean"
        ? c["parallel_tool_calls"]
        : DEFAULT_CAPABILITIES.parallel_tool_calls,
    prompt_cache_key:
      typeof c["prompt_cache_key"] === "boolean"
        ? c["prompt_cache_key"]
        : DEFAULT_CAPABILITIES.prompt_cache_key,
  };
}
