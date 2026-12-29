import type { ReactNode } from "react";

import type { PageContent } from "@/lib/content";

type Section = PageContent["sections"][number];
type Item = NonNullable<Section["items"]>[number];

/** Render the approved copy's `[label](/href/)` inline links. The one copy
 *  renderer on the site: every content page draws its sections through
 *  <CopySections>, so a body is never drawn twice by two components. */
export function renderInline(text: string): ReactNode[] {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\))/g);
  return parts.map((p, i) => {
    const m = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (!m) return <span key={i}>{p}</span>;
    return (
      <a key={i} className="ss-inline-link" href={m[2]}>
        {m[1]}
      </a>
    );
  });
}

export function CopySection({ section, number }: { section: Section; number?: number }) {
  return (
    <section key={section.id} id={section.id} className="legal-section">
      <h2 className="page-h2">
        {typeof number === "number" ? <span className="terms-part-no">{number}</span> : null}
        {section.title}
      </h2>
      <p className="page-body">{renderInline(section.body)}</p>
      {section.items?.length ? (
        <ul className="point-list">
          {section.items.map((it: Item, i: number) => (
            <li key={i}>
              <span className="point-title">{it.title}</span>
              <span className="point-body">{renderInline(it.body)}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

export function CopySections({ sections, numbered }: { sections: Section[]; numbered?: boolean }) {
  return (
    <>
      {sections.map((s, i) => (
        <CopySection key={s.id} section={s} number={numbered ? i + 1 : undefined} />
      ))}
    </>
  );
}
