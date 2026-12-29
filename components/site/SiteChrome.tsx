"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import type { SiteConfig } from "@/lib/site-config";
import { SiteEvents } from "@/components/SiteEvents";

function norm(path: string | null | undefined): string {
  const t = (path || "/").replace(/\/+$/, "");
  return t === "" ? "/" : t;
}

export function SiteHeader({
  config,
  currentPath,
}: {
  config: SiteConfig;
  currentPath?: string;
}) {
  const pathname = usePathname();
  const cur = norm(currentPath ?? pathname ?? "/");
  const [open, setOpen] = useState(false);
  return (
    <header className="ss-header">
      <div className="ss-container ss-header-row">
        <a className="ss-brand" href="/" aria-label={`${config.brandName} home`}>
          {config.brandLogo && !/^\s*</.test(config.brandLogo) ? (
            <img className="ss-brand-logo" src={config.brandLogo} alt="" />
          ) : null}
          <span className="ss-brand-name">{config.brandName}</span>
        </a>
        <nav className="ss-nav" aria-label="Main">
          {config.nav.map((item) => (
            <a
              key={item.href}
              href={item.href}
              aria-current={norm(item.href) === cur ? "page" : undefined}
            >
              {item.label}
            </a>
          ))}
        </nav>
        <button
          type="button"
          className="ss-menu-btn"
          aria-expanded={open}
          aria-controls="ss-mobile-nav"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "Close" : "Menu"}
        </button>
      </div>
      {open ? (
        <nav id="ss-mobile-nav" className="ss-mobile-nav" aria-label="Menu">
          {config.nav.map((item) => (
            <a
              key={item.href}
              href={item.href}
              aria-current={norm(item.href) === cur ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              {item.label}
            </a>
          ))}
        </nav>
      ) : null}
    </header>
  );
}

function fallbackGroups(config: SiteConfig) {
  const linked = (href: string) => config.routes.some((r) => norm(r.path) === norm(href));
  return [
    {
      title: "Tool",
      links: config.nav.filter((l) => linked(l.href)),
    },
    {
      title: "About this site",
      links: [
        { label: "Contact", href: "/contact/" },
        { label: "Privacy Policy", href: "/privacy/" },
        { label: "Terms of Use", href: "/terms/" },
        { label: "Cookies", href: "/cookies/" },
      ].filter((l) => linked(l.href)),
    },
  ].filter((g) => g.links.length > 0);
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  const groups: { title: string; links: { label: string; href: string }[] }[] =
    config.footerGroups && config.footerGroups.length > 0
      ? config.footerGroups
      : fallbackGroups(config);
  return (
    <>
      <SiteEvents />
      <footer className="ss-footer">
      <div className="ss-container ss-footer-row">
        <div className="ss-footer-brand">
          <span className="ss-brand-name">{config.brandName}</span>
          {config.footerNote ? <p className="ss-footer-note">{config.footerNote}</p> : null}
        </div>
        {groups.map((group) => (
          <nav key={group.title} className="ss-footer-group" aria-label={group.title}>
            <h2>{group.title}</h2>
            <ul>
              {group.links.map((link) => (
                <li key={link.href}>
                  <a href={link.href}>{link.label}</a>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      </footer>
    </>
  );
}
