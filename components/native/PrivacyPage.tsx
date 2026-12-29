import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { CopySections, renderInline } from "@/components/native/CopyBlocks";
import type { PageContent } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";

export default function PrivacyPage({
  content,
  config,
}: {
  content: PageContent;
  config: SiteConfig;
}) {
  const sections = content.sections ?? [];
  return (
    <div className="page page-legal">
      <a className="ss-skip" href="#main">Skip to content</a>
      <SiteHeader config={config} currentPath="/privacy/" />
      <main id="main">
        <div className="ss-container page-hero">
          <h1 className="page-h1">{content.h1}</h1>
          <p className="page-lede">{renderInline(content.heroText)}</p>
        </div>
        <div className="ss-container legal-grid">
          <nav className="legal-toc" aria-label="On this page">
            <p className="legal-toc-title">On this page</p>
            <ol className="legal-toc-list">
              {sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`}>{s.title}</a>
                </li>
              ))}
            </ol>
          </nav>
          <div className="legal-body">
            <CopySections sections={sections} />
          </div>
        </div>
      </main>
      <SiteFooter config={config} />
    </div>
  );
}
