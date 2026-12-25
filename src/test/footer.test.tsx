import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { Footer } from "@/components/Footer";

describe("Footer", () => {
  it("shows the newsletter link and slides the featured-on badges", () => {
    const { container } = render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>,
    );

    expect(screen.getByRole("link", { name: "Newsletter" })).toHaveAttribute("href", "/newsletter");
    expect(screen.getByRole("link", { name: "Privacy choices" })).toHaveAttribute(
      "href", "/privacy#privacy-choices",
    );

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
