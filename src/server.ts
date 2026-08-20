import "dotenv/config";
import { createApp } from "./app.js";

const port = Number(process.env.PORT ?? 3000);

const app = createApp({
  leadsFile: process.env.LEADS_FILE ?? "leads.jsonl",
  discordWebhookUrl: process.env.DISCORD_WEBHOOK_URL || undefined,
  slackWebhookUrl: process.env.SLACK_WEBHOOK_URL || undefined,
});

app.listen(port, () => {
  console.log(`Lead intake webhook listening on http://localhost:${port}`);
  console.log(`POST /webhook/lead to submit a lead. GET /health for a liveness check.`);
  if (!process.env.DISCORD_WEBHOOK_URL && !process.env.SLACK_WEBHOOK_URL) {
    console.log(`No DISCORD_WEBHOOK_URL / SLACK_WEBHOOK_URL set — notifications will print to this console.`);
  }
});
