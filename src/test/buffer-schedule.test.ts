import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Isaac 2026-12-29: Eplicant LinkedIn via Buffer every 40 minutes (was 30).
// A plain */40 cron would fire :00/:40 then :00 next hour (20-min gap) and
// collide with the hourly :00 D1 fetch, so the schedule alternates
// :12/:52 in even UTC hours with :32 in odd UTC hours (moved off
// :02 on 2026-12-30: it collided with fetch slice 0 saturating D1).
const EVEN = "12,52 0,2,4,6,8,10,12,14,16,18,20,22 * * *";
const ODD = "32 1,3,5,7,9,11,13,15,17,19,21,23 * * *";

function read(path: string) {
  return readFileSync(`${process.cwd()}/${path}`, "utf8");
}

describe("Eplicant Buffer LinkedIn schedule", () => {
  it("uses the 40-minute alternating crons everywhere", () => {
    for (const path of ["worker/wrangler.toml", "worker/src/index.js", "worker/README.md"]) {
      const text = read(path);
      expect(text, path).toContain(EVEN);
      expect(text, path).toContain(ODD);
      expect(text, path).not.toContain("2,32 * * * *");
    }
  });

  it("fires exactly every 40 minutes and never on the hour", () => {
    const slots: number[] = [];
    for (let hour = 0; hour < 48; hour++) {
      const minutes = hour % 2 === 0 ? [12, 52] : [32];
      for (const minute of minutes) slots.push(hour * 60 + minute);
    }
    expect(slots).toHaveLength(72); // 36/day
    for (let i = 1; i < slots.length; i++) {
      expect(slots[i] - slots[i - 1]).toBe(40);
    }
    expect(slots.every((s) => s % 60 !== 0)).toBe(true);
  });
});
