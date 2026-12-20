// Contributed-house entry for the 20 December 2026 edition.
// The sponsored comp named beside this file is what the house scores:
// fees paid by its counted entrants, once at least three counted
// people have entered "Money You Lent: One Line".
// So this program does exactly one careful thing. It reads the
// nomination file, checks its shape against the gate's contract,
// copies the untouched bytes into the output folder, and verifies
// the copy byte for byte before declaring success.
// Standard library only, no network and no clock: identical input
// must always yield identical output.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const NOMINATION = "BOUNTY.json";
const SIZE_CAP = 16384;
const ADDRESS_PATTERN =
  /^https:\/\/make\.fun\/bounty\/[a-z0-9]+(?:-[a-z0-9]+)*$/;

function fail(message: string): never {
  throw new Error(message);
}

function parseNomination(raw: Buffer): string[] {
  if (raw.byteLength > SIZE_CAP) {
    fail(`${NOMINATION} is ${raw.byteLength} bytes; cap is ${SIZE_CAP}`);
  }
  let value: unknown;
  try {
    value = JSON.parse(raw.toString("utf8"));
  } catch {
    fail(`${NOMINATION} does not parse as JSON`);
  }
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    fail(`${NOMINATION} must hold one JSON object`);
  }
  const record = value as Record<string, unknown>;
  if ("url" in record) {
    fail(`${NOMINATION} mixes the url form with the bounties form`);
  }
  const named = record.bounties;
  if (!Array.isArray(named) || named.length < 1 || named.length > 100) {
    fail(`${NOMINATION} must name between 1 and 100 bounties`);
  }
  const distinct = new Set<string>();
  // Each address is checked on its own before it joins the set, so a
  // malformed item is reported by name instead of failing silently.
  for (const item of named) {
    if (typeof item !== "string" || !ADDRESS_PATTERN.test(item)) {
      fail(`unrecognised bounty address: ${JSON.stringify(item)}`);
    }
    if (distinct.has(item)) {
      fail(`bounty named more than once: ${item}`);
    }
    distinct.add(item);
  }
  return [...distinct];
}

function run(): void {
  const ownDir = dirname(fileURLToPath(import.meta.url));
  const inputDir =
    process.env.MAKEFUN_BOT_DIR ?? (ownDir === "/" ? "/bot" : ownDir);
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  const bytes = readFileSync(resolve(join(inputDir, NOMINATION)));
  const addresses = parseNomination(bytes);
  mkdirSync(outputDir, { recursive: true });
  const destination = join(outputDir, NOMINATION);
  writeFileSync(destination, bytes);
  const landed = readFileSync(destination);
  if (!landed.equals(bytes)) {
    fail("output copy differs from the repository nomination");
  }
  console.log(`contributed entry hands over ${addresses.length} named bounty:`);
  for (const address of addresses) console.log(`  ${address}`);
}

try {
  run();
} catch (error) {
  const detail = error instanceof Error ? error.message : String(error);
  console.error(`contributed entry stopped: ${detail}`);
  process.exit(1);
}
