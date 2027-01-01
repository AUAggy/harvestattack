import { formatMonth, type CohortStatus, type ScenarioResult, type ThreeValue } from "@/domain/model";

const OVERLAP_LABELS: Record<ThreeValue, string> = {
  yes: "Yes: sent before the assumed attack and still secret at that date",
  no: "No, under these assumptions",
  unknown: "Unknown: an input is missing",
};

const WINDOW_LABELS: Record<ThreeValue, string> = {
  yes: "Yes",
  no: "No",
  unknown: "Unknown: no lifetime set",
};

/** Neighbouring items that would print identical rows, apart from the date sent. */
function groupRows(cohorts: CohortStatus[]): CohortStatus[][] {
  const groups: CohortStatus[][] = [];
  const key = (c: CohortStatus) =>
    [c.cohort.protection, c.recorded, c.preArrivalOverlap, c.inWindowAtView].join("|");
  for (const status of cohorts) {
    const last = groups[groups.length - 1];
    if (last && key(last[0]) === key(status)) last.push(status);
    else groups.push([status]);
  }
  return groups;
}

/**
 * The accessible text equivalent of the timeline. Identical neighbours share a
 * row, so the table stays short at any horizon. Both views derive from the same
 * result object.
 */
export function CohortLedger({
  result,
  viewMonth,
  assumeCapture,
}: {
  result: ScenarioResult;
  viewMonth: number;
  assumeCapture: boolean;
}) {
  const view = formatMonth(viewMonth);
  return (
    <details className="border-t border-border pt-4">
      <summary className="cursor-pointer text-base font-semibold">The timeline as a table</summary>
      <div
        className="mt-3 max-w-full overflow-x-auto rounded-lg border border-border"
        role="region"
        aria-label="Timeline as a table"
        tabIndex={0}
      >
        <table className="w-full min-w-[680px] border-collapse bg-white text-sm">
          <caption className="sr-only">
            One row per group of items with the same outcome: when they were sent, what protected
            them, whether they are recorded by the date shown, whether they are exposed, and whether
            they must still stay secret at the date shown.
          </caption>
          <thead>
            <tr className="border-b border-border bg-surface-1 text-left">
              <th scope="col" className="px-3 py-2 font-medium">Sent</th>
              <th scope="col" className="px-3 py-2 font-medium">Protection when sent</th>
              <th scope="col" className="px-3 py-2 font-medium">Recorded by {view}?</th>
              <th scope="col" className="px-3 py-2 font-medium">Exposed?</th>
              <th scope="col" className="px-3 py-2 font-medium">Must stay secret at {view}?</th>
            </tr>
          </thead>
          <tbody>
            {groupRows(result.cohorts).map((group) => {
              const { cohort, recorded, preArrivalOverlap, inWindowAtView } = group[0];
              const from = formatMonth(cohort.transmittedMonth);
              const to = formatMonth(group[group.length - 1].cohort.transmittedMonth);
              return (
                <tr key={cohort.id} className="border-b border-border/60 last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal">
                    {group.length === 1 ? `${from} (1 item)` : `${from} to ${to} (${group.length} items)`}
                  </th>
                  <td className="px-3 py-2">{cohort.protection === "classical" ? "Classical" : "Hybrid"}</td>
                  <td className="px-3 py-2">
                    {!assumeCapture ? "Recording switched off" : recorded ? "Yes" : "Not sent yet"}
                  </td>
                  <td className={`px-3 py-2 ${preArrivalOverlap === "yes" ? "font-medium text-caution" : ""}`}>
                    {OVERLAP_LABELS[preArrivalOverlap]}
                  </td>
                  <td className="px-3 py-2">{WINDOW_LABELS[inWindowAtView]}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </details>
  );
}
