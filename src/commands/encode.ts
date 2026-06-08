import { encode } from "@twilic/core";
import { readInput, writeOutput } from "../io.js";

interface EncodeOptions {
  input?: string;
  output?: string;
  hex: boolean;
}

function parseEncodeOptions(argv: string[]): EncodeOptions {
  const options: EncodeOptions = { hex: false };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if ((arg === "-i" || arg === "--input") && argv[i + 1]) {
      options.input = argv[i + 1];
      i += 1;
    } else if ((arg === "-o" || arg === "--output") && argv[i + 1]) {
      options.output = argv[i + 1];
      i += 1;
    } else if (arg === "--hex") {
      options.hex = true;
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
      "Usage: twilic encode [options]",
      "",
      "Encode JSON to Twilic binary format.",
      "",
      "Options:",
      "  -i, --input  <file>  Input JSON file (default: stdin)",
      "  -o, --output <file>  Output file (default: stdout)",
      "  --hex                Output as hex string instead of raw binary",
      "  -h, --help           Show this help message",
      "",
    ].join("\n"),
  );
}

export async function runEncode(argv: string[]): Promise<void> {
  const options = parseEncodeOptions(argv);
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
}
