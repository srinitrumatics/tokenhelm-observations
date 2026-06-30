import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";

/** Temp JSONL log helpers for the SSE tail tests (offline, no server). */

let counter = 0;

export async function makeTempLog(): Promise<string> {
  const p = path.join(os.tmpdir(), `runtime-os-tail-${process.pid}-${counter++}.jsonl`);
  await fs.writeFile(p, "");
  return p;
}

export async function appendLines(p: string, lines: string[]): Promise<void> {
  await fs.appendFile(p, lines.map((l) => `${l}\n`).join(""));
}

/** Overwrite (shrinks the file) — simulates truncation/rotation. */
export async function truncateLog(p: string, content = ""): Promise<void> {
  await fs.writeFile(p, content);
}

export async function removeLog(p: string): Promise<void> {
  await fs.rm(p, { force: true });
}
