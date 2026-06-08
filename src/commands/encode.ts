import { Command } from "commander";
import { encode } from "@twilic/core";
import { readInput, writeOutput } from "../io.js";

export function makeEncodeCommand(): Command {
  return new Command("encode")
    .description("Encode JSON to Twilic binary format.")
    .option("-i, --input <file>", "input JSON file (default: stdin)")
    .option("-o, --output <file>", "output file (default: stdout)")
    .option("--hex", "output as hex string instead of raw binary")
    .action(
      async (options: { input?: string; output?: string; hex?: boolean }) => {
        const input = await readInput(options.input);
        const json = JSON.parse(input.toString("utf8")) as unknown;
        const encoded = encode(json as Parameters<typeof encode>[0]);
        if (options.hex) {
          await writeOutput(
            Buffer.from(encoded).toString("hex") + "\n",
            options.output,
          );
        } else {
          await writeOutput(encoded, options.output);
        }
      },
    );
}
