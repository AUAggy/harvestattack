import { useState } from "react";
import { SCENARIO_BOUNDS, formatMonth, known, unknown, type ScenarioInputs } from "@/domain/model";
import type { SessionAction } from "@/state/session";

/** Items are sent every six months, so the controls move in half years. */
const STEP_YEARS = 0.5;
const HORIZON_OPTIONS = [120, 240, 360, 480];

/**
 * A slider with a number box beside it, both in years. The box keeps whatever
 * is being typed and passes on only values inside the limits. Leaving the box
 * settles it on the nearest allowed value.
 */
function YearsField({
  id,
  label,
  help,
  months,
  minMonths,
  maxMonths,
  onChange,
}: {
  id: string;
  label: string;
  help: string;
  months: number;
  minMonths: number;
  maxMonths: number;
  onChange: (months: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const min = minMonths / 12;
  const max = maxMonths / 12;
  const value = Math.round((months / 12) * 10) / 10;
  const commit = (years: number) => onChange(Math.round(years / STEP_YEARS) * STEP_YEARS * 12);

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold">
        {label}
      </label>
      <p id={`${id}-help`} className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
        {help}
      </p>
      <div className="mt-1.5 flex items-center gap-3">
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={STEP_YEARS}
          value={value}
          aria-describedby={`${id}-help`}
          onChange={(event) => commit(Number(event.target.value))}
          className="h-2 w-full min-w-0 cursor-pointer appearance-none rounded-full bg-surface-3 accent-link"
        />
        <input
          type="number"
          min={min}
          max={max}
          step={STEP_YEARS}
          value={draft ?? value}
          aria-label={`${label}, in years`}
          onChange={(event) => {
            const text = event.target.value;
            setDraft(text);
            const years = Number(text);
            if (text !== "" && years >= min && years <= max) commit(years);
          }}
          onBlur={() => {
            if (draft) commit(Math.min(max, Math.max(min, Number(draft))));
            setDraft(null);
          }}
          className="w-16 rounded-md border border-input bg-white px-2 py-1 text-right text-sm"
        />
        <span className="text-xs text-muted-foreground">years</span>
      </div>
    </div>
  );
}

/**
 * The lesson controls. Three come first because they decide the result: when
 * the migration finishes, how long the data must stay secret, and when the
 * attack is assumed to arrive. The rest sit under "More settings".
 */
export function AssumptionsPanel({
  scenario,
  dispatch,
}: {
  scenario: ScenarioInputs;
  dispatch: (action: SessionAction) => void;
}) {
  const b = SCENARIO_BOUNDS;
  const set = (patch: Partial<ScenarioInputs>) => dispatch({ type: "set-scenario", scenario: patch });

  const lifetime = scenario.confidentialityLifetimeMonths;
  const attack = scenario.attackAssumption;
  const earliest = scenario.includeHistoricalCohorts ? -b.historyBackMonths : 0;
  const horizons = [...new Set([...HORIZON_OPTIONS, scenario.horizonMonths])].sort((x, y) => x - y);

  return (
    <section aria-labelledby="assumptions-heading" className="space-y-6">
      <h2 id="assumptions-heading" className="text-lg font-semibold">
        Change the assumptions
      </h2>

      <YearsField
        id="migration-finish"
        label="Migration finishes"
        help="From this date, everything new is sent with hybrid protection."
        months={scenario.migrationStartMonth + scenario.migrationDurationMonths}
        minMonths={b.migrationDurationMonths.min}
        maxMonths={b.migrationDurationMonths.max}
        onChange={(migrationDurationMonths) => set({ migrationStartMonth: 0, migrationDurationMonths })}
      />

      <div>
        {lifetime.kind === "known" ? (
          <YearsField
            id="lifetime"
            label="Data must stay secret for"
            help="Counted from the day each item is sent."
            months={lifetime.value}
            minMonths={b.confidentialityLifetimeMonths.min}
            maxMonths={b.confidentialityLifetimeMonths.max}
            onChange={(value) => set({ confidentialityLifetimeMonths: known(value) })}
          />
        ) : (
          <p className="text-sm font-semibold">Data must stay secret for: unknown</p>
        )}
        <label className="mt-2 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={lifetime.kind === "unknown"}
            onChange={(event) =>
              set({ confidentialityLifetimeMonths: event.target.checked ? unknown() : known(120) })
            }
          />
          I do not know how long
        </label>
      </div>

      <fieldset>
        <legend className="text-sm font-semibold">Attack date</legend>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
          A what-if date you choose. Nobody can tell you the real one.
        </p>
        <div className="mt-2 space-y-2 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="attack-assumption"
              checked={attack.kind === "assumed"}
              onChange={() => set({ attackAssumption: { kind: "assumed", month: 60 } })}
            />
            Assume an attack from a chosen date
          </label>
          {attack.kind === "assumed" && (
            <div className="pl-6">
              <YearsField
                id="attack-date"
                label="Attack becomes possible"
                help="From this date, classical protection can be broken."
                months={attack.month}
                minMonths={earliest}
                maxMonths={scenario.horizonMonths}
                onChange={(month) => set({ attackAssumption: { kind: "assumed", month } })}
              />
            </div>
          )}
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="attack-assumption"
              checked={attack.kind === "none-within-horizon"}
              onChange={() => set({ attackAssumption: { kind: "none-within-horizon" } })}
            />
            Assume no attack in the years shown
          </label>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="attack-assumption"
              checked={attack.kind === "unknown"}
              onChange={() => set({ attackAssumption: { kind: "unknown" } })}
            />
            Leave this unknown
          </label>
        </div>
      </fieldset>

      <details className="border-t border-border pt-4">
        <summary className="cursor-pointer text-sm font-semibold">More settings</summary>
        <div className="mt-3 space-y-4 text-sm">
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              checked={scenario.assumeCapture}
              onChange={(event) => set({ assumeCapture: event.target.checked })}
              className="mt-1"
            />
            <span>Assume someone recorded this traffic</span>
          </label>
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              checked={scenario.includeHistoricalCohorts}
              onChange={(event) => set({ includeHistoricalCohorts: event.target.checked })}
              className="mt-1"
            />
            <span>Include the two years before {formatMonth(0)}</span>
          </label>
          <div>
            <label htmlFor="horizon" className="block font-medium">
              Years shown
            </label>
            <select
              id="horizon"
              value={scenario.horizonMonths}
              onChange={(event) => set({ horizonMonths: Number(event.target.value) })}
              className="mt-1 rounded-md border border-input bg-white px-2 py-1"
            >
              {horizons.map((months) => (
                <option key={months} value={months}>
                  {Math.round(months / 1.2) / 10} years
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-muted-foreground">
              Anything later is outside the example. That does not make it safe.
            </p>
          </div>
        </div>
      </details>

      <button
        type="button"
        onClick={() => dispatch({ type: "reset-scenario" })}
        className="rounded-md border border-border bg-white px-3 py-2 text-sm font-medium hover:bg-secondary"
      >
        Reset the example
      </button>
    </section>
  );
}
