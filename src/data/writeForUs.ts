// Shared /write-for-us copy, rendered by BOTH the React page and the
// Cloudflare middleware prerenderer (via generated functions/_shared/seo-data.js)
// so visitors, crawlers and llms.txt all describe the same guest-post policy.
// Plain data, no imports. No pricing amounts anywhere on this surface.
// Two submission types (Isaac, 2026-12-29): sponsored article / paid link
// placement (considered, disclosed to readers, no guaranteed ranking) or
// free guest post (quality reciprocal link back to Eplicant expected).
//
// Layout (2026-12-29, Isaac): four short cards in a 2x2 grid before the
// pitch form — Topics we want / What we don't accept / Guidelines / What
// you get — with check/x bullets instead of long sections. Editorial bar
// is the same for both types: 1,200-2,500 words, original, primary
// sources, eligibility honesty.

export const WRITE_FOR_US_EMAIL = "trylirn@gmail.com";

export const WRITE_FOR_US = {
  email: WRITE_FOR_US_EMAIL,
  heroEyebrow: "Guest contributions",
  heroTitle: "Write for Eplicant",
  heroIntro:
    "Eplicant helps people find fully remote jobs they can actually apply to, with every role labelled by who is eligible. We publish practical guest articles from people who hire, manage or work in distributed teams — and from job seekers with a hard-won lesson worth sharing. If you can teach our readers something specific, we would like to hear your pitch.",
  // Pitch-form submission types; values/labels must match
  // PITCH_SUBMISSION_TYPES in functions/_shared/write-for-us-pitch.js.
  submissionTypes: [
    { value: "sponsored", label: "Sponsored article / paid link placement" },
    { value: "free", label: "Free guest post" },
  ],
  // Pitch-form topic categories; must match PITCH_CATEGORIES in
  // functions/_shared/write-for-us-pitch.js.
  topicCategories: [
    "Remote work in practice",
    "Hiring remote people",
    "The remote job search",
    "Distributed teams and culture",
  ],
  cards: [
    {
      title: "Topics we want",
      marker: "check",
      items: [
        "Remote work in practice — async habits, time zones, staying visible",
        "Hiring remote people — honest eligibility, screening, video interviews",
        "The remote job search — eligibility labels, CVs, cross-border pay",
        "Distributed teams and culture — onboarding, pay bands, reviews",
        "First-hand lessons from hiring, managing or job hunting remotely",
        "Data or research on remote hiring and who can apply",
      ],
    },
    {
      title: "What we don't accept",
      marker: "x",
      items: [
        "Undisclosed paid placements or hidden link insertions",
        "Product pitches, press releases or company announcements",
        "Republished, spun or lightly rewritten articles",
        "Generic listicles written to rank, not to help",
        "Affiliate round-ups, coupons, gambling or crypto schemes",
        "Plagiarised text, invented stats or undisclosed conflicts",
      ],
    },
    {
      title: "Guidelines",
      marker: "check",
      items: [
        "1,200 to 2,500 words. Original and unpublished",
        "Source every claim to primary sources, not other blogs",
        "Real examples and steps a reader can follow",
        "Clear subheadings, short paragraphs, plain English",
        "Be honest about who remote roles are open to",
        "Disclose conflicts and affiliations in your pitch",
        "Images only if you hold the rights to publish them",
        "Free guest post: a quality reciprocal link back is expected",
      ],
    },
    {
      title: "What you get",
      marker: "check",
      items: [
        "Your byline on the article",
        "A short author bio, two or three sentences",
        "One relevant link in your bio",
        "A real edit, with changes you can review",
        "A reply within ten working days if your pitch fits",
        "Sponsored pieces are disclosed to readers",
      ],
    },
  ],
  pitchIntro:
    "Pitch first — please do not send a finished article uninvited. Use the form below and choose your submission type: a sponsored article / paid link placement, or a free guest post. For a free guest post we expect a quality reciprocal link back to Eplicant, so tell us the page where it will appear. We reply to the email address you give us.",
  pitchSubject: "Write-for-us pitch: [sponsored or free] [your working title]",
  faqs: [
    {
      question: "Do you pay guest contributors?",
      answer:
        "No. Free guest posts on Eplicant are unpaid: contributors write for the byline, the short author bio and one relevant link in that bio, and we expect a quality reciprocal link back to Eplicant from a relevant page on their site. If you need a fee from us, we are not the right outlet.",
    },
    {
      question: "Can I pay for a sponsored article or a link placement?",
      answer:
        "Yes — sponsored articles and paid link placements are considered. Choose 'Sponsored article / paid link placement' in the form and we will reply with next steps and rates by email; no amounts are listed on this page. Sponsored pieces are disclosed to readers, must still meet the same editorial guidelines, and payment never guarantees ranking, traffic or publication. Undisclosed paid placements are not accepted.",
    },
    {
      question: "What reciprocal link is expected for a free guest post?",
      answer:
        "A quality, relevant link back to Eplicant — to the homepage or a relevant Eplicant page — from a real page on your site that readers actually visit. In the form, give the reciprocal link URL: the page where that link will appear. Link farms, hidden links and irrelevant pages do not count, and a free pitch without a reciprocal link page will not be accepted.",
    },
    {
      question: "How much editing will my article get?",
      answer:
        "Expect a genuine edit. We may restructure sections, tighten wording, query unsourced claims and adjust the headline for clarity, and you will see the changes before publication. We do not rewrite a piece into a different argument; if the fit is wrong, we decline it instead.",
    },
    {
      question: "How long until I hear back, and when would it publish?",
      answer:
        "We aim to reply to pitches that fit within ten working days; if you have not heard by then, treat it as a pass and feel free to pitch the idea elsewhere. After a draft is accepted and edited, publication usually follows within two to four weeks, depending on the queue.",
    },
    {
      question: "Should I send a pitch or a finished draft?",
      answer:
        "Send a pitch first using the form on this page: a working title, what the article teaches and to whom, a brief outline, why your experience fits, and one or two samples if you have them. We agree the angle before you write 1,200 to 2,500 words, which protects your time as much as ours.",
    },
    {
      question: "Who owns the article, and can I republish it?",
      answer:
        "You keep ownership of your work and grant Eplicant the right to publish and edit it on this site. Please do not republish the same piece elsewhere; you are welcome to write a different article on the topic for another outlet and to link to your Eplicant piece from your own site.",
    },
  ],
};
