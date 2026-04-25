import type { Capabilities, ProviderConfig } from "./config.ts";

export type ZedModelEntry = {
  name: string;
  max_tokens: number;
  max_output_tokens: number;
  max_completion_tokens: number;
  capabilities: Capabilities;
};

export async function fetchModels(provider: ProviderConfig): Promise<ZedModelEntry[]> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (provider.api_key_env) {
    const key = process.env[provider.api_key_env];
    if (key && key.length > 0) {
      headers["Authorization"] = `Bearer ${key}`;
    }
  }

  let res: Response;
  try {
    res = await fetch(provider.url, { headers });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Network error fetching ${provider.url}: ${msg}`);
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "<no body>");
    const snippet = body.length > 300 ? `${body.slice(0, 300)}…` : body;
    throw new Error(`HTTP ${res.status} from ${provider.url}: ${snippet}`);
  }

  let body: unknown;
  try {
    body = await res.json();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Invalid JSON from ${provider.url}: ${msg}`);
  }

  const ids = parseModelIds(body);
  if (ids.length === 0) {
    throw new Error(`No models returned by ${provider.url}`);
  }

  return ids.map((id) => ({
    name: id,
    max_tokens: provider.default_max_tokens,
    max_output_tokens: provider.default_max_output_tokens,
    max_completion_tokens: provider.default_max_completion_tokens,
    capabilities: { ...provider.default_capabilities },
  }));
}

function parseModelIds(body: unknown): string[] {
  if (typeof body !== "object" || body === null) {
    throw new Error("API response is not a JSON object");
  }
  const data = (body as Record<string, unknown>)["data"];
  if (!Array.isArray(data)) {
    throw new Error("API response.data is not an array");
  }
  const out: string[] = [];
  for (const item of data) {
    if (typeof item !== "object" || item === null) continue;
    const id = (item as Record<string, unknown>)["id"];
    if (typeof id === "string" && id.length > 0) out.push(id);
  }
  return out;
}
