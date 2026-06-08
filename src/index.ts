#!/usr/bin/env node
import { init } from "@twilic/core";
import { runEncode } from "./commands/encode.js";
import { runDecode } from "./commands/decode.js";
import { runBench } from "./commands/bench.js";

const [, , command, ...rest] = process.argv;

function printHelp(): void {
  process.stderr.write(
    [
      "Usage: twilic <command> [options]",
      "",
      "Commands:",
      "  encode   Encode JSON to Twilic binary format",
      "  decode   Decode Twilic binary format to JSON",
      "  bench    Benchmark Twilic against msgpack, cbor, bson, and JSON",
      "",
      "Run 'twilic <command> --help' for command-specific options.",
      "",
    ].join("\n"),
  );
}

async function main(): Promise<void> {
  if (!command || command === "--help" || command === "-h") {
    printHelp();
    process.exit(command ? 0 : 1);
  }

  let backendArg: "napi" | "wasm" = "napi";
  for (let i = 0; i < rest.length; i += 1) {
    if (rest[i] === "--backend" && rest[i + 1]) {
      const v = rest[i + 1];
      if (v === "wasm") backendArg = "wasm";
      break;
    }
  }

  const runtime = await init({ prefer: backendArg });

  switch (command) {
    case "encode":
      await runEncode(rest);
      break;
    case "decode":
      await runDecode(rest);
      break;
    case "bench":
      await runBench(rest, runtime);
      break;
    default:
      process.stderr.write(`Unknown command: ${command}\n\n`);
      printHelp();
      process.exit(1);
  }
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  process.stderr.write(`Error: ${message}\n`);
  process.exit(1);
});
