import { describe, expect, it } from "vitest";
import { validateLead } from "../src/validation.js";

describe("validateLead", () => {
  it("accepts a well-formed lead with only the required fields", () => {
    const result = validateLead({ name: "Jane Doe", email: "jane@example.com" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toEqual({ name: "Jane Doe", email: "jane@example.com" });
    }
  });

  it("accepts a well-formed lead with all fields", () => {
    const input = {
      name: "Jane Doe",
      email: "jane@acme.com",
      company: "acme.com",
      message: "Interested in your automation package",
      source: "landing-page",
    };
    const result = validateLead(input);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toEqual(input);
    }
  });

  it("trims whitespace from string fields", () => {
    const result = validateLead({ name: "  Jane Doe  ", email: "  jane@example.com  " });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.name).toBe("Jane Doe");
      expect(result.data.email).toBe("jane@example.com");
    }
  });

  it("rejects a missing name", () => {
    const result = validateLead({ email: "jane@example.com" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.field === "name")).toBe(true);
    }
  });

  it("rejects a missing email", () => {
    const result = validateLead({ name: "Jane Doe" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.field === "email")).toBe(true);
    }
  });

  it("rejects a malformed email", () => {
    const result = validateLead({ name: "Jane Doe", email: "not-an-email" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.field === "email")).toBe(true);
    }
  });

  it("rejects an empty name", () => {
    const result = validateLead({ name: "   ", email: "jane@example.com" });
    expect(result.ok).toBe(false);
  });

  it("rejects a completely malformed payload", () => {
    const result = validateLead({ foo: "bar" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.length).toBeGreaterThan(0);
    }
  });

  it("rejects a name over the length cap", () => {
    const result = validateLead({ name: "x".repeat(201), email: "jane@example.com" });
    expect(result.ok).toBe(false);
  });

  it("rejects null and non-object bodies", () => {
    expect(validateLead(null).ok).toBe(false);
    expect(validateLead("not an object").ok).toBe(false);
    expect(validateLead(undefined).ok).toBe(false);
  });
});
