import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigationType } from "react-router-dom";
import { Logo } from "@/components/Logo";
import { pageFor } from "@/content/pages";
import { REPORT_MAILTO } from "@/lib/contact";

const navItems = [
  { to: "/understand", label: "Lesson" },
  { to: "/learn", label: "Concepts" },
  { to: "/assess", label: "Worksheet" },
  { to: "/act", label: "Exercises" },
  { to: "/share", label: "Briefing" },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <>
      {navItems.map(({ to, label }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onNavigate}
          className={({ isActive }) =>
            `block rounded-md px-3 py-2 text-sm font-medium transition-colors ${
              isActive
                ? "bg-primary/10 text-link"
                : "text-muted-foreground hover:bg-secondary hover:text-foreground"
            }`
          }
        >
          {label}
        </NavLink>
      ))}
    </>
  );
}

/**
 * What a browser does for free on a full page load, and a client-side route
 * change does not: set the title, scroll to the top or to the #target, and move
 * focus so screen readers announce the new page.
 *
 * Back and forward return to the earlier position. The browser would try that
 * before React has drawn the page, and stop short on a longer one, so positions
 * are kept here, per history entry. Reloads stay with the browser.
 */
const scrollPositions = new Map<string, number>();

function useRouteChange() {
  const { pathname, hash, key } = useLocation();
  const navigationType = useNavigationType();
  const firstRender = useRef(true);

  useEffect(() => {
    document.title = pageFor(pathname).title;
  }, [pathname]);

  useEffect(() => {
    // The router keeps its entry key in history.state. Two kinds of entry have none: the first
    // page of a visit, which the router calls "default", and a plain #link, which needs no record
    // because returning to it goes to its target.
    const remember = () => {
      const entryKey = window.history.state?.key;
      if (entryKey || !window.location.hash) scrollPositions.set(entryKey ?? "default", window.scrollY);
    };
    const handBack = () => {
      window.history.scrollRestoration = "auto";
    };
    window.history.scrollRestoration = "manual";
    remember();
    window.addEventListener("scroll", remember, { passive: true });
    window.addEventListener("pagehide", handBack);
    return () => {
      handBack();
      window.removeEventListener("scroll", remember);
      window.removeEventListener("pagehide", handBack);
    };
  }, []);

  useEffect(() => {
    const isFirst = firstRender.current;
    firstRender.current = false;
    if (navigationType === "POP" && !(isFirst && hash)) {
      // A plain #link on the same page makes an entry without a router key. Go to its target.
      if (key === "default" && hash) {
        document.getElementById(hash.slice(1))?.scrollIntoView();
        return;
      }
      const saved = scrollPositions.get(key);
      if (!isFirst && saved !== undefined) window.scrollTo({ top: saved, behavior: "instant" });
      return;
    }

    const target = hash ? document.getElementById(hash.slice(1)) : null;
    if (target) target.scrollIntoView({ behavior: "instant" });
    else window.scrollTo({ top: 0, behavior: "instant" });
    // Arriving may not fire a scroll event, so note the position here too.
    scrollPositions.set(key, window.scrollY);
    if (isFirst) return;

    const focusTarget = target ?? document.querySelector<HTMLElement>("#main-content h1");
    focusTarget?.setAttribute("tabindex", "-1");
    focusTarget?.focus({ preventScroll: true });
    // location.key changes on every navigation, including one to the same address.
  }, [key, hash, navigationType]);
}

export default function Layout() {
  useRouteChange();
  const [menuOpen, setMenuOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <div className="min-h-screen bg-background">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <header className="sticky top-0 z-50 border-b border-border bg-white/90 backdrop-blur-sm">
        <div className="container flex h-14 items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2" aria-label="HarvestAttack home">
            <Logo className="h-7 w-7" />
            <span className="text-sm font-semibold text-foreground">HarvestAttack</span>
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            <NavLinks />
          </nav>

          <button
            ref={triggerRef}
            type="button"
            className="rounded-md border border-border bg-white px-3 py-2 text-sm font-medium md:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? "Close menu" : "Menu"}
          </button>
        </div>

        {menuOpen && (
          <nav
            id="mobile-menu"
            aria-label="Main menu"
            className="border-t border-border bg-white px-4 py-2 md:hidden"
          >
            <NavLinks onNavigate={() => setMenuOpen(false)} />
          </nav>
        )}
      </header>

      <main id="main-content" tabIndex={-1} className="outline-none">
        <Outlet />
      </main>

      <footer className="mt-16 border-t border-border py-10">
        <div className="container px-4 sm:px-6">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div className="max-w-md">
              <p className="text-sm font-medium text-foreground">About this site</p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                HarvestAttack is a free educational tool by{" "}
                <a
                  href="https://miaggy.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-link underline underline-offset-2 hover:underline"
                >
                  miaggy.com
                </a>
                . It explains how recorded traffic can be attacked later and what evidence helps you
                plan.
              </p>
            </div>
            <nav aria-label="Site information" className="flex flex-col gap-2 text-sm">
              <Link to="/sources" className="text-link hover:underline">
                Sources
              </Link>
              <a href={REPORT_MAILTO} className="text-link hover:underline">
                Report an error
              </a>
            </nav>
          </div>
          <p className="mt-8 text-xs leading-relaxed text-muted-foreground">
            Each claim shows the date it was last checked. For real security decisions, consult a qualified professional who knows
            your systems.
          </p>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            Cloudflare counts page visits. What you type in the worksheet is never sent.
          </p>
        </div>
      </footer>
    </div>
  );
}
