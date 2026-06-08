import { Command } from "commander";
import { decode } from "@twilic/core";
import { readInput, writeOutput } from "../io.js";

export function makeDecodeCommand(): Command {
  return new Command("decode")
    .description("Decode Twilic binary format to JSON.")
    .option("-i, --input <file>", "input binary file (default: stdin)")
    .option("-o, --output <file>", "output file (default: stdout)")
    .option("--pretty", "pretty-print JSON output")
    .action(
      async (options: {
        input?: string;
        output?: string;
        pretty?: boolean;
      }) => {
        const input = await readInput(options.input);
        const decoded = decode(new Uint8Array(input));
        const json = options.pretty
          ? JSON.stringify(decoded, jsonReplacer, 2)
          : JSON.stringify(decoded, jsonReplacer);
        await writeOutput(json + "\n", options.output);
      },
    );
}

function jsonReplacer(_key: string, value: unknown): unknown {
  if (typeof value === "bigint") {
    return value.toString();
  }
  if (value instanceof Uint8Array) {
    return Buffer.from(value).toString("base64");
  }
  return value;
}
