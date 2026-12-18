import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/Layout", () => ({
  Layout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/Seo", () => ({ Seo: () => null }));
vi.mock("@/hooks/useMembership", () => ({
  useMe: () => ({ data: null }),
  usePlans: () => ({ data: { enabled: false, plans: {} } }),
}));

import Pricing from "@/pages/Pricing";
import { ResumeCheckCta } from "@/components/ResumeCheckCta";
import { MEMBER_BENEFITS } from "@/lib/memberBenefits";
// @ts-expect-error plain JS worker module
import { buildBufferMessage } from "../../worker/src/buffer.js";

describe("Pricing lists every locked benefit", () => {
  it("shows all member benefits, free features and plan checklists", () => {
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><Pricing /></MemoryRouter></QueryClientProvider>);
    expect(screen.getByRole("heading", { name: "What membership unlocks" })).toBeInTheDocument();
    for (const b of MEMBER_BENEFITS) {
      expect(screen.getAllByText(b.title).length).toBeGreaterThanOrEqual(3); // card + table + plan checklists
    }
    expect(screen.getByText(/Search and browse every remote job/)).toBeInTheDocument();
    expect(screen.getAllByText("Members only")).toHaveLength(2);
    expect(screen.getByText(/Members only · coming soon for more companies/)).toBeInTheDocument();
  });
});

describe("Resume check CTA on job pages", () => {
  it("locked preview for non-members links to pricing", () => {
    render(<MemoryRouter><ResumeCheckCta jobSlug="abc" locked /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: "Check my resume against this job" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Unlock unlimited resume checks/ }))
      .toHaveAttribute("href", "/pricing");
  });
  it("members check inline on the job page, without navigating", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        source: "ai", score: 82, verdict: "Strong match", summary: "Good fit.",
        matched_keywords: ["CRM"], missing_keywords: ["analytics"],
        strengths: ["Relevant onboarding experience"], gaps: ["Add metrics"],
        fixes: ["Quantify results"], bullet_rewrites: [],
      }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    render(<MemoryRouter><ResumeCheckCta jobSlug="abc" jobTitle="Ops Lead" company="Acme"
      jobDescription={"Lead operations and CRM onboarding for distributed teams. ".repeat(5)} /></MemoryRouter>);
    // No link to another page for members.
    expect(screen.queryByRole("link", { name: "Check my resume against this job" })).toBeNull();
    // No dropdown, paste box or separate run button: upload only.
    expect(screen.queryByLabelText(/paste your resume/i)).toBeNull();
    expect(screen.queryByRole("button", { name: /Run check/ })).toBeNull();
    const input = screen.getByLabelText(/Upload CV/i);
    const clickSpy = vi.spyOn(input, "click");
    fireEvent.click(screen.getByRole("button", { name: /Check my resume against this job/ }));
    expect(clickSpy).toHaveBeenCalled();
    const text = "Operations coordinator with CRM onboarding experience. ".repeat(10);
    const file = new File([text], "cv.txt", { type: "text/plain" });
    Object.defineProperty(file, "text", { value: async () => text });
    fireEvent.change(input, { target: { files: [file] } });
    expect(await screen.findByText("What looks good for you")).toBeInTheDocument();
    expect(screen.getByText("Where you can improve")).toBeInTheDocument();
    expect(screen.getByText("82")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("/api/resume-check", expect.objectContaining({ method: "POST" }));
    vi.unstubAllGlobals();
  });
});

describe("Marketing template includes benefits", () => {
  it("Buffer LinkedIn post lists all locked features", () => {
    const msg = buildBufferMessage({ title: "Ops Lead", company: "Acme", slug: "ops", location: "Remote" });
    expect(msg).toContain("apply link");
    expect(msg).toContain("founder & HR contacts where available")
    expect(msg).toContain("rolling out in batches");
    expect(msg).toContain("unlimited AI resume checks");
    expect(msg).toContain("https://eplicant.com/pricing");
  });
});
