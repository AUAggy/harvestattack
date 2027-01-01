import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { deriveScenario } from "@/domain/model";
import Understand from "@/pages/Understand";
import { DEFAULT_SCENARIO } from "@/state/session";
import { SessionProvider } from "@/state/SessionProvider";

function renderLesson() {
  return render(
    <SessionProvider>
      <MemoryRouter initialEntries={["/understand"]}>
        <Understand />
      </MemoryRouter>
    </SessionProvider>,
  );
}

function ledgerTable() {
  return screen.getByRole("region", { name: "Timeline as a table" });
}

function firstDataRow() {
  const rows = within(ledgerTable()).getAllByRole("row");
  // Row 0 is the header row; the first data row starts at Year 0.
  return rows[1];
}

function resultText(container: HTMLElement): string {
  const region = container.querySelector("[aria-live='polite']");
  if (!region) throw new Error("Result region not found");
  return region.textContent ?? "";
}

/** Patch the setup.ts matchMedia mock so reduced motion reports as enabled. */
function mockReducedMotion() {
  const original = window.matchMedia.bind(window);
  window.matchMedia = ((query: string) => ({
    ...original(query),
    matches: query.includes("prefers-reduced-motion"),
  })) as typeof window.matchMedia;
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Understand lesson", () => {
  it("renders the teaching-example label and its scope sentence", () => {
    renderLesson();
    expect(screen.getByText("This is a teaching example.")).toBeInTheDocument();
    expect(screen.getByText(/Each item keeps the protection it had on the day it was sent/)).toBeInTheDocument();
  });

  it("opens at the assumed attack and states the count the model derives", () => {
    const { container } = renderLesson();
    const expected = deriveScenario(DEFAULT_SCENARIO, 60).overlapCount;
    expect(expected).toBe(4);
    expect(resultText(container)).toContain(`${expected} items are exposed`);
    expect(screen.getByRole("heading", { name: "Move through time: Year 5" })).toBeInTheDocument();
  });

  it("groups identical items into one row each", () => {
    renderLesson();
    const rows = within(ledgerTable()).getAllByRole("row");
    expect(rows.length).toBeLessThan(6);
    expect(rows[1]).toHaveTextContent("Year 0 to Year 1.5 (4 items)");
  });

  it("lets a number be cleared and retyped, and settles on an allowed value", () => {
    const { container } = renderLesson();
    const box = screen.getByLabelText("Attack becomes possible, in years");
    fireEvent.change(box, { target: { value: "" } });
    // Clearing the box changes nothing yet: no snap to zero.
    expect(box).toHaveValue(null);
    expect(resultText(container)).toContain("Year 5");

    fireEvent.change(box, { target: { value: "3" } });
    expect(resultText(container)).toContain("Year 3");

    fireEvent.change(box, { target: { value: "5000" } });
    expect(resultText(container)).toContain("Year 3");
    fireEvent.blur(box);
    expect(box).toHaveValue(10);
  });

  it("shows Hybrid protection for the earliest cohorts after an instant cutover", () => {
    renderLesson();
    // Default: the switch finishes in Year 2, so Year 0 traffic is classical.
    expect(firstDataRow()).toHaveTextContent("Classical");

    const slider = screen.getByLabelText("Migration finishes");
    fireEvent.change(slider, { target: { value: "0" } });

    // Cutover month becomes 0, so every cohort at or after month 0 is hybrid.
    expect(screen.getByLabelText("Migration finishes, in years")).toHaveValue(0);
    expect(firstDataRow()).toHaveTextContent("Hybrid");
    expect(firstDataRow()).not.toHaveTextContent("Classical");
  });

  it("renders the same cohort states with prefers-reduced-motion enabled", () => {
    const baseline = renderLesson();
    const baselineText = ledgerTable().textContent;
    const baselineFirstRow = firstDataRow().textContent;
    cleanup();

    mockReducedMotion();
    try {
      renderLesson();
      expect(window.matchMedia("(prefers-reduced-motion: reduce)").matches).toBe(true);
      // Static check: the ledger derives identically; no animation is asserted.
      expect(ledgerTable().textContent).toBe(baselineText);
      expect(firstDataRow().textContent).toBe(baselineFirstRow);
      expect(firstDataRow()).toHaveTextContent("Classical");
    } finally {
      window.matchMedia = ((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => {},
      })) as unknown as typeof window.matchMedia;
    }
  });

  it("plays with fake timers, stops on Pause, and leaves no interval behind", () => {
    vi.useFakeTimers();
    const { unmount } = renderLesson();
    const time = screen.getByLabelText("Point in time");
    expect(time).toHaveValue("60");

    // Playing from the opening view tells the story from the start.
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(time).toHaveValue("0");

    // One step per act: each tick schedules the next after React renders it.
    act(() => vi.advanceTimersByTime(900));
    act(() => vi.advanceTimersByTime(900));
    expect(time).toHaveValue("12");

    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(time).toHaveValue("12");
    expect(vi.getTimerCount()).toBe(0);

    fireEvent.click(screen.getByRole("button", { name: "Go to the attack" }));
    expect(time).toHaveValue("60");

    unmount();
    // The timer was already cleared on Pause: nothing may restart it.
    expect(vi.getTimerCount()).toBe(0);
    expect(() => vi.advanceTimersByTime(10_000)).not.toThrow();
  });
});
