import { readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";

describe("POST /webhook/lead", () => {
  let leadsFile: string;

  beforeEach(() => {
    leadsFile = join(tmpdir(), `leads-test-${Date.now()}-${Math.random().toString(36).slice(2)}.jsonl`);
  });

  afterEach(async () => {
    await rm(leadsFile, { force: true });
  });

  it("accepts a valid lead, persists it, and notifies via the mocked poster (no network call)", async () => {
    const post = vi.fn().mockResolvedValue({ ok: true, status: 204 });
    const app = createApp({ leadsFile, discordWebhookUrl: "https://discord.example/hook", post });

    const payload = { name: "Jane Doe", email: "jane@acme.com", company: "acme.com", source: "landing-page" };
    const res = await request(app).post("/webhook/lead").send(payload);

    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    expect(res.body.lead).toMatchObject({ name: "Jane Doe", email: "jane@acme.com", emailDomain: "acme.com" });
    expect(res.body.notification).toEqual({ channel: "discord", delivered: true });

    // never touched the real network
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][0]).toBe("https://discord.example/hook");

    // persisted to the leads file
    const contents = await readFile(leadsFile, "utf8");
    const rows = contents.trim().split("\n").map((line) => JSON.parse(line));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ name: "Jane Doe", email: "jane@acme.com" });
  });

  it("rejects an invalid lead with 400 and does not write to the leads file or notify", async () => {
    const post = vi.fn();
    const app = createApp({ leadsFile, discordWebhookUrl: "https://discord.example/hook", post });

    const res = await request(app).post("/webhook/lead").send({ name: "Jane Doe" }); // missing email

    expect(res.status).toBe(400);
    expect(res.body.ok).toBe(false);
    expect(res.body.errors.some((e: { field: string }) => e.field === "email")).toBe(true);
    expect(post).not.toHaveBeenCalled();
    await expect(readFile(leadsFile, "utf8")).rejects.toThrow();
  });

  it("rejects malformed JSON with a 400, not a 500", async () => {
    const app = createApp({ leadsFile });

    const res = await request(app)
      .post("/webhook/lead")
      .set("content-type", "application/json")
      .send("{not valid json");

    expect(res.status).toBe(400);
    expect(res.body.ok).toBe(false);
  });

  it("falls back to console logging when no webhook is configured", async () => {
    const app = createApp({ leadsFile });
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    const res = await request(app).post("/webhook/lead").send({ name: "Jane Doe", email: "jane@gmail.com" });

    expect(res.status).toBe(201);
    expect(res.body.notification).toEqual({ channel: "console", delivered: true });
    expect(logSpy).toHaveBeenCalled();

    logSpy.mockRestore();
  });

  it("GET /health returns ok", async () => {
    const app = createApp({ leadsFile });
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });
});
