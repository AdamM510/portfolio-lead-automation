import express, { type Express, type NextFunction, type Request, type Response } from "express";
import { enrichLead } from "./enrichment.js";
import { notifyLead, type Poster, type WebhookConfig } from "./notify.js";
import { appendLead } from "./storage.js";
import { validateLead } from "./validation.js";

export interface AppConfig extends WebhookConfig {
  /** Where leads get appended as newline-delimited JSON. */
  leadsFile: string;
  /** Injectable for tests — avoids real network calls. */
  post?: Poster;
}

/** Builds the Express app. Kept separate from server.ts so tests can build
 * one without binding a real port or reading process.env. */
export function createApp(config: AppConfig): Express {
  const app = express();
  app.use(express.json());

  app.get("/health", (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post("/webhook/lead", async (req: Request, res: Response) => {
    const result = validateLead(req.body);

    if (!result.ok) {
      res.status(400).json({ ok: false, errors: result.errors });
      return;
    }

    const enriched = enrichLead(result.data);

    try {
      await appendLead(enriched, config.leadsFile);
    } catch (err) {
      console.error("Failed to persist lead:", err);
      res.status(500).json({ ok: false, errors: [{ field: "(server)", message: "Failed to save lead" }] });
      return;
    }

    const notification = await notifyLead(
      enriched,
      { discordWebhookUrl: config.discordWebhookUrl, slackWebhookUrl: config.slackWebhookUrl },
      config.post,
    );

    res.status(201).json({ ok: true, lead: enriched, notification });
  });

  // JSON body-parser errors (malformed JSON) land here rather than as a 500.
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && "body" in err) {
      res.status(400).json({ ok: false, errors: [{ field: "(body)", message: "Malformed JSON" }] });
      return;
    }
    next(err);
  });

  return app;
}
