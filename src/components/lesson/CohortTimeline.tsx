import {
  COHORT_STEP_MONTHS,
  SCENARIO_BOUNDS,
  formatMonth,
  type CohortStatus,
  type ScenarioInputs,
  type ScenarioResult,
} from "@/domain/model";

/*
 * Vertical layout in pixels. Horizontal positions are percentages, so the
 * figure fits any width while its text stays the same size. Everything is an
 * SVG attribute: the CSP blocks inline style attributes in prerendered HTML.
 */
const BAR_TOP = 46;
const BAR_HEIGHT = 72;
const BAR_BOTTOM = BAR_TOP + BAR_HEIGHT;
const YEAR_Y = BAR_BOTTOM + 18;
const BRACKET_Y = YEAR_Y + 10;
const NOTE_Y = BRACKET_Y + 20;
const HEIGHT = NOTE_Y + 8;

const pct = (value: number) => `${Math.round(value * 1000) / 1000}%`;

function barFill({ cohort, preArrivalOverlap }: CohortStatus, sent: boolean): string {
  if (!sent) return "fill-white stroke-foreground/25";
  if (cohort.protection === "hybrid") return "fill-cool";
  if (preArrivalOverlap === "yes") return "fill-[url(#stripe-exposed)] stroke-caution";
  return "fill-[url(#stripe-classical)] stroke-foreground/40";
}

function barTitle({ cohort, preArrivalOverlap }: CohortStatus, sent: boolean): string {
  const exposure =
    preArrivalOverlap === "yes"
      ? ", exposed at the assumed attack date"
      : preArrivalOverlap === "unknown"
        ? ", exposure unknown"
        : "";
  return `${formatMonth(cohort.transmittedMonth)}: ${cohort.protection}${sent ? "" : ", not sent yet"}${exposure}`;
}

/** A dashed vertical line with a label that stays inside the figure. */
function Marker({ at, top, label, lineClass }: { at: number; top: number; label: string; lineClass: string }) {
  const flip = at > 50;
  return (
    <>
      <line
        x1={pct(at)}
        x2={pct(at)}
        y1={top}
        y2={BAR_BOTTOM}
        strokeWidth="2"
        strokeDasharray="6 4"
        className={lineClass}
      />
      <text
        x={pct(at)}
        y={top + 12}
        dx={flip ? -7 : 7}
        textAnchor={flip ? "end" : "start"}
        strokeWidth="4"
        paintOrder="stroke"
        className="fill-foreground stroke-white text-[13px] font-medium"
      >
        {label}
      </text>
    </>
  );
}

function Key({ swatch, children }: { swatch: string; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2">
      <span aria-hidden="true" className={`inline-block h-3.5 w-4 shrink-0 rounded-sm border ${swatch}`} />
      {children}
    </li>
  );
}

/**
 * The cohort timeline. The drawing is hidden from assistive technology: the
 * result sentence and the item-by-item table carry the same facts in words.
 * Every bar has the same height, and a recorded bar never changes its pattern.
 */
export function CohortTimeline({
  scenario,
  result,
  viewMonth,
}: {
  scenario: ScenarioInputs;
  result: ScenarioResult;
  viewMonth: number;
}) {
  const { cohorts, cutoverMonth } = result;
  const first = scenario.includeHistoricalCohorts ? -SCENARIO_BOUNDS.historyBackMonths : 0;
  const slot = 100 / cohorts.length;
  const at = (month: number) => ((month - first) / COHORT_STEP_MONTHS) * slot;

  const attack = scenario.attackAssumption.kind === "assumed" ? scenario.attackAssumption.month : null;
  const exposed = cohorts.filter((c) => c.preArrivalOverlap === "yes");
  const hasUnknown = cohorts.some((c) => c.preArrivalOverlap === "unknown");
  const hasUnsent = cohorts.some((c) => c.cohort.transmittedMonth > viewMonth);
  const hasPlainClassical = cohorts.some(
    (c) => c.cohort.protection === "classical" && c.preArrivalOverlap !== "yes",
  );
  const yearStep = scenario.horizonMonths > 240 ? 120 : scenario.horizonMonths > 120 ? 60 : 24;

  const bracketStart = exposed.length ? at(exposed[0].cohort.transmittedMonth) + slot * 0.1 : 0;
  const bracketEnd = exposed.length ? at(exposed[exposed.length - 1].cohort.transmittedMonth) + slot * 0.9 : 0;
  const noteFlip = bracketStart > 50;

  return (
    <figure className="rounded-lg border border-border bg-white p-4 sm:p-5">
      <svg width="100%" height={HEIGHT} aria-hidden="true" className="block overflow-visible">
        <defs>
          <pattern id="stripe-classical" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="7" height="7" className="fill-surface-2" />
            <rect width="2.5" height="7" className="fill-foreground/60" />
          </pattern>
          <pattern id="stripe-exposed" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="7" height="7" className="fill-[#fdeed9]" />
            <rect width="3" height="7" className="fill-caution" />
          </pattern>
        </defs>

        {cohorts.map((status) => {
          const month = status.cohort.transmittedMonth;
          const sent = month <= viewMonth;
          return (
            <g key={status.cohort.id}>
              <title>{barTitle(status, sent)}</title>
              <rect
                x={pct(at(month) + slot * 0.1)}
                y={BAR_TOP}
                width={pct(slot * 0.8)}
                height={BAR_HEIGHT}
                rx="2"
                className={barFill(status, sent)}
              />
              {month >= 0 && month % yearStep === 0 && (
                <text
                  x={pct(at(month) + slot * 0.1)}
                  y={YEAR_Y}
                  className="fill-muted-foreground text-[12px]"
                >
                  {month === 0 ? formatMonth(month) : month / 12}
                </text>
              )}
            </g>
          );
        })}

        {cutoverMonth <= scenario.horizonMonths ? (
          <Marker
            at={at(cutoverMonth)}
            top={2}
            label={`Switch finishes, ${formatMonth(cutoverMonth)}`}
            lineClass="stroke-cool"
          />
        ) : (
          <text x="100%" y={14} textAnchor="end" className="fill-foreground text-[13px] font-medium">
            Switch finishes later, {formatMonth(cutoverMonth)}
          </text>
        )}
        {attack !== null && attack >= first && (
          <Marker
            at={at(attack)}
            top={22}
            label={`Assumed attack, ${formatMonth(attack)}`}
            lineClass="stroke-caution"
          />
        )}

        {exposed.length > 0 && (
          <>
            <line
              x1={pct(bracketStart)}
              x2={pct(bracketEnd)}
              y1={BRACKET_Y}
              y2={BRACKET_Y}
              strokeWidth="2"
              className="stroke-caution"
            />
            <text
              x={pct(noteFlip ? bracketEnd : bracketStart)}
              y={NOTE_Y}
              textAnchor={noteFlip ? "end" : "start"}
              className="fill-foreground text-[13px] font-semibold"
            >
              {exposed.length === 1 ? "This copy never changes" : `These ${exposed.length} copies never change`}
            </text>
          </>
        )}
      </svg>

      <figcaption className="mt-4 text-sm leading-relaxed">
        <ul className="flex flex-wrap gap-x-5 gap-y-1.5">
          {exposed.length > 0 && (
            <Key swatch="pattern-exposed border-caution">Classical, exposed at the assumed attack</Key>
          )}
          {hasPlainClassical && (
            <Key swatch="pattern-classical border-foreground/40">
              {hasUnknown ? "Classical, exposure unknown" : "Classical, not exposed"}
            </Key>
          )}
          <Key swatch="border-cool bg-cool">Hybrid</Key>
          {hasUnsent && <Key swatch="border-foreground/25 bg-white">Not sent yet</Key>}
        </ul>
        <p className="mt-3 max-w-[72ch] text-muted-foreground">
          Each bar is one example item, sent every six months.{" "}
          <strong className="font-semibold text-foreground">Classical</strong> items use the
          public-key encryption in wide use before the switch.{" "}
          <strong className="font-semibold text-foreground">Hybrid</strong> items use that method and
          a post-quantum one together. The switch, which engineers call the cutover, is the moment
          everything new is sent as hybrid.
        </p>
      </figcaption>
    </figure>
  );
}
