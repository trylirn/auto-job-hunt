// Homepage/FAQ copy. Lives in a plain data file (no imports) so the SEO
// renderer can show the same questions to crawlers as the React page.

export const HOME_FAQS: { question: string; answer: string }[] = [
  {
    question: "What does “worldwide” mean on Eplicant?",
    answer:
      "It means the employer stated in their own listing that the role is open to candidates anywhere in the world. If a role is limited to a region or named countries, the listing is labelled with that restriction instead — we never guess eligibility from the word “remote”.",
  },
  {
    question: "Where do the jobs come from?",
    answer:
      "From employers' own hiring systems — Greenhouse, Lever, Ashby, Breezy, Workable, Recruitee, SmartRecruiters, Personio, Teamtailor and other employer hiring systems. We regularly check those feeds, add new roles as they appear. A role that disappears leaves live lists and counts at once; its page stays briefly with a clear Closed label and similar live jobs, then is removed.",
  },
  {
    question: "Do I apply through Eplicant?",
    answer:
      "No. Searching Eplicant is free. A free account includes 2 AI resume checks. The apply link and founder & HR contacts where available (coming soon for more companies, rolling out in batches) are free for everyone; AI resume checks are 2 free, then a one-time $6 pass for unlimited checks for 30 days; the Apply button then takes you to the employer's own application page, where you apply directly. There is no fee per application, and Eplicant never collects your application.",
  },
  {
    question: "Why does a job say “eligibility not stated”?",
    answer:
      "Because the employer wrote only “remote” without saying where candidates may live. It may still be open to you — but check the application page before investing time in a full application.",
  },
  {
    question: "How fresh are the listings?",
    answer:
      "Each listing shows when it was posted by the employer, and the board regularly checks employer feeds. When a role vanishes from the employer's feed, it leaves live lists immediately and its page is marked Closed before removal.",
  },
  {
    question: "Can I post a job?",
    answer:
      "Yes — a featured job posting is paid via Gumroad (pricing at checkout) and sits at the top of the board for 30 days. State clearly where candidates may live (worldwide, named regions, or named countries) so the right people apply. Companies and products can also list in the Featured strip for 30 days. Use the Post job / List company link in the header.",
  },
  {
    question: "I found a suspicious listing — what do I do?",
    answer:
      "Walk away and report it via the link on the listing page. A real employer will never ask you to pay for equipment, training or an application, or move you to a chat app to “interview”.",
  },
];
