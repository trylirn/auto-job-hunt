import { fillContent, type ContentSection } from "@/data/pageContent";
import { cn } from "@/lib/utils";

/**
 * Renders shared page copy (src/data/pageContent.ts) — the same sections the
 * Cloudflare middleware prerenders for crawlers, so visitors and bots read
 * the same substantive content.
 */
export function ContentSections({
  sections,
  vars = {},
  className,
}: {
  sections: ContentSection[];
  vars?: Record<string, string>;
  className?: string;
}) {
  const filled = fillContent(sections, vars);
  return (
    <div className={cn("max-w-[720px] space-y-10", className)}>
      {filled.map((sec) => (
        <section key={sec.heading}>
          <h2 className="text-[1.375rem] text-ink">{sec.heading}</h2>
          {sec.paragraphs.map((p, i) => (
            <p key={i} className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
              {p}
            </p>
          ))}
          {sec.list && (
            <ul className="mt-4 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-muted-foreground">
              {sec.list.map((li) => (
                <li key={li}>{li}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
