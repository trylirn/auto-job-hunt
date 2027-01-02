import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  EMPTY_STATE, addBoardToTracker, boardPath, decodeBoard, encodeBoard, freshnessLabel,
  hideCompany, hideJob, hiddenCount, isHidden, setNotes, setStage, setTrackedStage,
  unhideAll, unhideCompanyKey, unhideJob, unhideJobKey,
} from "@/lib/localJobs";
import type { Job } from "@/types/job";

const job = {
  id: "1", slug: "engineer-acme", title: "Engineer", company: "Acme Inc",
  location: "Remote — worldwide", salary: "$100k–$120k", description: null, clean_description: null,
} as unknown as Job;

describe("local jobs (D1-safe: localStorage only)", () => {
  it("hides a job and a whole company, and undoes", () => {
    let s = hideJob(EMPTY_STATE, job);
    expect(isHidden(job, s)).toBe(true);
    s = unhideJob(s, job);
    expect(isHidden(job, s)).toBe(false);
    s = hideCompany(s, job);
    expect(isHidden({ ...job, slug: "other-acme" }, s)).toBe(true);
    expect(isHidden({ ...job, company: "Other Co" }, s)).toBe(false);
  });

  it("stores hidden snapshots for Tracker and unhides by key/company/all", () => {
    let s = hideCompany(hideJob(EMPTY_STATE, job), { ...job, slug: "pm-acme", company: "Beta Co" });
    expect(hiddenCount(s)).toBe(2);
    expect(s.hiddenJobDetails["engineer-acme"]).toMatchObject({ title: "Engineer", company: "Acme Inc" });
    expect(s.hiddenCompanyNames["beta co"]).toBe("Beta Co");
    s = unhideJobKey(s, "engineer-acme");
    expect(s.hiddenJobs).toEqual([]);
    expect(s.hiddenJobDetails["engineer-acme"]).toBeUndefined();
    expect(isHidden({ ...job, company: "Beta Co" }, s)).toBe(true); // company hide untouched
    s = unhideCompanyKey(s, "beta co");
    expect(hiddenCount(s)).toBe(0);
    s = unhideAll(hideJob(EMPTY_STATE, job));
    expect(hiddenCount(s)).toBe(0);
    expect(s.hiddenJobDetails).toEqual({});
  });

  it("tracks stages and notes, preserving notes across stage changes", () => {
    let s = setStage(EMPTY_STATE, job, "Saved");
    expect(s.tracked["engineer-acme"].salary).toBe("$100k–$120k");
    s = setNotes(s, "engineer-acme", "Follow up Friday");
    s = setStage(s, job, "Applied");
    expect(s.tracked["engineer-acme"].stage).toBe("Applied");
    expect(s.tracked["engineer-acme"].notes).toBe("Follow up Friday");
    s = setTrackedStage(s, "engineer-acme", "Interviewing");
    expect(s.tracked["engineer-acme"].stage).toBe("Interviewing");
    s = setStage(s, job, null);
    expect(s.tracked["engineer-acme"]).toBeUndefined();
  });

  it("freshness label only claims recent verification", () => {
    const now = Date.parse("2027-01-02T12:00:00Z");
    expect(freshnessLabel("2027-01-02T01:00:00Z", now)).toBe("Verified live today");
    expect(freshnessLabel("2027-01-01T01:00:00Z", now)).toBe("Verified live yesterday");
    expect(freshnessLabel("2026-12-30T01:00:00Z", now)).toBe("Verified live 3d ago");
    expect(freshnessLabel("2026-12-01T01:00:00Z", now)).toBeNull();
    expect(freshnessLabel(null, now)).toBeNull();
    expect(freshnessLabel("not-a-date", now)).toBeNull();
  });

  it("boards round-trip through the share link with no database", () => {
    const board = {
      name: "Shortlist ✓",
      items: [{ slug: "engineer-acme", title: "Engineer", company: "Acme Inc", location: "Remote", salary: "$100k" }],
    };
    expect(boardPath(board)).toMatch(/^\/board\?b=/);
    expect(decodeBoard(encodeBoard(board))).toEqual(board);
    expect(decodeBoard("garbage!!")).toBeNull();
    expect(decodeBoard(null)).toBeNull();
    const s = addBoardToTracker(EMPTY_STATE, board.items);
    expect(s.tracked["engineer-acme"].stage).toBe("Saved");
    // adding again does not overwrite an advanced stage
    const s2 = addBoardToTracker(setTrackedStage(s, "engineer-acme", "Offer"), board.items);
    expect(s2.tracked["engineer-acme"].stage).toBe("Offer");
  });

  it("hide Undo toast is dark with light text in both themes (Isaac 2027-01-02)", () => {
    // bg-ink flips near-white in dark mode, which made white toast text unreadable.
    const actions = readFileSync("src/components/JobActions.tsx", "utf8");
    expect(actions).toContain("bg-slate-900");
    expect(actions).not.toContain("bg-ink");
    expect(actions).toContain("text-orange-300"); // Undo visible on dark
  });
});
