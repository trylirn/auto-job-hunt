import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CompanyLogo, companyFaviconSources } from "@/components/CompanyLogo";
import { CompanyListingForm } from "@/components/CompanyListingForm";
// @ts-expect-error plain JS shared module, no type declarations
import { websiteFaviconUrl } from "../../functions/_shared/companies.js";

vi.mock("@/hooks/useMembership", () => ({
  usePlans: () => ({ data: { listings: { company: { enabled: true } } } }),
}));

describe("paid company card favicon from website", () => {
  it("derives favicon candidates from the submitted website, not the name", () => {
    expect(companyFaviconSources("https://www.acme.ai/pricing")).toEqual([
      "https://acme.ai/favicon.ico",
      "https://icons.duckduckgo.com/ip3/acme.ai.ico",
    ]);
    // Bare domain as typed into the listing form.
    expect(companyFaviconSources("acme.com")[0]).toBe("https://acme.com/favicon.ico");
    expect(companyFaviconSources("")).toEqual([]);
    expect(companyFaviconSources("not a domain")).toEqual([]);
    expect(companyFaviconSources("https://localhost")).toEqual([]);
  });

  it("shows the website favicon, then the icon service, then initials — never a guessed domain", () => {
    render(<CompanyLogo company="Acme AI" website="https://acme.ai" />);
    const img = screen.getByAltText("Acme AI logo");
    expect(img).toHaveAttribute("src", "https://acme.ai/favicon.ico");

    fireEvent.error(img);
    expect(screen.getByAltText("Acme AI logo")).toHaveAttribute(
      "src",
      "https://icons.duckduckgo.com/ip3/acme.ai.ico",
    );

    fireEvent.error(screen.getByAltText("Acme AI logo"));
    expect(screen.queryByAltText("Acme AI logo")).toBeNull();
    expect(screen.getByText("AA")).toBeInTheDocument();
  });

  it("retries from the first candidate when the website is corrected (form preview)", () => {
    const { rerender } = render(<CompanyLogo company="Acme" website="acme.invalid" />);
    fireEvent.error(screen.getByAltText("Acme logo"));
    fireEvent.error(screen.getByAltText("Acme logo"));
    expect(screen.queryByAltText("Acme logo")).toBeNull();

    rerender(<CompanyLogo company="Acme" website="acme.com" />);
    expect(screen.getByAltText("Acme logo")).toHaveAttribute(
      "src",
      "https://acme.com/favicon.ico",
    );
  });

  it("listing form preview uses the typed website's favicon, no logo upload", () => {
    render(<CompanyListingForm />);
    expect(screen.getByText(/No logo upload needed/)).toBeInTheDocument();
    expect(screen.queryByAltText(/logo/)).toBeNull();

    fireEvent.change(screen.getByLabelText("Company or product name"), {
      target: { value: "Acme AI" },
    });
    fireEvent.change(screen.getByLabelText("Website"), {
      target: { value: "acme.ai" },
    });
    expect(screen.getByAltText("Acme AI logo")).toHaveAttribute(
      "src",
      "https://acme.ai/favicon.ico",
    );
  });

  it("server stores the same favicon for the permanent company directory", () => {
    expect(websiteFaviconUrl("https://www.acme.ai/pricing")).toBe(
      "https://icons.duckduckgo.com/ip3/acme.ai.ico",
    );
    expect(websiteFaviconUrl("")).toBeNull();
    expect(websiteFaviconUrl(null)).toBeNull();
  });
});
