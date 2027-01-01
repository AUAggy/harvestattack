import { describe, expect, it } from "vitest";
import {
  CONTENT_DATE,
  claims,
  getClaim,
  isActiveClaim,
  isReviewOverdue,
  validateClaims,
} from "./claims";
import { getSource, sources } from "./sources";

describe("claim registry", () => {
  it("passes structural validation", () => {
    expect(validateClaims()).toEqual([]);
  });

  it("release gate: no active claim is overdue as of the content date", () => {
    const overdue = Object.values(claims)
      .filter((claim) => isActiveClaim(claim))
      .filter((claim) => isReviewOverdue(claim, CONTENT_DATE))
      .map((claim) => `${claim.id} (review due ${claim.reviewDueDate})`);
    expect(overdue).toEqual([]);
  });

  it("release gate: nothing was checked after the content date", () => {
    const laterClaims = Object.values(claims)
      .filter((claim) => claim.reviewedDate > CONTENT_DATE)
      .map((claim) => `${claim.id} (checked ${claim.reviewedDate})`);
    const laterSources = Object.values(sources)
      .filter((source) => source.checkedDate > CONTENT_DATE)
      .map((source) => `${source.id} (checked ${source.checkedDate})`);
    expect([...laterClaims, ...laterSources]).toEqual([]);
  });

  it("resolves every source reference", () => {
    for (const claim of Object.values(claims)) {
      for (const sourceId of claim.sourceIds) {
        expect(() => getSource(sourceId)).not.toThrow();
      }
    }
  });

  it("throws on unknown claim or source ids", () => {
    expect(() => getClaim("nope")).toThrow();
    expect(() => getSource("nope")).toThrow();
  });

  it("flags overdue reviews without deleting the claim", () => {
    const claim = getClaim("fips-203-final");
    expect(isReviewOverdue(claim, "2099-01-01")).toBe(true);
    expect(isReviewOverdue(claim, CONTENT_DATE)).toBe(false);
    expect(isActiveClaim(claim)).toBe(true);
  });

  it("keeps superseded claims, each pointing at an active replacement", () => {
    for (const [oldId, newId] of [
      ["ir8547-draft-transition", "ir8547-final-transition"],
      ["nsm10-federal-scope", "us-federal-migration-dates"],
    ]) {
      expect(getClaim(oldId).supersededBy).toBe(newId);
      expect(isActiveClaim(getClaim(oldId))).toBe(false);
      expect(isActiveClaim(getClaim(newId))).toBe(true);
    }
  });

  it("never presents government dates as a general deadline", () => {
    for (const id of ["ir8547-final-transition", "us-federal-migration-dates", "cnsa2-nss-scope"]) {
      expect(getClaim(id).applicability).toMatch(/no(t set a)? general deadline for private organizations/);
    }
  });

  it("records missing KMS telemetry as unknown rather than classical", () => {
    const claim = getClaim("aws-kms-pq-tls-telemetry");
    expect(claim.statement).toContain("unknown");
  });

  it("separates signing capability from transport key establishment", () => {
    const signing = getClaim("aws-kms-mldsa-signing");
    expect(signing.purpose).toBe("signature");
    expect(signing.statement).toContain("not transport key establishment");
  });
});
