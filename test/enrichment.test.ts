import { describe, expect, it } from "vitest";
import { deriveCompanyDomain, domainFromEmail, enrichLead, isFreemail } from "../src/enrichment.js";

describe("domainFromEmail", () => {
  it("extracts and lowercases the domain", () => {
    expect(domainFromEmail("Jane@Example.COM")).toBe("example.com");
  });

  it("handles subdomains", () => {
    expect(domainFromEmail("jane@mail.acme.co.uk")).toBe("mail.acme.co.uk");
  });
});

describe("isFreemail", () => {
  it("flags well-known consumer providers", () => {
    expect(isFreemail("gmail.com")).toBe(true);
    expect(isFreemail("outlook.com")).toBe(true);
    expect(isFreemail("yahoo.co.uk")).toBe(true);
  });

  it("does not flag a company domain", () => {
    expect(isFreemail("acme.com")).toBe(false);
  });
});

describe("deriveCompanyDomain", () => {
  it("uses the company field when it already looks like a domain", () => {
    const domain = deriveCompanyDomain({ name: "Jane", email: "jane@gmail.com", company: "acme.com" }, "gmail.com");
    expect(domain).toBe("acme.com");
  });

  it("normalizes a full URL in the company field down to a bare domain", () => {
    const domain = deriveCompanyDomain(
      { name: "Jane", email: "jane@gmail.com", company: "https://www.Acme.com/about" },
      "gmail.com",
    );
    expect(domain).toBe("acme.com");
  });

  it("falls back to the email domain when company isn't domain-shaped", () => {
    const domain = deriveCompanyDomain({ name: "Jane", email: "jane@acme.com", company: "Acme Inc" }, "acme.com");
    expect(domain).toBe("acme.com");
  });

  it("falls back to the email domain when company is missing", () => {
    const domain = deriveCompanyDomain({ name: "Jane", email: "jane@acme.com" }, "acme.com");
    expect(domain).toBe("acme.com");
  });
});

describe("enrichLead", () => {
  it("attaches derived fields and a timestamp", () => {
    const now = new Date("2026-08-20T12:00:00.000Z");
    const enriched = enrichLead({ name: "Jane Doe", email: "jane@acme.com", company: "acme.com" }, now);

    expect(enriched).toMatchObject({
      name: "Jane Doe",
      email: "jane@acme.com",
      company: "acme.com",
      emailDomain: "acme.com",
      companyDomain: "acme.com",
      isFreemailDomain: false,
      receivedAt: "2026-08-20T12:00:00.000Z",
    });
  });

  it("flags a freemail lead with no company field", () => {
    const enriched = enrichLead({ name: "Jane Doe", email: "jane@gmail.com" });
    expect(enriched.isFreemailDomain).toBe(true);
    expect(enriched.companyDomain).toBe("gmail.com");
  });
});
