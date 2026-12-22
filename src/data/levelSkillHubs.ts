/**
 * Long-tail hubs by seniority and by skill: /remote-jobs/level/:slug and
 * /remote-jobs/skill/:slug ("remote junior jobs", "remote Python jobs").
 *
 * Matching is on the job TITLE only, deliberately. Matching descriptions
 * inflates counts badly ("rust" matches "trust", boilerplate stack lists
 * mention ten tools), so a hub lists roles whose employer put the level or
 * skill in the title itself — and the page copy says exactly that.
 * Hubs only index / enter the sitemap at LEVEL_SKILL_MIN_JOBS+ live jobs
 * (see src/lib/seo.ts); below that they stay noindex,follow like the
 * category x country combos, so thin hubs never become doorway pages.
 */

export interface LevelSkillHub {
  slug: string;
  /** Display name, e.g. "Junior", "Machine Learning". */
  name: string;
  /** Lowercase title substrings that put a job on this hub. */
  titleTerms: string[];
  /** Salary-benchmark family (src/lib/salaryBenchmarks.ts). */
  family: string;
  metaDescription: string;
  intro: string;
  lookFor: string[];
  tips: string[];
  faqs: { question: string; answer: string }[];
}

export const LEVEL_HUBS: LevelSkillHub[] = [
  {
    slug: "junior",
    name: "Junior",
    titleTerms: ["junior", "jr."],
    family: "Engineering",
    metaDescription:
      "Live fully remote junior jobs across engineering, design, marketing, support and more, each labelled by who can apply.",
    intro:
      "Junior in a job title is the clearest signal an employer expects to train you: the role is scoped for someone early in their career, usually with a named mentor or a team that reviews your work. Fully remote junior roles are rarer than senior ones because companies worry about onboarding at a distance, so the ones listed here are from employers who have decided it works.",
    lookFor: [
      "Evidence you can finish small things without supervision: a shipped project, a portfolio piece, tickets closed in an internship or open-source work",
      "Written communication — junior remote staff are judged heavily on status updates, questions asked in the open and documentation",
      "Coachability signals: feedback you acted on, code reviews you learned from, a skill you taught yourself recently",
    ],
    tips: [
      "Apply even if you meet only most of the list. Junior postings describe the person they hope to grow, not a finished specialist.",
      "Check the eligibility label before investing in a cover letter: many junior roles are restricted to one country for payroll or mentoring hours.",
    ],
    faqs: [
      {
        question: "How much experience do remote junior jobs expect?",
        answer:
          "Typically nought to two years in the field. Internships, freelance work, bootcamp projects and open-source contributions all count when you can show the result and explain your part in it.",
      },
      {
        question: "Are junior roles on Eplicant really fully remote?",
        answer:
          "Yes — every listing here is fully remote and labelled by who can apply (worldwide, a region, or named countries). Junior does not mean hybrid or office-based on this board.",
      },
    ],
  },
  {
    slug: "entry-level",
    name: "Entry-Level",
    titleTerms: ["entry level", "entry-level", "graduate", "trainee", "apprentice", "early career", "new grad"],
    family: "Customer Support",
    metaDescription:
      "Live fully remote entry-level, graduate and trainee jobs for people starting out, each labelled by who can apply.",
    intro:
      "Entry-level, graduate, trainee and apprentice titles mark roles designed as a first step into a field: structured onboarding, lower experience bars and work that is supervised while you learn. They are the most competitive remote postings because the applicant pool is everyone starting out, so a focused application beats a generic one every time.",
    lookFor: [
      "Reliability basics employers screen for first: clear writing, punctuality across time zones and a stable home-working setup",
      "Transferable proof — customer-facing work, volunteering, coursework or personal projects that show the core skill of the role",
      "Genuine interest in the company's product; entry-level hiring managers read for motivation because experience cannot separate candidates",
    ],
    tips: [
      "Mirror the words in the posting. Entry-level screening is often keyword-based, so name the tools and tasks you have actually used.",
      "Beware scams aimed at beginners: a legitimate employer never asks you to pay for equipment, training or a starter kit. Eplicant never charges per application.",
    ],
    faqs: [
      {
        question: "Do entry-level remote jobs require a degree?",
        answer:
          "Only when the listing says so — graduate schemes usually do, trainee and apprentice roles often do not. Read the requirements section of each posting rather than assuming.",
      },
      {
        question: "Why are there fewer entry-level remote jobs than senior ones?",
        answer:
          "Remote employers hire experienced staff first because supervision is harder at a distance. Entry-level remote roles exist, but they fill fast, which is why checking new listings weekly matters.",
      },
    ],
  },
  {
    slug: "senior",
    name: "Senior",
    titleTerms: ["senior", "sr.", "sr "],
    family: "Engineering",
    metaDescription:
      "Live fully remote senior jobs across engineering, product, design, data and more, each labelled by who can apply.",
    intro:
      "Senior titles dominate remote hiring: distributed teams lean on people who can own a problem end to end, write the plan down and unblock others without a manager in the room. Senior here means depth in a craft — staff, principal and lead titles are listed separately in the full search — and employers will test for judgement and communication as much as raw skill.",
    lookFor: [
      "Ownership stories with measurable outcomes: systems you ran, revenue you moved, teams you mentored, incidents you led",
      "Asynchronous leadership — design documents, decision records and reviews that moved a distributed team without meetings",
      "Scope honesty: what you decided yourself versus what you contributed to, since senior interviews probe exactly that line",
    ],
    tips: [
      "Lead with outcomes and numbers in the first three lines of your CV; senior shortlists are built from skim-reads.",
      "Confirm the pay model early. Senior remote ranges differ sharply between global-rate and location-adjusted employers, and the listing states which applies.",
    ],
    faqs: [
      {
        question: "How many years of experience does 'senior' usually mean?",
        answer:
          "Commonly five or more years in the specialism, but scope matters more than the count: owning projects, mentoring others and making trade-off decisions are the real markers employers interview for.",
      },
      {
        question: "Can senior roles be open worldwide?",
        answer:
          "Some are, and they are labelled worldwide on Eplicant. Most senior listings still restrict by country or region for payroll and time-zone overlap, so check the eligibility label on each role.",
      },
    ],
  },
];

export const SKILL_HUBS: LevelSkillHub[] = [
  {
    slug: "python",
    name: "Python",
    titleTerms: ["python", "django", "flask", "fastapi"],
    family: "Engineering",
    metaDescription:
      "Live fully remote Python jobs — backend, data and automation roles with Python in the title, labelled by who can apply.",
    intro:
      "Python titles span backend services, data pipelines, automation and machine-learning work, so read past the language to the domain: a Python data engineer and a Python API developer share syntax, not a day job. Remote Python hiring is deep because the ecosystem (Django, Flask, FastAPI, pandas) is built for distributed teams.",
    lookFor: [
      "Production Python, not just scripts: APIs, tests, packaging, type hints and debugging other people's code",
      "The surrounding stack the title implies — PostgreSQL and queues for backend, dbt and warehouses for data, model serving for ML",
      "Clear written design notes; Python teams review asynchronously and expect readable code",
    ],
    tips: [
      "Show one end-to-end project with tests and a README that explains the trade-offs you made.",
      "Name the frameworks you have shipped with. 'Python' alone does not tell a hiring manager if you fit a Django or a data role.",
    ],
    faqs: [
      {
        question: "Is Python still in demand for remote work?",
        answer:
          "Yes — backend, data engineering and AI-adjacent roles keep Python among the most requested languages in remote listings, especially paired with SQL and a cloud platform.",
      },
      {
        question: "Which Python frameworks do remote employers ask for?",
        answer:
          "Django and FastAPI lead for web APIs, Flask for smaller services, and pandas or PySpark on the data side. The listings on this page name the exact stack per role.",
      },
    ],
  },
  {
    slug: "react",
    name: "React",
    titleTerms: ["react ", " react", "react,", "react/", "reactjs"],
    family: "Engineering",
    metaDescription:
      "Live fully remote React jobs — frontend and full-stack roles with React in the title, labelled by who can apply.",
    intro:
      "React in the title means the employer is hiring for a component-driven frontend, usually with TypeScript and a design system to work within. Remote React roles reward people who can own a feature from Figma handoff to accessible, tested UI without a designer sitting beside them.",
    lookFor: [
      "Modern React fluency: hooks, state management choices you can justify, and performance profiling",
      "TypeScript, testing (Jest, Testing Library, Playwright) and accessibility basics",
      "Product sense — turning ambiguous designs into shipped interfaces and flagging edge cases early",
    ],
    tips: [
      "Link a live app or a repository with real component structure, not a tutorial clone.",
      "Mention React Native separately if you have it; mobile and web React roles are screened differently.",
    ],
    faqs: [
      {
        question: "Do remote React jobs require TypeScript?",
        answer:
          "Most do now. Listings that say React almost always pair it with TypeScript, so treat the two as one skill when you apply.",
      },
      {
        question: "Is React enough on its own for a remote frontend job?",
        answer:
          "Rarely. Employers expect CSS depth, API integration, testing and build tooling around React. The strongest applications show a whole feature, not just components.",
      },
    ],
  },
  {
    slug: "seo",
    name: "SEO",
    titleTerms: ["seo ", " seo", "seo,", "seo/", "(seo", "search engine optimization"],
    family: "Marketing",
    metaDescription:
      "Live fully remote SEO jobs — technical, content and growth roles with SEO in the title, labelled by who can apply.",
    intro:
      "SEO titles cover three different jobs: technical SEO (crawlability, site architecture, structured data), content SEO (search intent, briefs, editorial systems) and growth roles where search is one channel among several. Remote SEO work suits people who can show rankings and revenue movement, not just activity reports.",
    lookFor: [
      "Evidence: pages you ranked, traffic or sign-ups you moved, audits that led to shipped fixes",
      "Tool fluency with Search Console, a crawler and an analytics platform, plus basic HTML literacy",
      "Writing and briefing skill — most remote SEO output is documents other people execute",
    ],
    tips: [
      "Bring one case study with before-and-after numbers and what you personally changed.",
      "Check whether the role is agency or in-house; the pace, reporting and skill mix differ a lot.",
    ],
    faqs: [
      {
        question: "Do remote SEO jobs need coding skills?",
        answer:
          "Technical SEO roles expect HTML, structured data and sometimes JavaScript rendering knowledge. Content-led roles need editorial judgement more than code.",
      },
      {
        question: "How do employers test SEO candidates remotely?",
        answer:
          "Usually a short audit or a keyword-and-content plan for a real site, judged on prioritisation and clarity rather than tool screenshots.",
      },
    ],
  },
  {
    slug: "typescript",
    name: "TypeScript",
    titleTerms: ["typescript", "ts developer"],
    family: "Engineering",
    metaDescription:
      "Live fully remote TypeScript jobs — frontend, backend and full-stack roles with TypeScript in the title, labelled by who can apply.",
    intro:
      "TypeScript in the title signals a team that values typed contracts across the stack — most often React frontends, Node services or both. Remote TypeScript roles tend to come from product companies with mature code review, where types are part of how distributed engineers coordinate.",
    lookFor: [
      "Type modelling beyond annotations: generics, discriminated unions and API contracts you designed",
      "The runtime beside it — React, Node, or both — named explicitly in your application",
      "Testing and refactoring confidence in a typed codebase",
    ],
    tips: [
      "Show a repository where types carry real design decisions, not just any-typed JavaScript renamed.",
      "State your frontend/backend split honestly; TypeScript titles hide both.",
    ],
    faqs: [
      {
        question: "Is TypeScript a separate skill from JavaScript for hiring?",
        answer:
          "Employers treat it as the default for serious JavaScript work. A TypeScript title means they will interview on type design, not just syntax.",
      },
      {
        question: "Which stacks pair with TypeScript remotely?",
        answer:
          "React and Next.js on the frontend, Node with NestJS or tRPC on the backend, and full-stack combinations of the two.",
      },
    ],
  },
  {
    slug: "javascript",
    name: "JavaScript",
    titleTerms: ["javascript", "js developer", "js engineer"],
    family: "Engineering",
    metaDescription:
      "Live fully remote JavaScript jobs with JavaScript in the title, labelled by who can apply.",
    intro:
      "Pure JavaScript titles are less common than framework titles because most employers now name React, Node or TypeScript directly. When JavaScript itself is in the title, the role usually spans browser behaviour, tooling or a legacy codebase being modernised — read the description for which.",
    lookFor: [
      "Deep language fluency: closures, async patterns, the event loop and browser APIs",
      "Framework experience alongside the language, since few teams ship vanilla-only products",
      "Debugging skill across browsers and build tools",
    ],
    tips: [
      "Also browse the React, TypeScript and Node.js hubs — most JavaScript work is titled by framework.",
      "Show something interactive you built and can explain line by line.",
    ],
    faqs: [
      {
        question: "Why are there fewer JavaScript-titled jobs than React jobs?",
        answer:
          "Employers title roles by the framework they use day to day. JavaScript skill is assumed inside React, Vue and Node postings rather than named separately.",
      },
      {
        question: "Should I learn TypeScript to get remote JavaScript work?",
        answer:
          "Yes. TypeScript appears in most modern JavaScript listings and is the single highest-value addition for remote frontend and full-stack roles.",
      },
    ],
  },
  {
    slug: "java",
    name: "Java",
    titleTerms: ["java ", "java/", "java,", "(java"],
    family: "Engineering",
    metaDescription:
      "Live fully remote Java jobs — backend and platform roles with Java in the title, labelled by who can apply.",
    intro:
      "Java titles usually mean enterprise-scale backend systems: Spring services, payment platforms, data infrastructure and long-lived products where reliability beats novelty. Remote Java hiring comes from fintech, SaaS and large platforms that can support distributed teams across time zones.",
    lookFor: [
      "Spring Boot or similar framework depth, plus SQL and messaging (Kafka, queues) experience",
      "Testing discipline and comfort with large, older codebases",
      "System-design communication in writing — Java interviews lean heavily on architecture",
    ],
    tips: [
      "Name your JVM ecosystem precisely: Spring, Kotlin adjacency, build tools and cloud platform.",
      "Java is not JavaScript; listings on this page are matched so JavaScript roles do not leak in.",
    ],
    faqs: [
      {
        question: "Is Java still a strong remote-work skill?",
        answer:
          "Yes. Banking, payments, e-commerce and platform teams run on Java and hire remotely for backend and infrastructure roles worldwide.",
      },
      {
        question: "Which frameworks do remote Java employers expect?",
        answer:
          "Spring Boot dominates, with Hibernate or JPA for data, Kafka for events and AWS or GCP for deployment.",
      },
    ],
  },
  {
    slug: "rust",
    name: "Rust",
    titleTerms: ["- rust", "rust -", "(rust", "rust,", ", rust", "/rust", "rust/", "rust engineer", "rust developer", "rust backend"],
    family: "Engineering",
    metaDescription:
      "Live fully remote Rust jobs — systems, blockchain and infrastructure roles with Rust in the title, labelled by who can apply.",
    intro:
      "Rust titles cluster in infrastructure, blockchain, databases and performance-critical services — small teams hiring specialists who can work autonomously. Remote Rust roles are fewer but senior-leaning, and employers screen hard for ownership, lifetimes and async experience rather than general backend skill.",
    lookFor: [
      "Production Rust: async runtimes (Tokio), error-handling design and unsafe-code judgement",
      "Systems background — networking, storage, compilers or distributed systems",
      "Open-source or public code, since Rust hiring leans on visible craft",
    ],
    tips: [
      "Link real Rust code. A systems language portfolio outweighs years-of-experience claims.",
      "Note: this page matches Rust in job titles only, so 'trust and safety' roles are excluded.",
    ],
    faqs: [
      {
        question: "Where is Rust used in remote jobs?",
        answer:
          "Cloud infrastructure, blockchain protocols, databases, developer tools and performance-sensitive backend services are the main clusters.",
      },
      {
        question: "Do Rust roles require senior experience?",
        answer:
          "Most do. Rust teams are small and expect independent delivery, though strong systems engineers from C++ or Go backgrounds do get hired into mid-level Rust roles.",
      },
    ],
  },
  {
    slug: "golang",
    name: "Golang",
    titleTerms: ["golang", "go developer", "go engineer"],
    family: "Engineering",
    metaDescription:
      "Live fully remote Golang jobs — backend and infrastructure roles with Go in the title, labelled by who can apply.",
    intro:
      "Go titles point at cloud infrastructure, APIs and platform tooling — Kubernetes itself is written in Go, and the ecosystem follows. Remote Go roles suit backend engineers who like small services, strong typing and operational simplicity over framework breadth.",
    lookFor: [
      "Concurrency fluency: goroutines, channels and context handling in production",
      "HTTP services, gRPC, PostgreSQL and Kubernetes-adjacent tooling",
      "Operational ownership — Go teams often run what they build",
    ],
    tips: [
      "Also check the DevOps and Backend hubs; many Go roles are titled by function, not language.",
      "Show a service you operated, including how you monitored and debugged it.",
    ],
    faqs: [
      {
        question: "Why do employers write Golang instead of Go in titles?",
        answer:
          "Searchability. 'Go' is too ambiguous for job boards, so titles use Golang even though the language's name is Go.",
      },
      {
        question: "Which industries hire remote Go engineers?",
        answer:
          "Cloud platforms, fintech infrastructure, developer tools and data pipelines are the most common.",
      },
    ],
  },
  {
    slug: "php",
    name: "PHP",
    titleTerms: ["php", "laravel"],
    family: "Engineering",
    metaDescription:
      "Live fully remote PHP and Laravel jobs with PHP in the title, labelled by who can apply.",
    intro:
      "PHP titles today usually mean Laravel product work or WordPress at scale, not legacy spaghetti. Remote PHP roles come from agencies, SaaS products and content platforms that value shipping speed and a mature ecosystem.",
    lookFor: [
      "Laravel depth: Eloquent, queues, testing and API design",
      "MySQL, Redis and deployment on cloud or Forge-style platforms",
      "Full-stack comfort, since PHP teams often own the frontend too",
    ],
    tips: [
      "Name your framework. Laravel, Symfony and WordPress are three different job markets.",
      "Show a product you maintained over time; PHP employers value longevity experience.",
    ],
    faqs: [
      {
        question: "Is PHP still hiring remotely?",
        answer:
          "Yes — Laravel SaaS products, agencies and large WordPress estates hire remote PHP developers steadily, if less loudly than JavaScript frameworks.",
      },
      {
        question: "Laravel or WordPress: which has more remote roles?",
        answer:
          "Laravel product roles tend to pay more and hire globally; WordPress roles are more numerous in agency work. This hub covers both titles.",
      },
    ],
  },
  {
    slug: "ruby",
    name: "Ruby",
    titleTerms: ["ruby", "rails"],
    family: "Engineering",
    metaDescription:
      "Live fully remote Ruby and Rails jobs with Ruby in the title, labelled by who can apply.",
    intro:
      "Ruby titles almost always mean Rails product companies — often profitable, remote-first SaaS businesses that have run on Rails for a decade. The market is smaller than Python or JavaScript but loyal: experienced Rails developers are hired for product judgement as much as code.",
    lookFor: [
      "Rails depth: Active Record performance, background jobs, testing with RSpec",
      "Product ownership — Rails teams are small and expect feature-level responsibility",
      "PostgreSQL, Redis and Hotwire or React on the frontend",
    ],
    tips: [
      "Highlight products you helped grow, not just features you built.",
      "Mention Sidekiq, deployment and on-call experience; Rails shops value operators.",
    ],
    faqs: [
      {
        question: "Is Ruby on Rails still used by remote companies?",
        answer:
          "Widely. Many established remote-first SaaS companies run Rails and continue hiring for it, particularly at senior level.",
      },
      {
        question: "Do Ruby jobs require full-stack skills?",
        answer:
          "Usually some. Rails roles often include Hotwire or a JavaScript frontend alongside backend work.",
      },
    ],
  },
  {
    slug: "node-js",
    name: "Node.js",
    titleTerms: ["node.js", "nodejs", "node "],
    family: "Engineering",
    metaDescription:
      "Live fully remote Node.js jobs — backend and full-stack roles with Node in the title, labelled by who can apply.",
    intro:
      "Node.js titles cover API backends, real-time services and full-stack JavaScript products. Remote Node hiring overlaps heavily with TypeScript and React, so the strongest candidates present one coherent JavaScript stack rather than three separate skills.",
    lookFor: [
      "API design with Express, NestJS or Fastify, plus PostgreSQL or MongoDB depth",
      "Async performance, queues and WebSocket or event-driven experience where relevant",
      "TypeScript fluency — most production Node codebases are typed now",
    ],
    tips: [
      "Also browse TypeScript and Backend hubs; many Node roles are titled that way.",
      "Show how you handled scale or reliability, not only CRUD endpoints.",
    ],
    faqs: [
      {
        question: "Is Node.js used for serious remote backend work?",
        answer:
          "Yes — APIs, real-time features and BFF layers at product companies run on Node, typically with TypeScript and PostgreSQL.",
      },
      {
        question: "Node or Python for remote backend roles?",
        answer:
          "Both hire well. Node wins where the frontend is JavaScript; Python wins in data-heavy products. Your existing stack depth matters more than the choice.",
      },
    ],
  },
  {
    slug: "sql",
    name: "SQL",
    titleTerms: ["sql", "postgresql", "mysql"],
    family: "Data & Analytics",
    metaDescription:
      "Live fully remote SQL jobs — data, analytics and database roles with SQL in the title, labelled by who can apply.",
    intro:
      "SQL in the title usually means the job is the database: analytics engineering, data analysis, database administration or backend work where query performance is the product. Most roles use SQL without naming it, so this hub is the tip of a much larger market — pair it with the Data category for full coverage.",
    lookFor: [
      "Query craft: joins, window functions, CTEs and reading execution plans",
      "The warehouse beside it — Snowflake, BigQuery, PostgreSQL or MySQL — named precisely",
      "Data modelling and quality habits, not only reporting queries",
    ],
    tips: [
      "Show analysis or modelling work with the business question it answered.",
      "Name dbt, Airflow or BI tools if you have them; SQL titles often hide a modern data stack.",
    ],
    faqs: [
      {
        question: "Which jobs hire for SQL remotely?",
        answer:
          "Data analysts, analytics engineers, data engineers and database-focused backend roles. SQL is also expected inside most data and backend postings that do not name it.",
      },
      {
        question: "PostgreSQL or MySQL: which matters more?",
        answer:
          "PostgreSQL dominates new product work; MySQL remains common in established platforms. Fluency in one transfers well to the other.",
      },
    ],
  },
  {
    slug: "aws",
    name: "AWS",
    titleTerms: ["aws engineer", "aws architect", "aws devops", "aws cloud", "aws solutions", "aws platform", "aws infrastructure", "(aws", "aws,", ", aws", "aws/", "/aws"],
    family: "Engineering",
    metaDescription:
      "Live fully remote AWS jobs — cloud, DevOps and platform roles with AWS in the title, labelled by who can apply.",
    intro:
      "AWS in the title marks cloud platform work: infrastructure, migration, reliability and architecture roles where Amazon's ecosystem is the product surface. Remote AWS hiring spans DevOps engineers, solutions architects and backend developers who own their deployment.",
    lookFor: [
      "Core services depth — EC2, S3, RDS, Lambda, IAM — with cost and security judgement",
      "Infrastructure as code (Terraform or CloudFormation) and CI/CD ownership",
      "Incident experience: what broke, how you found it, what you changed",
    ],
    tips: [
      "Certifications help screening but operated systems win interviews; lead with both if you have them.",
      "Also check the DevOps hub — most AWS work is titled DevOps or Platform.",
    ],
    faqs: [
      {
        question: "Do remote AWS jobs require certification?",
        answer:
          "Architect and consultancy roles often list it; engineering roles usually test hands-on experience instead. A certification never substitutes for operated systems.",
      },
      {
        question: "AWS, GCP or Azure for remote work?",
        answer:
          "AWS has the largest remote job volume, GCP is strong in data and startups, Azure in enterprise. Depth in one cloud transfers to the others.",
      },
    ],
  },
  {
    slug: "kubernetes",
    name: "Kubernetes",
    titleTerms: ["kubernetes", "k8s"],
    family: "Engineering",
    metaDescription:
      "Live fully remote Kubernetes jobs — platform and infrastructure roles with Kubernetes in the title, labelled by who can apply.",
    intro:
      "Kubernetes titles are platform-engineering roles: running clusters other teams deploy to, with the networking, security and cost problems that brings. Remote Kubernetes hiring is senior-leaning because a broken cluster stops a whole distributed company.",
    lookFor: [
      "Cluster operations in production: upgrades, ingress, autoscaling and failure recovery",
      "Helm, Terraform, GitOps (Argo CD or Flux) and observability tooling",
      "Developer-experience thinking — platform teams serve internal customers",
    ],
    tips: [
      "Describe cluster scale and one serious incident you handled.",
      "CKA or similar certification supports, but does not replace, operated-cluster evidence.",
    ],
    faqs: [
      {
        question: "Is Kubernetes a job or a skill?",
        answer:
          "Both. Platform and DevOps roles centre on it, and backend roles increasingly expect working knowledge of deploying to it.",
      },
      {
        question: "What pairs with Kubernetes in remote listings?",
        answer:
          "AWS or GCP, Terraform, Helm, Prometheus and Grafana, and usually Go or Python for tooling.",
      },
    ],
  },
  {
    slug: "machine-learning",
    name: "Machine Learning",
    titleTerms: ["machine learning", "ml engineer", "ai engineer"],
    family: "Data & Analytics",
    metaDescription:
      "Live fully remote machine learning and AI engineer jobs with ML in the title, labelled by who can apply.",
    intro:
      "Machine learning and AI engineer titles cover model training, LLM application building, MLOps and applied research — very different jobs sharing a label. Remote ML hiring is strong but demanding: employers screen for shipped systems and evaluation rigour, not notebook experiments.",
    lookFor: [
      "Models in production: serving, monitoring, drift and cost control, not only training accuracy",
      "Python depth plus PyTorch or TensorFlow, and modern LLM tooling where relevant",
      "Evaluation habits — how you proved the model helped before and after launch",
    ],
    tips: [
      "Separate research from engineering honestly; mismatched applications are the top rejection reason in ML hiring.",
      "Show data work too. Most ML jobs are data pipelines with a model at the end.",
    ],
    faqs: [
      {
        question: "Do remote ML jobs require a PhD?",
        answer:
          "Research roles often do; ML engineering and AI product roles usually hire on shipped systems and software skill instead.",
      },
      {
        question: "What is the difference between ML engineer and AI engineer titles?",
        answer:
          "ML engineer usually means training and serving models; AI engineer increasingly means building LLM-powered product features. Read each description — titles are not standardised.",
      },
    ],
  },
  {
    slug: "salesforce",
    name: "Salesforce",
    titleTerms: ["salesforce", "sfdc"],
    family: "Operations",
    metaDescription:
      "Live fully remote Salesforce jobs — admin, developer and consultant roles with Salesforce in the title, labelled by who can apply.",
    intro:
      "Salesforce titles split into administrators who configure the platform, developers who build on Apex and Lightning, and consultants who implement it for clients. Remote Salesforce work is plentiful because the platform is cloud-native and every mid-size company runs revenue operations on it.",
    lookFor: [
      "Certifications matched to the track: Admin, Platform Developer, or consultant clouds",
      "Process knowledge — sales, service or marketing workflows you have actually configured",
      "Integration experience with the tools around Salesforce: HubSpot, Outreach, data warehouses",
    ],
    tips: [
      "State your track in the first line. Admin, developer and consultant applications are screened by different people.",
      "Trailhead badges help juniors; shipped orgs and measurable process improvements help everyone.",
    ],
    faqs: [
      {
        question: "Can Salesforce work be fully remote?",
        answer:
          "Yes — administration, development and much consulting delivery happen entirely online, and listings here are labelled by who can apply.",
      },
      {
        question: "Which Salesforce certifications matter most?",
        answer:
          "Administrator for admin roles, Platform Developer I for developers, and Sales or Service Cloud Consultant for implementation work.",
      },
    ],
  },
  {
    slug: "wordpress",
    name: "WordPress",
    titleTerms: ["wordpress", "wp developer"],
    family: "Marketing",
    metaDescription:
      "Live fully remote WordPress jobs — developer, support and content roles with WordPress in the title, labelled by who can apply.",
    intro:
      "WordPress titles range from PHP developers building themes and plugins to support specialists and content operators running large sites. Remote WordPress work is agency-heavy and global, with WooCommerce stores adding a commerce specialism of their own.",
    lookFor: [
      "Theme and plugin development, or support and site-management depth, stated clearly",
      "Performance, security and migration experience on real traffic sites",
      "WooCommerce, page builders or Gutenberg block development where the listing asks",
    ],
    tips: [
      "Link live sites you built or maintained and say what your part was.",
      "Also check the PHP hub; senior WordPress roles are often titled PHP developer.",
    ],
    faqs: [
      {
        question: "Is WordPress development still a viable remote career?",
        answer:
          "Yes. WordPress powers a large share of the web, and agencies, publishers and WooCommerce stores hire remote specialists continuously.",
      },
      {
        question: "Do WordPress jobs require PHP?",
        answer:
          "Developer roles do. Support, content and site-management roles need platform fluency more than code.",
      },
    ],
  },
  {
    slug: "devops",
    name: "DevOps",
    titleTerms: ["devops", "sre", "site reliability", "platform engineer"],
    family: "Engineering",
    metaDescription:
      "Live fully remote DevOps, SRE and platform engineering jobs, labelled by who can apply.",
    intro:
      "DevOps, SRE and platform titles describe the people who keep distributed products running: cloud infrastructure, deployment pipelines, observability and incident response. Remote hiring is natural here — the work was always done through a terminal — but on-call expectations vary and are worth checking in every listing.",
    lookFor: [
      "Cloud depth (AWS, GCP or Azure) with Terraform and Kubernetes in production",
      "CI/CD, monitoring and incident stories with measurable reliability improvements",
      "Automation instinct: toil you removed with code, not just tickets you closed",
    ],
    tips: [
      "Ask about on-call rotation, compensation and time-zone coverage before the final interview, not after.",
      "Show infrastructure as code you wrote; screenshots of consoles prove little.",
    ],
    faqs: [
      {
        question: "DevOps vs SRE vs platform engineer: what is the difference?",
        answer:
          "DevOps centres on delivery pipelines, SRE on reliability targets and incident practice, platform engineering on internal developer tooling. Employers use the titles loosely — read the responsibilities.",
      },
      {
        question: "Do remote DevOps roles include on-call?",
        answer:
          "Often yes, usually on a follow-the-sun rotation across time zones. Listings that mention on-call should also state how it is compensated.",
      },
    ],
  },
  {
    slug: "backend",
    name: "Backend",
    titleTerms: ["backend", "back-end", "back end"],
    family: "Engineering",
    metaDescription:
      "Live fully remote backend developer and engineer jobs, labelled by who can apply.",
    intro:
      "Backend titles are the largest engineering cluster in remote hiring: APIs, databases, queues and the business logic behind every product. Language varies — Python, Java, Go, Node, Ruby — so the description's stack matters more than the title, and system-design skill is what separates senior backend hires.",
    lookFor: [
      "API and data modelling depth, with PostgreSQL or MySQL performance experience",
      "Queues, caching and third-party integrations handled in production",
      "Testing, observability and incident ownership, not only feature delivery",
    ],
    tips: [
      "Name your primary language and framework in the first line of your application.",
      "Prepare one system-design story end to end: requirements, trade-offs, failure modes, result.",
    ],
    faqs: [
      {
        question: "Which languages do remote backend jobs use most?",
        answer:
          "Python, Java, Go, Node.js and Ruby lead, with PHP and .NET steady. Depth in one plus SQL beats shallow coverage of many.",
      },
      {
        question: "Do backend roles need frontend skills?",
        answer:
          "Usually only enough to collaborate — reading React code and designing APIs frontend teams enjoy. Full-stack titles state the wider scope explicitly.",
      },
    ],
  },
  {
    slug: "frontend",
    name: "Frontend",
    titleTerms: ["frontend", "front-end", "front end"],
    family: "Engineering",
    metaDescription:
      "Live fully remote frontend developer and engineer jobs, labelled by who can apply.",
    intro:
      "Frontend titles mean owning the interface users touch: React or Vue applications, design systems, accessibility and performance budgets. Remote frontend hiring rewards engineers who can translate design intent into shipped UI and communicate trade-offs in writing.",
    lookFor: [
      "React or Vue depth with TypeScript, plus CSS architecture you can defend",
      "Accessibility, performance measurement and testing as habits, not afterthoughts",
      "Design collaboration evidence — Figma fluency and handoff feedback loops",
    ],
    tips: [
      "Link live work and note your specific contribution; screenshots alone do not show engineering.",
      "Also browse React and TypeScript hubs, where many frontend roles are titled by stack.",
    ],
    faqs: [
      {
        question: "React or Vue for remote frontend jobs?",
        answer:
          "React has the larger remote market; Vue is strong in smaller product teams. Component and TypeScript skill transfers between them.",
      },
      {
        question: "Do frontend roles require design skill?",
        answer:
          "Visual design is usually a separate role, but frontend engineers are expected to implement designs faithfully and flag usability problems.",
      },
    ],
  },
  {
    slug: "full-stack",
    name: "Full-Stack",
    titleTerms: ["full stack", "full-stack", "fullstack"],
    family: "Engineering",
    metaDescription:
      "Live fully remote full-stack developer and engineer jobs, labelled by who can apply.",
    intro:
      "Full-stack titles come mainly from startups and small product teams that need one engineer to own a feature from database to interface. Remote full-stack hiring tests breadth with depth somewhere: employers want a T-shaped engineer, not someone shallow everywhere.",
    lookFor: [
      "One strong side (frontend or backend) plus working competence across the rest of the stack",
      "End-to-end ownership stories: schema, API, UI, deployment and monitoring",
      "Product judgement — scoping the smallest version that proves value",
    ],
    tips: [
      "Declare your strong side honestly and show shipped work on both sides.",
      "Name the exact stack. 'Full-stack' without React, Rails, Django or similar tells a screener nothing.",
    ],
    faqs: [
      {
        question: "Which full-stack combinations hire remotely?",
        answer:
          "React with Node or Python, Rails with Hotwire or React, and Laravel with Vue or React are the most common in remote listings.",
      },
      {
        question: "Is full-stack a senior-only title?",
        answer:
          "No, but small teams hiring full-stack usually need independent delivery, so mid-level and above dominates. Junior full-stack roles exist at larger companies with mentoring.",
      },
    ],
  },
];

export function getLevelHub(slug: string): LevelSkillHub | undefined {
  return LEVEL_HUBS.find((h) => h.slug === slug);
}

export function getSkillHub(slug: string): LevelSkillHub | undefined {
  return SKILL_HUBS.find((h) => h.slug === slug);
}
