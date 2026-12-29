import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { CopySections, renderInline } from "@/components/native/CopyBlocks";
import ContactForm from "@/components/site/ContactForm";
import type { PageContent } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";

export default function ContactPage({
  content,
  config,
}: {
  content: PageContent;
  config: SiteConfig;
}) {
  const sections = content.sections ?? [];
  return (
    <div className="page page-contact">
      <a className="ss-skip" href="#main">Skip to content</a>
      <SiteHeader config={config} currentPath="/contact/" />
      <main id="main">
        <div className="ss-container page-hero">
          <h1 className="page-h1">{content.h1}</h1>
          <p className="page-lede">{renderInline(content.heroText)}</p>
        </div>
        <div className="ss-container contact-grid">
          <div className="contact-form-panel">
            <ContactForm />
          </div>
          <div className="legal-body contact-side">
            <CopySections sections={sections} />
          </div>
        </div>
      </main>
      <SiteFooter config={config} />
    </div>
  );
}
