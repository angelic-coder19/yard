// Campus email check for RSVP. Pure (no DB), so it's unit-tested in tests/rsvp.test.ts.
import { z } from "zod";

// Lowercased and trimmed so "Jane@UAPB.edu " and "jane@uapb.edu" are the same person.
// Exact domain match: "x@mail.uapb.edu" and "x@uapb.edu.evil.com" are rejected.
export function campusEmail(domains: string[]) {
  return z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .pipe(z.email())
    .refine((e) => domains.some((d) => e.endsWith("@" + d)), { message: "domain" });
}
