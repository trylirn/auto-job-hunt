import { describe, expect, it } from "vitest";
import {
  applicantLocationRequirements,
  classifyWorldwide,
  explicitRestriction,
} from "../../worker/src/worldwide-audit.js";
import { jobEligibilityLabel } from "@/lib/seo";
import { jobEligibilityLabel as ssrEligibility } from "../../functions/_shared/seo.js";

describe("worldwide audit classification", () => {
  it("downgrades explicit residence restriction in text", () => {
    const c = classifyWorldwide({
      location: "Home based - Worldwide",
      title: "Senior Web Engineer",
      description: "Location : This role will be based remotely in the EMEA region.",
      markupCountries: [],
    });
    expect(c.verdict).toBe("downgrade");
    expect(c.correctedLocation).toBe("Remote - EMEA");
  });

  it("downgrades title region restriction", () => {
    const c = classifyWorldwide({
      location: "Remote - Global",
      title: "Staff Product Engineer, Backend (LATAM)",
      description: "Fully remote role.",
      markupCountries: ["Remote"],
    });
    expect(c.verdict).toBe("downgrade");
    expect(c.correctedLocation).toBe("Remote - Latin America");
  });

  it("keeps worldwide when text is clear and markup names one country", () => {
    const c = classifyWorldwide({
      location: "Worldwide",
      title: "Performance Marketer",
      description: "Work From Anywhere: fully remote.",
      markupCountries: ["China"],
    });
    expect(c.verdict).toBe("keep");
  });

  it("flags markup contradiction without clear text, never auto-downgrades", () => {
    const c = classifyWorldwide({
      location: "Global Remote",
      title: "Talent Community",
      description: "Share a little about yourself.",
      markupCountries: ["USA"],
    });
    expect(c.verdict).toBe("flag");
    expect(c.correctedLocation).toBe("Global Remote");
  });

  it("parses applicantLocationRequirements from JobPosting JSON-LD", () => {
    const html = `<script type="application/ld+json">${JSON.stringify({
      "@type": "JobPosting",
      applicantLocationRequirements: [{ "@type": "Country", name: "United States" }],
    })}</script>`;
    expect(applicantLocationRequirements(html)).toEqual(["United States"]);
  });

  it("explicitRestriction ignores timezone overlap and preferences", () => {
    expect(explicitRestriction("Overlap with US hours required.")).toBeNull();
    expect(explicitRestriction("We prefer candidates based in Africa.")).toBeNull();
  });
});

describe("eligibility label mirrors audit restrictions", () => {
  const job = {
    title: "Staff Product Engineer, Backend (LATAM)",
    location: "Remote - Global",
    description: "Fully remote role.",
  };
  it("react label", () => expect(jobEligibilityLabel(job)).toBe("Latin America"));
  it("ssr label", () => expect(ssrEligibility(job)).toBe("Latin America"));
});
