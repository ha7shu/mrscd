import { Composer } from "grammy";
import { extractCommandInput, replyEncodedMorse } from "./utils";

const composer = new Composer();

composer.command("morse", async (ctx) => {
  const input = extractCommandInput(ctx);
  if (!input) {
    await ctx.reply("Usage: /morse <text>\nOr reply to a message with /morse.");
    return;
  }

  await replyEncodedMorse(ctx, input);
});

export default composer;
