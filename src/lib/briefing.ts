/**
 * Briefing export.
 *
 * One pure snapshot builder feeds every output format. Browser adapters
 * (clipboard, download, mail) never author content. The snapshot contains only
 * what the visitor selects; nothing is transmitted anywhere by this module.
 */
import { deriveScenario, formatDuration, formatMonth } from "@/domain/model";
import {
  CRYPTO_PURPOSE_LABELS,
  EVIDENCE_LEVEL_LABELS,
  type PkiReview,
  type WorksheetAsset,
} from "@/lib/contracts";
import type { SessionState } from "@/state/session";

export const EXPORT_SCHEMA_VERSION = 2;

export interface ExportSelection {
  includeScenario: boolean;
  flowIds: string[];
  signingAssetIds: string[];
  pkiReviewIds: string[];
  actionIds: string[];
  /** Exclude owner fields from all outputs. */
  redactOwners: boolean;
  /** Exclude evidence note text, keeping only evidence levels. */
  redactEvidenceNotes: boolean;
}

export interface ExportSnapshot {
  schemaVersion: number;
  generatedAt: string;
  contentVersion: string;
  scopeStatement: string;
  scenario?: {
    timeScale: string;
    captureAssumption: string;
    cutoverMonth: number;
    cutoverLabel: string;
    lifetimeMonths: number | "unknown";
    attackAssumption: string;
    planningMargin: number | "unknown";
    cohortExplanation: string;
    limits: string[];
  };
  flows: Array<Record<string, unknown>>;
  signingAssets: Array<Record<string, unknown>>;
  pkiReviews: Array<Record<string, unknown>>;
  actions: Array<Record<string, unknown>>;
  unknowns: string[];
  limitations: string[];
}

export const CONTENT_VERSION = "2027-01-r1";

const SCOPE_STATEMENT =
  "Educational self-assessment produced by harvestattack.com. The site inspected nothing: it did not observe any network, scan any system, or verify any claim below.";

function scenarioAttackLabel(state: SessionState): string {
  const a = state.scenario.attackAssumption;
  if (a.kind === "assumed") {
    return `Hypothetical: from ${formatMonth(a.month)}, an attacker can break the pre-migration protection. You chose this date; the site does not predict it.`;
  }
  if (a.kind === "none-within-horizon") {
    return "No attack date was assumed within the horizon. That is a limit of the example, not evidence of safety.";
  }
  return "No attack date chosen; exposure results are unknown.";
}

function assetToRecord(asset: WorksheetAsset, selection: ExportSelection): Record<string, unknown> {
  return {
    kind: asset.kind,
    label: asset.label || "Unlabeled asset",
    purpose: CRYPTO_PURPOSE_LABELS[asset.purpose],
    owner: selection.redactOwners ? "[redacted]" : asset.owner || "not recorded",
    scope: asset.scope || "not recorded",
    lifetimeMonths: asset.lifetimeMonths ?? "unknown",
    lifetimeBasis: asset.lifetimeBasis || "not recorded",
    knownAlgorithms: asset.knownAlgorithms || "unknown",
    dependencies: asset.dependencies || "none recorded",
    evidence: asset.evidence.map((e) => ({
      subject: e.subject,
      purpose: CRYPTO_PURPOSE_LABELS[e.purpose],
      level: EVIDENCE_LEVEL_LABELS[e.level],
      note: selection.redactEvidenceNotes ? "[redacted]" : e.note || "",
      nextCheck: e.nextCheck || "",
    })),
    nextAction: asset.nextAction || "not set",
    nextActionTargetDate: asset.nextActionTargetDate || "",
  };
}

function pkiReviewToRecord(review: PkiReview, selection: ExportSelection): Record<string, unknown> {
  return {
    label: review.label || "Unlabeled PKI use case",
    trustContext: review.trustContext,
    owner: selection.redactOwners ? "[redacted]" : review.owner || "not recorded",
    purpose: review.purpose || "not recorded",
    relyingPartyGroup: review.relyingPartyGroup || "not recorded",
    exclusions: review.exclusions || "none recorded",
    components: review.components.map((c) => ({
      role: c.role,
      name: c.name || "(unnamed)",
      purpose: c.purpose,
      algorithms: c.algorithms || "unknown",
      evidenceLevel: EVIDENCE_LEVEL_LABELS[c.evidenceLevel],
      evidenceNote: selection.redactEvidenceNotes ? "[redacted]" : c.evidenceNote,
      updateOwner: selection.redactOwners ? "[redacted]" : c.updateOwner,
    })),
    requirements: review.requirements.map((r) => ({
      authority: r.authority || "(unnamed)",
      versionSection: r.versionSection,
      status: r.status,
      applicability: r.applicability,
      applicabilityBasis: r.applicabilityBasis,
      boundary: r.boundary,
      evidenceNote: selection.redactEvidenceNotes ? "[redacted]" : r.evidenceNote,
      gap: r.gap,
      reviewerNote: selection.redactEvidenceNotes ? "[redacted]" : r.reviewerNote,
      reviewerRole: r.reviewerRole,
      reviewedOn: r.reviewedOn,
      nextAction: r.nextAction,
    })),
    nextTest: review.nextTest || "not set",
  };
}

/** Build the reviewed snapshot. Pure: same state and selection, same snapshot. */
export function buildSnapshot(state: SessionState, selection: ExportSelection, generatedAt: string): ExportSnapshot {
  const flows = state.flows.filter((f) => selection.flowIds.includes(f.localId));
  const signing = state.signingAssets.filter((a) => selection.signingAssetIds.includes(a.localId));
  const reviews = state.pkiReviews.filter((r) => selection.pkiReviewIds.includes(r.localId));
  const actions = state.actions.filter((a) => selection.actionIds.includes(a.localId));

  const unknowns: string[] = [];
  for (const asset of [...flows, ...signing]) {
    if (asset.evidence.length === 0 || asset.evidence.some((e) => e.level === "unknown")) {
      unknowns.push(`${asset.label || "Unlabeled asset"}: evidence missing or unknown.`);
    }
  }
  for (const review of reviews) {
    if (review.trustContext === "unknown") unknowns.push(`${review.label || "PKI review"}: trust context unknown.`);
    if (review.requirements.some((r) => r.applicability === "unresolved")) {
      unknowns.push(`${review.label || "PKI review"}: requirement applicability unresolved.`);
    }
  }

  let scenario: ExportSnapshot["scenario"];
  if (selection.includeScenario) {
    const result = deriveScenario(state.scenario, state.scenario.horizonMonths);
    const lifetime =
      state.scenario.confidentialityLifetimeMonths.kind === "known"
        ? state.scenario.confidentialityLifetimeMonths.value
        : ("unknown" as const);
    scenario = {
      timeScale: "Years count from the start of the example (Year 0). They are not calendar dates.",
      captureAssumption: state.scenario.assumeCapture
        ? "For this example we assume someone recorded everything on the path. It is a teaching assumption; nothing was observed."
        : "Recording is switched off in this example; the page shows no recorded copies.",
      cutoverMonth: result.cutoverMonth,
      cutoverLabel: formatMonth(result.cutoverMonth),
      lifetimeMonths: lifetime,
      attackAssumption: scenarioAttackLabel(state),
      planningMargin: result.planningMargin.kind === "known" ? result.planningMargin.value : "unknown",
      cohortExplanation:
        !state.scenario.assumeCapture
          ? "Recording is switched off, so this example has no recorded copies to attack later. That is a choice about the example, not evidence that nobody is recording."
          : result.overlapCount > 0
          ? `Under the assumptions above, ${result.overlapCount} example ${result.overlapCount === 1 ? "item" : "items"} sent before the migration must still stay secret when the assumed attack arrives. Their only protection is the pre-migration kind, which the attack is assumed to break. Migration protects later transmissions; it does not change copies already recorded.`
          : result.overlapUnknownCount > 0
            ? `Whether some example items are exposed cannot be counted because an input is unknown (${result.overlapUnknownCount} items). Collecting that input is the next evidence step.`
            : "Under the assumptions above, no example item is both sent before the migration and still required to stay secret at the assumed attack date. This follows from the chosen inputs; it is not a general safety finding.",
      limits: [
        "The model shows one simplified path with example items, not measured traffic.",
        "The attack date is a hypothetical assumption. No arrival date is predicted.",
        "Exposed describes eligibility for the assumed attack, not confirmed decryption.",
        "Records outside the horizon, endpoint compromise, and active attacks are outside this model.",
      ],
    };
  }

  return {
    schemaVersion: EXPORT_SCHEMA_VERSION,
    generatedAt,
    contentVersion: CONTENT_VERSION,
    scopeStatement: SCOPE_STATEMENT,
    scenario,
    flows: flows.map((f) => assetToRecord(f, selection)),
    signingAssets: signing.map((a) => assetToRecord(a, selection)),
    pkiReviews: reviews.map((r) => pkiReviewToRecord(r, selection)),
    actions: actions.map((a) => ({
      text: a.text,
      owner: selection.redactOwners ? "[redacted]" : a.owner || "",
      targetDate: a.targetDate || "",
      done: Boolean(a.done),
    })),
    unknowns,
    limitations: [
      "This brief reflects visitor-entered and self-reported information only.",
      "Names, notes, and evidence references can be sensitive even without private keys. Review before sending.",
      "Completing worksheet entries is not a security assessment or compliance finding.",
    ],
  };
}

const LINE = "-".repeat(64);

/** One labelled fact. Both document formats print the same list. */
type Fact = [label: string, value: unknown];

const lifetimeText = (months: unknown): string => (typeof months === "number" ? formatDuration(months) : "unknown");

function scenarioFacts(scenario: NonNullable<ExportSnapshot["scenario"]>): Fact[] {
  const margin = scenario.planningMargin;
  return [
    ["Time scale", scenario.timeScale],
    ["Recording", scenario.captureAssumption],
    ["Switch to hybrid protection finishes", scenario.cutoverLabel],
    ["Must stay secret for", lifetimeText(scenario.lifetimeMonths)],
    ["Attack assumption", scenario.attackAssumption],
    [
      "Planning margin (attack date, minus secrecy lifetime, minus migration time)",
      margin === "unknown" ? "unknown (inputs missing)" : `${margin} months`,
    ],
  ];
}

function assetFacts(asset: Record<string, unknown>): Fact[] {
  const evidence = asset.evidence as Array<Record<string, unknown>>;
  const facts: Fact[] = [
    ["Owner", asset.owner],
    ["Scope", asset.scope],
    ["Lifetime", `${lifetimeText(asset.lifetimeMonths)}, basis: ${asset.lifetimeBasis}`],
    ["Known algorithms", asset.knownAlgorithms],
    ["Dependencies", asset.dependencies],
  ];
  if (evidence.length === 0) facts.push(["Evidence", "none recorded"]);
  for (const e of evidence) {
    facts.push([
      "Evidence",
      `${e.subject || "(unnamed subject)"} (${e.purpose}): ${e.level}${e.note ? `. Note: ${e.note}` : ""}${e.nextCheck ? `. Next check: ${e.nextCheck}` : ""}`,
    ]);
  }
  facts.push(["Next action", `${asset.nextAction}${asset.nextActionTargetDate ? ` [by ${asset.nextActionTargetDate}]` : ""}`]);
  return facts;
}

/** Join the parts that were filled in. */
const filled = (parts: Fact[]): string =>
  parts
    .filter(([, value]) => value)
    .map(([label, value]) => `${label}: ${value}`)
    .join("; ");

function reviewFacts(review: Record<string, unknown>): Fact[] {
  return [
    ["Trust context", review.trustContext],
    ["Owner", review.owner],
    ["Purpose", review.purpose],
    ["Relying parties", review.relyingPartyGroup],
    ["Exclusions", review.exclusions],
    ...(review.components as Array<Record<string, unknown>>).map((c): Fact => [
      "Component",
      `${c.name} (${c.role}). ${filled([
        ["Evidence", c.evidenceLevel],
        ["Purpose", c.purpose],
        ["Algorithms", c.algorithms],
        ["Note", c.evidenceNote],
        ["Update owner", c.updateOwner],
      ])}`,
    ]),
    ...(review.requirements as Array<Record<string, unknown>>).map((r): Fact => [
      "Requirement",
      `${r.authority}. ${filled([
        ["Section", r.versionSection],
        ["Status", r.status],
        ["Applicability", r.applicability],
        ["Basis", r.applicabilityBasis],
        ["Boundary", r.boundary],
        ["Gap", r.gap],
        ["Evidence", r.evidenceNote],
        ["Reviewer note", r.reviewerNote],
        ["Reviewer role", r.reviewerRole],
        ["Reviewed on", r.reviewedOn],
        ["Next action", r.nextAction],
      ])}`,
    ]),
    ["Next test", review.nextTest],
  ];
}

interface Section {
  title: string;
  note?: string;
  paragraphs?: string[];
  facts?: Fact[];
  entries?: { title: string; facts: Fact[] }[];
  bullets?: string[];
}

/** The document, once. The formatters below only decide how it is punctuated. */
function briefingSections(snapshot: ExportSnapshot): Section[] {
  const sections: Section[] = [];
  if (snapshot.scenario) {
    sections.push({
      title: "Lesson scenario",
      note: "An illustrative example, not a fact about any organization.",
      facts: scenarioFacts(snapshot.scenario),
      paragraphs: [snapshot.scenario.cohortExplanation],
      bullets: snapshot.scenario.limits,
    });
  }
  const assets = [...snapshot.flows, ...snapshot.signingAssets];
  if (assets.length) {
    sections.push({
      title: "Worksheet entries",
      entries: assets.map((asset) => ({ title: `${asset.label} (${asset.purpose})`, facts: assetFacts(asset) })),
    });
  }
  if (snapshot.pkiReviews.length) {
    sections.push({
      title: "Private-PKI evidence review",
      note: "This is an evidence review record, not a compliance certificate.",
      entries: snapshot.pkiReviews.map((review) => ({ title: String(review.label), facts: reviewFacts(review) })),
    });
  }
  if (snapshot.unknowns.length) {
    sections.push({ title: "Unknown and missing evidence", bullets: snapshot.unknowns });
  }
  if (snapshot.actions.length) {
    sections.push({
      title: "Next actions",
      bullets: snapshot.actions.map(
        (action) =>
          `[${action.done ? "x" : " "}] ${action.text}${action.owner ? ` (owner: ${action.owner})` : ""}${action.targetDate ? ` [by ${action.targetDate}]` : ""}`,
      ),
    });
  }
  sections.push({ title: "Limitations", bullets: snapshot.limitations });
  return sections;
}

export function formatBriefingText(snapshot: ExportSnapshot): string {
  const out = [
    "HARVESTATTACK EVIDENCE BRIEF",
    LINE,
    snapshot.scopeStatement,
    "",
    `Generated: ${snapshot.generatedAt}  Content version: ${snapshot.contentVersion}`,
  ];
  for (const section of briefingSections(snapshot)) {
    out.push("", section.title.toUpperCase());
    if (section.note) out.push(`  ${section.note}`);
    for (const [label, value] of section.facts ?? []) out.push(`  ${label}: ${value}`);
    for (const paragraph of section.paragraphs ?? []) out.push(`  ${paragraph}`);
    for (const [i, entry] of (section.entries ?? []).entries()) {
      out.push(`  ${i + 1}. ${entry.title}`);
      for (const [label, value] of entry.facts) out.push(`     ${label}: ${value}`);
    }
    for (const bullet of section.bullets ?? []) out.push(`  - ${bullet}`);
  }
  return out.join("\n");
}

export function formatBriefingMarkdown(snapshot: ExportSnapshot): string {
  const out = [
    "# HarvestAttack evidence brief",
    "",
    snapshot.scopeStatement,
    "",
    `Generated: ${snapshot.generatedAt} · Content version: \`${snapshot.contentVersion}\``,
  ];
  const facts = (list: Fact[]) => list.map(([label, value]) => `- ${label}: ${value}`);
  for (const section of briefingSections(snapshot)) {
    out.push("", `## ${section.title}`);
    if (section.note) out.push("", `> ${section.note}`);
    if (section.facts) out.push("", ...facts(section.facts));
    for (const paragraph of section.paragraphs ?? []) out.push("", paragraph);
    for (const entry of section.entries ?? []) out.push("", `### ${entry.title}`, "", ...facts(entry.facts));
    if (section.bullets) out.push("", ...section.bullets.map((bullet) => `- ${bullet}`));
  }
  return out.join("\n");
}

export function formatBriefingJson(snapshot: ExportSnapshot): string {
  return JSON.stringify(snapshot, null, 2);
}
