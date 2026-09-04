import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { before, test } from "node:test";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cliRoot = path.resolve(__dirname, "..");
const cliBin = path.join(cliRoot, "dist/index.js");
const fixtureJsonl = path.resolve(cliRoot, "../ai/fixtures/chat-deltas.jsonl");

before(async () => {
  // Ensure CLI is built before integration checks.
  await runNode([cliBin, "--help"]);
});

function runNode(args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, {
      cwd: cliRoot,
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
      ...options,
    });

    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString("utf8");
    });
    child.on("error", reject);
    child.on("close", (code) => {
      resolve({ code: code ?? 1, stdout, stderr });
    });
  });
}

test("twilic ai inspect summarizes a jsonl fixture", async () => {
  const result = await runNode([
    cliBin,
    "ai",
    "inspect",
    fixtureJsonl,
    "--json",
  ]);

  assert.equal(result.code, 0, result.stderr);
  const summary = JSON.parse(result.stdout);
  assert.ok(summary.eventCount >= 5);
  assert.ok(summary.countsByType["text.delta"] >= 1);
});

test("twilic ai record/convert/inspect roundtrip on .twai", async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), "twilic-cli-ai-"));
  const twaiPath = path.join(tmp, "run.twai");
  const jsonlOut = path.join(tmp, "out.jsonl");

  try {
    const record = await runNode([
      cliBin,
      "ai",
      "record",
      "--input",
      fixtureJsonl,
      "-o",
      twaiPath,
    ]);
    assert.equal(record.code, 0, record.stderr);

    const inspect = await runNode([
      cliBin,
      "ai",
      "inspect",
      twaiPath,
      "--json",
    ]);
    assert.equal(inspect.code, 0, inspect.stderr);
    const summary = JSON.parse(inspect.stdout);
    assert.ok(summary.eventCount >= 5);

    const convert = await runNode([
      cliBin,
      "ai",
      "convert",
      twaiPath,
      "--to",
      "jsonl",
      "-o",
      jsonlOut,
    ]);
    assert.equal(convert.code, 0, convert.stderr);

    const replay = await runNode([
      cliBin,
      "ai",
      "replay",
      twaiPath,
      "--json",
      "--speed",
      "1000",
    ]);
    assert.equal(replay.code, 0, replay.stderr);
    assert.match(replay.stdout, /text\.delta/);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test("twilic ai diff compares two fixtures", async () => {
  const after = path.resolve(cliRoot, "../ai/fixtures/agent-tools.jsonl");
  const result = await runNode([
    cliBin,
    "ai",
    "diff",
    fixtureJsonl,
    after,
    "--json",
  ]);

  assert.equal(result.code, 0, result.stderr);
  const diff = JSON.parse(result.stdout);
  assert.ok(diff.changed.length + diff.added.length + diff.removed.length > 0);
});
