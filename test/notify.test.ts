import { describe, expect, it, vi } from "vitest";
import { enrichLead } from "../src/enrichment.js";
import { formatLeadMessage, notifyLead } from "../src/notify.js";

const sampleLead = enrichLead(
  {
    name: "Jane Doe",
    email: "jane@acme.com",
    company: "acme.com",
    message: "Interested in the lead-intake package",
    source: "landing-page",
  },
  new Date("2026-08-20T12:00:00.000Z"),
);

describe("formatLeadMessage", () => {
  it("renders every field into a readable block", () => {
    const message = formatLeadMessage(sampleLead);
    expect(message).toContain("New lead: Jane Doe <jane@acme.com>");
    expect(message).toContain("Company: acme.com (acme.com)");
    expect(message).toContain("Source: landing-page");
    expect(message).toContain("Message: Interested in the lead-intake package");
    expect(message).toContain("Received: 2026-08-20T12:00:00.000Z");
    expect(message).not.toContain("personal email domain");
  });

  it("notes a freemail domain", () => {
    const freemailLead = enrichLead({ name: "Jane Doe", email: "jane@gmail.com" });
    const message = formatLeadMessage(freemailLead);
    expect(message).toContain("personal email domain");
  });

  it("shows placeholders for missing optional fields", () => {
    const minimalLead = enrichLead({ name: "Jane Doe", email: "jane@acme.com" });
    const message = formatLeadMessage(minimalLead);
    expect(message).toContain("Company: (not provided)");
    expect(message).toContain("Source: (not provided)");
    expect(message).not.toContain("Message:");
  });
});

describe("notifyLead", () => {
  it("posts to Discord in Discord's payload shape when a Discord URL is configured", async () => {
    const post = vi.fn().mockResolvedValue({ ok: true, status: 204 });
    const result = await notifyLead(sampleLead, { discordWebhookUrl: "https://discord.example/hook" }, post);

    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith("https://discord.example/hook", { content: expect.stringContaining("Jane Doe") });
    expect(result).toEqual({ channel: "discord", delivered: true });
  });

  it("posts to Slack in Slack's payload shape when only a Slack URL is configured", async () => {
    const post = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    const result = await notifyLead(sampleLead, { slackWebhookUrl: "https://slack.example/hook" }, post);

    expect(post).toHaveBeenCalledWith("https://slack.example/hook", { text: expect.stringContaining("Jane Doe") });
    expect(result).toEqual({ channel: "slack", delivered: true });
  });

  it("prefers Discord when both are configured", async () => {
    const post = vi.fn().mockResolvedValue({ ok: true, status: 204 });
    const result = await notifyLead(
      sampleLead,
      { discordWebhookUrl: "https://discord.example/hook", slackWebhookUrl: "https://slack.example/hook" },
      post,
    );
    expect(result.channel).toBe("discord");
  });

  it("reports a failed delivery without throwing", async () => {
    const post = vi.fn().mockResolvedValue({ ok: false, status: 500 });
    const result = await notifyLead(sampleLead, { discordWebhookUrl: "https://discord.example/hook" }, post);
    expect(result).toEqual({ channel: "discord", delivered: false });
  });

  it("falls back to logging to the console when no webhook is configured, and never calls post", async () => {
    const post = vi.fn();
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    const result = await notifyLead(sampleLead, {}, post);

    expect(post).not.toHaveBeenCalled();
    expect(result).toEqual({ channel: "console", delivered: true });
    expect(logSpy).toHaveBeenCalled();

    logSpy.mockRestore();
  });
});
