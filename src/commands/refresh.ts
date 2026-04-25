import { loadConfig } from "../config.ts";
import { fetchModels } from "../fetch.ts";
import { log } from "../log.ts";
import { patchSettings } from "../settings.ts";

export async function run(): Promise<void> {
  const config = loadConfig();
  await log(
    "info",
    `refresh started; ${config.providers.length} provider(s); zed_settings_path=${config.zed_settings_path}`,
  );

  let okCount = 0;
  let failCount = 0;

  for (const provider of config.providers) {
    try {
      const models = await fetchModels(provider);
      const result = await patchSettings(config.zed_settings_path, provider.name, models);
      if (result.patched) {
        const tail = result.changed ? "updated" : "no change";
        await log("info", `[${provider.name}] ${models.length} model(s); ${tail}`);
        okCount++;
      } else {
        await log("warn", `[${provider.name}] not patched: ${result.reason}`);
        failCount++;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await log("error", `[${provider.name}] failed: ${msg}`);
      failCount++;
    }
  }

  await log("info", `refresh done; ok=${okCount} fail=${failCount}`);

  if (failCount > 0 && okCount === 0) {
    process.exit(1);
  }
  if (failCount > 0) {
    process.exit(2);
  }
}
