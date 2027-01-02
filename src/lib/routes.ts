/**
 * Static route registry. Feeds the router, the sitemap, llms.txt and the
 * edge prerenderer so the three can never disagree about what exists.
 */

export interface StaticRoute {
  path: string;
  title: string;
  description: string;
  /** Include in sitemap.xml / llms.txt. False also means meta noindex,follow
   on both React and middleware (utility pages such as login/sponsored). */
  indexable: boolean;
  changefreq: "daily" | "weekly" | "monthly" | "yearly";
  priority: number;
}

export const STATIC_ROUTES: StaticRoute[] = [
  {
    path: "/",
    title: "Global Remote Jobs Labelled by Who Can Apply",
    description:
      "Search live fully remote jobs free, from anywhere in the world. Every role is labelled worldwide, region or country, so you only open jobs you can actually apply to.",
    indexable: true,
    changefreq: "daily",
    priority: 1.0,
  },
  {
    path: "/jobs/in",
    title: "Remote Jobs by Country: Who Can Apply",
    description:
      "Find fully remote jobs open to your country or region. Eligibility is labelled from the employer's own listing — no guesswork, no wasted applications.",
    indexable: true,
    changefreq: "daily",
    priority: 0.8,
  },
  {
    path: "/remote-jobs",
    title: "Remote Jobs by Type: Engineering, Design & More",
    description:
      "Browse live remote jobs by field — engineering, design, product, data, marketing, sales, support and more — each labelled by who can apply.",
    indexable: true,
    changefreq: "daily",
    priority: 0.8,
  },
  {
    path: "/remote-jobs/level",
    title: "Remote Jobs by Level: Junior to Senior",
    description:
      "Browse live fully remote jobs by seniority — entry-level, junior and senior roles — each labelled by who can apply.",
    indexable: true,
    changefreq: "daily",
    priority: 0.7,
  },
  {
    path: "/remote-jobs/skill",
    title: "Remote Jobs by Skill: Python, React, SEO & More",
    description:
      "Browse live fully remote jobs by skill — Python, React, SEO, DevOps, backend and more — each labelled by who can apply.",
    indexable: true,
    changefreq: "daily",
    priority: 0.7,
  },
  {
    path: "/companies",
    title: "Companies Hiring Remotely",
    description:
      "The permanent directory of companies that have hired remotely on Eplicant: hiring companies first, how many roles each has open, and which are open worldwide. Companies stay listed when they are not hiring. Search free.",
    indexable: true,
    changefreq: "daily",
    priority: 0.7,
  },
  {
    path: "/events",
    title: "Remote Work Events: Virtual Career Fairs & Conferences",
    description:
      "Verified remote work events: virtual career fairs you can attend online and physical remote-work, nomad and hiring conferences worldwide. Filter by month, location, physical vs virtual, or free vs paid ticket cost.",
    indexable: true,
    changefreq: "weekly",
    priority: 0.8,
  },
  {
    path: "/faq",
    title: "Remote Jobs FAQ: Eligibility & Applying",
    description:
      "How Eplicant works: eligibility labels, where jobs come from, what is free and what costs $6, and how employers post a featured remote job or list a company.",
    indexable: true,
    changefreq: "monthly",
    priority: 0.4,
  },
  {
    path: "/tools",
    title: "Remote Salary Calculator: Real Pay by Role",
    description:
      "What do remote jobs actually pay? Real salary benchmarks by role and experience, built from published ranges on live listings.",
    indexable: true,
    changefreq: "weekly",
    priority: 0.6,
  },
  {
    path: "/blog",
    title: "Remote Work Advice: Interviews, CVs & Pay",
    description:
      "Practical advice for remote job seekers: interview tips, CV and resume help, salary guides and how to spot legitimate remote work.",
    indexable: true,
    changefreq: "daily",
    priority: 0.7,
  },
  {
    path: "/newsletter",
    title: "Weekly Remote Jobs Newsletter — Free",
    description:
      "One free email a week with new fully remote jobs, labelled by who can apply. No spam, unsubscribe in one click.",
    indexable: true,
    changefreq: "weekly",
    priority: 0.6,
  },
  {
    path: "/submit",
    title: "Post a Featured Remote Job ($25) or List Your Company ($49)",
    description:
      "Post a featured fully remote job on Eplicant for $25 for 30 days at the top, free for every applicant to apply to, or list your company or product featured for $49 for 30 days.",
    indexable: true,
    changefreq: "monthly",
    priority: 0.6,
  },
  {
    path: "/pricing",
    title: "Pricing: Apply Links, Contacts & Resume Checks",
    description:
      "Searching Eplicant is free. Every apply link and founder & HR contact where available is free for everyone. AI resume checks: 2 free, then a one-time $6 pass.",
    indexable: true,
    changefreq: "monthly",
    priority: 0.7,
  },
  {
    path: "/resume-check",
    title: "AI Resume Checker for Remote Jobs",
    description:
      "Score your resume against any job description: match score, missing keywords, gaps and rewritten bullets. Unlimited checks for members.",
    indexable: true,
    changefreq: "monthly",
    priority: 0.7,
  },
  {
    path: "/answers",
    title: "Is Eplicant Legit? Eligibility, Contacts & Membership Answers",
    description:
      "Direct answers: is Eplicant legit, what is free and what costs $6, and how eligibility labels work.",
    indexable: true,
    changefreq: "monthly",
    priority: 0.6,
  },
  {
    path: "/statistics",
    title: "Remote Work Statistics 2027: Who Can Apply",
    description:
      "Live remote work statistics from Eplicant's own listings: how many fully remote jobs are open worldwide, by country and by field, and how many companies are hiring. Dated, with methodology.",
    indexable: true,
    changefreq: "daily",
    priority: 0.7,
  },
  {
    path: "/remote-jobs-worldwide",
    title: "Remote Jobs Open Worldwide: Anyone Can Apply",
    description:
      "Live fully remote jobs employers explicitly labelled open worldwide — anyone, anywhere can apply, on every continent. Eligibility and salary shown per listing.",
    indexable: true,
    changefreq: "daily",
    priority: 0.8,
  },
  {
    path: "/remote-jobs-with-salary",
    title: "Remote Jobs With Salary Stated by Employer",
    description:
      "Live fully remote jobs that publish a salary in the employer's own listing — no estimated pay. Who can apply and the stated salary on every listing.",
    indexable: true,
    changefreq: "daily",
    priority: 0.8,
  },
  {
    path: "/remote-jobs-in-europe",
    title: "Remote Jobs in Europe: Worldwide & Europe-Labelled",
    description:
      "Remote jobs open to applicants in Europe: roles employers explicitly labelled worldwide, Europe, EMEA or for a named European country, each labelled by who can apply.",
    indexable: true,
    changefreq: "daily",
    priority: 0.7,
  },
  {
    path: "/remote-jobs-in-asia",
    title: "Remote Jobs in Asia: Worldwide & Asia-Labelled Roles",
    description:
      "Remote jobs open to applicants in Asia: roles employers explicitly labelled worldwide, Asia, APAC or for a named Asian country, each labelled by who can apply.",
    indexable: true,
    changefreq: "daily",
    priority: 0.7,
  },
  {
    path: "/remote-jobs-in-north-america",
    title: "Remote Jobs in North America: US & Canada Roles",
    description:
      "Remote jobs open to applicants in North America: roles employers explicitly labelled worldwide, North America, United States or Canada, labelled by who can apply.",
    indexable: true,
    changefreq: "daily",
    priority: 0.7,
  },
  {
    path: "/remote-jobs-in-south-america",
    title: "Remote Jobs in South America: LATAM-Labelled Roles",
    description:
      "Remote jobs open to applicants in South America: roles employers explicitly labelled worldwide, Latin America or LATAM, each labelled by who can apply.",
    indexable: true,
    changefreq: "daily",
    priority: 0.7,
  },
  {
    path: "/remote-jobs-in-oceania",
    title: "Remote Jobs in Oceania: Australia & APAC Roles",
    description:
      "Remote jobs open to applicants in Oceania: roles employers explicitly labelled worldwide, Australia, New Zealand or APAC, each labelled by who can apply.",
    indexable: true,
    changefreq: "daily",
    priority: 0.7,
  },
  {
    path: "/remote-jobs-for-africans",
    title: "Remote Jobs for Africans: Worldwide & Africa-Labelled Roles",
    description:
      "Remote jobs open to applicants in Africa: roles employers explicitly labelled worldwide or for a named African country or region, each labelled by who can apply.",
    indexable: true,
    changefreq: "daily",
    priority: 0.6,
  },
  {
    path: "/alternatives",
    title: "Remote Job Board Alternatives, Compared Honestly",
    description:
      "Remotive, Remote OK, We Work Remotely, Wellfound and Eplicant compared: cost, eligibility labels, applying, contacts — including where Eplicant loses.",
    indexable: true,
    changefreq: "monthly",
    priority: 0.6,
  },
  {
    path: "/vs/remotive",
    title: "Eplicant vs Remotive: Which Remote Job Board Fits?",
    description:
      "Eplicant vs Remotive compared honestly: free preview vs free search, eligibility labels, pricing, contacts and resume checks — and where Remotive wins.",
    indexable: true,
    changefreq: "monthly",
    priority: 0.6,
  },
  {
    path: "/vs/remoteok",
    title: "Eplicant vs Remote OK: Which Remote Job Board Fits?",
    description:
      "Eplicant vs Remote OK compared honestly: volume and filters vs eligibility labels, pricing, contacts and resume checks — and where Remote OK wins.",
    indexable: true,
    changefreq: "monthly",
    priority: 0.6,
  },
  {
    path: "/vs/we-work-remotely",
    title: "Eplicant vs We Work Remotely: Which Board Fits?",
    description:
      "Eplicant vs We Work Remotely compared honestly: free applying vs eligibility labels, pricing, contacts and resume checks — and where WWR wins.",
    indexable: true,
    changefreq: "monthly",
    priority: 0.6,
  },
  {
    path: "/vs/wellfound",
    title: "Eplicant vs Wellfound: Which Job Board Fits You?",
    description:
      "Eplicant vs Wellfound compared honestly: free startup applying vs remote-only eligibility labels, pricing, contacts and resume checks.",
    indexable: true,
    changefreq: "monthly",
    priority: 0.6,
  },
  {
    path: "/tracker",
    title: "Job Tracker — Saved & Applied Remote Jobs",
    description: "Track saved and applied remote jobs on this browser, free with no account: stages, private notes and shareable boards.",
    indexable: false,
    changefreq: "monthly",
    priority: 0.3,
  },
  {
    path: "/saved",
    title: "Saved Remote Jobs",
    description: "Your saved remote jobs and application tracker on Eplicant.",
    indexable: false,
    changefreq: "monthly",
    priority: 0.3,
  },
  {
    path: "/board",
    title: "Shared Remote Job Board",
    description: "A shared shortlist of remote jobs on Eplicant. Apply links are free for everyone.",
    indexable: false,
    changefreq: "monthly",
    priority: 0.3,
  },
  {
    path: "/profile",
    title: "Profile — Payments & Subscription",
    description: "Manage your Eplicant membership, payments and subscription.",
    indexable: false,
    changefreq: "monthly",
    priority: 0.3,
  },
  {
    path: "/login",
    title: "Sign in",
    description: "Sign in to Eplicant.",
    indexable: false,
    changefreq: "monthly",
    priority: 0.3,
  },
  {
    path: "/sponsored",
    title: "List Your Company or Product — Featured on Eplicant",
    description:
      "Put your company or product at the top of Eplicant's remote job board for 30 days for $49 via Gumroad.",
    indexable: true,
    changefreq: "monthly",
    priority: 0.6,
  },
  {
    path: "/write-for-us",
    title: "Write for Us: Guest Posts on Remote Work",
    description:
      "Pitch a sponsored article or a free guest post for Eplicant on remote work, remote hiring, the remote job search or distributed teams: topics, guidelines, and how to pitch.",
    indexable: true,
    changefreq: "monthly",
    priority: 0.5,
  },
  {
    path: "/about",
    title: "About Eplicant: Honest Eligibility Labels",
    description:
      "Eplicant collects live fully remote roles from employers' hiring systems and labels every listing by who can apply — worldwide, region or country.",
    indexable: true,
    changefreq: "yearly",
    priority: 0.4,
  },
  {
    path: "/contact",
    title: "Contact Eplicant: Partnerships & Feedback",
    description:
      "Contact the Eplicant team about partnerships, feedback, listing corrections or questions about remote jobs and eligibility labels.",
    indexable: true,
    changefreq: "yearly",
    priority: 0.3,
  },
  {
    path: "/terms",
    title: "Terms of Service: Using Eplicant",
    description:
      "The terms governing your use of Eplicant: searching remote jobs, membership, apply links, listings and acceptable use of the board.",
    indexable: true,
    changefreq: "yearly",
    priority: 0.2,
  },
  {
    path: "/privacy",
    title: "Privacy Policy: Your Data on Eplicant",
    description:
      "How Eplicant collects, uses and protects your information: accounts, newsletter, analytics, membership payments and your choices.",
    indexable: true,
    changefreq: "yearly",
    priority: 0.2,
  },
  {
    path: "/admin/newsletter",
    title: "Admin — Newsletter",
    description: "Owner-only newsletter and daily email controls.",
    indexable: false,
    changefreq: "monthly",
    priority: 0.1,
  },
  {
    path: "/admin/events",
    title: "Admin — Events",
    description: "Owner-only event controls.",
    indexable: false,
    changefreq: "monthly",
    priority: 0.1,
  },
  {
    path: "/admin/enrich-emails",
    title: "Admin — Email Enrichment",
    description: "Owner-only email enrichment controls.",
    indexable: false,
    changefreq: "monthly",
    priority: 0.1,
  },
];

export function getStaticRoute(path: string): StaticRoute | undefined {
  return STATIC_ROUTES.find((r) => r.path === path);
}
