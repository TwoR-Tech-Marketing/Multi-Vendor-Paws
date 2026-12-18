import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../../..");
const OLD_NAME = /pawlio|باوليو/i;
const TEXT_FILE = /\.(ts|tsx|css|json|md|mdc|svg|html|txt|js|mjs)$/;

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

function filesWithOldName(files: string[]): string[] {
  const self = path.resolve(__filename);
  return files.filter((file) => {
    const rel = path.relative(ROOT, file);
    if (OLD_NAME.test(rel)) return true;
    if (path.resolve(file) === self || !TEXT_FILE.test(file)) return false;
    return OLD_NAME.test(readFileSync(file, "utf8"));
  });
}

describe("brand name guard", () => {
  it("detects the old name in any case and in Arabic", () => {
    expect(OLD_NAME.test("PAWLIO")).toBe(true);
    expect(OLD_NAME.test("انضم إلى باوليو")).toBe(true);
    expect(OLD_NAME.test("Tender Paws Partner")).toBe(false);
  });

  it("finds no old brand name in src or public file names or contents", () => {
    const files = [...walk(path.join(ROOT, "src")), ...walk(path.join(ROOT, "public"))];
    expect(filesWithOldName(files)).toEqual([]);
  });

  it("finds no old brand name in the repo docs and rules", () => {
    const docs = ["PRODUCT.md", "AGENTS.md"].map((name) => path.join(ROOT, name));
    const rulesDir = path.join(ROOT, ".cursor", "rules");
    const rules = statSync(rulesDir).isDirectory() ? walk(rulesDir) : [];
    expect(filesWithOldName([...docs, ...rules])).toEqual([]);
  });
});
