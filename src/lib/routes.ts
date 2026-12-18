/**
 * Static route registry. Feeds the router, the sitemap, llms.txt and the
 * edge prerenderer so the three can never disagree about what exists.
 */

export interface StaticRoute {
  path: string;
  title: string;
  description: string;
  /** Include in sitemap.xml / llms.txt. False also means meta noindex,follow
   on both React and middleware (utility/legal pages: contact, terms, privacy). */
  indexable: boolean;
  changefreq: "daily" | "weekly" | "monthly" | "yearly";
  priority: number;
}

export const STATIC_ROUTES: StaticRoute[] = [
  {
    path: "/",
    title: "Remote Jobs Labelled by Who Can Apply",
    description:
      "Live fully remote jobs from employers' own hiring systems, each labelled by who can apply: worldwide, a named region, or a named country.",
    indexable: true,
    changefreq: "daily",
    priority: 1.0,
  },
  {
    path: "/jobs/in",
    title: "Remote Jobs by Country",
    description:
      "Browse fully remote jobs by the country or region you can work from — every role labelled by who can actually apply.",
    indexable: true,
    changefreq: "daily",
    priority: 0.8,
  },
  {
    path: "/remote-jobs",
    title: "Remote Jobs by Type",
    description:
      "Browse fully remote jobs by field — engineering, design, product, data, marketing, sales, support, operations, finance and HR — with salary data and hiring advice.",
    indexable: true,
    changefreq: "daily",
    priority: 0.8,
  },
  {
    path: "/companies",
    title: "Companies Hiring Remotely",
    description:
      "Browse companies with live fully remote roles, including how many roles are open to candidates worldwide.",
    indexable: true,
    changefreq: "daily",
    priority: 0.7,
  },
  {
    path: "/faq",
    title: "Frequently Asked Questions",
    description:
      "How Eplicant works: worldwide eligibility labels, where jobs come from, how fresh listings are, and how to post a remote job.",
    indexable: true,
    changefreq: "monthly",
    priority: 0.4,
  },
  {
    path: "/tools",
    title: "Remote Salary Insights Calculator",
    description:
      "Real pay benchmarks for remote roles by job family and experience level, built from published salary ranges on live listings.",
    indexable: true,
    changefreq: "weekly",
    priority: 0.6,
  },
  {
    path: "/blog",
    title: "Career Advice for Remote Workers",
    description:
      "Practical career advice for remote job seekers: interview tips, salary guides, CV advice and how to find legitimate remote work.",
    indexable: true,
    changefreq: "daily",
    priority: 0.7,
  },
  {
    path: "/newsletter",
    title: "Weekly Newsletter",
    description:
      "A weekly digest of new fully remote jobs, delivered to your inbox.",
    indexable: true,
    changefreq: "weekly",
    priority: 0.6,
  },
  {
    path: "/submit",
    title: "Post a Remote Job — Free",
    description:
      "Post a fully remote role for free. No account needed, live immediately.",
    indexable: true,
    changefreq: "monthly",
    priority: 0.6,
  },
  {
    path: "/pricing",
    title: "Pricing — Apply Links, Founder & Hiring Manager Contacts and Resume Checks",
    description:
      "Searching Eplicant is free. Members get every apply link, founder and hiring manager contacts and unlimited AI resume checks, from a $6 7-day pass.",
    indexable: true,
    changefreq: "monthly",
    priority: 0.7,
  },
  {
    path: "/resume-check",
    title: "AI Resume Check — Unlimited for Members",
    description:
      "Check your resume against any job description with AI: match score, missing keywords, gaps and rewritten bullets. Unlimited checks for Eplicant members.",
    indexable: true,
    changefreq: "monthly",
    priority: 0.7,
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
    title: "List Your Company — Sponsored Card",
    description:
      "Put your company or product at the top of Eplicant's remote job board for 30 days. $45, no account needed.",
    indexable: true,
    changefreq: "monthly",
    priority: 0.6,
  },
  {
    path: "/about",
    title: "About",
    description:
      "Eplicant collects live fully remote roles from employers' hiring systems and labels every listing by who can apply, wherever they live.",
    indexable: true,
    changefreq: "yearly",
    priority: 0.4,
  },
  {
    path: "/contact",
    title: "Contact",
    description:
      "Contact the Eplicant team for partnerships, feedback, or questions about remote jobs.",
    indexable: false,
    changefreq: "yearly",
    priority: 0.3,
  },
  {
    path: "/terms",
    title: "Terms of Service",
    description: "The terms governing your use of Eplicant.",
    indexable: false,
    changefreq: "yearly",
    priority: 0.2,
  },
  {
    path: "/privacy",
    title: "Privacy Policy",
    description: "How Eplicant collects, uses and protects your information.",
    indexable: false,
    changefreq: "yearly",
    priority: 0.2,
  },
];

export function getStaticRoute(path: string): StaticRoute | undefined {
  return STATIC_ROUTES.find((r) => r.path === path);
}
