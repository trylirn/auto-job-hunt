import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS shared module
import { sanitizeHtml, formatPlainDescription } from "../../functions/_shared/html.js";
// @ts-expect-error plain JS shared module
import { gateJob } from "../../functions/_shared/membership.js";

const GRAFANA = `Grafana Labs is looking for a Majors Account Director.

What You'll Be Doing:

•

Identify new opportunities to expand Grafana usage within 3-5 top accounts.

•

Develop and maintain strong relationships at Executive level

• Meet and exceed individual quarterly and annual sales goals`;

describe("job description formatting", () => {
  it("merges lone bullets into list items (Grafana sample)", () => {
    const html = sanitizeHtml(GRAFANA);
    expect(html).toContain("<h3>What You&#39;ll Be Doing</h3>");
    expect(html).toContain("<ul><li>Identify new opportunities");
    expect(html).toContain("<li>Develop and maintain");
    expect(html).toContain("<li>Meet and exceed");
    expect(html).not.toMatch(/<p>\s*•\s*<\/p>/);
    expect(html).not.toContain("•");
  });
  it("structures markdown headings, bold, numbered lists, links", () => {
    const html = formatPlainDescription("## About\n\n**Great** role.\n\n1. First\n2. Second\n\n[Apply](https://x.co/a)");
    expect(html).toContain("<h2>About</h2>");
    expect(html).toContain("<strong>Great</strong>");
    expect(html).toContain("<ol><li>First</li><li>Second</li></ol>");
    expect(html).toContain('href="https://x.co/a"');
  });
  it("normalises HTML lone-bullet and bullet paragraphs into one list", () => {
    const html = sanitizeHtml("<p>Intro</p><p>•</p><p>One</p><p>• Two</p><ul><li><p>Three</p></li></ul>");
    expect(html).toContain("<li>One</li><li>Two</li>");
    expect(html).toContain("<li>Three</li>");
    expect(html).not.toMatch(/<p>\s*•\s*<\/p>/);
  });
  it("sanitises scripts, handlers and javascript links", () => {
    const html = sanitizeHtml('<p onclick="x()">Hi<script>alert(1)</script> <a href="javascript:alert(1)">bad</a></p>');
    expect(html).not.toContain("script");
    expect(html).not.toContain("onclick");
    expect(html).not.toContain("javascript:");
  });
  it("keeps links in the full description for everyone; stripLinks render option still strips", () => {
    const html = sanitizeHtml("Apply at https://x.co/a or [here](https://x.co/b)", { stripLinks: true });
    expect(html).not.toContain("x.co");
    const job = { description: "see https://x.co/a [apply](https://x.co/b)", clean_description: '<a href="https://x.co/c">Apply</a>' };
    const free = gateJob(job, false); // signed out: paywall removed 2026-12-31
    expect(free.members_only).toBe(false);
    expect(free.description_truncated).toBe(false);
    expect(free.description).toContain("https://x.co/a");
    expect(free.clean_description).toContain("https://x.co/c");
  });
  it("escapes plain-text angle brackets", () => {
    expect(formatPlainDescription("Use <b>tags</b> & entities")).toContain("&lt;b&gt;");
  });
});
