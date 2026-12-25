import { Header } from "@/components/Header";
import { StaticPageSeo } from "@/components/Seo";
import { Footer } from "@/components/Footer";

const H2 = ({ children }: { children: React.ReactNode }) => (
  <h2 className="font-display text-xl font-semibold mt-8">{children}</h2>
);

const Terms = () => (
  <div className="min-h-screen bg-background">
    <StaticPageSeo path="/terms" />
    <Header />
    <main className="container max-w-3xl py-10 prose prose-sm">
      <h1 className="font-display text-3xl font-bold mb-6">Terms of Service</h1>
      <p className="text-muted-foreground">Last updated: 25 December 2026</p>

      <p>
        These Terms of Service ("Terms") govern your access to and use of eplicant.com and any
        related services we offer (together, the "Service"). By using the Service you agree to
        these Terms. If you do not agree, you must stop using the Service. Our{" "}
        <a href="/privacy" className="text-primary">Privacy Policy</a> explains how we handle
        personal data.
      </p>

      <H2>1. About Eplicant</H2>
      <p>
        Eplicant, operated by Eplicant Limited, is a job board for fully remote roles. Listings are aggregated from employers'
        own hiring systems (applicant tracking systems such as Greenhouse, Lever, Ashby and
        Breezy) and from roles employers submit to us directly. We display openings and, for
        members, link applicants to the employer's own application page. We are not the
        employer for any role listed, we are not a recruitment agency, and we do not screen,
        shortlist or place candidates. We are not party to any application, interview, offer,
        contract, or employment relationship that may result from your use of the Service, and
        we do not collect applications on an employer's behalf.
      </p>
      <p>
        "Fully remote" does not mean "work from anywhere". Eligibility varies by role: each
        listing is labelled by who can apply — worldwide, a named region, or named countries —
        based on what the employer stated. You must check the eligibility label and the
        employer's own requirements (including tax, work-authorisation and residency rules)
        before applying. We do not guarantee that any role is open to applicants in your
        location.
      </p>

      <H2>2. Eligibility</H2>
      <p>
        You must be at least 16 years old to use the Service. By using Eplicant you represent
        that you meet this requirement and that you have the legal capacity to agree to these
        Terms in your jurisdiction.
      </p>

      <H2>3. Free and Member Features</H2>
      <p>
        Searching and browsing are free, and there is no fee per application. Free features
        include searching every listing, full job descriptions with eligibility labels, company
        profiles, founder and hiring-manager names and titles where we publish them, and our
        weekly newsletter. Optional paid membership additionally unlocks the direct apply link
        on every listing, founder and HR contact details where available (see section 6), and
        unlimited AI resume checks (see section 7). Features may change over time; material
        reductions to a paid plan during a paid period will be handled fairly, for example by
        extending access or refunding the affected period.
      </p>

      <H2>4. Listings: Accuracy and Availability</H2>
      <p>
        Listings are refreshed from employer sources, but we do not guarantee that any listing
        is accurate, complete, current, or still open. Roles can be filled, changed or
        withdrawn by the employer at any time, and details such as salary, location eligibility
        and deadlines can change without notice. Always verify a role on the employer's own
        site before submitting personal data or making career decisions. A legitimate employer
        will never ask you to pay for an application, equipment, training or a background check
        as a condition of applying; if a listing asks for money, do not pay, and report it to
        us via the <a href="/contact" className="text-primary">contact page</a>.
      </p>

      <H2>5. Membership, Billing, Cancellation and Refunds</H2>
      <p>
        Membership is sold and billed through Gumroad in USD: a $6 one-time 7-day pass (which
        does not auto-renew), $20 per month, or $40 per 3 months, as shown at checkout. Use the
        same email address at checkout and on your Eplicant account so access can be granted to
        the right account. Monthly and 3-monthly plans renew automatically at the then-current
        price until cancelled. You can cancel at any time from the "Subscription &amp;
        unsubscribe" section of your Eplicant account page or through Gumroad; cancellation
        stops the next renewal and access normally continues until the end of the period you
        have already paid for.
      </p>
      <p>
        Membership is digital access that begins as soon as payment confirms. Because of that,
        payments are generally non-refundable once access has been granted, and cancelling does
        not refund the current period. This does not affect your statutory rights, and we will
        put right genuine billing errors, duplicate charges, or paid access that we failed to
        provide and cannot restore. Refund requests, taxes and payment processing are also
        subject to Gumroad's terms. Contact us promptly at{" "}
        <a href="mailto:hello@eplicant.com" className="text-primary">hello@eplicant.com</a>{" "}
        about any billing problem. Membership never guarantees interviews, replies from
        employers, or employment.
      </p>

      <H2>6. Founder and HR Contacts</H2>
      <p>
        Where available, members may see researched founder and HR contact details (email
        and/or LinkedIn), "published" (listed on the company's own website), "verified" (the mail server accepted the
        address and the domain is not catch-all) or "likely" (worked out from the company's email
        pattern and not confirmed — it may bounce or reach the wrong person). Contacts are rolling out in batches, coverage is not complete, and
        details may be unavailable, incomplete or out of date. We do not guarantee a contact for
        any particular company or person, so please do not purchase membership expecting
        contacts for every company. Contact details are provided for legitimate, individual
        job-search outreach only. You must not spam, harass, scrape, resell, publish or
        bulk-mail them, and you must respect any request not to be contacted. If your details
        appear on Eplicant and you want them corrected or removed, email{" "}
        <a href="mailto:hello@eplicant.com" className="text-primary">hello@eplicant.com</a>.
      </p>

      <H2>7. AI Resume Checks</H2>
      <p>
        Members can upload a CV (PDF or text) on a job page or the resume-check page and receive
        AI-generated feedback comparing it with a job description. Feedback is guidance only:
        it may be wrong or incomplete, it is not career, legal or immigration advice, and it
        does not guarantee interviews or employment. Only upload a CV you are entitled to
        share, and do not include sensitive information that is not needed for a job
        application. Your resume is processed for the check and is not stored on Eplicant (see
        our Privacy Policy).
      </p>

      <H2>8. Posting a Job</H2>
      <p>
        Employers may submit a role free of charge. By submitting, you confirm that (a) you are
        authorised to advertise the role, (b) the role is genuinely and fully remote, (c) the
        details, eligibility label, application link or application email address are accurate,
        and (d) no fee of any kind is charged to applicants. We may edit listings for clarity,
        decline them, or remove them at any time — for example when a role is filled, expired,
        duplicated, not remote, or misleading. Submitted contact emails are used only to
        administer the listing and are never displayed publicly unless you provide them as the
        application address. If you optionally provide founder or HR contact details, you
        confirm you are authorised to share them for display to members.
      </p>

      <H2>9. Featured Job and Company Listings</H2>
      <p>
        A featured job posting costs $25 and a featured company or product card, shown
        above the job list, costs $49. Each runs for 30 days from payment confirmation,
        is paid through Gumroad as a one-time payment with no automatic renewal, and
        publishes once payment confirms via our{" "}
        <a href="/submit" className="text-primary">Post job / List company page</a>. Featured
        placement is advertising: it is not an endorsement of the company, product or role, and
        the advertiser is responsible for the accuracy and lawfulness of its card and landing
        page. We may decline or remove a featured listing that is misleading, unlawful, or
        unsuitable for the board; if we remove a paid card early for reasons other than the
        advertiser's breach, we will refund or credit the unused period. If checkout is not
        open, featured listings are not yet available and no payment will be taken.
      </p>

      <H2>10. Newsletter</H2>
      <p>
        Our jobs newsletter is free and sent weekly (currently on Tuesdays) to people who
        subscribe. You can unsubscribe at any time using the link in every email. Newsletter
        content is general information about roles on the board; it does not guarantee that a
        role is still open or that you are eligible for it.
      </p>

      <H2>11. Accounts and Security</H2>
      <p>
        No account is needed to search or browse. Accounts are provided through Clerk (Google
        or email sign-in) and are needed for membership features. You are responsible for your
        account, sign-in method and email accuracy, and for activity under your account. Do not
        share your account or membership access with others. Notify us promptly at{" "}
        <a href="mailto:hello@eplicant.com" className="text-primary">hello@eplicant.com</a> if
        you believe your account or email is being used without your permission.
      </p>

      <H2>12. Acceptable Use</H2>
      <p>You agree not to:</p>
      <ul>
        <li>Use the Service for any unlawful purpose or in violation of these Terms.</li>
        <li>Scrape, copy, redistribute, resell, or systematically extract listings, company
          profiles, contact details, or other content from the Service.</li>
        <li>Use automated tools, bots, or crawlers against the Service without our prior
          written consent (ordinary search-engine indexing excepted).</li>
        <li>Circumvent membership gating, access controls, or usage limits.</li>
        <li>Misrepresent your identity, impersonate any person or organisation, or submit
          false, misleading, or harmful information, including fake or fee-charging job
          listings.</li>
        <li>Interfere with, disrupt, or compromise the integrity or security of the Service,
          or attempt to access data that is not yours.</li>
      </ul>

      <H2>13. Intellectual Property</H2>
      <p>
        The Eplicant name, logo, design, and the original content we create (such as our
        newsletter copy, page layouts, and editorial wording) are the property of Eplicant or
        our licensors and are protected by intellectual-property laws. Job listings and related
        details remain the property of the organisations posting them. Nothing in these Terms
        grants you a licence to use our trademarks or content beyond browsing the Service for
        personal use.
      </p>

      <H2>14. Advertising and Analytics</H2>
      <p>
        Featured job and company placements bought by employers are labelled as featured or
        sponsored and do not change eligibility labels. Third-party ads are not currently shown
        on Eplicant, and we do not currently use third-party advertising
        cookies. Analytics cookies depend on where you visit from: in the EEA, UK and
        Switzerland they are off until you opt in on the consent banner, and you can change
        or withdraw that choice through the Privacy choices link in the footer; elsewhere
        they are on by default, a notice explains that continuing to use the site
        constitutes consent to cookies for functionality and analytics, and you can dismiss
        that notice with its close button. This is explained in our{" "}
        <a href="/privacy" className="text-primary">Privacy Policy</a>; you can also block
        or delete cookies in your browser settings.
      </p>
      <p>
        If third-party advertising is introduced, ads will be visually separate from job
        listings, apply links and account controls; clicking an ad will never be required to
        apply for a job or unlock content, and users must not click ads artificially or
        encourage others to do so. Before any such advertising goes live, our{" "}
        <a href="/privacy" className="text-primary">Privacy Policy</a> will explain the
        advertising cookies involved, and where consent is required for advertising cookies
        or personalised ads, that consent will be obtained through a consent tool (a
        certified CMP where one is required, such as for personalised ads in the EEA, UK
        or Switzerland) before those cookies are set or personalised ads are served, with
        a way to refuse or withdraw that consent.
      </p>

      <H2>15. External Links and Third-Party Services</H2>
      <p>
        Apply links lead to employer or applicant-tracking-system websites, and checkout,
        sign-in and other features are provided by third parties such as Gumroad, Paystack and
        Clerk. We do not control those sites and services and are not responsible for their
        content, accuracy, privacy practices, or any interaction you have with them. Your use
        of them is subject to their own terms and privacy policies.
      </p>

      <H2>16. Disclaimer</H2>
      <p>
        The Service and all content on it are provided on an "as is" and "as available" basis,
        without warranties of any kind, whether express or implied, to the maximum extent
        permitted by law. We do not guarantee that listings are accurate, complete, current,
        available, or free from errors, that contact details are correct, that AI feedback is
        suitable for your situation, or that using the Service will lead to any particular
        outcome. Nothing in these Terms excludes liability that cannot lawfully be excluded.
      </p>

      <H2>17. Limitation of Liability</H2>
      <p>
        To the maximum extent permitted by law, Eplicant and its operators will not be liable
        for any indirect, incidental, special, consequential, or punitive damages, or any loss
        of profits, revenue, data, or goodwill, arising out of or in connection with your use
        of — or inability to use — the Service. Where liability cannot be excluded, our total
        liability arising from the Service is limited to the amount you paid us for membership
        or sponsored placement in the 3 months before the event giving rise to the claim.
      </p>

      <H2>18. Indemnification</H2>
      <p>
        You agree to indemnify and hold harmless Eplicant and its operators from any claim,
        demand, loss, or expense (including reasonable legal fees) arising from your use of the
        Service, content or listings you submit, your violation of these Terms, or your
        violation of any law or third-party right.
      </p>

      <H2>19. Suspension and Termination</H2>
      <p>
        We may suspend or terminate your access to the Service, remove listings or sponsored
        cards, or cancel membership obtained in breach of these Terms, with or without notice,
        if we believe you have violated these Terms or if we need to do so to protect the
        Service or other users. Sections that by their nature should survive termination
        (including intellectual property, disclaimers, limitation of liability, and indemnity)
        will continue to apply.
      </p>

      <H2>20. Governing Law</H2>
      <p>
        These Terms are governed by the laws applicable at our place of operation, without
        regard to conflict-of-law principles. Disputes arising out of or related to these Terms
        or the Service will be subject to the competent courts in that jurisdiction, except
        where mandatory consumer-protection laws of your country of residence provide
        otherwise.
      </p>

      <H2>21. Severability</H2>
      <p>
        If any provision of these Terms is found to be unenforceable, the remaining provisions
        will remain in full force and effect, and the unenforceable provision will be modified
        to the minimum extent necessary to make it enforceable while preserving its intent.
      </p>

      <H2>22. Changes to These Terms</H2>
      <p>
        We may update these Terms from time to time, for example when features, prices or legal
        requirements change. When we make material changes we will update the "Last updated"
        date at the top of this page. Continued use of the Service after changes constitutes
        acceptance of the revised Terms.
      </p>

      <H2>23. Contact</H2>
      <p>
        Questions about these Terms, billing, a listing, or a contact detail shown on Eplicant?
        Email <a href="mailto:hello@eplicant.com" className="text-primary">hello@eplicant.com</a>{" "}
        or use the <a href="/contact" className="text-primary">contact page</a>.
      </p>
    </main>
    <Footer />
  </div>
);

export default Terms;
