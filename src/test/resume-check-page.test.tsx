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
  it("signed-out sees free-account hook, signed-in free can check", () => {
    me.current = null;
    render(<MemoryRouter><ResumeCheck /></MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("AI resume checks — 2 free");
    expect(screen.getByText("Free account: 5 resume checks")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See pricing" })).toHaveAttribute("href", "/pricing");
    expect(screen.getByText(/not stored on/)).toBeInTheDocument();
  });

  it("signed-in free account gets the checker (2 free)", () => {
    me.current = { email: "a@b.com", member: false };
    render(<MemoryRouter><ResumeCheck /></MemoryRouter>);
    expect(screen.getByRole("button", { name: /Check my resume/ })).toBeInTheDocument();
  });

  it("shows upload-only + job picker for members and owner", () => {
    me.current = { email: "nokunato@gmail.com", member: true, owner_access: true };
    render(<MemoryRouter><ResumeCheck /></MemoryRouter>);
    expect(screen.getByRole("button", { name: /Upload PDF/ })).toBeInTheDocument();
    expect(screen.queryByLabelText(/paste your resume/i)).toBeNull();
    expect(screen.getByLabelText(/Pick a live Eplicant job/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/paste any job description/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Check my resume/ })).toBeInTheDocument();
  });
});
