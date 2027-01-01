import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, useNavigate } from "react-router-dom";
import App from "@/App";
import { SITE_URL, pages } from "@/content/pages";
import { REPORT_MAILTO } from "@/lib/contact";

const scrolledTo: string[] = [];
let goBack = () => {};

function BackHandle() {
  const navigate = useNavigate();
  goBack = () => navigate(-1);
  return null;
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <BackHandle />
      <App />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  scrolledTo.length = 0;
  window.localStorage.clear();
  vi.spyOn(window, "scrollTo").mockImplementation(((options: ScrollToOptions) => {
    scrolledTo.push(options.top ? `y=${options.top}` : "top");
  }) as typeof window.scrollTo);
  vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(function (this: Element) {
    scrolledTo.push(this.id);
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("moving between pages", () => {
  it("scrolls to the top, sets the title, and focuses the heading", () => {
    renderAt("/learn");
    fireEvent.click(within(screen.getByRole("navigation", { name: "Main" })).getByText("Exercises"));
    expect(scrolledTo).toEqual(["top"]);
    expect(document.title).toBe("Exercises: read the evidence on a connection | HarvestAttack");
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
  });

  it("lands a citation on its claim", () => {
    renderAt("/learn");
    fireEvent.click(screen.getAllByText("FIPS 204")[0]);
    expect(scrolledTo).toEqual(["claim-fips-204-final"]);
  });

  it("scrolls to the target of a link opened directly, without taking focus", () => {
    renderAt("/learn#private-pki");
    expect(scrolledTo).toEqual(["private-pki"]);
    expect(document.body).toHaveFocus();
  });

  it("returns to the earlier position on back", () => {
    renderAt("/learn");
    Object.defineProperty(window, "scrollY", { configurable: true, value: 700 });
    fireEvent.scroll(window);
    Object.defineProperty(window, "scrollY", { configurable: true, value: 0 });
    fireEvent.click(within(screen.getByRole("navigation", { name: "Main" })).getByText("Exercises"));
    scrolledTo.length = 0;
    act(() => goBack());
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("What protects a connection");
    expect(scrolledTo).toEqual(["y=700"]);
  });

  it("opens the private PKI path of the worksheet from Concepts", () => {
    renderAt("/learn");
    fireEvent.click(screen.getByRole("link", { name: "Open the private-CA review" }));
    expect(scrolledTo).toEqual(["private-pki"]);
    expect(screen.getByRole("radio", { name: /Review a private CA or PKI use case/ })).toBeChecked();
    expect(screen.getByRole("button", { name: "New PKI review" })).toBeInTheDocument();
  });
});

describe("internal links", () => {
  const ids = new Map<string, Set<string>>();
  const links: { from: string; path: string; hash: string }[] = [];

  it("all lead to a page, and every #target exists on it", () => {
    for (const { path } of pages) {
      const { container, unmount } = renderAt(path);
      ids.set(path, new Set([...container.querySelectorAll("[id]")].map((el) => el.id)));
      for (const anchor of container.querySelectorAll<HTMLAnchorElement>("a[href]")) {
        const href = anchor.getAttribute("href") ?? "";
        if (!/^[/#]/.test(href)) continue;
        const [target, hash = ""] = href.split("#");
        links.push({ from: path, path: target || path, hash });
      }
      unmount();
    }
    expect(links.length).toBeGreaterThan(50);
    expect(links.filter((l) => !ids.has(l.path) || (l.hash && !ids.get(l.path)?.has(l.hash)))).toEqual([]);
  });
});

describe("page records", () => {
  it("match the sitemap and have unique titles and descriptions", () => {
    const sitemap = readFileSync(resolve(process.cwd(), "public/sitemap.xml"), "utf8");
    const listed = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]);
    expect(listed).toEqual(pages.map((page) => SITE_URL + page.path));
    expect(new Set(pages.map((page) => page.title)).size).toBe(pages.length);
    expect(new Set(pages.map((page) => page.description)).size).toBe(pages.length);
  });

  it("encodes the plus sign in the error-report address", () => {
    expect(REPORT_MAILTO).toMatch(/^mailto:hello%2BHarvestAttack@miaggy\.com\?/);
  });
});

describe("saved sessions", () => {
  it("load after the first render and reach the briefing selection", () => {
    window.localStorage.setItem(
      "harvestattack-session-v1",
      JSON.stringify({ flows: [{ localId: "f1", label: "Saved flow" }], saveOnThisDevice: true }),
    );
    renderAt("/share");
    expect(screen.getByRole("checkbox", { name: "Saved flow" })).toBeChecked();
    expect(window.localStorage.getItem("harvestattack-session-v1")).toContain("Saved flow");
  });
});
