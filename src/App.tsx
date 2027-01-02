import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useParams, Navigate } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import Index from "./pages/Index";
import JobDetail, { JobIdRedirect } from "./pages/JobDetail";
import Newsletter from "./pages/Newsletter";
import Terms from "./pages/Terms";
import Privacy from "./pages/Privacy";
import About from "./pages/About";
import Contact from "./pages/Contact";
import Submit from "./pages/Submit";
import NotFound from "./pages/NotFound";
import LocationPage, { LegacyCityRedirect } from "./pages/Location";
import JobsIndex from "./pages/JobsIndex";
import Tools from "./pages/Tools";
import Blog from "./pages/Blog";
import ArticlePage from "./pages/Article";
import GuidePage from "./pages/Guide";
import RemoteCategoryPage, { RemoteCategoriesIndex } from "./pages/RemoteCategory";
import RemoteCategoryCountryPage from "./pages/RemoteCategoryCountry";
import RemoteLevelSkillPage, { RemoteLevelSkillIndex } from "./pages/RemoteLevelSkill";
import { Companies, CompanyPage } from "./pages/Companies";
import Faq from "./pages/Faq";
import Pricing from "./pages/Pricing";
import Login from "./pages/Login";
import Sponsored from "./pages/Sponsored";
import Account from "./pages/Account";
import ResumeCheck from "./pages/ResumeCheck";
import AdminEnrich from "./pages/AdminEnrich";
import Events from "./pages/Events";
import EventDetail from "./pages/EventDetail";
import AdminEvents from "./pages/AdminEvents";
import AdminNewsletter from "./pages/AdminNewsletter";
import WriteForUs from "./pages/WriteForUs";
import { Tracker, Board } from "./pages/Tracker";
import { AfricaPage, AlternativesPage, AnswersPage, ContinentPage, SegmentPage, StatisticsPage, VsPage } from "./pages/Compare";

import { GaPageview } from "./components/GaPageview";
import { ScrollToTop } from "@/components/ScrollToTop";

import { AuthProvider } from "@/lib/auth-config";
import { ThemeProvider } from "@/lib/theme";

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 5 * 60 * 1000, refetchOnWindowFocus: false } } });

// /jobs/in/:slug — render the country hub if slug matches a country, otherwise
// fall through to the legacy /jobs/in/:city redirect for old backlinks.
import { getCountryHubBySlug } from "./data/countryHubs";
const CountryOrLegacyRoute = () => {
  const { country = "" } = useParams<{ country: string }>();
  if (getCountryHubBySlug(country)) return <LocationPage />;
  return <LegacyCityRedirect />;
};

const App = () => (
  <ThemeProvider>
    <HelmetProvider>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
        <AuthProvider>
          <GaPageview />
          <ScrollToTop />
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/opportunities" element={<Navigate to="/" replace />} />
            <Route path="/opportunity/:slug" element={<Navigate to="/" replace />} />
            <Route path="/newsletter" element={<Newsletter />} />
            <Route path="/job/:slug" element={<JobDetail />} />
            <Route path="/job/id/:id" element={<JobIdRedirect />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/about" element={<About />} />
            <Route path="/write-for-us" element={<WriteForUs />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/submit" element={<Submit />} />
            <Route path="/advertise" element={<Navigate to="/sponsored" replace />} />
            <Route path="/jobs/in" element={<JobsIndex />} />
            <Route path="/tools" element={<Tools />} />
            <Route path="/blog" element={<Blog />} />
            <Route path="/blog/:slug" element={<ArticlePage />} />
            <Route path="/guides" element={<Navigate to="/blog" replace />} />
            <Route path="/guides/un-careers" element={<Navigate to="/" replace />} />
            <Route path="/guides/:slug" element={<GuidePage />} />
            <Route path="/remote-jobs" element={<RemoteCategoriesIndex />} />
            <Route path="/companies" element={<Companies />} />
            <Route path="/companies/:slug" element={<CompanyPage />} />
            {/* Legacy alias: middleware 301s full loads to /companies/:slug */}
            <Route path="/company/:slug" element={<CompanyPage />} />
            <Route path="/faq" element={<Faq />} />
            <Route path="/answers" element={<AnswersPage />} />
            <Route path="/statistics" element={<StatisticsPage />} />
            <Route path="/remote-jobs-worldwide" element={<SegmentPage kind="worldwide" />} />
            <Route path="/remote-jobs-with-salary" element={<SegmentPage kind="salary" />} />
            <Route path="/remote-jobs-in-europe" element={<ContinentPage slug="europe" />} />
            <Route path="/remote-jobs-in-asia" element={<ContinentPage slug="asia" />} />
            <Route path="/remote-jobs-in-north-america" element={<ContinentPage slug="north-america" />} />
            <Route path="/remote-jobs-in-south-america" element={<ContinentPage slug="south-america" />} />
            <Route path="/remote-jobs-in-oceania" element={<ContinentPage slug="oceania" />} />
            <Route path="/remote-jobs-for-africans" element={<AfricaPage />} />
            <Route path="/alternatives" element={<AlternativesPage />} />
            <Route path="/vs/:competitor" element={<VsPage />} />
            <Route path="/pricing" element={<Pricing />} />
            <Route path="/events" element={<Events />} />
            <Route path="/events/:slug" element={<EventDetail />} />
            <Route path="/admin/events" element={<AdminEvents />} />
            <Route path="/admin/enrich-emails" element={<AdminEnrich />} />
            <Route path="/admin/newsletter" element={<AdminNewsletter />} />
            <Route path="/resume-check" element={<ResumeCheck />} />
            <Route path="/tracker" element={<Tracker />} />
            <Route path="/saved" element={<Navigate to="/tracker" replace />} />
            <Route path="/board" element={<Board />} />
            <Route path="/login" element={<Login />} />
            <Route path="/profile" element={<Account />} />
            <Route path="/account" element={<Account />} />
            <Route path="/sponsored" element={<Sponsored />} />
            <Route path="/remote-jobs/level" element={<RemoteLevelSkillIndex kind="level" />} />
            <Route path="/remote-jobs/level/:slug" element={<RemoteLevelSkillPage kind="level" />} />
            <Route path="/remote-jobs/skill" element={<RemoteLevelSkillIndex kind="skill" />} />
            <Route path="/remote-jobs/skill/:slug" element={<RemoteLevelSkillPage kind="skill" />} />
            <Route path="/remote-jobs/:category/in/:country" element={<RemoteCategoryCountryPage />} />
            <Route path="/remote-jobs/:category" element={<RemoteCategoryPage />} />
            <Route path="/jobs/in/cities/:city" element={<LegacyCityRedirect />} />
            <Route path="/jobs/in/:country" element={<CountryOrLegacyRoute />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </HelmetProvider>
    </ThemeProvider>
);

export default App;
