import fs from "node:fs";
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

type BackendKind = "napi" | "wasm";

interface BenchOptions {
  backend: BackendKind;
  timeMs: number;
  warmupMs: number;
  markdownOut: string | null;
}

function parseBenchOptions(argv: string[]): BenchOptions {
  const options: BenchOptions = {
    backend: "napi",
    timeMs: 1000,
    warmupMs: 250,
    markdownOut: null,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--backend" && argv[i + 1]) {
      const backend = argv[i + 1];
      if (backend === "napi" || backend === "wasm") {
        options.backend = backend;
      }
      i += 1;
    } else if (arg === "--time-ms" && argv[i + 1]) {
      const parsed = Number(argv[i + 1]);
      if (Number.isFinite(parsed) && parsed > 0) {
        options.timeMs = parsed;
      }
      i += 1;
    } else if (arg === "--warmup-ms" && argv[i + 1]) {
      const parsed = Number(argv[i + 1]);
      if (Number.isFinite(parsed) && parsed >= 0) {
        options.warmupMs = parsed;
      }
      i += 1;
    } else if (arg === "--markdown-out" && argv[i + 1]) {
      options.markdownOut = argv[i + 1];
      i += 1;
    } else if (arg === "--help" || arg === "-h") {
      printHelp();
      process.exit(0);
    }
  }

  return options;
}

function printHelp(): void {
  process.stderr.write(
    [
      "Usage: twilic bench [options]",
      "",
      "Benchmark Twilic encoding/decoding against msgpack, cbor, bson, and JSON.",
      "",
      "Options:",
      "  --backend <napi|wasm>  Backend to use (default: napi)",
      "  --time-ms <ms>         Time per benchmark task in ms (default: 1000)",
      "  --warmup-ms <ms>       Warmup time in ms (default: 250)",
      "  --markdown-out <file>  Append results as Markdown to file",
      "  -h, --help             Show this help message",
      "",
    ].join("\n"),
  );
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
  options: BenchOptions;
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
  const { options, runtime, sizeRows, sortedTasks, fastestHz } = params;

  const lines = [
    "## Twilic CLI benchmark",
    "",
    `- **Runtime:** ${runtime}`,
    `- **Backend preference:** ${options.backend}`,
    `- **Time per task:** ${options.timeMs} ms`,
    `- **Warmup per task:** ${options.warmupMs} ms`,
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

export async function runBench(argv: string[], runtime: string): Promise<void> {
  const options = parseBenchOptions(argv);
  const payload = makeSamplePayload();
  const payloadJson = payload as Record<string, unknown>;

  const twilicEncoded = encode(payload);
  const msgpackEncoded = encodeMsgpack(payloadJson);
  const cborEncoded = encodeCbor(payloadJson);
  const bsonEncoded = serializeBson(payloadJson);
  const jsonText = JSON.stringify(payloadJson);
  const jsonEncoded = new TextEncoder().encode(jsonText);

  const bench = new Bench({
    time: options.timeMs,
    warmupTime: options.warmupMs,
  });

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
  console.log(`backend preference: ${options.backend}`);
  console.log(`time per task: ${options.timeMs} ms`);
  console.log(`warmup per task: ${options.warmupMs} ms`);
  console.log("");
  console.log("encoded size comparison");
  console.log(sizeTable.toString());
  console.log("");
  console.log("results");
  console.log(resultTable.toString());

  if (options.markdownOut) {
    const md = buildMarkdownReport({
      options,
      runtime,
      sizeRows,
      sortedTasks,
      fastestHz,
    });
    fs.appendFileSync(options.markdownOut, `${md}\n\n`);
  }
}
