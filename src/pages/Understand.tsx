import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  COHORT_STEP_MONTHS,
  SCENARIO_BOUNDS,
  clamp,
  deriveScenario,
  formatDuration,
  formatMonth,
} from "@/domain/model";
import { AssumptionsPanel } from "@/components/lesson/AssumptionsPanel";
import { CohortTimeline } from "@/components/lesson/CohortTimeline";
import { CohortLedger } from "@/components/lesson/CohortLedger";
import { useSession, emptyFlow } from "@/state/session";
import { ClaimRef } from "@/components/ClaimRef";

const PLAY_STEP_MS = 900;

const BUTTON =
  "rounded-md border border-border bg-white px-3 py-2 text-sm font-medium hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40";

/**
 * The lesson. One fixed long-lived-data example with assumed capture, a
 * classical-to-hybrid cutover, confidentiality lifetime, and an explicitly
 * hypothetical attack capability. Diagram, ledger, result sentence, and
 * briefing all derive from the same scenario result.
 */
export default function Understand() {
  const { state, dispatch } = useSession();
  const navigate = useNavigate();
  const scenario = state.scenario;

  const firstMonth = scenario.includeHistoricalCohorts ? -SCENARIO_BOUNDS.historyBackMonths : 0;
  const lastMonth = scenario.horizonMonths;
  // The page opens at the assumed attack, where the result is visible, and
  // follows that date until the visitor moves through time themselves.
  const openingMonth =
    scenario.attackAssumption.kind === "assumed" ? scenario.attackAssumption.month : lastMonth;
  const [chosenMonth, setChosenMonth] = useState<number | null>(null);
  const viewMonth = clamp(chosenMonth ?? openingMonth, firstMonth, lastMonth);
  const [playing, setPlaying] = useState(false);

  const result = useMemo(() => deriveScenario(scenario, viewMonth), [scenario, viewMonth]);

  // Changing any input pauses playback: an edited scenario is a new example.
  useEffect(() => {
    setPlaying(false);
  }, [scenario]);

  // One timer per step. Pausing, leaving the page, or reaching the end clears it.
  useEffect(() => {
    if (!playing) return;
    if (viewMonth >= lastMonth) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setChosenMonth(viewMonth + COHORT_STEP_MONTHS), PLAY_STEP_MS);
    return () => window.clearTimeout(timer);
  }, [playing, viewMonth, lastMonth]);

  const goTo = (month: number | null) => {
    setPlaying(false);
    setChosenMonth(month);
  };

  const togglePlay = () => {
    // From the opening view, or from the end, play the whole story from the start.
    if (!playing && (chosenMonth === null || viewMonth >= lastMonth)) setChosenMonth(firstMonth);
    setPlaying(!playing);
  };

  const copyAssumptionsToWorksheet = () => {
    const flow = emptyFlow();
    flow.label = "Lesson assumptions (illustrative example)";
    flow.lifetimeMonths =
      scenario.confidentialityLifetimeMonths.kind === "known"
        ? scenario.confidentialityLifetimeMonths.value
        : undefined;
    flow.lifetimeBasis = "Copied from the lesson example. Replace with your own evidence.";
    flow.knownAlgorithms =
      "Lesson example: classical before the switch, hybrid (such as X25519MLKEM768) after.";
    flow.nextAction = "Replace the illustrative assumptions with this flow's real endpoints and evidence.";
    dispatch({ type: "add-flow", asset: flow });
    navigate("/assess");
  };

  const resultText = (): { headline: string; detail: string } => {
    if (!scenario.assumeCapture) {
      return {
        headline: "Nothing is recorded in this example.",
        detail:
          "You switched recording off. That is a choice about the example, not evidence that nobody is recording.",
      };
    }
    if (scenario.attackAssumption.kind !== "assumed") {
      const copies = result.cohorts.filter((c) => c.recorded).length;
      return {
        headline: `${copies} ${copies === 1 ? "copy" : "copies"} recorded by ${formatMonth(viewMonth)}.`,
        detail:
          "You have not chosen an attack date, so there is nothing to compare the copies against. That is a limit of the example, not evidence that they are safe.",
      };
    }
    const attack = formatMonth(scenario.attackAssumption.month);
    if (result.overlapUnknownCount > 0) {
      return {
        headline: `Unknown for ${result.overlapUnknownCount} ${result.overlapUnknownCount === 1 ? "item" : "items"}.`,
        detail: `They were sent with classical protection before the assumed attack in ${attack}. Whether that exposes them depends on how long they must stay secret, which you have left unknown.`,
      };
    }
    const count = result.overlapCount;
    if (count === 0) {
      return {
        headline: "Nothing is exposed under your assumptions.",
        detail: `No item was both sent before the switch and still secret in ${attack}. That follows from the dates you chose. It is not a general safety finding.`,
      };
    }
    const lifetime = scenario.confidentialityLifetimeMonths;
    const last =
      lifetime.kind === "known" && result.planningMargin.kind === "known" && result.planningMargin.value < 0
        ? ` Data sent just before the switch must stay secret until ${formatMonth(result.cutoverMonth + lifetime.value)}, ${formatDuration(-result.planningMargin.value)} after the assumed attack.`
        : "";
    return {
      headline: `${count} ${count === 1 ? "item is" : "items are"} exposed under your assumptions.`,
      detail: `${count === 1 ? "It was" : "They were"} sent before the switch and must still be secret when the assumed attack arrives in ${attack}.${last} Finishing the migration protects later items. It does not change the copies already recorded.`,
    };
  };
  const { headline, detail } = resultText();

  const checkId = "migration-history";
  const checkAnswer = state.comprehension[checkId] ?? null;

  return (
    <div className="container px-4 py-8 sm:px-6">
      <header className="max-w-[72ch]">
        <p className="text-sm font-medium uppercase tracking-wide text-link">Lesson</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">
          Recorded copies keep their original protection
        </h1>
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">
          <strong className="font-semibold text-foreground">This is a teaching example.</strong>{" "}
          Suppose someone copies everything sent on one connection. Each item keeps the protection it
          had on the day it was sent. You choose the dates, and the page shows what follows.
        </p>
      </header>

      {/* Phones read down the page: figure and result, then controls, then the rest. */}
      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:grid-rows-[auto_1fr]">
        <div className="min-w-0 space-y-4">
          <CohortTimeline scenario={scenario} result={result} viewMonth={viewMonth} />

          <div aria-live="polite" className="border-l-4 border-caution py-1 pl-4">
            <p className="text-xl font-semibold tracking-tight">{headline}</p>
            <p className="mt-1 max-w-[72ch] leading-relaxed text-muted-foreground">{detail}</p>
          </div>

          <section aria-labelledby="controls-heading" className="rounded-lg border border-border bg-white p-4">
            <h2 id="controls-heading" className="text-sm font-semibold">
              Move through time: {formatMonth(viewMonth)}
            </h2>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={togglePlay}
                className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                {playing ? "Pause" : "Play"}
              </button>
              <button
                type="button"
                onClick={() => goTo(viewMonth - COHORT_STEP_MONTHS)}
                disabled={viewMonth <= firstMonth}
                aria-label="Back six months"
                className={BUTTON}
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => goTo(viewMonth + COHORT_STEP_MONTHS)}
                disabled={viewMonth >= lastMonth}
                aria-label="Forward six months"
                className={BUTTON}
              >
                Forward
              </button>
              {scenario.attackAssumption.kind === "assumed" && (
                <button type="button" onClick={() => goTo(null)} className={BUTTON}>
                  Go to the attack
                </button>
              )}
              <input
                type="range"
                min={firstMonth}
                max={lastMonth}
                step={COHORT_STEP_MONTHS}
                value={viewMonth}
                aria-label="Point in time"
                aria-valuetext={formatMonth(viewMonth)}
                onChange={(event) => goTo(Number(event.target.value))}
                className="h-2 min-w-[8rem] flex-1 cursor-pointer appearance-none rounded-full bg-surface-3 accent-link"
              />
            </div>
          </section>
        </div>

        <aside className="lg:sticky lg:top-20 lg:row-span-2 lg:self-start">
          <div className="rounded-lg border border-border bg-white p-4">
            <AssumptionsPanel scenario={scenario} dispatch={dispatch} />
          </div>
        </aside>

        <div className="min-w-0 space-y-6">
          <CohortLedger result={result} viewMonth={viewMonth} assumeCapture={scenario.assumeCapture} />

          {/* Model limits */}
          <details className="border-t border-border pt-4">
            <summary className="cursor-pointer text-base font-semibold">
              What this example does not cover
            </summary>
            <div className="mt-3 max-w-[72ch] space-y-2 text-sm leading-relaxed text-muted-foreground">
              <p>
                The example shows one path, one transmission per bar, and one attack assumption at a
                time. It does not model mass decryption, attacker budgets or target selection,
                endpoint compromise, session resumption, or active attacks such as impersonation.
              </p>
              <p>
                "Exposed" means a recorded copy would be eligible for the assumed attack on its
                classical protection. It does not mean anyone has decrypted anything, and it does
                not describe any real system.
              </p>
              <p>
                The example hybrid is a supported construction such as TLS{" "}
                <span className="font-mono text-xs">X25519MLKEM768</span>
                <ClaimRef id="fips-203-final" label=" (ML-KEM standard)" />. The scenario assumes only
                the classical component becomes attackable; it does not promise the hybrid, or your
                connection, is secure forever.
              </p>
              <p>
                Forward secrecy does not fix this: a recorded ephemeral public key can be attacked
                later just like a static one. What the attacker keeps is the recorded copy.
              </p>
            </div>
          </details>

          {/* Optional comprehension check */}
          <section aria-labelledby="check-heading" className="rounded-lg border border-border bg-white p-4">
            <h2 id="check-heading" className="text-sm font-semibold">
              Optional check: migration and history
            </h2>
            <fieldset className="mt-3">
              <legend className="text-sm">
                After the switch, what happens to the attacker's copy of traffic that was recorded
                before it?
              </legend>
              <div className="mt-2 space-y-2 text-sm">
                {[
                  {
                    id: "upgraded",
                    text: "It is upgraded to the new protection when the migration completes.",
                  },
                  {
                    id: "keeps",
                    text: "It keeps the protection it had when it was recorded.",
                  },
                  {
                    id: "disappears",
                    text: "It becomes irrelevant once the migration finishes.",
                  },
                ].map((option) => (
                  <label key={option.id} className="flex items-start gap-2">
                    <input
                      type="radio"
                      name={checkId}
                      checked={checkAnswer === option.id}
                      onChange={() =>
                        dispatch({ type: "answer-check", checkId, answer: option.id })
                      }
                      className="mt-1"
                    />
                    <span>{option.text}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            {checkAnswer && (
              <p aria-live="polite" className="mt-3 rounded-md bg-surface-2 p-3 text-sm leading-relaxed">
                {checkAnswer === "keeps"
                  ? "Right. Migration changes the protection of later transmissions. A recorded copy keeps the protection it had, which is why the timeline never repaints old bars."
                  : "Not quite. Migration changes protection for later transmissions only. The recorded copy keeps the protection it had at transmission, and that is why it can remain the concern."}
              </p>
            )}
            <p className="mt-2 text-xs text-muted-foreground">
              Optional and local. Your answer is not scored, stored anywhere by the site, or used to
              classify you.
            </p>
          </section>

          {/* Exits */}
          <section aria-labelledby="next-heading" className="rounded-lg border border-border bg-white p-4">
            <h2 id="next-heading" className="text-sm font-semibold">
              Take this further
            </h2>
            <div className="mt-3 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={copyAssumptionsToWorksheet}
                className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                Use these assumptions in the worksheet
              </button>
              <Link
                to="/share"
                className="rounded-md border border-border bg-white px-4 py-2 text-sm font-medium hover:bg-secondary"
              >
                Save these assumptions to a briefing
              </Link>
              <Link
                to="/learn"
                className="rounded-md border border-border bg-white px-4 py-2 text-sm font-medium hover:bg-secondary"
              >
                Read the concepts behind this
              </Link>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              The worksheet copy is labelled as an illustrative example so it is never mistaken for
              your organization's facts.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
