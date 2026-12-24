import { readFileSync } from "node:fs";
import { Bot, GrammyError, HttpError } from "grammy";
import { addHandlers } from "./handlers";

const loadEnvFile = (filePath = ".env"): void => {
  let content: string;
  try {
    content = readFileSync(filePath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return;
    }
    throw error;
  }

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const normalized = line.startsWith("export ") ? line.slice(7).trim() : line;
    const eqIndex = normalized.indexOf("=");
    if (eqIndex <= 0) continue;

    const key = normalized.slice(0, eqIndex).trim();
    if (!key || key in process.env) continue;

    let value = normalized.slice(eqIndex + 1).trim();
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    }

    process.env[key] = value;
  }
};

loadEnvFile();

const token = process.env.BOT_TOKEN?.trim();
if (!token) {
  console.error("Missing required environment variable: BOT_TOKEN");
  process.exit(1);
}

const bot = new Bot(token);

addHandlers(bot);

bot.catch((err) => {
  const { ctx, error } = err;
  console.error(`Error while handling update ${ctx.update.update_id}:`);
  if (error instanceof GrammyError) {
    console.error("Telegram API error:", error.description);
  } else if (error instanceof HttpError) {
    console.error("Network error contacting Telegram:", error);
  } else {
    console.error("Unexpected error:", error);
  }
});

let stopping = false;
const shutdown = (): void => {
  if (stopping) return;
  stopping = true;
  console.log("Shutting down bot...");
  void bot.stop().catch((error) => {
    console.error("Error while stopping bot:", error);
  });
};

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);

void bot
  .start({
    drop_pending_updates: true,
    onStart: async (botInfo) => {
      console.log(`Started @${botInfo.username}`);
      try {
        await bot.api.setMyCommands([
          { command: "morse", description: "Convert text to Morse code" },
          { command: "text", description: "Convert Morse code to text" },
          { command: "help", description: "Show usage instructions" },
        ]);
      } catch (error) {
        console.error("Failed to register bot commands:", error);
      }
    },
  })
  .catch((error) => {
    console.error("Fatal bot startup error:", error);
    process.exit(1);
  });
