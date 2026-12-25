// GET /api/consent-region — tells the client whether this visitor's country
// requires opt-in consent (EEA/UK/Switzerland, or unknown) so it can show the
// accept/reject banner, or the dismiss-only notice used elsewhere.
// This specific route takes precedence over functions/api/[[path]].js in
// Cloudflare Pages routing. No logging and no PII: only the country code
// Cloudflare already resolved for the request is echoed back.
import { handleConsentRegionRequest } from "../_shared/consent-region.js";

export function onRequest({ request }) {
  return handleConsentRegionRequest(request);
}
