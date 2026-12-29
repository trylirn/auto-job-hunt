import {STATIC_ROUTES} from '../src/lib/routes.ts';
import {COUNTRY_HUBS,LEGACY_CITY_REDIRECTS,hubHeading} from '../src/data/countryHubs.ts';
import {REMOTE_CATEGORIES} from '../src/data/remoteCategories.ts';
import {LEVEL_HUBS,SKILL_HUBS} from '../src/data/levelSkillHubs.ts';
import {GUIDES} from '../src/data/guides.ts';
import {HOME_FAQS} from '../src/data/homeFaqs.ts';
import {ALTERNATIVES_FAQS,BUYER_FAQS,COMPETITORS,CURATED_QA,DIRECT_ANSWER_FAQS,EPLICANT_DESCRIPTION,EPLICANT_PRICING_FACTS} from '../src/data/comparisons.ts';
import * as pageContent from '../src/data/pageContent.ts';
import {WRITE_FOR_US} from '../src/data/writeForUs.ts';
import {CONTINENTS} from '../src/data/continents.ts';
import {HOME_REMOTE_CATEGORY_SLUGS,HOME_LOCATION_SLUGS,HOME_SEGMENT_LINKS,HOME_TOP_COMPANIES} from '../src/data/homeInternalLinks.ts';
import {PRIORITY_HUB_SLUGS,PRIORITY_COMBOS,ENTRY_LEVEL_PATH} from '../src/data/internalLinks.ts';
import * as seo from '../src/lib/seo.ts';
import {GREENHOUSE_COMPANIES,LEVER_COMPANIES,ASHBY_COMPANIES,BREEZY_COMPANIES} from '../supabase/functions/fetch-jobs/ats-companies.ts';
import fs from 'node:fs';
const hubs=COUNTRY_HUBS.map(h=>({...h,heading:hubHeading(h)}));
fs.mkdirSync(new URL('../functions/_shared',import.meta.url),{recursive:true});
fs.mkdirSync(new URL('../worker/src',import.meta.url),{recursive:true});
fs.writeFileSync(new URL('../functions/_shared/seo-data.js',import.meta.url),
`// Generated from src/lib/routes.ts, src/data/*, src/lib/seo.ts constants. Regenerate: bun scripts/generate-cloudflare-data.mjs\nexport const STATIC_ROUTES=${JSON.stringify(STATIC_ROUTES)};\nexport const COUNTRY_HUBS=${JSON.stringify(hubs)};\nexport const LEGACY_CITY_REDIRECTS=${JSON.stringify(LEGACY_CITY_REDIRECTS)};\nexport const REMOTE_CATEGORIES=${JSON.stringify(REMOTE_CATEGORIES)};\nexport const LEVEL_HUBS=${JSON.stringify(LEVEL_HUBS)};\nexport const SKILL_HUBS=${JSON.stringify(SKILL_HUBS)};\nexport const GUIDES=${JSON.stringify(GUIDES)};\nexport const HOME_FAQS=${JSON.stringify(HOME_FAQS)};\nexport const BUYER_FAQS=${JSON.stringify(BUYER_FAQS)};\nexport const DIRECT_ANSWER_FAQS=${JSON.stringify(DIRECT_ANSWER_FAQS)};\nexport const CURATED_QA=${JSON.stringify(CURATED_QA)};\nexport const ALTERNATIVES_FAQS=${JSON.stringify(ALTERNATIVES_FAQS)};\nexport const COMPETITORS=${JSON.stringify(COMPETITORS)};\nexport const EPLICANT_DESCRIPTION=${JSON.stringify(EPLICANT_DESCRIPTION)};\nexport const EPLICANT_PRICING_FACTS=${JSON.stringify(EPLICANT_PRICING_FACTS)};\nexport const HOME_REMOTE_CATEGORY_SLUGS=${JSON.stringify(HOME_REMOTE_CATEGORY_SLUGS)};\nexport const HOME_LOCATION_SLUGS=${JSON.stringify(HOME_LOCATION_SLUGS)};\nexport const HOME_SEGMENT_LINKS=${JSON.stringify(HOME_SEGMENT_LINKS)};\nexport const HOME_TOP_COMPANIES=${JSON.stringify(HOME_TOP_COMPANIES)};
export const PRIORITY_HUB_SLUGS=${JSON.stringify(PRIORITY_HUB_SLUGS)};
export const PRIORITY_COMBOS=${JSON.stringify(PRIORITY_COMBOS)};
export const ENTRY_LEVEL_PATH=${JSON.stringify(ENTRY_LEVEL_PATH)};\nexport const WRITE_FOR_US=${JSON.stringify(WRITE_FOR_US)};\nexport const CONTINENTS=${JSON.stringify(CONTINENTS)};\nexport const PAGE_CONTENT=${JSON.stringify(Object.fromEntries(Object.entries(pageContent).filter(([,v])=>Array.isArray(v))))};\nexport const ORGANIZATION_JSONLD=${JSON.stringify(seo.organizationJsonLd)};\nexport const WEBSITE_JSONLD=${JSON.stringify(seo.websiteJsonLd)};\n`);
fs.writeFileSync(new URL('../worker/src/ats-companies.js',import.meta.url),
`// Generated from supabase/functions/fetch-jobs/ats-companies.ts. Regenerate: bun scripts/generate-cloudflare-data.mjs\nexport const GREENHOUSE_COMPANIES=${JSON.stringify(GREENHOUSE_COMPANIES)};\nexport const LEVER_COMPANIES=${JSON.stringify(LEVER_COMPANIES)};\nexport const ASHBY_COMPANIES=${JSON.stringify(ASHBY_COMPANIES)};\nexport const BREEZY_COMPANIES=${JSON.stringify(BREEZY_COMPANIES)};\n`);
console.log({routes:STATIC_ROUTES.length,hubs:hubs.length,cats:REMOTE_CATEGORIES.length,levels:LEVEL_HUBS.length,skills:SKILL_HUBS.length,guides:GUIDES.length,gh:GREENHOUSE_COMPANIES.length,lever:LEVER_COMPANIES.length,ashby:ASHBY_COMPANIES.length,breezy:BREEZY_COMPANIES.length});
