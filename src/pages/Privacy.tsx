import { Header } from "@/components/Header";
import { StaticPageSeo } from "@/components/Seo";
import { Footer } from "@/components/Footer";

const H2 = ({ children }: { children: React.ReactNode }) => (
  <h2 className="font-display text-xl font-semibold mt-8">{children}</h2>
);
const H3 = ({ children }: { children: React.ReactNode }) => (
  <h3 className="font-display text-base font-semibold mt-4">{children}</h3>
);

const Privacy = () => (
  <div className="min-h-screen bg-background">
    <StaticPageSeo path="/privacy" />
    <Header />
    <main className="container max-w-3xl py-10 prose prose-sm dark:prose-invert">
      <h1 className="font-display text-3xl font-bold mb-6">Privacy Policy</h1>
      <p className="text-muted-foreground">Last updated: 25 December 2026</p>

      <p>
        This Privacy Policy explains how Eplicant ("we", "us", "our") collects, uses, stores,
        and protects personal data when you visit eplicant.com, use an Eplicant account or
        membership, subscribe to our newsletter, post or sponsor a listing, or appear in our
        company profiles as a founder or hiring contact. We do not sell personal data, and we
        do not currently use third-party advertising networks or advertising cookies on
        Eplicant. Analytics cookies are on by default (see section 10).
      </p>

      <H2>1. Who We Are</H2>
      <p>
        Eplicant is operated by Eplicant Limited and is a fully remote job board at
        eplicant.com, with a related weekly email newsletter. For privacy questions, correction or removal requests, or to exercise your
        rights, email{" "}
        <a href="mailto:trylirn@gmail.com" className="text-primary">trylirn@gmail.com</a> or
        use the <a href="/contact" className="text-primary">contact page</a>.
      </p>

      <H2>2. Information We Collect</H2>
      <H3>Information you provide</H3>
      <ul>
        <li>
          <strong>Account details</strong> — when you create an account through Clerk (Google
          or email sign-in), Clerk processes your sign-in credentials and shares your name,
          email address and, where available, profile image with us so we can operate your
          account. We do not receive your Google password.
        </li>
        <li>
          <strong>Membership and payment status</strong> — Gumroad processes membership
          payments and sends us your checkout email, plan, sale and subscription status, and
          period dates so we can grant, renew or remove access. We do not receive or store your
          full card details.
        </li>
        <li>
          <strong>Featured listing details</strong> — if you buy a featured job posting or
          company/product card, we collect the listing details, website and target links,
          tagline and a receipt email, and Gumroad processes the payment and confirms its
          status to us. We do not receive
          or store your full card details.
        </li>
        <li>
          <strong>Newsletter subscription</strong> — your email address, the page you subscribed
          from, and consent and unsubscribe records. Subscriptions are stored in our database
          and synced to our newsletter provider, Plunk (see section 6).
        </li>
        <li>
          <strong>Resume-check content</strong> — the text extracted in your browser from a CV
          file you upload (PDF or text), and the job description you check it against. This is
          sent to our server only to produce your feedback (see section 5).
        </li>
        <li>
          <strong>Messages</strong> — the content of emails or messages you send us, including
          listing reports and support requests.
        </li>
        <li>
          <strong>Job submission details</strong> — when an employer posts a role, we collect
          the listing details and a contact email to administer the listing. The contact email
          is not shown publicly unless provided as the application address. Employers may
          optionally provide founder or HR contact details (name, title, email and LinkedIn);
          these are stored for review and may be shown publicly on company and job pages. Only share details you are
          authorised to share.
        </li>
      </ul>
      <H3>Business-contact information about other people</H3>
      <p>
        Company profiles may show founder and hiring-manager names and titles, which are free
        to view. We may also show researched business contact details, free for everyone, (email
        and/or LinkedIn) "published" (listed on the company's own website), "verified" (the mail server accepted the
        address and the domain is not catch-all) or "likely" (worked out from the company's email
        pattern and not confirmed — it may be wrong). These come from public
        or company sources, from the employer, or from business-contact research providers.
        Coverage is incomplete and rolling out in batches. If your details appear and you want
        them corrected or removed, email{" "}
        <a href="mailto:trylirn@gmail.com" className="text-primary">trylirn@gmail.com</a>{" "}
        and we will act on verified requests.
      </p>
      <H3>Information collected automatically</H3>
      <ul>
        <li>
          <strong>Log and device data</strong> — IP address, browser type and version, device
          type, referring page, and timestamps, recorded by our hosting infrastructure for
          security and reliability.
        </li>
        <li>
          <strong>Usage and analytics data</strong> — pages viewed, searches and filters used,
          links and buttons clicked, and other interactions with the site, measured through
          Google Analytics (GA4), Plausible Analytics and PostHog product analytics
          (including autocaptured interactions). PostHog session replay may also record how
          a visit unfolds — such as page content shown, scrolling, clicks and navigation —
          so we can see where the site is confusing or broken and improve it. PostHog events
          and recordings are tied to a randomly generated anonymous identifier; we do not
          create a PostHog person profile for visitors who are not identified to PostHog.
        </li>
        <li>
          <strong>Cookies and similar technologies</strong> — see section 10.
        </li>
      </ul>
      <p>
        We do not collect your job applications: apply links take you to the employer's own
        site or applicant tracking system, and anything you submit there is handled under that
        employer's privacy policy, not ours.
      </p>

      <H2>3. How We Use Information</H2>
      <ul>
        <li>To operate, maintain, secure and improve the Service, including search, company
          profiles, eligibility labels and listing refresh.</li>
        <li>To provide accounts, resume-check pass access, billing status, "Subscription &amp;
          unsubscribe" controls, sponsored placement, and support.</li>
        <li>To send the weekly newsletter and occasional product updates to subscribers who
          have opted in, and to honour unsubscribes.</li>
        <li>To run AI resume checks you request and return feedback to you.</li>
        <li>To publish accurate business-contact information for job seekers, and to correct
          or remove it on request.</li>
        <li>To respond to messages, listing reports, and correction or removal requests.</li>
        <li>To detect, prevent and address abuse, fraud, scraping and technical issues.</li>
        <li>To understand how the Service is used so we can improve it, including through
          PostHog product analytics and session replay.</li>
        <li>To measure and improve the Service with analytics cookies and similar storage
          that are on by default, as described in section 10.</li>
        <li>To promote Eplicant itself, for example by posting job listings (not member or
          subscriber personal data) to our own social channels. Marketing posts never include
          your account, payment or newsletter data.</li>
      </ul>

      <H2>4. Legal Bases for Processing</H2>
      <p>
        Where the GDPR or a similar law applies, we rely on: <strong>contract</strong>{" "}
        (accounts, resume-check passes, sponsored placement and resume checks you request); your{" "}
        <strong>consent</strong> (newsletter subscriptions and optional details an employer
        chooses to share, which you may withdraw at any time); our{" "}
        <strong>legitimate interests</strong> in operating, securing and improving the Service,
        including analytics measurement and session replay with cookies and similar storage
        that are on by default, and in
        publishing accurate business-contact information for job seekers, balanced
        against the rights of the people concerned; and{" "}
        <strong>compliance with legal obligations</strong> where required.
      </p>

      <H2>5. Resume Checks</H2>
      <p>
        Resume checks: 2 free with a free account, then a one-time $6 pass for unlimited checks for 30 days. You upload a CV file; the text is extracted and
        sent with the job description to our server, which processes it in memory to produce
        feedback on the page. Your resume and the job description are{" "}
        <strong>not stored on Eplicant</strong> — not in our database and not in our logs —
        and the response is sent with no-store caching headers. Where our AI provider
        (currently DeepSeek) is used, the resume text and job description are sent to it solely
        to generate that check's feedback; if the AI provider is unavailable, a built-in
        keyword analysis runs instead. Do not upload sensitive information that is not needed
        for a job application.
      </p>

      <H2>6. Sharing and Third-Party Services</H2>
      <p>
        We do not sell personal data, and we do not share it for third-party advertising. We
        share limited data only with service providers we use to run Eplicant, each processing
        data on our behalf or under its own terms as a payment or identity provider:
      </p>
      <ul>
        <li><strong>Cloudflare</strong> — website hosting (Pages), database (D1), security and
          delivery infrastructure.</li>
        <li><strong>Clerk</strong> — account sign-in (Google or email) and account security.</li>
        <li><strong>Gumroad</strong> — resume-check pass and featured-listing checkout, billing,
          receipts, renewals and subscription management.</li>
        <li><strong>Plunk</strong> — our hosted newsletter provider: subscriber email
          addresses and subscription status are synced to Plunk so it can send the weekly
          newsletter and process one-click unsubscribes. Unsubscribing stops marketing email;
          we keep a suppression record so you are not re-added.</li>
        <li><strong>DeepSeek</strong> — AI processing of resume text and job descriptions for
          resume checks you request (see section 5).</li>
        <li><strong>Google Analytics (GA4)</strong> — aggregate traffic measurement. <strong>Plausible Analytics</strong> — privacy-focused, cookieless aggregate page-view counting; it does not collect personal data or track you across websites.{" "}
          <strong>PostHog</strong> — product analytics (page views and autocaptured
          interactions) and session replay, as described in sections 2 and 10. PostHog data
          is processed on PostHog's US cloud infrastructure.</li>
        <li><strong>Business-contact research providers</strong> — used to research and verify
          founder and HR contact details from public and company sources.</li>
        <li><strong>Social scheduling tools</strong> (such as Buffer) — used only to publish
          our own job-listing posts to our social channels; no member or subscriber personal
          data is shared for this.</li>
      </ul>
      <p>
        We may also disclose information where required by law, or to protect the rights,
        safety and security of Eplicant, our users, or the public. If Eplicant is ever sold or
        merged, personal data may transfer to the new operator under this policy, and we will
        update this page.
      </p>

      <H2>7. International Data Transfers</H2>
      <p>
        Eplicant is accessible globally and our service providers may process data in countries
        other than yours. Where personal data is transferred internationally, we rely on
        appropriate safeguards such as standard contractual clauses or equivalent mechanisms
        offered by those providers.
      </p>

      <H2>8. Data Retention</H2>
      <p>
        Newsletter email addresses are kept until you unsubscribe or request deletion, plus a
        minimal suppression record to honour your unsubscribe. Account and membership records
        are kept while your account or membership is active and for a reasonable period
        afterwards for billing, security and record-keeping. Sponsored-listing and job
        submission records are kept while the card or listing is live and for a reasonable
        period afterwards. Contact messages are retained as needed to handle your request.
        Founder and HR contact details are kept while they remain accurate and relevant, and
        are corrected or removed on a valid request. Resume-check content is not stored (see
        section 5). Server logs are typically retained for up to 90 days. Analytics data,
        including PostHog events and session replay recordings, is retained according to
        each analytics provider's settings.
      </p>

      <H2>9. Your Rights</H2>
      <p>
        Depending on your jurisdiction, you may have the right to access the personal data we
        hold about you, request correction of inaccurate data, request deletion, object to or
        restrict certain processing, request a portable copy of data you provided, withdraw
        consent at any time (without affecting prior processing), and lodge a complaint with
        your local data protection authority. This includes founders and hiring contacts whose
        business details appear on Eplicant: you may ask us to correct or remove them.
      </p>
      <p>
        To exercise any right, email{" "}
        <a href="mailto:trylirn@gmail.com" className="text-primary">trylirn@gmail.com</a>.
        We may need to verify your identity or your connection to the data before acting, and
        we will respond within the timeframe required by applicable law. You can unsubscribe
        from the newsletter at any time using the link in every email, and manage or cancel a
        membership from the "Subscription &amp; unsubscribe" section of your account page or
        through Gumroad. Deleting your account does not automatically cancel a Gumroad
        subscription, so cancel that first if you no longer want to be charged.
      </p>

      <H2>10. Cookies and Analytics</H2>
      <p>
        We use cookies and similar technologies that are necessary for the site to function
        (for example sign-in sessions through Clerk and security features through Cloudflare).
        Analytics cookies and similar storage (such as local storage) from Google Analytics
        (GA4) and PostHog are on by default when you visit Eplicant,
        without a consent banner. They measure traffic and usage, and PostHog also uses them for product
        analytics and session replay: a recording of how a visit unfolds, including page
        content shown, scrolling, clicks and navigation, tied to a randomly generated
        anonymous identifier rather than a named person profile. Plausible Analytics also
        counts page views in aggregate without cookies. You can block or delete cookies and
        site storage, including analytics cookies, in your browser settings, though sign-in
        and other features may then not work as expected.
      </p>
      <p>
        Third-party ads are not currently shown on Eplicant, and we do not currently use
        third-party advertising cookies, retargeting, or cross-site profiling; advertising
        storage, ad user data and ad personalisation signals are set to denied. If we
        introduce advertising (for example Google AdSense or a comparable ad network), we
        will update this policy before it goes live to name the provider and explain the
        cookies or identifiers it uses, whether ads are personalised, and what data is shared
        for ad delivery and measurement. Where consent is required for advertising cookies
        or personalised ads, we will obtain that consent through a consent tool (a certified
        CMP where one is required, such as for personalised ads in the EEA, UK or
        Switzerland) before those cookies are set or personalised ads are served, with a way
        to refuse or withdraw that consent.
      </p>

      <H2>11. Children's Privacy</H2>
      <p>
        Eplicant is not directed to children under 16, and we do not knowingly collect personal
        data from them. If you believe a child has provided us with personal data, contact us
        at <a href="mailto:trylirn@gmail.com" className="text-primary">trylirn@gmail.com</a>{" "}
        and we will delete it.
      </p>

      <H2>12. Security</H2>
      <p>
        We use reasonable technical and organisational measures to protect personal data
        against loss, misuse, and unauthorised access, including access controls and keeping
        payment card details with our payment providers rather than on Eplicant. No system is
        perfectly secure, and we cannot guarantee absolute security.
      </p>

      <H2>13. Changes to This Policy</H2>
      <p>
        We may update this Privacy Policy from time to time, for example when features,
        providers or legal requirements change. When we make material changes, we will update
        the "Last updated" date at the top of this page. Continued use of the Service after
        changes indicates acceptance of the revised Policy.
      </p>

      <H2>14. Contact</H2>
      <p>
        For privacy questions, requests, or concerns — including correction or removal of a
        founder or HR contact detail — email{" "}
        <a href="mailto:trylirn@gmail.com" className="text-primary">trylirn@gmail.com</a> or
        use the <a href="/contact" className="text-primary">contact page</a>.
      </p>
    </main>
    <Footer />
  </div>
);

export default Privacy;
