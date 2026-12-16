import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Search } from "lucide-react";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";

const NotFound = () => {
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  return (
    <Layout>
      <Helmet>
        <title>Page not found — Eplicant</title>
        <meta name="description" content="This page doesn't exist. Browse current fully remote jobs on Eplicant." />
        <meta name="robots" content="noindex, follow" />
        <meta name="prerender-status-code" content="404" />
      </Helmet>
      <div className="container max-w-[640px] py-16 text-center md:py-24">
        <p className="text-xs font-bold uppercase tracking-[0.08em] text-primary">404</p>
        <h1 className="mt-3 text-[clamp(1.75rem,3.5vw,2.5rem)] font-bold text-ink">That page doesn't exist</h1>
        <p className="mx-auto mt-3 max-w-md text-[15px] text-muted-foreground">
          It may have moved, or the role may have closed. Search current remote jobs instead:
        </p>
        <form className="mx-auto mt-7 flex max-w-md flex-col gap-2 sm:flex-row" role="search"
          onSubmit={(e) => { e.preventDefault(); navigate(q.trim() ? `/?q=${encodeURIComponent(q.trim())}` : "/"); }}>
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <label htmlFor="notfound-search" className="sr-only">Search jobs</label>
            <input id="notfound-search" type="search" value={q} onChange={(e) => setQ(e.target.value)}
              placeholder="Job title, company or keyword"
              className="h-12 w-full rounded-lg border border-input bg-card pl-10 pr-4 text-base text-ink placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          </div>
          <Button type="submit" className="h-12 w-full rounded-lg px-5 sm:w-auto">Search</Button>
        </form>
        <p className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-[15px] font-medium">
          <Link to="/" className="inline-flex min-h-11 items-center px-2 text-primary hover:underline">Jobs</Link>
          <Link to="/remote-jobs" className="inline-flex min-h-11 items-center px-2 text-primary hover:underline">Categories</Link>
          <Link to="/companies" className="inline-flex min-h-11 items-center px-2 text-primary hover:underline">Companies</Link>
        </p>
      </div>
    </Layout>
  );
};
export default NotFound;
