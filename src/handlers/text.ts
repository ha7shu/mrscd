import { Composer } from "grammy";
import { extractCommandInput, replyDecodedText } from "./utils";

const composer = new Composer();

composer.command("text", async (ctx) => {
  const input = extractCommandInput(ctx);
  if (!input) {
    await ctx.reply("Usage: /text <morse code>\nOr reply to a message with /text.");
    return;
  }

  await replyDecodedText(ctx, input);
});

export default composer;
