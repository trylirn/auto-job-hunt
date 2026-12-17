import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import type { Me } from "@/hooks/useMembership";

const state = vi.hoisted(() => ({ me: null as Me | null }));

vi.mock("@/components/Layout", () => ({
  Layout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/Seo", () => ({ Seo: () => null }));
vi.mock("@/hooks/useMembership", () => ({
  useMe: () => ({ data: state.me, isLoading: false }),
}));

import Account from "@/pages/Account";

const base: Me = {
  id: "1", email: "user@example.com", member: false, owner_access: false,
  plan: null, status: "none", current_period_end: null,
  auto_renews: false, can_unsubscribe: false,
  manage_url: "https://gumroad.com/library",
};
const future = new Date(Date.now() + 864e5 * 20).toISOString();

const show = (me: Me) => {
  state.me = me;
  render(
    <MemoryRouter>
      <Account />
    </MemoryRouter>,
  );
  // The unsubscribe section is always present in Account and billing.
  expect(screen.getByRole("heading", { name: "Account and billing" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Subscription & unsubscribe" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Manage on Gumroad" }))
    .toHaveAttribute("href", "https://gumroad.com/library");
};

describe("Account and billing unsubscribe section", () => {
  it("subscriber gets a working Unsubscribe button", () => {
    show({ ...base, member: true, plan: "month", status: "active",
      current_period_end: future, auto_renews: true, can_unsubscribe: true });
    expect(screen.getByRole("button", { name: "Unsubscribe" })).toBeEnabled();
    expect(screen.getByText(/stop the next renewal/)).toBeInTheDocument();
  });

  it("quarterly subscriber also gets the button", () => {
    show({ ...base, member: true, plan: "quarter", status: "active",
      current_period_end: future, auto_renews: true, can_unsubscribe: true });
    expect(screen.getByRole("button", { name: "Unsubscribe" })).toBeEnabled();
  });

  it("owner sees why there is no subscription to cancel", () => {
    show({ ...base, email: "nokunato@gmail.com", member: true,
      owner_access: true, plan: "owner", status: "owner" });
    expect(screen.getByText(/Owner access — no subscription/)).toBeInTheDocument();
    expect(screen.getByText(/nothing to unsubscribe from/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Unsubscribe — not applicable/ })).toBeDisabled();
  });

  it("pass holder sees it does not auto-renew", () => {
    show({ ...base, member: true, plan: "pass", status: "active",
      current_period_end: future });
    expect(screen.getAllByText(/does not auto-renew/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("button", { name: /Unsubscribe — not applicable/ })).toBeDisabled();
    expect(screen.getByRole("link", { name: "Subscribe" })).toHaveAttribute("href", "/pricing");
  });

  it("non-member gets a Subscribe call to action", () => {
    show({ ...base });
    expect(screen.getByText(/No active subscription/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Subscribe" })).toHaveAttribute("href", "/pricing");
  });
});
