import { z } from "zod";
import type { LeadInput } from "./types.js";

/**
 * Schema for POST /webhook/lead.
 *
 * `name` and `email` are required — everything else is optional so the
 * webhook stays usable behind a minimal web form. Strings are trimmed and
 * length-capped so a malformed or abusive payload can't write an enormous
 * row into leads.jsonl or blow up the Slack/Discord message.
 */
export const leadSchema = z.object({
  name: z
    .string({ required_error: "name is required" })
    .trim()
    .min(1, "name is required")
    .max(200, "name must be 200 characters or fewer"),
  email: z
    .string({ required_error: "email is required" })
    .trim()
    .min(1, "email is required")
    .email("email must be a valid email address"),
  company: z.string().trim().max(200).optional(),
  message: z.string().trim().max(2000).optional(),
  source: z.string().trim().max(100).optional(),
});

export type LeadSchema = typeof leadSchema;

export interface ValidationSuccess {
  ok: true;
  data: LeadInput;
}

export interface ValidationFailure {
  ok: false;
  errors: Array<{ field: string; message: string }>;
}

export type ValidationResult = ValidationSuccess | ValidationFailure;

/** Validates an unknown request body against {@link leadSchema}. */
export function validateLead(body: unknown): ValidationResult {
  const result = leadSchema.safeParse(body);

  if (!result.success) {
    return {
      ok: false,
      errors: result.error.issues.map((issue) => ({
        field: issue.path.join(".") || "(body)",
        message: issue.message,
      })),
    };
  }

  return { ok: true, data: result.data };
}
