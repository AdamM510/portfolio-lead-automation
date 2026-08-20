import { appendFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import type { EnrichedLead } from "./types.js";

/**
 * Appends a lead to a newline-delimited JSON file — the simplest possible
 * durable log, and a reasonable stand-in for "a spreadsheet" in a demo that
 * shouldn't depend on Google Sheets credentials. One JSON object per line
 * keeps it diff-friendly and trivial to parse back (`readFileSync(...).split("\n").map(JSON.parse)`).
 */
export async function appendLead(lead: EnrichedLead, filePath: string): Promise<void> {
  const absolute = resolve(filePath);
  await mkdir(dirname(absolute), { recursive: true });
  await appendFile(absolute, JSON.stringify(lead) + "\n", "utf8");
}
