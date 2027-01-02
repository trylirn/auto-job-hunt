import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { UpcomingEvents } from "@/components/EventCards";
import { HideToastHost } from "@/components/JobActions";

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen w-full min-w-0 flex-col overflow-x-clip bg-background">
      <a href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground">
        Skip to content
      </a>
      <Header />
      <main id="main" className="min-w-0 flex-1">{children}<UpcomingEvents /></main>
      <Footer />
      <HideToastHost />
    </div>
  );
}
