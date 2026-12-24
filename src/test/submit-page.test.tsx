import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/Layout", () => ({
  Layout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/Seo", () => ({ StaticPageSeo: () => null }));
vi.mock("@/hooks/useMembership", () => ({
  usePlans: () => ({ data: { listings: { company: { enabled: true } } } }),
}));

import Submit from "@/pages/Submit";

// Radix Select/Checkbox measure themselves; jsdom has no ResizeObserver.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as typeof ResizeObserver;

describe("Submit (post a job) page redesign", () => {
  it("shows value props, price cards, numbered sections and live preview", () => {
    render(
      <MemoryRouter>
        <Submit />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Put your remote job at the top of the board",
    );
    expect(screen.getByText("Featured at the top for 30 days")).toBeInTheDocument();
    expect(screen.getByText("Free for every candidate to apply")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Post a job/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /List company/ })).toBeInTheDocument();

    // Numbered sections, HR contact before founder.
    expect(screen.getByText("The role")).toBeInTheDocument();
    expect(screen.getByText("Who can apply?")).toBeInTheDocument();
    expect(screen.getByText("HR & founder contacts")).toBeInTheDocument();
    const hr = screen.getByText("HR / hiring manager contact");
    const founder = screen.getByText("Founder contact");
    expect(hr.compareDocumentPosition(founder) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    // Live preview + checklist start empty.
    expect(screen.getByText(/Live preview/)).toBeInTheDocument();
    expect(screen.getByText("Your job title")).toBeInTheDocument();
    expect(screen.getByText("Featured")).toBeInTheDocument();
    expect(screen.getByText("0/6")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Checkout · \$25 for 30 days at the top/ }),
    ).toBeInTheDocument();
  });

  it("preview and checklist update as the form is filled; website gives the logo", () => {
    render(
      <MemoryRouter>
        <Submit />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/Job title/), {
      target: { value: "Operations Lead" },
    });
    fireEvent.change(screen.getByLabelText(/Company \/ organisation/), {
      target: { value: "Acme Foundation" },
    });
    fireEvent.change(screen.getByLabelText(/Company website/), {
      target: { value: "acme.org" },
    });
    fireEvent.click(screen.getByRole("radio", { name: /Worldwide/ }));

    expect(screen.getByText("Operations Lead")).toBeInTheDocument();
    expect(screen.getAllByText("Acme Foundation").length).toBeGreaterThan(0);
    expect(screen.getByAltText("Acme Foundation logo")).toHaveAttribute(
      "src",
      "https://acme.org/favicon.ico",
    );
    // Eligibility option card + the preview's Worldwide badge.
    expect(screen.getAllByText("Worldwide").length).toBeGreaterThanOrEqual(2);
    // Title/company + eligibility done.
    expect(screen.getByText("2/6")).toBeInTheDocument();
  });

  it("company mode keeps the $49 form with its own what-happens-next", () => {
    render(
      <MemoryRouter initialEntries={["/submit?type=company"]}>
        <Submit />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Put your company at the top of the board",
    );
    expect(screen.getByLabelText(/Company or product name/)).toBeInTheDocument();
    expect(screen.getByText(/Price: \$49 for 30 days/)).toBeInTheDocument();
  });
});
