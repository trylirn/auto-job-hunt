import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

const me = vi.hoisted(() => ({ current: null as any }));
vi.mock("@/components/Layout", () => ({
  Layout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/Seo", () => ({ Seo: () => null }));
vi.mock("@/hooks/useMembership", () => ({
  useMe: () => ({ data: me.current, isLoading: false }),
}));

import ResumeCheck from "@/pages/ResumeCheck";

describe("Resume check page", () => {
  it("locks non-members behind pricing", () => {
    me.current = { email: "a@b.com", member: false };
    render(<MemoryRouter><ResumeCheck /></MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Unlimited AI resume checks");
    expect(screen.getByText("Members only")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See pricing" })).toHaveAttribute("href", "/pricing");
    expect(screen.getByText(/not stored on/)).toBeInTheDocument();
  });

  it("shows upload/paste + job picker for members and owner", () => {
    me.current = { email: "nokunato@gmail.com", member: true, owner_access: true };
    render(<MemoryRouter><ResumeCheck /></MemoryRouter>);
    expect(screen.getByRole("button", { name: /Upload PDF/ })).toBeInTheDocument();
    expect(screen.getByLabelText(/paste your resume/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Pick a live Eplicant job/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/paste any job description/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Check my resume/ })).toBeInTheDocument();
  });
});
