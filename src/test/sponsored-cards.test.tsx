import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { SponsoredCards } from "@/components/SponsoredCards";

const state = vi.hoisted(() => ({ listings: [] as unknown[] }));

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: { listings: state.listings } }),
}));

describe("SponsoredCards", () => {
  it("hides the placeholder banner when no company is listed, keeping the button", () => {
    state.listings = [];
    render(
      <MemoryRouter>
        <SponsoredCards />
      </MemoryRouter>,
    );
    expect(screen.queryByText(/Your company or product here/)).toBeNull();
    expect(screen.queryByText("$49")).toBeNull();
    expect(screen.queryByRole("heading", { name: /Featured/ })).toBeNull();
    expect(screen.getByRole("link", { name: /List your company here/ })).toHaveAttribute(
      "href",
      "/submit?type=company",
    );
  });

  it("shows the featured section and card once a company is listed", () => {
    state.listings = [
      {
        id: "1",
        kind: "hiring",
        name: "Acme AI",
        website_url: "https://acme.ai",
        target_url: null,
        tagline: "Hiring remotely worldwide",
      },
    ];
    render(
      <MemoryRouter>
        <SponsoredCards />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: /Featured/ })).toBeInTheDocument();
    expect(screen.getByText("Acme AI")).toBeInTheDocument();
    expect(screen.queryByText(/Your company or product here/)).toBeNull();
    expect(screen.getByRole("link", { name: /List your company here/ })).toBeInTheDocument();
  });
});
