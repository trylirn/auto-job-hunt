import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/Layout", () => ({
  Layout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/Seo", () => ({ StaticPageSeo: () => null }));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: null, isLoading: false }),
}));
vi.mock("@/hooks/useJobs", () => ({ useJobs: () => ({ data: null }) }));

import Newsletter from "@/pages/Newsletter";

describe("Newsletter page", () => {
  it("shows hero, benefits, sample, form and FAQ", () => {
    render(
      <MemoryRouter>
        <Newsletter />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Remote jobs you can actually apply to, once a week.",
    );
    expect(screen.getByRole("heading", { name: "Why subscribe?" })).toBeInTheDocument();
    expect(screen.getByText("Eligibility up front")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Sample issue" })).toBeInTheDocument();
    expect(screen.getAllByLabelText("Email address").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByRole("button", { name: "Subscribe" }).length).toBeGreaterThanOrEqual(2);
    expect(
      screen.getByRole("heading", { name: "Frequently asked questions" }),
    ).toBeInTheDocument();
    expect(screen.getByText("How often does the digest arrive?")).toBeInTheDocument();
    expect(screen.getByText("Can I unsubscribe?")).toBeInTheDocument();
  });
});
