import type { EnrichedLead } from "./types.js";

/** Renders a lead into a short, human-readable notification body. */
export function formatLeadMessage(lead: EnrichedLead): string {
  const lines = [
    `New lead: ${lead.name} <${lead.email}>`,
    `Company: ${lead.company ?? "(not provided)"} (${lead.companyDomain})`,
    `Source: ${lead.source ?? "(not provided)"}`,
    lead.isFreemailDomain ? "Note: personal email domain, not a company address" : undefined,
    lead.message ? `Message: ${lead.message}` : undefined,
    `Received: ${lead.receivedAt}`,
  ].filter((line): line is string => Boolean(line));

  return lines.join("\n");
}

export interface WebhookConfig {
  discordWebhookUrl?: string;
  slackWebhookUrl?: string;
}

export interface NotifyResult {
  /** Where the notification actually went. */
  channel: "discord" | "slack" | "console";
  delivered: boolean;
}

/** Minimal fetch-like signature so tests can inject a mock instead of hitting the network. */
export type Poster = (url: string, body: unknown) => Promise<{ ok: boolean; status: number }>;

const defaultPoster: Poster = async (url, body) => {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return { ok: res.ok, status: res.status };
};

/**
 * Sends the formatted lead notification to Discord or Slack, whichever is
 * configured. If neither webhook URL is set, logs the message to the
 * console instead so the whole pipeline runs with zero external accounts.
 */
export async function notifyLead(
  lead: EnrichedLead,
  config: WebhookConfig,
  post: Poster = defaultPoster,
): Promise<NotifyResult> {
  const message = formatLeadMessage(lead);

  if (config.discordWebhookUrl) {
    const res = await post(config.discordWebhookUrl, { content: message });
    return { channel: "discord", delivered: res.ok };
  }

  if (config.slackWebhookUrl) {
    const res = await post(config.slackWebhookUrl, { text: message });
    return { channel: "slack", delivered: res.ok };
  }

  console.log("--- New lead notification (no webhook configured) ---");
  console.log(message);
  console.log("------------------------------------------------------");
  return { channel: "console", delivered: true };
}
