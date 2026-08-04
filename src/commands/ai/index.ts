import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { Command } from "commander";
import Table from "cli-table3";
import { readInput, writeOutput } from "../../io.js";
import { loadTwilicAi } from "./import.js";
import { loadSessionFile } from "./load.js";

function jsonReplacer(_key: string, value: unknown): unknown {
  if (typeof value === "bigint") {
    return value.toString();
  }
  if (value instanceof Uint8Array) {
    return Buffer.from(value).toString("base64");
  }
  return value;
}

function printInspectTable(summary: {
  sessionId: string;
  durationMs: number;
  eventCount: number;
  countsByType: Record<string, number>;
  models: string[];
  providers: string[];
  tools: string[];
  textBytes: number;
  reasoningBytes: number;
  firstTimestamp: number;
  lastTimestamp: number;
}): void {
  const table = new Table({
    head: ["field", "value"],
    style: { head: [], border: [] },
  });

  table.push(["sessionId", summary.sessionId]);
  table.push(["eventCount", String(summary.eventCount)]);
  table.push(["durationMs", String(summary.durationMs)]);
  table.push(["textBytes", String(summary.textBytes)]);
  table.push(["reasoningBytes", String(summary.reasoningBytes)]);
  table.push(["models", summary.models.join(", ") || "—"]);
  table.push(["providers", summary.providers.join(", ") || "—"]);
  table.push(["tools", summary.tools.join(", ") || "—"]);

  console.log(table.toString());

  const counts = new Table({
    head: ["event type", "count"],
    style: { head: [], border: [] },
  });
  for (const [type, count] of Object.entries(summary.countsByType).sort(
    ([a], [b]) => a.localeCompare(b),
  )) {
    counts.push([type, String(count)]);
  }
  console.log("\nEvent counts:\n" + counts.toString());
}

function printDiffSummary(
  diff: {
    added: unknown[];
    removed: unknown[];
    changed: Array<{ sequence: number; fields: string[] }>;
    typeCounts: {
      before: Record<string, number>;
      after: Record<string, number>;
    };
  },
  json: boolean,
): void {
  if (json) {
    console.log(JSON.stringify(diff, jsonReplacer, 2));
    return;
  }

  const table = new Table({
    head: ["change", "count"],
    style: { head: [], border: [] },
  });
  table.push(["added", String(diff.added.length)]);
  table.push(["removed", String(diff.removed.length)]);
  table.push(["changed", String(diff.changed.length)]);
  console.log(table.toString());

  if (diff.changed.length > 0) {
    const changes = new Table({
      head: ["sequence", "fields"],
      style: { head: [], border: [] },
    });
    for (const item of diff.changed) {
      changes.push([String(item.sequence), item.fields.join(", ")]);
    }
    console.log("\nChanged events:\n" + changes.toString());
  }
}

export function makeAiCommand(): Command {
  const ai = new Command("ai").description(
    "Inspect, replay, convert, and record Twilic AI sessions.",
  );

  ai.hook("preAction", async () => {
    const mod = await loadTwilicAi();
    await mod.ensureTwilicInit();
  });

  ai
    .command("inspect")
    .description("Print a summary of an AI session file.")
    .argument("<file>", "session file (.twai, .jsonl, or .json)")
    .option("--json", "output summary as JSON")
    .action(async (file: string, options: { json?: boolean }) => {
      const mod = await loadTwilicAi();
      const session = await loadSessionFile(file, mod);
      const summary = mod.inspectSession(session);

      if (options.json) {
        console.log(JSON.stringify(summary, jsonReplacer, 2));
        return;
      }

      printInspectTable(summary);
    });

  ai
    .command("replay")
    .description("Print session events in order.")
    .argument("<file>", "session file (.twai, .jsonl, or .json)")
    .option("--json", "output each event as JSON")
    .option(
      "--speed <multiplier>",
      "replay with timing delays (1 = realtime)",
      parseFloat,
    )
    .action(
      async (
        file: string,
        options: { json?: boolean; speed?: number },
      ) => {
        const mod = await loadTwilicAi();
        const session = await loadSessionFile(file, mod);
        const player = mod.createAIPlayer(session);

        if (options.speed !== undefined && options.speed > 0) {
          await player.replay({
            speed: options.speed,
            onEvent: (event) => {
              if (options.json) {
                console.log(JSON.stringify(event, jsonReplacer));
                return;
              }
              console.log(
                `[${event.sequence}] ${event.type}: ${mod.summarizeEvent(event)}`,
              );
            },
          });
          return;
        }

        for await (const event of player) {
          if (options.json) {
            console.log(JSON.stringify(event, jsonReplacer));
            continue;
          }
          console.log(
            `[${event.sequence}] ${event.type}: ${mod.summarizeEvent(event)}`,
          );
        }
      },
    );

  ai
    .command("diff")
    .description("Compare two AI session files.")
    .argument("<before>", "baseline session file")
    .argument("<after>", "comparison session file")
    .option("--json", "output diff as JSON")
    .action(
      async (
        before: string,
        after: string,
        options: { json?: boolean },
      ) => {
        const mod = await loadTwilicAi();
        const left = await loadSessionFile(before, mod);
        const right = await loadSessionFile(after, mod);
        const diff = mod.diffSessions(left, right);
        printDiffSummary(diff, Boolean(options.json));
      },
    );

  ai
    .command("convert")
    .description("Convert a session file to JSON or JSONL.")
    .argument("<file>", "session file (.twai, .jsonl, or .json)")
    .requiredOption("--to <format>", "output format: json or jsonl")
    .option("-o, --output <file>", "output file (default: stdout)")
    .action(
      async (
        file: string,
        options: { to: string; output?: string },
      ) => {
        const format = options.to.toLowerCase();
        if (format !== "json" && format !== "jsonl") {
          throw new Error(`Unsupported output format: ${options.to}`);
        }

        const mod = await loadTwilicAi();
        const session = await loadSessionFile(file, mod);
        const text = mod.convertSession(session, {
          to: format as "json" | "jsonl",
        });
        await writeOutput(text + (format === "jsonl" ? "\n" : ""), options.output);
      },
    );

  ai
    .command("record")
    .description("Write a .twai session from JSONL events.")
    .option("-i, --input <file>", "input JSONL file (default: stdin)")
    .option("-o, --output <file>", "output .twai file", "run.twai")
    .option("--session-id <id>", "session id (default: from events or random)")
    .action(
      async (options: {
        input?: string;
        output?: string;
        sessionId?: string;
      }) => {
        const mod = await loadTwilicAi();
        const text = (await readInput(options.input)).toString("utf8");
        const events = mod.parseJsonlEvents(text);
        if (events.length === 0) {
          throw new Error("No events found in input");
        }

        const sessionId =
          options.sessionId ?? events[0]?.sessionId ?? randomUUID();
        const session = mod.sessionFromEvents(events, { sessionId });
        await mod.writeSession(options.output ?? "run.twai", session);
        console.error(
          `Wrote ${session.events.length} events to ${options.output ?? "run.twai"}`,
        );
      },
    );

  ai
    .command("benchmark")
    .description("Compare encoding sizes for JSONL fixtures in a directory.")
    .argument(
      "[fixtures-dir]",
      "directory containing .jsonl fixtures",
      ".",
    )
    .action(async (fixturesDir: string) => {
      const mod = await loadTwilicAi();
      const entries = await fs.readdir(fixturesDir, { withFileTypes: true });
      const files = entries
        .filter((entry) => entry.isFile() && entry.name.endsWith(".jsonl"))
        .map((entry) => path.join(fixturesDir, entry.name))
        .sort();

      if (files.length === 0) {
        throw new Error(`No .jsonl fixtures found in ${fixturesDir}`);
      }

      const table = new Table({
        head: ["fixture", "events", "json", "twai", "twai vs json"],
        style: { head: [], border: [] },
      });

      for (const file of files) {
        const session = await loadSessionFile(file, mod);
        const jsonBytes = new TextEncoder().encode(
          JSON.stringify({ meta: session.meta, events: session.events }),
        ).byteLength;
        const twaiBytes = mod.encodeTwai(session).byteLength;
        const savings =
          jsonBytes > 0
            ? `${((1 - twaiBytes / jsonBytes) * 100).toFixed(1)}%`
            : "—";

        table.push([
          path.basename(file),
          String(session.events.length),
          String(jsonBytes),
          String(twaiBytes),
          savings,
        ]);
      }

      console.log(table.toString());
      console.error(
        "\nFor full throughput benchmarks, run `pnpm bench` in the @twilic/ai repository.",
      );
    });

  return ai;
}
