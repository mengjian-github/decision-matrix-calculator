"use client";

import { useState } from "react";

export default function ContactForm() {
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sending) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();
    if (!email || !message) {
      setStatus({ tone: "error", text: "Add your email and a short message, then send again." });
      return;
    }
    setSending(true);
    setStatus({ tone: "ok", text: "Sending…" });
    try {
      const res = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, message }),
      });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (res.ok && body.ok) {
        setStatus({ tone: "ok", text: "Message stored. We reply to " + email + " within a few days." });
        form.reset();
      } else {
        setStatus({
          tone: "error",
          text: body.error === "rate_limited"
            ? "You have sent a few messages already today — please try again tomorrow."
            : "The message could not be stored just now. Please try again.",
        });
      }
    } catch {
      setStatus({ tone: "error", text: "The message could not be sent — check your connection and try again." });
    } finally {
      setSending(false);
    }
  };

  return (
    <form className="ss-contact-form" data-shipsite-contact="" onSubmit={onSubmit}>
      <div className="ss-field">
        <label htmlFor="contact-email">Your email</label>
        <input
          id="contact-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
        />
      </div>
      <div className="ss-field">
        <label htmlFor="contact-message">Message</label>
        <textarea
          id="contact-message"
          name="message"
          rows={6}
          required
          placeholder="What can we help with?"
        />
      </div>
      <button type="submit" className="ss-primary" aria-busy={sending || undefined} disabled={sending}>
        {sending ? "Sending…" : "Send message"}
      </button>
      <p className="status-line" data-shipsite-status="" role="status" aria-live="polite"
         data-tone={status?.tone}>
        {status?.text}
      </p>
    </form>
  );
}
