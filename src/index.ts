#!/usr/bin/env bun
const COMMANDS = ["init", "refresh", "status"] as const;
type Command = (typeof COMMANDS)[number];

function isCommand(value: string): value is Command {
  return (COMMANDS as readonly string[]).includes(value);
}

function printUsage(): void {
  console.error(
    `zed-models-sync — sync OpenAI-compatible /v1/models into Zed settings.json

Usage:
  zed-models-sync <command>

Commands:
  init        First-time setup: create config, insert markers, run first refresh
  refresh     Fetch /models and update settings.json
  status      Show config path, last refresh time, providers, marker status`,
  );
}

async function main(): Promise<void> {
  const cmd = process.argv[2];
  if (!cmd || cmd === "-h" || cmd === "--help") {
    printUsage();
    process.exit(cmd ? 0 : 1);
  }
  if (!isCommand(cmd)) {
    console.error(`Unknown command: ${cmd}\n`);
    printUsage();
    process.exit(1);
  }

  switch (cmd) {
    case "init": {
      const { run } = await import("./commands/init.ts");
      await run();
      break;
    }
    case "refresh": {
      const { run } = await import("./commands/refresh.ts");
      await run();
      break;
    }
    case "status": {
      const { run } = await import("./commands/status.ts");
      await run();
      break;
    }
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
