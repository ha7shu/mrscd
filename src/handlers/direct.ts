import { Composer } from "grammy";
import { looksLikeMorse } from "../converter";
import { replyDecodedText, replyEncodedMorse } from "./utils";

const composer = new Composer();

composer.chatType("private").on("message:text", async (ctx) => {
  const text = ctx.message.text.trim();
  if (!text || text.startsWith("/")) {
    return;
  }

  if (looksLikeMorse(text)) {
    await replyDecodedText(ctx, text);
  } else {
    await replyEncodedMorse(ctx, text);
  }
});

export default composer;
