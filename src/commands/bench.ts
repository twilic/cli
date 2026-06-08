import fs from "node:fs";
import { Command } from "commander";
import { Bench } from "tinybench";
import Table from "cli-table3";
import {
  decode as decodeMsgpack,
  encode as encodeMsgpack,
} from "@msgpack/msgpack";
import { decode as decodeCbor, encode as encodeCbor } from "cbor-x";
import {
  deserialize as deserializeBson,
  serialize as serializeBson,
} from "bson";
import { decode, encode, type TwilicValue } from "@twilic/core";

interface BenchOptions {
  timeMs: string;
  warmupMs: string;
  markdownOut?: string;
}

export function makeBenchCommand(getRuntime: () => string): Command {
  return new Command("bench")
    .description(
      "Benchmark Twilic encoding/decoding against msgpack, cbor, bson, and JSON.",
    )
    .option("--time-ms <ms>", "time per benchmark task in ms", "1000")
    .option("--warmup-ms <ms>", "warmup time in ms", "250")
    .option("--markdown-out <file>", "append results as Markdown to file")
    .action(async (options: BenchOptions) => {
      const timeMs = Number(options.timeMs);
      const warmupMs = Number(options.warmupMs);
      const runtime = getRuntime();

      const payload = makeSamplePayload();
      const payloadJson = payload as Record<string, unknown>;

      const twilicEncoded = encode(payload);
      const msgpackEncoded = encodeMsgpack(payloadJson);
      const cborEncoded = encodeCbor(payloadJson);
      const bsonEncoded = serializeBson(payloadJson);
      const jsonText = JSON.stringify(payloadJson);
      const jsonEncoded = new TextEncoder().encode(jsonText);

      const bench = new Bench({ time: timeMs, warmupTime: warmupMs });

      bench
        .add("twilic encode single-small", () => {
          encode(payload);
        })
        .add("twilic decode single-small", () => {
          decode(twilicEncoded);
        })
        .add("msgpack encode single-small", () => {
          encodeMsgpack(payloadJson);
        })
        .add("msgpack decode single-small", () => {
          decodeMsgpack(msgpackEncoded);
        })
        .add("cbor encode single-small", () => {
          encodeCbor(payloadJson);
        })
        .add("cbor decode single-small", () => {
          decodeCbor(cborEncoded);
        })
        .add("bson serialize single-small", () => {
          serializeBson(payloadJson);
        })
        .add("bson deserialize single-small", () => {
          deserializeBson(bsonEncoded);
        })
        .add("json stringify single-small", () => {
          JSON.stringify(payloadJson);
        })
        .add("json parse single-small", () => {
          JSON.parse(jsonText);
        });

      await bench.run();

      const sizeRows = [
        {
          name: "single-small",
          twilic: twilicEncoded.byteLength,
          msgpack: msgpackEncoded.byteLength,
          cbor: cborEncoded.byteLength,
          bson: bsonEncoded.byteLength,
          json: jsonEncoded.byteLength,
        },
      ];

      const reduction = (smaller: number, larger: number) =>
        larger > 0 ? `${((1 - smaller / larger) * 100).toFixed(2)}%` : "n/a";

      const sizeTable = new Table({
        head: [
          "payload",
          "twilic",
          "msgpack",
          "cbor",
          "bson",
          "json",
          "vs msgpack",
          "vs cbor",
          "vs bson",
          "vs json",
        ],
        style: { head: [], border: [] },
      });
      for (const row of sizeRows) {
        sizeTable.push([
          row.name,
          row.twilic,
          row.msgpack,
          row.cbor,
          row.bson,
          row.json,
          reduction(row.twilic, row.msgpack),
          reduction(row.twilic, row.cbor),
          reduction(row.twilic, row.bson),
          reduction(row.twilic, row.json),
        ]);
      }

      const fastestHz = bench.tasks.reduce(
        (max, t) => Math.max(max, t.result?.hz ?? 0),
        0,
      );
      const sortedTasks = [...bench.tasks].sort(
        (a, b) => (b.result?.hz ?? 0) - (a.result?.hz ?? 0),
      );

      const resultTable = new Table({
        head: ["task", "ops/s", "ns/op", "relative", "rme"],
        style: { head: [], border: [] },
      });
      for (const task of sortedTasks) {
        const hz = task.result?.hz ?? 0;
        const rme = task.result?.rme;
        resultTable.push([
          task.name,
          formatOps(hz),
          formatNsPerOp(hz),
          formatRelative(hz, fastestHz),
          typeof rme === "number" ? formatPercent(rme) : "n/a",
        ]);
      }

      console.log("Twilic CLI benchmark");
      console.log(`runtime: ${runtime}`);
      console.log(`time per task: ${timeMs} ms`);
      console.log(`warmup per task: ${warmupMs} ms`);
      console.log("");
      console.log("encoded size comparison");
      console.log(sizeTable.toString());
      console.log("");
      console.log("results");
      console.log(resultTable.toString());

      if (options.markdownOut) {
        const md = buildMarkdownReport({
          timeMs,
          warmupMs,
          runtime,
          sizeRows,
          sortedTasks,
          fastestHz,
        });
        fs.appendFileSync(options.markdownOut, `${md}\n\n`);
      }
    });
}

function makeSamplePayload(): TwilicValue {
  return {
    id: 1234,
    userId: 987654,
    name: "alice",
    active: true,
    score: 98.5,
    tags: ["edge", "premium", "ap-northeast-1"],
    profile: {
      country: "JP",
      locale: "ja-JP",
      timeZone: "Asia/Tokyo",
    },
  };
}

function formatOps(ops: number): string {
  return Math.round(ops).toLocaleString();
}

function formatNsPerOp(ops: number): string {
  if (ops <= 0) return "n/a";
  return Math.round(1e9 / ops).toLocaleString();
}

function formatPercent(value: number): string {
  return `${value.toFixed(2)}%`;
}

function formatRelative(hz: number, fastestHz: number): string {
  if (hz <= 0 || fastestHz <= 0) return "n/a";
  return `${(hz / fastestHz).toFixed(2)}x`;
}

function escapeMarkdownCell(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

function buildMarkdownReport(params: {
  timeMs: number;
  warmupMs: number;
  runtime: string;
  sizeRows: {
    name: string;
    twilic: number;
    msgpack: number;
    cbor: number;
    bson: number;
    json: number;
  }[];
  sortedTasks: { name: string; result?: { hz?: number; rme?: number } }[];
  fastestHz: number;
}): string {
  const { timeMs, warmupMs, runtime, sizeRows, sortedTasks, fastestHz } =
    params;

  const lines = [
    "## Twilic CLI benchmark",
    "",
    `- **Runtime:** ${runtime}`,
    `- **Time per task:** ${timeMs} ms`,
    `- **Warmup per task:** ${warmupMs} ms`,
    "",
    "### Encoded size comparison",
    "",
    "| payload | twilic | msgpack | cbor | bson | json | vs msgpack | vs cbor | vs bson | vs json |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
  ];

  for (const row of sizeRows) {
    const reduction = (smaller: number, larger: number) =>
      larger > 0 ? `${((1 - smaller / larger) * 100).toFixed(2)}%` : "n/a";
    lines.push(
      `| ${escapeMarkdownCell(row.name)} | ${row.twilic} | ${row.msgpack} | ${row.cbor} | ${row.bson} | ${row.json} | ${reduction(row.twilic, row.msgpack)} | ${reduction(row.twilic, row.cbor)} | ${reduction(row.twilic, row.bson)} | ${reduction(row.twilic, row.json)} |`,
    );
  }

  lines.push(
    "",
    "### Throughput (sorted by ops/s)",
    "",
    "| task | ops/s | ns/op | relative | rme |",
    "| --- | ---: | ---: | ---: | ---: |",
  );

  for (const task of sortedTasks) {
    const hz = task.result?.hz ?? 0;
    const rme = task.result?.rme;
    lines.push(
      `| ${escapeMarkdownCell(task.name)} | ${formatOps(hz)} | ${formatNsPerOp(hz)} | ${formatRelative(hz, fastestHz)} | ${typeof rme === "number" ? formatPercent(rme) : "n/a"} |`,
    );
  }

  return lines.join("\n");
}
