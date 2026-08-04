import fs from "node:fs/promises";
import path from "node:path";
import type { TwilicAiModule } from "./import.js";

type AISession = Awaited<ReturnType<TwilicAiModule["readSession"]>>;

export async function loadSessionFile(
  filePath: string,
  ai: TwilicAiModule,
): Promise<AISession> {
  const ext = path.extname(filePath).toLowerCase();

  if (ext === ".twai") {
    return ai.readSession(filePath);
  }

  const text = await fs.readFile(filePath, "utf8");

  if (ext === ".jsonl") {
    const events = ai.parseJsonlEvents(text);
    const sessionId = events[0]?.sessionId ?? path.basename(filePath, ext);
    return ai.sessionFromEvents(events, { sessionId });
  }

  if (ext === ".json") {
    const parsed = JSON.parse(text) as AISession;
    if (!parsed.meta || !Array.isArray(parsed.events)) {
      throw new Error(`Invalid session JSON: ${filePath}`);
    }
    return parsed;
  }

  throw new Error(
    `Unsupported session file extension: ${ext} (expected .twai, .jsonl, or .json)`,
  );
}
