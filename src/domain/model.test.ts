import { describe, expect, it } from "vitest";
import {
  buildCohorts,
  cutoverMonth,
  deriveScenario,
  formatDuration,
  formatMonth,
  known,
  protectionAt,
  unknown,
  validateScenario,
  type ScenarioInputs,
} from "./model";
import { cohortAt, fixtures, replayIsDeterministic } from "./fixtures";

const base: ScenarioInputs = {
  migrationStartMonth: 0,
  migrationDurationMonths: 24,
  confidentialityLifetimeMonths: known(120),
  attackAssumption: { kind: "assumed", month: 60 },
  assumeCapture: true,
  includeHistoricalCohorts: false,
  horizonMonths: 240,
};

describe("month arithmetic", () => {
  it("computes cutover as start plus duration", () => {
    expect(cutoverMonth({ ...base, migrationStartMonth: 6, migrationDurationMonths: 18 })).toBe(24);
  });

  it("treats 18 months as months, not a year and a half rounded", () => {
    expect(cutoverMonth({ ...base, migrationStartMonth: 0, migrationDurationMonths: 18 })).toBe(18);
  });

  it("formats offsets as relative years, never calendar dates", () => {
    expect(formatMonth(0)).toBe("Year 0");
    expect(formatMonth(24)).toBe("Year 2");
    expect(formatMonth(30)).toBe("Year 2.5");
    expect(formatMonth(-24)).toBe("Year -2");
  });

  it("formats lengths of time", () => {
    expect(formatDuration(6)).toBe("6 months");
    expect(formatDuration(12)).toBe("1 year");
    expect(formatDuration(84)).toBe("7 years");
  });
});

describe("protection assignment", () => {
  it("assigns classical strictly before cutover and hybrid at or after", () => {
    expect(protectionAt(23, 24)).toBe("classical");
    expect(protectionAt(24, 24)).toBe("hybrid");
    expect(protectionAt(-5, 24)).toBe("classical");
  });
});

describe("boundary fixtures", () => {
  for (const fixture of fixtures) {
    it(fixture.name, () => {
      const result = deriveScenario(fixture.inputs, fixture.viewMonth);
      if (fixture.overlapAt) {
        for (const [month, expected] of Object.entries(fixture.overlapAt)) {
          expect(cohortAt(result, Number(month)).preArrivalOverlap).toBe(expected);
        }
      }
      if (fixture.protectionAt) {
        for (const [month, expected] of Object.entries(fixture.protectionAt)) {
          expect(cohortAt(result, Number(month)).cohort.protection).toBe(expected);
        }
      }
      if (fixture.planningMargin !== undefined) {
        expect(result.planningMargin).toEqual(fixture.planningMargin);
      }
      if (fixture.overlapCount !== undefined) {
        expect(result.overlapCount).toBe(fixture.overlapCount);
      }
    });
  }
});

describe("capture and recording semantics", () => {
  it("does not mark cohorts recorded when capture is not assumed", () => {
    const result = deriveScenario({ ...base, assumeCapture: false }, 60);
    for (const c of result.cohorts) expect(c.recorded).toBe(false);
    // With nothing recorded there is no copy to expose.
    expect(result.overlapCount).toBe(0);
    expect(result.overlapUnknownCount).toBe(0);
  });

  it("records cohorts only once the view month reaches them", () => {
    const result = deriveScenario(base, 12);
    expect(cohortAt(result, 12).recorded).toBe(true);
    expect(cohortAt(result, 18).recorded).toBe(false);
  });

  it("keeps historical protection unchanged as the view advances", () => {
    const early = deriveScenario(base, 12);
    const late = deriveScenario(base, 200);
    expect(cohortAt(early, 0).cohort.protection).toBe("classical");
    expect(cohortAt(late, 0).cohort.protection).toBe("classical");
  });

  it("never erases historical overlap when seeking past a lifetime end", () => {
    const atQ = deriveScenario(base, 60);
    const beyond = deriveScenario(base, 200);
    expect(cohortAt(atQ, 0).preArrivalOverlap).toBe("yes");
    expect(cohortAt(beyond, 0).preArrivalOverlap).toBe("yes");
    expect(cohortAt(beyond, 0).inWindowAtView).toBe("no");
  });
});

describe("unknown propagation", () => {
  it("keeps overlap unknown with unknown lifetime", () => {
    const result = deriveScenario({ ...base, confidentialityLifetimeMonths: unknown() }, 0);
    expect(cohortAt(result, 0).preArrivalOverlap).toBe("unknown");
    expect(result.planningMargin).toEqual({ kind: "unknown" });
  });

  it("keeps overlap unknown with no assumed attack in horizon", () => {
    const result = deriveScenario({ ...base, attackAssumption: { kind: "none-within-horizon" } }, 0);
    expect(result.hasAssumedAttack).toBe(false);
    expect(cohortAt(result, 0).preArrivalOverlap).toBe("unknown");
    expect(result.planningMargin).toEqual({ kind: "unknown" });
  });

  it("keeps overlap unknown without an assumption", () => {
    const result = deriveScenario({ ...base, attackAssumption: { kind: "unknown" } }, 0);
    expect(cohortAt(result, 0).preArrivalOverlap).toBe("unknown");
  });

  it("treats hybrid cohorts as not attackable without inventing certainty", () => {
    const result = deriveScenario(base, 0);
    expect(cohortAt(result, 24).attackableUnderAssumption).toBe("no");
  });
});

describe("determinism and bounds", () => {
  it("replays identically across forward and backward seeking", () => {
    expect(replayIsDeterministic(base, [0, 48, 96, 144, 96, 48, 0])).toBe(true);
  });

  it("clamps out-of-bounds inputs", () => {
    const checked = validateScenario(
      {
        ...base,
        migrationStartMonth: 999,
        migrationDurationMonths: -5,
        confidentialityLifetimeMonths: known(100000),
        horizonMonths: 20000,
        attackAssumption: { kind: "assumed", month: 99999 },
      },
      base,
    );
    expect(checked).toMatchObject({
      migrationStartMonth: 120,
      migrationDurationMonths: 0,
      confidentialityLifetimeMonths: known(480),
      horizonMonths: 480,
      attackAssumption: { kind: "assumed", month: 480 },
    });
    expect(buildCohorts(checked).length).toBeLessThan(100);
  });

  it("allows an attack date as early as the included history, and no earlier", () => {
    const at = (month: number) =>
      validateScenario({ ...base, attackAssumption: { kind: "assumed", month } }, base).attackAssumption;
    expect(at(-24)).toEqual({ kind: "assumed", month: -24 });
    expect(at(12)).toEqual({ kind: "assumed", month: 12 });
    expect(at(-60)).toEqual({ kind: "assumed", month: -24 });
  });

  it("falls back when a value is missing or is not a number", () => {
    expect(validateScenario({}, base)).toEqual(base);
    expect(validateScenario({ horizonMonths: NaN, migrationDurationMonths: "9" as never }, base)).toEqual(base);
  });

  it("leaves a valid scenario unchanged", () => {
    expect(validateScenario(base, base)).toEqual(base);
  });

  it("derives a thousand cohorts well under the responsiveness budget", () => {
    const wide: ScenarioInputs = { ...base, horizonMonths: 480 };
    const cohorts = buildCohorts(wide);
    expect(cohorts.length).toBeGreaterThan(0);
    const startedAt = performance.now();
    for (let i = 0; i < 100; i += 1) deriveScenario(wide, i);
    expect(performance.now() - startedAt).toBeLessThan(200);
  });
});
