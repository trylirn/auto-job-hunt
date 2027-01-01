export interface GuideSection {
  heading: string;
  paragraphs: string[];
  list?: string[];
}

export interface GuideFaq {
  question: string;
  answer: string;
}

export interface Guide {
  slug: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  intro: string;
  /** Short direct-answer summary rendered at the top of the guide. */
  takeaways: string[];
  /** Visible FAQ section; also emitted as FAQPage schema. Keep answers
   *  honest and free of pricing amounts (AEO rule, 2026-12-23). */
  faqs: GuideFaq[];
  /** ISO date (YYYY-MM-DD) the guide content was last reviewed. */
  updated: string;
  sections: GuideSection[];
  /** External sources cited in the guide, rendered as clickable links. */
  sources?: { label: string; url: string }[];
  related: { label: string; to: string }[];
}

export const GUIDES: Guide[] = [
  {
    slug: "find-legitimate-remote-jobs",
    title: "How to find a legitimate remote job (and spot scams)",
    metaTitle: "How to Find a Legitimate Remote Job and Spot Scams",
    metaDescription:
      "A practical guide to finding real remote jobs: where to look, how to check an employer, and the warning signs of remote job scams.",
    intro:
      "Remote work is popular, and that makes it a target. For every real remote role there are fake listings built to collect personal data or money. This guide explains where genuine remote jobs come from, how to check an employer in a few minutes, and the signs that a listing is not what it claims to be.",
    takeaways: [
      "Real employers post on their own careers page, usually through an applicant tracking system such as Greenhouse, Lever, Ashby or Breezy. Find the same role there before you apply.",
      "Check the employer first: its own website, staff on LinkedIn, and a recruiter email address on the company domain, not a free email account.",
      "Never pay to start a job. Requests for training, equipment or background-check fees, or a cheque to buy equipment, are classic scam signs.",
      "A location restriction on a remote listing is usually a good sign, not a bad one: real employers must run payroll and follow employment law where you live.",
      "Keep ID documents and bank details back until you have a signed offer from a company you have checked.",
    ],
    faqs: [
      {
        question: "How can I tell if a remote job listing is legitimate?",
        answer:
          "Find the same role on the company's own website, ideally on a careers page linked from its homepage and powered by a known applicant tracking system. Then check that the company has real staff profiles, that any recruiter email comes from the company domain, and that the listing names a team, duties and a location or eligibility rule. A listing you cannot trace back to the employer should be treated as unverified.",
      },
      {
        question: "Should I ever pay for training or equipment before starting a remote job?",
        answer:
          "No. A legitimate employer does not ask a new hire to pay for training, software, equipment or a background check before starting, and never sends a cheque for equipment with instructions to return part of the money. Those requests are among the most common remote job scam patterns. Stop replying and report the listing where you found it.",
      },
      {
        question: "Why do remote jobs say \"Remote – United States\" or name specific countries?",
        answer:
          "Because remote does not mean hireable from anywhere. Companies must run payroll, withhold taxes and follow employment law in the country where you live, so many roles are open only to named countries, regions or time zones. If you live outside the named area, applying is usually wasted effort unless the listing says the company hires through an employer of record in your country.",
      },
      {
        question: "What personal information is safe to share when applying?",
        answer:
          "An application normally needs your CV, a cover letter and contact details. Keep national ID documents, bank details and tax numbers back until you have a signed written offer from a company you have verified. If a supposed recruiter asks for those before an offer exists, or contacts you about a role you never applied to, treat it as a scam until proven otherwise.",
      },
      {
        question: "What should I do if I think I have found a remote job scam?",
        answer:
          "Stop replying, do not send money or documents, and report the listing to the site where you found it. If you have already shared bank details, contact your bank straight away. Keeping a simple tracker of where you applied, with dates and links, makes suspicious messages much easier to spot.",
      },
    ],
    updated: "2026-12-25",
    sections: [
      {
        heading: "Start where real employers post",
        paragraphs: [
          "Most established companies publish jobs on their own careers page, and that page is usually powered by an applicant tracking system such as Greenhouse, Lever, Ashby or Breezy. A listing that leads to one of these systems, on a page linked from the company's own website, is a strong sign the role is real.",
          "Eplicant lists jobs taken directly from employers' own job boards, so each listing points to the place the company actually reviews applications. Whatever site you use, the safest habit is the same: before you apply, find the job on the company's own website.",
        ],
      },
      {
        heading: "Check the employer in five minutes",
        paragraphs: ["A short check removes most of the risk. Before sending anything:"],
        list: [
          "Open the company's website directly (type the address yourself) and look for a careers page that lists the same role.",
          "Look for the company on LinkedIn. Real employers have staff profiles with a work history, not just a logo and a few followers.",
          "Check that the email address you are contacted from matches the company's domain. Recruiters at real companies rarely use free email accounts.",
          "Search the company name with words like \"scam\" or \"reviews\" to see whether others have reported problems.",
        ],
      },
      {
        heading: "Warning signs of a remote job scam",
        paragraphs: [
          "Scams tend to follow the same patterns. One sign alone is not proof, but two or three together should stop you:",
        ],
        list: [
          "You are offered the job without an interview, or after a chat-only interview on a messaging app.",
          "You are asked to pay for training, equipment, a background check or software before you start.",
          "You are sent a cheque to buy equipment and asked to return part of the money.",
          "The pay is far above the going rate for very simple work, such as \"data entry\" or \"package reshipping\".",
          "They ask for your bank details, ID documents or tax number before a written offer exists.",
          "The listing is vague: no team, no manager, no clear duties, and a lot of urgency.",
        ],
      },
      {
        heading: "Read the location line carefully",
        paragraphs: [
          "A real remote listing is often limited by where you live. Companies have to run payroll and follow employment law, so many \"remote\" roles are open only to people in certain countries or time zones. That restriction is a good sign: scammers rarely bother with it. If a listing says \"Remote – United States\" and you live elsewhere, it is usually not worth applying unless the listing says it hires through an employer of record.",
        ],
      },
      {
        heading: "Protect yourself while you apply",
        paragraphs: [
          "Share only what an application needs: your CV, a cover letter and contact details. Keep your national ID, bank details and copies of documents until you have a signed offer from a company you have checked. Use a separate email address for job hunting so you can spot unexpected messages easily.",
          "If you think you have found a scam, stop replying, do not send money, and report the listing to the site where you found it. If you have already shared bank details, contact your bank straight away.",
        ],
      },
      {
        heading: "A simple routine that works",
        paragraphs: [
          "Pick a few fields you are qualified for, check for new listings each morning, and apply to roles you can verify on the employer's own site. A small number of well-researched applications to real companies will get you further than dozens of quick ones sent to listings you can't trace.",
        ],
      },
      {
        heading: "Keep a record of where you applied",
        paragraphs: [
          "A simple tracker — company, role, date, eligibility, link and status — protects you twice. It stops duplicate applications, and it makes a suspicious message easy to spot: if a 'recruiter' contacts you about a role you never applied to, or from an address that does not match the company you applied to, treat it as a scam until proven otherwise. Note the eligibility label too, so you can see which countries and regions are actually producing replies for your field and focus your effort there.",
        ],
      },
    ],
    related: [
      { label: "Remote job interview tips", to: "/guides/remote-job-interview-tips" },
      { label: "Writing a CV for remote roles", to: "/guides/remote-cv-guide" },
      { label: "Browse remote jobs", to: "/" },
    ],
  },
  {
    slug: "remote-job-interview-tips",
    title: "Remote job interview tips",
    metaTitle: "Remote Job Interview Tips: How to Prepare and Stand Out",
    metaDescription:
      "How to prepare for a remote job interview: video setup, the questions remote employers ask, take-home tasks and following up.",
    intro:
      "A remote interview tests two things at once: whether you can do the job, and whether you can do it without someone looking over your shoulder. Remote employers watch how you communicate, how you plan your time and how you handle the tools you will use every day. This guide covers how to prepare for each stage.",
    takeaways: [
      "A remote interview tests the job and the way you work: communication, planning and tool fluency are being judged alongside your experience.",
      "Test the meeting link, camera, microphone and connection the day before, and keep a phone hotspot as a backup.",
      "Prepare a short, specific example for each remote-work question: organising your day, being blocked while teammates are offline, written updates and time-zone handovers.",
      "Answer in situation, task, action, result form, keep answers to about two minutes, and let the interviewer ask follow-ups.",
      "State where you live, your time zone and your overlap hours early, so eligibility never becomes a surprise at offer stage.",
      "Follow up in writing within a day: it is a live sample of the written communication remote teams rely on.",
    ],
    faqs: [
      {
        question: "How should I prepare for a remote job interview?",
        answer:
          "Test everything the day before: join the meeting link early, check the camera sits at eye level with light facing you, use headphones with a microphone, silence notifications and line up a backup connection such as a phone hotspot. Then prepare short examples of your work, research the company, and have questions ready about overlap hours, onboarding and how decisions are documented.",
      },
      {
        question: "What questions do remote employers ask that office employers do not?",
        answer:
          "Expect questions about working without supervision: how you organise your day when nobody sets your schedule, what you did when you were blocked and the right person was offline, how you keep teammates updated, how you have handled handovers across time zones, and what your home work setup looks like. A specific example beats a general claim for each one.",
      },
      {
        question: "How long should my interview answers be?",
        answer:
          "About two minutes each is a good target on video. Structure answers as situation, task, action, result, include numbers where you can, and pause so the interviewer can ask a follow-up. Concise, well-organised answers are themselves evidence that you will write clear updates as a remote teammate.",
      },
      {
        question: "How do I handle a take-home task or written exercise?",
        answer:
          "Read the brief twice, ask questions early if anything is unclear, and keep to the suggested time rather than gold-plating. Include a short note explaining your choices, your assumptions and what you would do with more time. Remote employers often weigh that note as heavily as the work itself, because it mirrors how you would communicate on the job.",
      },
      {
        question: "When should I raise location, eligibility and time-zone overlap?",
        answer:
          "Early: in your application if possible, and again when scheduling. State where you live, your time zone and the hours you can overlap with the team. If the listing does not state which locations the company can hire in, asking politely protects you from completing several interview rounds for a role you cannot legally be hired into, and it signals professionalism rather than doubt.",
      },
      {
        question: "What should I ask the interviewer, and how should I follow up?",
        answer:
          "Ask which hours the team overlaps each day, how decisions are written down, how new hires are onboarded remotely, whether equipment or a home-office budget is provided, and how performance is measured. Afterwards, send a short thank-you email within a day that mentions one thing you discussed and restates your interest: it is exactly the kind of written communication remote employers are hiring for.",
      },
    ],
    updated: "2026-12-25",
    sections: [
      {
        heading: "Get the setup right before the call",
        paragraphs: [
          "Technical problems take time away from your answers, so test everything the day before. Join the meeting link early to check the software works on your device.",
        ],
        list: [
          "A stable internet connection. Use a cable if your Wi-Fi is unreliable, and keep a phone hotspot as a backup.",
          "A camera at eye level and light facing you, not behind you.",
          "Headphones with a microphone to cut echo and background noise.",
          "A quiet room and notifications switched off on every device.",
        ],
      },
      {
        heading: "Questions remote employers ask",
        paragraphs: [
          "Besides the usual questions about your experience, expect questions about how you work on your own. Prepare a short, specific example for each:",
        ],
        list: [
          "How do you organise your day when nobody sets your schedule?",
          "Tell us about a time you were blocked and the right person was offline. What did you do?",
          "How do you keep teammates updated on your progress?",
          "Have you worked across time zones? How did you handle handovers?",
          "What does your work setup look like?",
        ],
      },
      {
        heading: "Answer with examples, in a clear structure",
        paragraphs: [
          "Use the situation, task, action, result structure: briefly describe the situation, what you had to do, what you did, and what happened. Give numbers where you can. Remote teams rely on written updates, so concise, well-organised answers show you will be easy to work with.",
          "Keep answers to about two minutes. Video calls make long answers harder to follow, and pausing to let the interviewer ask a follow-up keeps it a conversation.",
        ],
      },
      {
        heading: "Take-home tasks and written exercises",
        paragraphs: [
          "Many remote employers set a take-home task or written exercise because it is close to the real work. Read the brief twice, ask questions early if anything is unclear, and keep to the suggested time. Include a short note explaining your choices, what you would do with more time, and any assumptions you made. That note is often weighed as heavily as the work itself.",
        ],
      },
      {
        heading: "Questions to ask them",
        paragraphs: ["Good questions also help you decide whether the job suits you:"],
        list: [
          "Which hours, if any, does the team overlap each day?",
          "How are decisions written down and shared?",
          "How do new hires get onboarded remotely?",
          "Is equipment or a home-office budget provided?",
          "How is performance measured?",
        ],
      },
      {
        heading: "Follow up in writing",
        paragraphs: [
          "Send a short thank-you email within a day. Mention one thing you discussed and restate why you are interested. It is a small piece of written communication, which is exactly the skill remote employers are looking for.",
        ],
      },
      {
        heading: "Show eligibility and overlap early",
        paragraphs: [
          "Remote interviews quietly test logistics as well as skill. State where you live, your time zone and the hours you can overlap with the team early in the process, ideally in your application and again when scheduling, so nobody discovers an eligibility problem at offer stage. If the role is limited to named countries or a region, confirm you are inside it; if eligibility was not stated in the listing, ask politely which locations the company can hire in. That question signals professionalism, not doubt, and it protects you from completing several interview rounds for a role you cannot legally be hired into.",
          "Prepare one example of asynchronous work in depth: a decision you documented, a handover you wrote, or a project you moved forward while teammates were offline. Remote employers are listening for written clarity, ownership without supervision and realistic communication habits. End the process the way you would work in the job — a concise written follow-up, delivered when you said it would be, that summarises what you discussed and what you would do first.",
        ],
      },
    ],
    related: [
      { label: "Working across time zones", to: "/guides/working-across-time-zones" },
      { label: "Writing a CV for remote roles", to: "/guides/remote-cv-guide" },
      { label: "Career advice articles", to: "/blog" },
    ],
  },
  {
    slug: "remote-cv-guide",
    title: "Writing a CV for remote roles",
    metaTitle: "How to Write a CV for Remote Jobs",
    metaDescription:
      "How to write a CV that works for remote jobs: what to highlight, how to show you work well on your own, and formatting that passes applicant tracking systems.",
    intro:
      "Remote roles attract applicants from many countries, so a CV has to stand out quickly and show that you can work well without an office around you. The basics of a good CV still apply. This guide covers what to change for remote applications.",
    takeaways: [
      "Put your country and time zone at the top, next to your name, target title and contact links: eligibility is the recruiter's first question.",
      "Prove remote readiness with evidence in your experience bullets, not claims in a skills list.",
      "Lead with results and numbers, and group the remote tools you know well in one short line.",
      "Keep the layout single-column with standard headings so applicant tracking systems read it correctly.",
      "Tailor the summary and bullet order for every application, and keep the CV to one or two pages.",
    ],
    faqs: [
      {
        question: "What should a CV for remote jobs include that an office CV might not?",
        answer:
          "Your country and time zone near the top, evidence that you can manage your own time and communicate in writing, and the remote tools you know well, such as Slack, Notion, Jira, GitHub or Google Workspace. A two- or three-line summary matched to the role helps a recruiter place you quickly among applicants from many countries.",
      },
      {
        question: "How do I show I can work remotely if I have never had a remote job?",
        answer:
          "Use evidence from any setting: leading work across locations, writing documentation others rely on, delivering a project without close supervision, or collaborating with clients or teammates in other places. Put that evidence inside your experience bullets, where it is credible, rather than claiming \"self-motivated\" in a skills list.",
      },
      {
        question: "How do I format a CV so applicant tracking systems can read it?",
        answer:
          "Use a single column with standard headings such as Experience, Education and Skills, keep text out of images, tables and text boxes, and send a PDF or Word file unless the listing asks for something else. Include words from the job description where they honestly describe your experience.",
      },
      {
        question: "Why does my location matter on a remote CV?",
        answer:
          "Because a worldwide role, a regional role and a single-country role are three different competitions. Applying outside the named eligibility area usually ends in automatic rejection however strong the CV is. Stating your country, time zone and overlap hours up front removes the recruiter's biggest uncertainty before they read further.",
      },
      {
        question: "How long should a remote CV be, and should I tailor it?",
        answer:
          "One or two pages, tailored every time. Remote listings attract many applicants, so spend about ten minutes per application adjusting your summary and reordering bullets so the most relevant experience comes first. Keeping a master CV with all your results makes that tailoring fast.",
      },
    ],
    updated: "2026-12-25",
    sections: [
      {
        heading: "Put the essentials at the top",
        paragraphs: [
          "Start with your name, the job title you are aiming for, your email, a LinkedIn or portfolio link, and your country and time zone. The time zone matters: many remote employers hire only within certain hours, and stating yours saves them guessing.",
          "Add a two- or three-line summary that matches the role: who you are, your main strength, and the kind of remote work you have done.",
        ],
      },
      {
        heading: "Show you can work remotely",
        paragraphs: [
          "Hiring managers want evidence that you can manage your own time, communicate in writing and deliver without close supervision. Show it in your experience bullets rather than claiming it in a skills list:",
        ],
        list: [
          "\"Led a four-person team across three time zones, with weekly written plans and asynchronous reviews.\"",
          "\"Wrote the onboarding guide used by every new hire in the support team.\"",
          "\"Shipped a payments integration on my own, working with a client team in another country.\"",
        ],
      },
      {
        heading: "Focus on results",
        paragraphs: [
          "Each bullet should say what you did and what changed because of it. Numbers help: revenue, time saved, tickets resolved, satisfaction scores, users reached. If you can't share exact figures, use rough ones or percentages.",
        ],
      },
      {
        heading: "Mention the tools",
        paragraphs: [
          "Remote teams depend on shared tools. Listing the ones you know well, such as Slack, Notion, Jira, Asana, GitHub, Figma or Google Workspace, tells employers you will settle in quickly. Group them in a short tools line instead of scattering them through the CV.",
        ],
      },
      {
        heading: "Format for applicant tracking systems",
        paragraphs: [
          "Most companies on Eplicant use an applicant tracking system that reads your CV before a person does. Keep the layout simple so it reads correctly:",
        ],
        list: [
          "A single column, with standard headings like Experience, Education and Skills.",
          "No text inside images, tables or text boxes.",
          "A PDF or Word file unless the listing asks for something else.",
          "Words from the job description where they honestly describe your experience.",
        ],
      },
      {
        heading: "Tailor every application",
        paragraphs: [
          "Remote listings get many applicants, so a generic CV is easy to pass over. Spend ten minutes per application adjusting your summary and reordering bullets so the most relevant experience comes first. Keep it to one or two pages.",
        ],
      },
      {
        heading: "State eligibility before they have to ask",
        paragraphs: [
          "Put your country and time zone near the top of the CV, and make sure they match the eligibility of every role you apply to. A worldwide role, a region role and a single-country role are three different competitions: applying outside the named area usually ends in an automatic rejection, however strong the CV is. If a listing does not state eligibility, a one-line note in your cover message — where you live, your overlap hours, and that you can be employed there — removes the recruiter's biggest uncertainty before they open the attachment.",
          "Finally, proofread like a remote worker. Your CV is the first sample of the written communication the team will rely on every day, so inconsistent dates, vague bullets and typos argue against you twice. Read it aloud, check that every claim has evidence behind it, and keep a master version with all your results so tailoring each application takes minutes rather than an evening. A short, accurate, eligibility-clear CV beats a long generic one in every remote hiring process.",
        ],
      },
    ],
    related: [
      { label: "Remote job interview tips", to: "/guides/remote-job-interview-tips" },
      { label: "How to find a legitimate remote job", to: "/guides/find-legitimate-remote-jobs" },
      { label: "Browse remote jobs", to: "/" },
    ],
  },
  {
    slug: "remote-salary-guide",
    title: "Remote salary guide",
    metaTitle: "Remote Salary Guide: What Remote Jobs Pay",
    metaDescription:
      "How remote salaries are set, why pay differs by location, and how to use real salary ranges from live remote listings to negotiate.",
    intro:
      "Remote salaries vary more than office salaries because employers handle location differently. Two people doing the same job for the same company can be paid very differently depending on where they live. This guide explains how remote pay is set and how to use real data when you negotiate.",
    takeaways: [
      "Remote pay follows one of three models: location-based, a single global rate, or a small number of regional bands. Ask which one applies to you.",
      "Published salary ranges on live listings are the best evidence of what employers actually plan to pay; compare like with like on family, level and eligibility.",
      "Level usually moves pay more than job family: the mid-level to senior gap is typically larger than the gap between similar fields at one level.",
      "Compare the whole offer, not base salary alone: equity, leave, health cover, pension, equipment budgets and employee-versus-contractor status all change the real value.",
      "Negotiate with a range grounded in published data, with the bottom set at a figure you would happily accept.",
      "Confirm the currency, pay frequency and who covers transfer fees: exchange-rate swings change real income over a year.",
    ],
    faqs: [
      {
        question: "Why do two people in the same remote role earn different salaries?",
        answer:
          "Because most employers adjust pay to where each person lives. Location-based pay, the most common model at large companies, ties salary to the cost of labour in your country or city. A smaller number of companies pay one global rate for a role and level wherever you live, and others use a few regional bands. The model matters as much as the headline figure.",
      },
      {
        question: "Where can I find what remote jobs actually pay?",
        answer:
          "In the salary ranges employers publish on their own listings. Pay transparency laws in places such as California, New York, Colorado and parts of Europe require many employers to publish a range, which makes those ranges direct evidence rather than survey guesses. Aggregating published ranges from live listings by job family and level, as Eplicant's salary insights do, shows what the market is offering right now.",
      },
      {
        question: "Does job level or job family affect remote pay more?",
        answer:
          "Level usually matters more. The gap between a mid-level and a senior role is typically larger than the gap between two similar fields at the same level. Read the job description for years of experience, scope of responsibility and whether you would lead others, then compare published ranges at that level rather than for the title alone.",
      },
      {
        question: "How does eligibility change what a remote role pays?",
        answer:
          "A role open worldwide competes in every labour market and is often priced against a global or regional band, while a single-country role is priced against that country's market and payroll costs. A range that looks low beside a worldwide listing may be normal for your country band, and a generous-looking range may assume a high-cost location you do not live in. Compare ranges with similar eligibility, family and level.",
      },
      {
        question: "What should I compare besides base salary in a remote offer?",
        answer:
          "Equity or bonuses and how they pay out, paid leave and public holiday rules, health cover and pension contributions, home-office and equipment budgets, and whether you are an employee, a contractor or hired through an employer of record. Contractors usually fund their own taxes and benefits, so the same headline figure is worth less than it is for an employee.",
      },
      {
        question: "How do I negotiate a remote salary offer?",
        answer:
          "Give a range based on published data for similar roles at your level and eligibility, with the lower end at a figure you would happily accept. If the employer uses location-based pay, ask which band you fall into, how it is calculated and how it is reviewed. Also confirm the currency you will be paid in, how often, and who pays transfer fees. Evidence plus clarity negotiates better than a confident guess, and most remote employers expect the conversation.",
      },
    ],
    updated: "2026-12-25",
    sections: [
      {
        heading: "The three ways companies set remote pay",
        paragraphs: ["Most employers follow one of three models:"],
        list: [
          "Location-based pay: salary is adjusted to the cost of labour where you live. This is the most common model at large companies.",
          "Single global rate: everyone in the same role and level is paid the same, wherever they live. This is less common and popular with remote-first startups.",
          "Regional bands: a small number of pay zones, such as US, Europe and the rest of the world.",
        ],
      },
      {
        heading: "Use published ranges, not guesses",
        paragraphs: [
          "Pay transparency laws in places like California, New York, Colorado and parts of Europe require many employers to publish a salary range. These ranges are the best evidence you can get, because they show what companies actually plan to pay.",
          "Eplicant's salary insights page collects the published ranges from live remote listings and groups them by job family and level, so you can see what employers are offering right now.",
        ],
      },
      {
        heading: "How level affects pay",
        paragraphs: [
          "Level often matters more than job family. The gap between a mid-level and senior role is usually larger than the gap between two similar fields at the same level. Read the job description to work out the level: years of experience, scope of responsibility, and whether you would lead others.",
        ],
      },
      {
        heading: "Look at the whole offer",
        paragraphs: ["Base salary is only part of the package. Compare:"],
        list: [
          "Equity or bonuses, and how they are paid out.",
          "Paid leave and public holiday rules.",
          "Health cover and pension contributions, which vary a lot for contractors.",
          "Home-office and equipment budgets.",
          "Whether you are an employee, a contractor or hired through an employer of record. Contractors usually pay their own taxes and benefits.",
        ],
      },
      {
        heading: "Negotiating a remote offer",
        paragraphs: [
          "Give a range based on published data for similar roles, and set its lower end at a figure you would happily accept. If the employer uses location-based pay, ask which band you fall into and how it is calculated. Ask politely and back it with evidence; most remote employers expect it.",
        ],
      },
      {
        heading: "Watch the currency",
        paragraphs: [
          "Many remote roles pay in US dollars, euros or pounds. Ask which currency you will be paid in, how often, and who pays transfer fees. Exchange rate swings can change your real income over a year.",
        ],
      },
      {
        heading: "Eligibility changes the salary conversation",
        paragraphs: [
          "The same title can carry very different pay depending on who may apply. A role open worldwide competes for candidates in every labour market and is often priced against a global or regional band, while a single-country role is priced against that country's market and its payroll costs. When you compare published ranges, compare like with like: same family, same level, and similar eligibility. A range that looks low beside a worldwide listing may be normal for the country band you fall into, and a range that looks generous may assume a high-cost location you do not live in.",
          "Use live data rather than memory. Salary insights built from ranges employers publish on current listings show what the market is offering today, including how many listings sit behind each figure. Quote a range, not a single number, set the bottom at a figure you would happily accept, and ask which location band applies to you and how it is reviewed. Evidence plus clarity negotiates better than a confident guess.",
        ],
      },
    ],
    related: [
      { label: "Remote salary insights", to: "/tools" },
      { label: "Remote job interview tips", to: "/guides/remote-job-interview-tips" },
      { label: "Browse remote jobs", to: "/" },
    ],
  },
  {
    slug: "working-across-time-zones",
    title: "Working across time zones",
    metaTitle: "Working Across Time Zones: A Guide for Remote Workers",
    metaDescription:
      "Practical habits for working across time zones on a remote team: overlap hours, asynchronous communication, handovers and protecting your own time.",
    intro:
      "Many remote teams are spread across several time zones. That can mean fewer meetings and long stretches of focused work, but only if the team handles it well. This guide covers habits that help you work well with colleagues who may be asleep while you work.",
    takeaways: [
      "Know your overlap: even two shared hours with your manager and closest teammates is enough if the rest of the work is written down.",
      "Default to asynchronous messages that stand on their own: context, question, deadline, links and a proposed answer in one message.",
      "End your day with a short handover note so colleagues starting theirs do not lose a day waiting.",
      "Keep meetings for live discussion, share agendas in advance, record or note them, and rotate awkward times fairly.",
      "Protect your own hours: clear start and finish times and notifications off outside them beat being always available.",
    ],
    faqs: [
      {
        question: "How much time-zone overlap does a remote team need?",
        answer:
          "Less than most people expect, if communication is written down. Even two hours of overlap with your manager and closest teammates covers quick questions and occasional calls, provided updates, decisions and handovers happen asynchronously. Put your working hours in your calendar and chat profile so people know when to expect a reply.",
      },
      {
        question: "What makes a good asynchronous message?",
        answer:
          "One that can be acted on without a follow-up question: the context, the question and the deadline in a single message, links to the relevant document or ticket, and a proposed answer such as \"I plan to do this unless you object by Thursday.\" Threads keep the discussion together and findable later.",
      },
      {
        question: "How do handovers work across time zones?",
        answer:
          "At the end of your day, leave a short note for colleagues starting theirs: what you finished, what is in progress, what is blocked and what you need from them. That one habit can save a distributed team a whole day of waiting, and it is one of the clearest signs of a healthy remote culture.",
      },
      {
        question: "How should I judge time-zone fit before applying for a remote job?",
        answer:
          "Eligibility labels often encode an overlap requirement: a role open to a named region usually needs shared hours with customers or colleagues there, while a worldwide role may be genuinely asynchronous or may still expect a few shared hours. Work out what the overlap means for your actual day before applying, state your location and realistic overlap hours in your application, and ask about meeting rhythms during interviews.",
      },
      {
        question: "How do I stop time-zone differences stretching my working day?",
        answer:
          "Agree clear start and finish times, turn notifications off outside them, use scheduled messages so you do not wake colleagues, and agree how real emergencies reach you. Revisit the arrangement when daylight-saving changes shift overlap or your closest collaborators change. Being reliable within your hours is worth more than being always available.",
      },
    ],
    updated: "2026-12-25",
    sections: [
      {
        heading: "Know your overlap",
        paragraphs: [
          "Find out which hours you share with your manager and closest teammates. Even two hours of overlap is enough for quick questions and occasional calls if the rest of the work is written down. Put your working hours in your calendar and chat profile so people know when to expect a reply.",
        ],
      },
      {
        heading: "Default to asynchronous communication",
        paragraphs: [
          "When people can't reply straight away, each message has to stand on its own. Write messages someone can act on without a follow-up question:",
        ],
        list: [
          "State the context, the question and the deadline in one message.",
          "Link to the relevant document, ticket or file.",
          "Suggest an answer: \"I plan to do X unless you object by Thursday.\"",
          "Use threads so discussions stay together and are easy to find later.",
        ],
      },
      {
        heading: "Write good handovers",
        paragraphs: [
          "At the end of your day, leave a short note for colleagues starting theirs: what you finished, what's in progress, what's blocked and what you need from them. This simple habit can save a team a whole day of waiting.",
        ],
      },
      {
        heading: "Make meetings count",
        paragraphs: [
          "Keep meetings for discussions that really need live conversation. Share an agenda in advance, record the call or take notes for people who couldn't attend, and rotate meeting times so the same people aren't always on early or late calls.",
        ],
      },
      {
        heading: "Protect your own time",
        paragraphs: [
          "Working with other time zones can stretch your day. Set clear start and finish times, turn off notifications outside them, and agree with your team how real emergencies reach you. Being reliable within your hours is worth more than being always available.",
        ],
      },
      {
        heading: "Tools that help",
        paragraphs: [
          "A world clock in your calendar, scheduled messages so you don't wake colleagues, and a shared document for decisions make cross-time-zone work much easier. Most teams already have these tools; using them consistently is what makes the difference.",
        ],
      },
      {
        heading: "Time zones start before you are hired",
        paragraphs: [
          "Eligibility labels often encode a time-zone requirement. A role open to a named region usually exists because the team needs overlap with customers or colleagues there, while a worldwide role may be genuinely asynchronous or may still expect a few shared hours that the listing should state. Before applying, work out what the overlap would mean for your actual day: a 'flexible' role that needs you online until midnight your time is not flexible in any sense that matters, and discovering that after an offer wastes everyone's effort.",
          "Say your location, time zone and realistic overlap hours in your application, and ask about meeting rhythms during interviews: which hours the team shares, how decisions are documented for people who were asleep, and whether early or late calls rotate. Employers who answer clearly have usually built a healthy distributed culture; employers who cannot describe their own overlap expectations often rely on whoever happens to be online, which quietly penalises the people furthest from headquarters.",
          "Once hired, revisit the arrangement after your first month. Daylight-saving changes shift overlap by an hour twice a year for many teams, projects change who you work with most, and a handover habit that suited one team may need adjusting for another. Small, explicit agreements about hours, response times and emergencies prevent the slow drift into always-on work that burns remote employees out.",
        ],
      },
    ],
    related: [
      { label: "Remote job interview tips", to: "/guides/remote-job-interview-tips" },
      { label: "Remote salary guide", to: "/guides/remote-salary-guide" },
      { label: "Browse remote jobs", to: "/" },
    ],
  },
  {
    slug: "check-remote-job-open-to-your-country",
    title: "How to check whether a remote job is really open to applicants in your country",
    metaTitle: "Is This Remote Job Open to Your Country? How to Check",
    metaDescription:
      "A practical eligibility checklist for remote jobs: read the listing, the application form and the hiring model to confirm your country is accepted before you apply.",
    intro:
      "A remote job advert can look open to everyone while quietly excluding most countries. The word \"remote\" describes where the work happens, not where you may live while doing it. This guide gives you a short evidence checklist: what to look for in the listing, what the application form reveals, and when to ask the employer before spending an evening on a tailored application.",
    takeaways: [
      "Treat eligibility as a claim that needs evidence. The strongest evidence is the employer's own listing and application form, not a job board headline or a reposted advert.",
      "Check four things before applying: the location line, any country list in the description, the residence and right-to-work questions on the form, and the stated time-zone overlap.",
      "Residence usually matters more than citizenship. Most employers hire based on where you live and pay tax, so read which one the listing actually asks about.",
      "If the advert says one thing and the application form says another, believe the form and ask the employer to confirm before you apply.",
      "How you would be hired changes eligibility: employee, contractor and employer-of-record arrangements each cover different countries.",
      "When eligibility is genuinely unclear, one short, specific question to the recruiter beats a full application sent on hope.",
    ],
    faqs: [
      {
        question: "Does \"remote\" on a job advert mean I can apply from any country?",
        answer:
          "No. Remote means the work is done away from an office; it says nothing about where you may live. Employers still have to employ and pay you somewhere, under some country's tax and employment rules, so many remote roles are limited to named countries, a region or a time-zone range. Only a listing that explicitly says the role is open worldwide, or names your country or region, is evidence that you can apply.",
      },
      {
        question: "What is the strongest evidence that a remote job accepts my country?",
        answer:
          "The employer's own words, in this order: a location line or eligibility statement naming your country, your region or worldwide applicants; an application form that lets you select your country of residence; and a careers page that explains where the company hires. A job board label is a useful summary of that evidence, but the employer's listing and form are the source of truth if anything differs.",
      },
      {
        question: "The advert says worldwide but the application form does not list my country. What should I do?",
        answer:
          "Believe the form until the employer says otherwise. Forms are usually configured around the countries where a company can actually run payroll or contract, while advert text is sometimes copied from an older posting. Send one short message pointing out the mismatch and asking whether residents of your country can be hired for the role, and wait for the answer before writing a full application.",
      },
      {
        question: "What should I do when a listing does not state eligibility at all?",
        answer:
          "Look for indirect evidence first: where the existing team is based, the time-zone overlap requested, and the residence questions on the application form. If those point your way and the role is a strong match, apply and state your country and time zone clearly at the top of your application. If the evidence is mixed, ask the recruiter one specific question first rather than guessing.",
      },
      {
        question: "Does my citizenship matter, or only where I live?",
        answer:
          "Usually where you live. Payroll, tax withholding and employment law follow your country of residence, so most listings that name countries mean residents of those countries. Citizenship or work authorisation matters mainly where a role needs a security clearance, a specific licence, or the right to work in a named country without sponsorship. Read the exact wording: \"must be based in\", \"must be authorised to work in\" and \"citizens of\" are three different requirements.",
      },
      {
        question: "Should I apply anyway if my country is not listed, in case they make an exception?",
        answer:
          "Rarely. Location limits usually reflect payroll and legal setup, not recruiter preference, and application systems often screen on residence automatically, so an ineligible application may never reach a person. The exceptions are a listing that invites people to ask, a company that hires through an employer of record in many countries, or a role so specific that few people can do it. In those cases, ask first and apply second.",
      },
    ],
    updated: "2026-12-28",
    sections: [
      {
        heading: "Start with what the employer actually said",
        paragraphs: [
          "Eligibility wording sits on a scale of strength. At the top is an explicit statement: \"open to candidates based in Canada and the United States\", \"EMEA only\", or \"worldwide\". Below that are hints, such as a team spread across named cities or a request for overlap with a particular time zone. At the bottom is the bare word \"remote\" with nothing else, which tells you where the work happens and nothing about who may apply.",
          "Work from the top of that scale. Find the employer's own listing, ideally on its careers page, and read the location line and the full description before you read anything a third party wrote about the role. Reposted adverts often drop the eligibility line, and headlines on aggregator sites are written for clicks, not accuracy. If the employer's listing names your country, your region or worldwide applicants, you have your answer and can move on to judging the role itself.",
        ],
      },
      {
        heading: "The five-minute eligibility checklist",
        paragraphs: ["Before tailoring anything, run through these checks in order:"],
        list: [
          "Location line: does it name countries, a region, a time-zone range, or worldwide applicants — or just say \"remote\"?",
          "Description: is there an eligibility, \"where you will work\" or \"who can apply\" paragraph, and does it match the location line?",
          "Application form: can you select your country of residence, and are there right-to-work or sponsorship questions that assume a particular country?",
          "Hiring model: does the company say whether you would be an employee, a contractor, or hired through an employer of record?",
          "Overlap: which hours must you share with the team, and what does that mean for your actual working day?",
          "Team footprint: where do people in similar roles at the company appear to be based?",
        ],
      },
      {
        heading: "Read the application form, not just the advert",
        paragraphs: [
          "The application form is often more honest than the advert. A country-of-residence dropdown that omits your country, a mandatory question about authorisation to work in a named country, or a field asking for a local tax or national insurance number all signal where the company can actually hire. These fields are configured by operations and legal teams, while advert text is written by hiring managers and sometimes copied from a previous posting.",
          "Watch the exact wording of each question. \"Where do you currently live?\" is about residence. \"Are you authorised to work in the United States?\" is about permission, which may include citizens living abroad or exclude residents without the right status. \"Are you willing to relocate?\" means the role is not as remote as the headline suggested. Answering these questions hopefully rather than truthfully wastes your time and can end a process at the offer stage, when payroll discovers the problem.",
        ],
      },
      {
        heading: "Employee, contractor or employer of record",
        paragraphs: [
          "How a company would hire you decides which countries are possible. As a direct employee, you generally need to live where the company has a legal entity or is willing to register as an employer. As a contractor, you invoice the company and handle your own tax, which lets some companies work with people in more countries, though it changes your benefits, job security and tax position. An employer of record is a third-party company that employs you locally on the hiring company's behalf, which can open many countries without the company setting up in each one.",
          "Listings sometimes name the arrangement; when they do not, the careers page or a short question to the recruiter usually settles it. This matters before you apply, not after: a role that is open to contractors in your country but not to employees there is a different offer from the one you may be imagining, and comparing it with other roles means comparing the whole package, not just the headline pay.",
        ],
      },
      {
        heading: "Time-zone overlap is eligibility too",
        paragraphs: [
          "A role can be legally open to your country and practically closed by hours. If the team needs six shared hours with a city twelve time zones away, the job is open to you on paper and punishing in practice. Convert any stated overlap into your local time before applying, including what happens when clocks change for daylight saving, and be honest about whether you can sustain those hours for years rather than weeks.",
          "The reverse also helps you: a listing that asks for overlap with your region, or describes genuinely asynchronous working with written handovers, is supporting evidence that people where you live are expected applicants. State your location, time zone and realistic overlap hours near the top of your application so the recruiter never has to guess.",
        ],
      },
      {
        heading: "When the wording is vague, ask once and ask well",
        paragraphs: [
          "If the evidence is genuinely mixed, one short message is better than a hopeful application. Keep it specific and easy to answer: name the role, say where you live, cite what you read, and ask the one question that decides whether to apply. For example: \"I live in Kenya (East Africa Time) and can overlap four hours with Central European Time. The listing says remote without naming countries — can residents of Kenya be hired for this role, and if so, as employees or contractors?\"",
          "That format works because it shows you read the listing, gives the recruiter the facts they need, and asks about the hiring model as well as the country. Send it through the channel the company itself publishes, such as the contact on its careers page, and do not chase more than once. A clear no is useful information: it returns your evening to roles you can actually take.",
        ],
      },
      {
        heading: "Decide: apply, ask, or walk away",
        paragraphs: [
          "Put the evidence together and choose deliberately. Apply when the employer's own words include your country, region or worldwide applicants and the form agrees. Ask when the wording is silent or contradictory but the indirect evidence — team footprint, overlap, hiring model — points your way. Walk away when your country is plainly excluded, however good the role looks: payroll limits rarely bend for individual applicants, and automatic screening means many ineligible applications are never read.",
          "Keep a simple record as you go: company, role, date, the exact eligibility wording, and what you decided. After a few weeks that record shows which countries and regions actually produce replies for your field, which companies hire where you live, and where your effort earns the best return. Checking eligibility properly takes minutes per role; it is the cheapest way to make every application you send a real one.",
        ],
      },
    ],
    related: [
      { label: "Remote jobs open worldwide", to: "/jobs/in/usa-global" },
      { label: "Remote jobs by country you can work from", to: "/jobs/in" },
      { label: "How to find a legitimate remote job", to: "/guides/find-legitimate-remote-jobs" },
      { label: "How to read remote job location rules", to: "/blog/how-to-read-remote-job-location-rules" },
    ],
  },
  {
    slug: "contractor-vs-employee-remote-job",
    title: "Contractor or employee? How remote hiring models change the offer",
    metaTitle: "Contractor vs Employee in Remote Jobs: What Changes",
    metaDescription:
      "Direct employee, contractor or employer of record: how each remote hiring model changes pay, tax, benefits, job security and which countries a role can cover.",
    intro:
      "Two remote offers with the same headline pay can be worth very different amounts once you look at how you would be hired. A direct employee, an independent contractor and an employee hired through an employer of record may do identical work for the same team, yet differ in who withholds tax, who funds leave and health cover, how easily the arrangement can end, and which countries the company can hire in at all. This guide explains the three models in plain terms, what to compare before you accept, and the questions that reveal which model a listing really means.",
    takeaways: [
      "The hiring model is part of the offer: employee, contractor and employer-of-record arrangements change tax, benefits, security and country eligibility, not just paperwork.",
      "Employees usually have tax withheld and receive statutory leave and protections where they live; contractors invoice for their work and fund their own tax, leave and cover.",
      "An employer of record legally employs you in your country on the hiring company's behalf, while that company directs your day-to-day work.",
      "The label in a contract is not the whole story: tax and employment authorities look at control, integration and the real relationship, not only the title chosen.",
      "Compare contractor and employee offers on total value after tax, unpaid leave, equipment, insurance and payment terms, never on headline pay alone.",
      "Ask before you accept: who is my legal employer, where am I taxed, what leave and notice apply, and in which currency and how often am I paid?",
    ],
    faqs: [
      {
        question: "What is the difference between a remote employee and a remote contractor?",
        answer:
          "An employee works under an employment contract, is usually paid through payroll with tax withheld, and receives the leave, notice and protections that apply where they live. A contractor is engaged to deliver work, normally invoices for it, and handles their own tax, pension, health cover and unpaid time off. The day-to-day work can look identical; the legal and financial wrapper around it is what differs.",
      },
      {
        question: "What does an employer of record do?",
        answer:
          "An employer of record is a third-party provider that becomes your legal employer in your country on behalf of the company you actually work for. It issues the local employment contract, runs payroll and tax withholding, and administers statutory benefits, while the hiring company sets your goals and manages your work. Companies use this model to employ people in countries where they have no legal entity of their own.",
      },
      {
        question: "Why does the hiring model decide which countries a remote job covers?",
        answer:
          "Because employment is a legal relationship in the country where you live. A direct employer generally needs an entity or employer registration there, an employer of record can cover countries where it already operates, and contracting can sometimes reach further because you are engaged as a business rather than employed. That is why the same company may list one role for named countries as an employee role and another, wider role for contractors.",
      },
      {
        question: "Is a higher contractor rate always better than a lower salary?",
        answer:
          "Not necessarily. A contractor rate has to cover income tax and social contributions you pay yourself, leave you take unpaid, health and pension costs, equipment, insurance, gaps between engagements and the risk of late payment. Only after subtracting those does a contractor figure compare fairly with a salary that comes with paid leave and employer contributions. Many people find the two are closer than the headline numbers suggest.",
      },
      {
        question: "Can a company call me a contractor while treating me like an employee?",
        answer:
          "It happens, and the label alone does not settle your status. Authorities such as the United States Internal Revenue Service examine behavioural control, financial control and the relationship of the parties, while United Kingdom guidance stresses that an engager cannot simply choose the status it prefers. Fixed hours, a manager directing how you work, exclusivity and integration into the team all point toward employment, whatever the contract calls you. If that is your situation, take local advice before signing.",
      },
      {
        question: "What should I ask before accepting a remote offer?",
        answer:
          "Ask who your legal employer is, in which country you will be taxed and paid, which currency and pay frequency apply, what paid leave, sick leave and notice period you get, who provides equipment, and what happens if the engagement ends early. For contractor roles, also ask about invoice terms, payment timing, exclusivity and whether you may work for other clients. Get the answers in the written contract, not only in a call.",
      },
    ],
    updated: "2027-01-01",
    sections: [
      {
        heading: "Three ways a remote company can hire you",
        paragraphs: [
          "As a direct employee, the company itself is your employer. It runs payroll where you live, withholds tax and social contributions, and owes you the statutory minimums of that country: paid holiday, sick leave rules, notice periods and protection against unlawful deductions, with the exact list varying by place. This model usually requires the company to have a legal entity or employer registration in your country, which is why direct-employee roles often name a short list of countries.",
          "As a contractor, you are engaged as an independent business, even if you are one person. You invoice for your work, register for tax where required, and fund your own leave, pension, health cover and equipment unless the contract says otherwise. In exchange, contracting can be faster to start and can sometimes cover countries where the company could not employ you directly. It also usually means less security: engagements can end on shorter notice, and there is no employer standing between you and a late or missing payment.",
          "Through an employer of record, a specialist provider becomes your legal employer in your country while the hiring company directs your work. The provider issues a locally compliant contract, runs payroll and administers benefits; the company you interview with sets goals, reviews performance and decides whether the role continues. For you, the experience should feel like employment, with payslips and statutory leave. The detail to check is that the provider genuinely operates in your country and that the contract you sign matches what the hiring company promised.",
        ],
      },
      {
        heading: "Why the label on the contract is not the whole story",
        paragraphs: [
          "Employment status is decided by the real relationship, not by the word a company prefers. The United States Internal Revenue Service groups the evidence into behavioural control (who directs what you do and how), financial control (who bears expenses, provides tools and carries the chance of profit or loss) and the relationship of the parties (contracts, benefits and permanency). United Kingdom guidance makes the same point from the rights side: employees, workers and self-employed people hold different rights, and an engager cannot decide status based on what it would like that status to be.",
          "For a job seeker, the practical lesson is to read the working reality, not only the title. Set hours, a line manager approving leave, company equipment, a ban on other clients and a place in the team chart all look like employment. Deliverable-based work, your own tools, several clients and control over your schedule look like contracting. A mismatch is not automatically a reason to walk away, but it is a reason to ask questions and, where the stakes are high, to take advice in your own country before you rely on the arrangement.",
        ],
      },
      {
        heading: "Compare the whole offer, not the headline figure",
        paragraphs: [
          "Headline pay is where misleading comparisons start. Before choosing between an employee offer and a contractor offer, work through the same checklist for both:",
        ],
        list: [
          "Tax and social contributions: withheld by an employer, or calculated and paid by you, possibly in instalments through the year.",
          "Paid time off: statutory and company leave as an employee, or days you fund yourself as a contractor.",
          "Health cover, pension and insurance: provided, subsidised or entirely your own cost.",
          "Equipment and workspace: supplied, reimbursed through a budget, or bought from your rate.",
          "Security: notice period, probation terms and what happens if the project or funding ends early.",
          "Payment mechanics: monthly payroll, or invoices paid a set number of days after issue, in a currency that may move against you.",
          "Exclusivity and freedom: whether you may take other clients, and who owns the work you produce.",
        ],
      },
      {
        heading: "How the model shapes eligibility on a job board",
        paragraphs: [
          "This is also why eligibility labels differ between listings from the same company. A role open to employees in three named countries may sit beside a contractor role open much more widely, because the legal setup behind each is different. Neither label is a trick; they describe different offers. When you browse, read the employment type and the who-can-apply label together, and treat a worldwide contractor role and a single-country employee role as the different propositions they are.",
          "Eplicant labels every role by who can apply, from the employer's own listing, precisely because remote does not settle this question. If a listing does not state the hiring model, the application form and careers page often reveal it, and one short question to the recruiter settles the rest. Knowing the model before you invest in a full application saves the common disappointment of reaching the offer stage and discovering a wrapper you would not have accepted.",
        ],
      },
      {
        heading: "Questions to ask, and when to ask them",
        paragraphs: [
          "You do not need a legal interrogation at first interview. Three questions, asked once the process is serious, cover most of the ground: who would be my legal employer, in which country would I be taxed and paid, and what leave, notice and equipment come with the role? For contractor roles add invoice terms, payment timing and whether other clients are allowed. A company that hires remotely at any scale answers these routinely; vagueness here is information in itself.",
          "Whatever the answers, insist that the written contract matches them: legal employer, country of tax residence assumed, currency, pay frequency, leave, notice, equipment and intellectual property. Verbal promises about converting a contractor role to employment later, or adding benefits after probation, are worth little unless they are written down with a date or trigger. This guide is general information about how hiring models work, not legal or tax advice for your situation; where a decision is large, a short consultation with a local adviser is money well spent.",
        ],
      },
    ],
    sources: [
      { label: "Internal Revenue Service: Independent contractor vs employee (Topic No. 762)", url: "https://www.irs.gov/taxtopics/tc762" },
      { label: "GOV.UK: Employment status and rights, support for individuals", url: "https://www.gov.uk/government/publications/employment-status-and-employment-rights/employment-status-and-rights-support-for-individuals" },
      { label: "ADP: What is an employer of record?", url: "https://www.adp.com/resources/articles-and-insights/articles/e/employer-of-record" },
    ],
    related: [
      { label: "Check whether a remote job is open to your country", to: "/guides/check-remote-job-open-to-your-country" },
      { label: "Remote salary guide", to: "/guides/remote-salary-guide" },
      { label: "Remote jobs by country you can work from", to: "/jobs/in" },
      { label: "Browse remote jobs", to: "/" },
    ],
  },
];

export function getGuide(slug: string): Guide | undefined {
  return GUIDES.find((g) => g.slug === slug);
}
