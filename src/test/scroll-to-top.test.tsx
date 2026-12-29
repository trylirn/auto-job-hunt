import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "fs";
import { render, act } from "@testing-library/react";
import { MemoryRouter, Routes, Route, Link } from "react-router-dom";
import { ScrollToTop } from "@/components/ScrollToTop";

describe("ScrollToTop (pages open at the top, Isaac 2026-12-29)", () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
  });

  it("scrolls to top instantly on pathname change, not on first load", () => {
    const { getByText } = render(
      <MemoryRouter initialEntries={["/"]}>
        <ScrollToTop />
        <Routes>
          <Route path="/" element={<Link to="/jobs">Jobs</Link>} />
          <Route path="/jobs" element={<p>Jobs page</p>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(window.scrollTo).not.toHaveBeenCalled();
    act(() => {
      getByText("Jobs").click();
    });
    expect(window.scrollTo).toHaveBeenCalledWith(
      expect.objectContaining({ top: 0, left: 0, behavior: "instant" }),
    );
  });

  it("is wired into App inside the router", () => {
    const app = readFileSync("src/App.tsx", "utf8");
    expect(app).toContain('import { ScrollToTop } from "@/components/ScrollToTop";');
    expect(app).toContain("<ScrollToTop />");
    const src = readFileSync("src/components/ScrollToTop.tsx", "utf8");
    expect(src).toContain('window.history.scrollRestoration = "manual"');
    expect(src).toContain("[pathname, hash]");
  });
});
