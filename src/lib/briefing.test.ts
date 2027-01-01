import { describe, expect, it } from "vitest";
import { buildSnapshot, formatBriefingJson, formatBriefingMarkdown, formatBriefingText, type ExportSelection } from "./briefing";
import type { SessionState } from "@/state/session";
import { emptyPkiReview, emptyFlow, emptySigningAsset } from "@/state/session";
import { known } from "@/domain/model";

const FROZEN_TIME = "2026-10-15T12:00:00.000Z";

const stateWithContent = (): SessionState => {
  const flow = { ...emptyFlow(), label: "Partner API", owner: "Platform team", purpose: "key-establishment" as const };
  const sign = { ...emptySigningAsset(), label: "Firmware signing", owner: "Device team", purpose: "signature" as const };
  const pki = { ...emptyPkiReview(), label: "Internal service certificates", trustContext: "private" as const };
  return {
    scenario: {
      migrationStartMonth: 0,
      migrationDurationMonths: 24,
      confidentialityLifetimeMonths: known(120),
      attackAssumption: { kind: "assumed", month: 60 },
      assumeCapture: true,
      includeHistoricalCohorts: false,
      horizonMonths: 240,
    },
    comprehension: {},
    flows: [flow],
    signingAssets: [sign],
    pkiReviews: [pki],
    actions: [],
    saveOnThisDevice: false,
  };
};

const fullSelection = (state: SessionState): ExportSelection => ({
  includeScenario: true,
  flowIds: state.flows.map((f) => f.localId),
  signingAssetIds: state.signingAssets.map((a) => a.localId),
  pkiReviewIds: state.pkiReviews.map((r) => r.localId),
  actionIds: state.actions.map((a) => a.localId),
  redactOwners: false,
  redactEvidenceNotes: false,
});

describe("briefing snapshot", () => {
  it("is deterministic for the same state, selection, and time", () => {
    const a = buildSnapshot(stateWithContent(), fullSelection(stateWithContent()), FROZEN_TIME);
    const b = buildSnapshot(stateWithContent(), fullSelection(stateWithContent()), FROZEN_TIME);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it("produces identical facts across all formats", () => {
    const state = stateWithContent();
    const snapshot = buildSnapshot(state, fullSelection(state), FROZEN_TIME);
    for (const text of [formatBriefingText(snapshot), formatBriefingMarkdown(snapshot), formatBriefingJson(snapshot)]) {
      expect(text).toContain("Partner API");
      expect(text).toContain("Firmware signing");
      expect(text).toContain("Internal service certificates");
      expect(text).toContain("not observe");
    }
  });

  it("carries every recorded fact in every format", () => {
    const state = stateWithContent();
    state.flows[0] = {
      ...state.flows[0],
      scope: "SCOPE-X",
      lifetimeMonths: 84,
      lifetimeBasis: "BASIS-X",
      knownAlgorithms: "ALGO-X",
      dependencies: "DEPS-X",
      nextAction: "NEXT-X",
      nextActionTargetDate: "2030-01-02",
      evidence: [
        { localId: "e1", subject: "SUBJECT-X", purpose: "key-establishment", level: "observed", note: "NOTE-X", nextCheck: "CHECK-X" },
      ],
    };
    state.pkiReviews[0] = {
      ...state.pkiReviews[0],
      owner: "PKI-OWNER-X",
      purpose: "PKI-PURPOSE-X",
      relyingPartyGroup: "RP-X",
      exclusions: "EXCLUDE-X",
      nextTest: "TEST-X",
      components: [
        { localId: "c1", role: "issuing-ca", name: "CA-X", purpose: "CP-X", algorithms: "CALG-X", evidenceLevel: "configured", evidenceNote: "CNOTE-X", updateOwner: "COWNER-X" },
      ],
      requirements: [
        { localId: "r1", authority: "AUTH-X", versionSection: "SECTION-X", status: "final", applicability: "applies", applicabilityBasis: "RBASIS-X", boundary: "BOUND-X", evidenceNote: "RNOTE-X", gap: "gap-identified", reviewerNote: "REV-X", reviewerRole: "ROLE-X", reviewedOn: "2029-09-09", nextAction: "RNEXT-X" },
      ],
    };
    state.actions = [{ localId: "a1", text: "ACTION-X", owner: "AOWNER-X", targetDate: "2031-03-03" }];
    const snapshot = buildSnapshot(state, fullSelection(state), FROZEN_TIME);
    const json = formatBriefingJson(snapshot);
    const facts = [...new Set(json.match(/[A-Z]+(?:-[A-Z]+)*-X\b/g))];
    expect(facts.length).toBeGreaterThan(25);
    facts.push("Platform team", "Device team", "2030-01-02", "2031-03-03", "2029-09-09", "Observed in use", "Configured locally");
    for (const text of [formatBriefingText(snapshot), formatBriefingMarkdown(snapshot)]) {
      expect(facts.filter((fact) => !text.includes(fact))).toEqual([]);
      expect(text).toContain("7 years");
    }
  });

  it("says nothing is recorded when recording is switched off", () => {
    const state = stateWithContent();
    state.scenario = { ...state.scenario, assumeCapture: false };
    const snapshot = buildSnapshot(state, fullSelection(state), FROZEN_TIME);
    expect(snapshot.scenario?.cohortExplanation).toContain("no recorded copies");
  });

  it("includes the no-inspection scope statement", () => {
    const state = stateWithContent();
    const snapshot = buildSnapshot(state, fullSelection(state), FROZEN_TIME);
    expect(snapshot.scopeStatement).toContain("did not observe");
  });

  it("reports a negative planning margin as a number and unknown as unknown", () => {
    const state = stateWithContent();
    const snapshot = buildSnapshot(state, fullSelection(state), FROZEN_TIME);
    expect(snapshot.scenario?.planningMargin).toBe(-84);
    const noAssumption = stateWithContent();
    noAssumption.scenario = { ...noAssumption.scenario, attackAssumption: { kind: "none-within-horizon" } };
    const s2 = buildSnapshot(noAssumption, fullSelection(noAssumption), FROZEN_TIME);
    expect(s2.scenario?.planningMargin).toBe("unknown");
    expect(s2.scenario?.attackAssumption).toContain("not evidence of safety");
  });

  it("omits the scenario entirely from a PKI-only briefing", () => {
    const state = stateWithContent();
    const selection: ExportSelection = { ...fullSelection(state), includeScenario: false };
    const snapshot = buildSnapshot(state, selection, FROZEN_TIME);
    expect(snapshot.scenario).toBeUndefined();
    expect(formatBriefingText(snapshot)).not.toContain("LESSON SCENARIO");
  });

  it("redacts owners and evidence notes on request", () => {
    const state = stateWithContent();
    const flow = state.flows[0];
    const selection: ExportSelection = {
      ...fullSelection(state),
      flowIds: [flow.localId],
      redactOwners: true,
      redactEvidenceNotes: true,
    };
    const snapshot = buildSnapshot(state, selection, FROZEN_TIME);
    const text = formatBriefingText(snapshot);
    expect(text).toContain("[redacted]");
    expect(text).not.toContain("Platform team");
  });

  it("lists unknowns when evidence is missing", () => {
    const state = stateWithContent();
    const snapshot = buildSnapshot(state, fullSelection(state), FROZEN_TIME);
    expect(snapshot.unknowns.length).toBeGreaterThan(0);
    expect(formatBriefingText(snapshot)).toContain("UNKNOWN AND MISSING EVIDENCE");
  });
});
