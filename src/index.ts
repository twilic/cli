#!/usr/bin/env node
import { init } from "@twilic/core";
import { Command } from "commander";

import { makeAiCommand } from "./commands/ai/index.js";
import { makeBenchCommand } from "./commands/bench.js";
import { makeDecodeCommand } from "./commands/decode.js";
import { makeEncodeCommand } from "./commands/encode.js";

const program = new Command();
let runtime = "";

program
  .name("twilic")
  .description(
    "CLI tool for encoding, decoding, and benchmarking Twilic binary data."
  )
  .option("--backend <backend>", "backend to use (napi or wasm)", "napi");

program.hook("preAction", async () => {
  const { backend } = program.opts() as { backend: "napi" | "wasm" };
  runtime = await init({ prefer: backend });
});

program.addCommand(makeEncodeCommand());
program.addCommand(makeDecodeCommand());
program.addCommand(makeBenchCommand(() => runtime));
program.addCommand(makeAiCommand());

await program.parseAsync();
