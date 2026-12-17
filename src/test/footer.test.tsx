import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { Footer } from "@/components/Footer";

describe("Footer", () => {
  it("hides the newsletter link and slides the featured-on badges", () => {
    const { container } = render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>,
    );

    expect(screen.queryByRole("link", { name: "Newsletter" })).not.toBeInTheDocument();
    expect(container.querySelector('a[href="/newsletter"]')).toBeNull();

    const marquee = container.querySelector(".featured-marquee");
    expect(marquee).not.toBeNull();
    expect(marquee?.querySelector(".featured-marquee-track")).not.toBeNull();

    const groups = marquee?.querySelectorAll(".featured-marquee-group");
    expect(groups).toHaveLength(2);
    expect(groups?.[1]).toHaveAttribute("aria-hidden", "true");
    // Each half repeats the six badges so the loop fills wide screens.
    expect(groups?.[0].querySelectorAll("a")).toHaveLength(12);
    expect(groups?.[1].querySelectorAll('a[tabindex="-1"]')).toHaveLength(12);
    expect(screen.getAllByAltText(/Featured on/)).toHaveLength(12);
  });
});
