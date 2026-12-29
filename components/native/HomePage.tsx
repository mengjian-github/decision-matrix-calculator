import { inline } from "@/components/Layout";
import MatrixTool from "./MatrixTool";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";

type Section = {
  id: string;
  title?: string;
  lead?: string;
  body?: string;
  aside?: string;
  items?: { title: string; body: string }[];
  steps?: { title: string; body: string }[];
};

export function SectionBody({ s }: { s: Section }) {
  return (
    <>
      {s.body ? <div className="ss-prose">{inline(s.body)}</div> : null}
      {s.items && s.items.length > 0 ? (
        <ul className="ss-points">
          {s.items.map((it, i) => (
            <li key={i}>
              <h3>{it.title}</h3>
              <div className="ss-prose">{inline(it.body)}</div>
            </li>
          ))}
        </ul>
      ) : null}
      {s.steps && s.steps.length > 0 ? (
        <ol className="ss-steps">
          {s.steps.map((st, i) => (
            <li key={i}>
              <h3>{st.title}</h3>
              <div className="ss-prose">{inline(st.body)}</div>
            </li>
          ))}
        </ol>
      ) : null}
    </>
  );
}

export default function HomePage({ content, config }: NativeRouteProps) {
  const c = content as unknown as {
    h1: string;
    heroText: string;
    ctas?: { label: string; href: string; primary?: boolean }[];
    sections: Section[];
  };
  const last = c.sections.length - 1;
  return (
    <>
      <a className="ss-skip" href="#main">Skip to content</a>
      <SiteHeader config={config} />
      <main id="main">
        <section className="ss-hero" aria-labelledby="tool-heading">
          <div className="ss-container">
            <h1 className="ss-h1" id="tool-heading">{c.h1}</h1>
            <MatrixTool strings={uiStringsFor("en")} />
          </div>
        </section>

        {c.sections.map((s, i) => (
          <section
            key={s.id}
            className="ss-section"
            id={s.id}
            data-band={i % 2 === 1 ? "" : undefined}
            aria-labelledby={`${s.id}-title`}
          >
            <div className="ss-container ss-section-grid">
              <div className="ss-section-main">
                {s.title ? <h2 className="ss-h2" id={`${s.id}-title`}>{s.title}</h2> : null}
                {s.lead ? <p className="ss-lead">{inline(s.lead)}</p> : null}
                <SectionBody s={s} />
              </div>
              {s.aside ? (
                <aside className="ss-section-aside">
                  <div className="ss-prose">{inline(s.aside)}</div>
                </aside>
              ) : null}
            </div>
          </section>
        ))}

        <section className="ss-section ss-closing" aria-labelledby="closing-title">
          <div className="ss-container">
            {c.ctas && c.ctas.length > 0 ? (
              <div className="ss-ctas">
                {c.ctas.map((cta, i) => (
                  <a
                    key={i}
                    className={cta.primary === false ? "ss-secondary" : "ss-primary"}
                    href={cta.href}
                  >
                    {cta.label}
                  </a>
                ))}
              </div>
            ) : null}
            <p className="ss-closing-line">
              The grid above keeps everything you typed — change a weight or a score and the
              ranking follows.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
