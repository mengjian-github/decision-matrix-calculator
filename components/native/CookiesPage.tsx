import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { CopySections, renderInline } from "@/components/native/CopyBlocks";
import type { PageContent } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";

export default function CookiesPage({
  content,
  config,
}: {
  content: PageContent;
  config: SiteConfig;
}) {
  const sections = content.sections ?? [];
  return (
    <div className="page page-cookies">
      <a className="ss-skip" href="#main">Skip to content</a>
      <SiteHeader config={config} currentPath="/cookies/" />
      <main id="main">
        <div className="ss-container page-hero page-hero-center">
          <h1 className="page-h1">{content.h1}</h1>
          <p className="page-lede">{renderInline(content.heroText)}</p>
          <p className="cookie-verdict" role="note">
            0 cookies set by Decision Matrix Calculator
          </p>
        </div>
        <div className="ss-container cookies-column">
          <CopySections sections={sections} />
        </div>
      </main>
      <SiteFooter config={config} />
    </div>
  );
}
