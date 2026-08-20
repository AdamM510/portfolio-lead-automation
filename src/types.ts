/** Shape of an incoming lead payload, once it has passed validation. */
export interface LeadInput {
  name: string;
  email: string;
  company?: string;
  message?: string;
  source?: string;
}

/** A lead after enrichment — what gets persisted and notified. */
export interface EnrichedLead extends LeadInput {
  /** ISO 8601 timestamp assigned when the lead was received. */
  receivedAt: string;
  /** The domain portion of the email address, lowercased. */
  emailDomain: string;
  /** Best-effort guess at the company's domain: the `company` field's own
   *  domain if it looks like one, otherwise the email domain. */
  companyDomain: string;
  /** True when the email domain belongs to a well-known freemail provider
   *  (gmail.com, outlook.com, etc.) rather than a company's own domain. */
  isFreemailDomain: boolean;
}
