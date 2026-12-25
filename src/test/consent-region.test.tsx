import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ConsentNotice } from "@/components/ConsentNotice";
// @ts-expect-error shared JS module
import {
  CONSENT_REQUIRED_COUNTRIES,
  consentRegionForRequest,
  handleConsentRegionRequest,
  isConsentRequired,
  normalizeCountry,
  // @ts-expect-error shared JS module
} from "../../functions/_shared/consent-region.js";

const EEA_REGION = [
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR",
  "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK",
  "SI", "ES", "SE", "IS", "LI", "NO", "GB", "CH",
];

function req(country: string | null, opts: { method?: string; header?: string } = {}) {
  const headers = new Headers();
  if (opts.header) headers.set("CF-IPCountry", opts.header);
  const request = new Request("https://eplicant.com/api/consent-region", {
    method: opts.method || "GET",
    headers,
  }) as Request & { cf?: { country?: string } };
  if (country) request.cf = { country };
  return request;
}

describe("consent-region endpoint logic", () => {
  it("requires consent for exactly EEA + GB + CH, plus unknown/Tor", () => {
    expect(CONSENT_REQUIRED_COUNTRIES).toEqual(EEA_REGION);
    for (const code of EEA_REGION) expect(isConsentRequired(code)).toBe(true);
    expect(isConsentRequired("XX")).toBe(true);
    expect(isConsentRequired("T1")).toBe(true);
    expect(isConsentRequired("NG")).toBe(false);
    expect(isConsentRequired("US")).toBe(false);
  });

  it("resolves country from request.cf, then CF-IPCountry, validating format", () => {
    expect(consentRegionForRequest(req("NG"))).toEqual({ country: "NG", consentRequired: false });
    expect(consentRegionForRequest(req("DE"))).toEqual({ country: "DE", consentRequired: true });
    expect(consentRegionForRequest(req("GB"))).toEqual({ country: "GB", consentRequired: true });
    expect(consentRegionForRequest(req("CH"))).toEqual({ country: "CH", consentRequired: true });
    expect(consentRegionForRequest(req(null, { header: "FR" }))).toEqual({ country: "FR", consentRequired: true });
    expect(consentRegionForRequest(req("NG", { header: "DE" }))).toEqual({ country: "NG", consentRequired: false });
    expect(consentRegionForRequest(req(null))).toEqual({ country: "XX", consentRequired: true });
    expect(consentRegionForRequest(req("T1"))).toEqual({ country: "T1", consentRequired: true });
    expect(normalizeCountry("ng")).toBe("XX");
    expect(normalizeCountry("NGA")).toBe("XX");
    expect(normalizeCountry("")).toBe("XX");
    expect(normalizeCountry(undefined)).toBe("XX");
  });

  it("serves GET JSON with no-store and rejects other methods", async () => {
    const ok = handleConsentRegionRequest(req("NG"));
    expect(ok.status).toBe(200);
    expect(ok.headers.get("Cache-Control")).toBe("no-store");
    expect(ok.headers.get("Content-Type")).toContain("application/json");
    await expect(ok.json()).resolves.toEqual({ country: "NG", consentRequired: false });

    const post = handleConsentRegionRequest(req("NG", { method: "POST" }));
    expect(post.status).toBe(405);
    expect(post.headers.get("Allow")).toBe("GET");
  });
});

function mockRegion(consentRequired: boolean, country = consentRequired ? "DE" : "NG") {
  const fetchMock = vi.fn(async () => ({
    ok: true,
    json: async () => ({ country, consentRequired }),
  }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderNotice(path = "/") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ConsentNotice />
    </MemoryRouter>,
  );
}

describe("ConsentNotice UI", () => {
  beforeEach(() => {
    localStorage.clear();
    (window as unknown as { gtag?: unknown }).gtag = vi.fn();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("Nigeria (not consent-required): dismiss-only notice, no accept/reject", async () => {
    const fetchMock = mockRegion(false);
    renderNotice();
    const dismiss = await screen.findByRole("button", { name: "Dismiss" });
    expect(fetchMock).toHaveBeenCalledWith("/api/consent-region", { cache: "no-store" });
    expect(screen.getByText(/continuing to use this site, you consent/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
    expect(screen.queryByRole("button", { name: /accept/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /reject/i })).toBeNull();
    expect(document.body.textContent).not.toMatch(/accept|reject/i);
    expect(screen.getAllByRole("button")).toHaveLength(1);

    fireEvent.click(dismiss);
    expect(localStorage.getItem("eplicant-cookie-notice-ack")).toBeTruthy();
    expect(localStorage.getItem("eplicant-consent-v2")).toBeNull();
    await waitFor(() => expect(screen.queryByRole("button", { name: "Dismiss" })).toBeNull());
  });

  it("Nigeria with notice already acknowledged: shows nothing", async () => {
    localStorage.setItem("eplicant-cookie-notice-ack", "2026-12-25T00:00:00.000Z");
    mockRegion(false);
    renderNotice();
    await waitFor(() => expect(screen.queryByRole("button")).toBeNull());
    expect(document.body.textContent).toBe("");
  });

  it("EEA with no saved choice: equal accept/reject banner; Accept grants + page_view", async () => {
    mockRegion(true);
    renderNotice();
    const accept = await screen.findByRole("button", { name: "Accept" });
    const reject = screen.getByRole("button", { name: "Reject" });
    expect(accept.className).toBe(reject.className);
    expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute(
      "href", "/privacy#privacy-choices",
    );

    fireEvent.click(accept);
    const saved = JSON.parse(localStorage.getItem("eplicant-consent-v2") || "null");
    expect(saved.analytics).toBe(true);
    expect(saved.savedAt).toBeTruthy();
    const gtag = (window as unknown as { gtag: ReturnType<typeof vi.fn> }).gtag;
    expect(gtag).toHaveBeenCalledWith("consent", "update", {
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
    expect(gtag).toHaveBeenCalledWith(
      "event", "page_view", expect.objectContaining({ send_to: "G-FJTL2TMEF2" }),
    );
    await waitFor(() => expect(screen.queryByRole("button", { name: "Accept" })).toBeNull());
  });

  it("EEA Reject saves opt-out, denies analytics, sends no page_view", async () => {
    mockRegion(true);
    renderNotice();
    fireEvent.click(await screen.findByRole("button", { name: "Reject" }));
    const saved = JSON.parse(localStorage.getItem("eplicant-consent-v2") || "null");
    expect(saved.analytics).toBe(false);
    const gtag = (window as unknown as { gtag: ReturnType<typeof vi.fn> }).gtag;
    expect(gtag).toHaveBeenCalledWith("consent", "update", {
      analytics_storage: "denied",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
    expect(gtag).not.toHaveBeenCalledWith("event", "page_view", expect.anything());
    await waitFor(() => expect(screen.queryByRole("button", { name: "Reject" })).toBeNull());
  });

  it("EEA with saved choice: no banner until #privacy-choices reopens it", async () => {
    localStorage.setItem(
      "eplicant-consent-v2",
      JSON.stringify({ analytics: true, savedAt: "2026-12-25T00:00:00.000Z" }),
    );
    mockRegion(true);
    const { unmount } = renderNotice("/");
    await waitFor(() => expect(document.body.textContent).toBe(""));
    unmount();

    renderNotice("/privacy#privacy-choices");
    fireEvent.click(await screen.findByRole("button", { name: "Reject" }));
    expect(JSON.parse(localStorage.getItem("eplicant-consent-v2") || "null").analytics).toBe(false);
    await waitFor(() => expect(screen.queryByRole("button", { name: "Reject" })).toBeNull());
  });

  it("fetch failure shows nothing (region defaults still protect EEA)", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    renderNotice();
    await waitFor(() => expect(document.body.textContent).toBe(""));
  });
});
