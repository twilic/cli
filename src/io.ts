import fs from "node:fs";
import { Readable } from "node:stream";

export async function readInput(filePath?: string): Promise<Buffer> {
  if (filePath) {
    return fs.promises.readFile(filePath);
  }
  return readStdin();
}

function readStdin(): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const stream = process.stdin as Readable;
    stream.on("data", (chunk: Buffer) => chunks.push(chunk));
    stream.on("end", () => resolve(Buffer.concat(chunks)));
    stream.on("error", reject);
  });
}

export async function writeOutput(
  data: Buffer | Uint8Array | string,
  filePath?: string,
): Promise<void> {
  const buf =
    typeof data === "string"
      ? Buffer.from(data, "utf8")
      : Buffer.from(data instanceof Uint8Array ? data : data);

  if (filePath) {
    await fs.promises.writeFile(filePath, buf);
    return;
  }

  await new Promise<void>((resolve, reject) => {
    process.stdout.write(buf, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}
