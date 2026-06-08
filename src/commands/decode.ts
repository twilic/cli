import { decode } from "@twilic/core";
import { readInput, writeOutput } from "../io.js";

interface DecodeOptions {
  input?: string;
  output?: string;
  pretty: boolean;
}

function parseDecodeOptions(argv: string[]): DecodeOptions {
  const options: DecodeOptions = { pretty: false };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if ((arg === "-i" || arg === "--input") && argv[i + 1]) {
      options.input = argv[i + 1];
      i += 1;
    } else if ((arg === "-o" || arg === "--output") && argv[i + 1]) {
      options.output = argv[i + 1];
      i += 1;
    } else if (arg === "--pretty") {
      options.pretty = true;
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
      "Usage: twilic decode [options]",
      "",
      "Decode Twilic binary format to JSON.",
      "",
      "Options:",
      "  -i, --input  <file>  Input binary file (default: stdin)",
      "  -o, --output <file>  Output file (default: stdout)",
      "  --pretty             Pretty-print JSON output",
      "  -h, --help           Show this help message",
      "",
    ].join("\n"),
  );
}

export async function runDecode(argv: string[]): Promise<void> {
  const options = parseDecodeOptions(argv);
  const input = await readInput(options.input);
  const decoded = decode(new Uint8Array(input));
  const json = options.pretty
    ? JSON.stringify(decoded, jsonReplacer, 2)
    : JSON.stringify(decoded, jsonReplacer);

  await writeOutput(json + "\n", options.output);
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
