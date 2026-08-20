import type { EnrichedLead, LeadInput } from "./types.js";

/**
 * Common consumer email providers. A lead whose email domain is one of
 * these is very likely a personal address rather than a company one — a
 * useful signal for lead scoring / routing without calling any external
 * enrichment API.
 */
const FREEMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.co.uk",
  "hotmail.com",
  "outlook.com",
  "live.com",
  "aol.com",
  "icloud.com",
  "me.com",
  "protonmail.com",
  "proton.me",
  "gmx.com",
  "mail.com",
]);

/** Lowercases and strips the scheme/path from something that might be a bare domain or a URL. */
function normalizeDomain(value: string): string {
  let v = value.trim().toLowerCase();
  v = v.replace(/^https?:\/\//, "");
  v = v.replace(/^www\./, "");
  v = v.split("/")[0] ?? v;
  return v;
}

/** True if `value` looks like a syntactically plausible domain (has a dot, no spaces). */
function looksLikeDomain(value: string): boolean {
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(value);
}

/** Extracts the domain portion of an email address. Assumes the email already passed validation. */
export function domainFromEmail(email: string): string {
  const at = email.lastIndexOf("@");
  return email.slice(at + 1).trim().toLowerCase();
}

/**
 * Best-effort company domain: if the submitted `company` field is itself a
 * domain or URL, use that (normalized); otherwise fall back to the email's
 * domain. This needs no external API — it's string parsing over data the
 * lead already gave us.
 */
export function deriveCompanyDomain(lead: LeadInput, emailDomain: string): string {
  if (lead.company) {
    const normalized = normalizeDomain(lead.company);
    if (looksLikeDomain(normalized)) {
      return normalized;
    }
  }
  return emailDomain;
}

export function isFreemail(domain: string): boolean {
  return FREEMAIL_DOMAINS.has(domain);
}

/** Enriches a validated lead with derived fields — no network calls, no API keys. */
export function enrichLead(lead: LeadInput, now: Date = new Date()): EnrichedLead {
  const emailDomain = domainFromEmail(lead.email);
  const companyDomain = deriveCompanyDomain(lead, emailDomain);

  return {
    ...lead,
    receivedAt: now.toISOString(),
    emailDomain,
    companyDomain,
    isFreemailDomain: isFreemail(emailDomain),
  };
}
