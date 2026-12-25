// Region-based consent: EEA + UK + Switzerland visitors must opt in to
// analytics (banner with accept/reject); everywhere else analytics is on by
// default with a dismiss-only continuing-use notice. Keep this list in sync
// with the region array in index.html.
export const CONSENT_REQUIRED_COUNTRIES = [
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR",
  "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK",
  "SI", "ES", "SE", "IS", "LI", "NO", "GB", "CH",
];

const REQUIRED = new Set(CONSENT_REQUIRED_COUNTRIES);

/**
 * Validate a raw country value; anything not a 2-letter code is unknown.
 * Cloudflare's "T1" (Tor) is preserved so it can require consent below.
 */
export function normalizeCountry(raw) {
  if (raw === "T1") return "T1";
  return typeof raw === "string" && /^[A-Z]{2}$/.test(raw) ? raw : "XX";
}

/**
 * Unknown (XX) and Tor (T1) visitors get the opt-in banner too: when we
 * cannot tell where someone is, fail towards requiring consent.
 */
export function isConsentRequired(country) {
  return REQUIRED.has(country) || country === "XX" || country === "T1";
}

/** Country for a Cloudflare request: request.cf first, then the header. */
export function countryForRequest(request) {
  const raw = request?.cf?.country || request?.headers?.get?.("CF-IPCountry");
  return normalizeCountry(raw);
}

export function consentRegionForRequest(request) {
  const country = countryForRequest(request);
  return { country, consentRequired: isConsentRequired(country) };
}

/** GET /api/consent-region handler. No logging, no PII, never cached. */
export function handleConsentRegionRequest(request) {
  if (request.method !== "GET") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        Allow: "GET",
      },
    });
  }
  return new Response(JSON.stringify(consentRegionForRequest(request)), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}
