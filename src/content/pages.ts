/**
 * One record per page: the address, browser title, and search description.
 * The layout sets the title while browsing; scripts/prerender.mjs writes all
 * three into each page's HTML at build time.
 */
export interface PageMeta {
  path: string;
  title: string;
  description: string;
}

export const SITE_URL = "https://harvestattack.com";

export const pages: PageMeta[] = [
  {
    path: "/",
    title: "HarvestAttack: harvest now, decrypt later, explained",
    description:
      "Encrypted traffic can be recorded now and attacked later. One worked example shows why post-quantum migration protects later traffic but not recorded copies.",
  },
  {
    path: "/understand",
    title: "Lesson: recorded copies keep their original protection | HarvestAttack",
    description:
      "An interactive timeline. Choose when a migration finishes, how long data must stay secret, and when an attack becomes possible, then see which copies are exposed.",
  },
  {
    path: "/learn",
    title: "Concepts: what protects a connection | HarvestAttack",
    description:
      "Plain explanations of key establishment, hybrids, forward secrecy, signatures, private CAs, and the current status of the NIST post-quantum standards.",
  },
  {
    path: "/assess",
    title: "Worksheet: record your evidence | HarvestAttack",
    description:
      "A private worksheet for connections, signing keys, and internal certificate authorities. It stays in your browser and suggests the next evidence to collect.",
  },
  {
    path: "/act",
    title: "Exercises: read the evidence on a connection | HarvestAttack",
    description:
      "Five short questions on sample data, plus how to check the key agreement on a real connection with your browser, OpenSSL, or SSH.",
  },
  {
    path: "/share",
    title: "Briefing: export what you found | HarvestAttack",
    description:
      "Turn the lesson scenario and your worksheet into a short document you can copy, download, or print. It is built in your browser.",
  },
  {
    path: "/sources",
    title: "Sources and claim status | HarvestAttack",
    description:
      "Every factual claim on the site, with its primary source, its limits, and the date it was last checked.",
  },
];

export const notFoundPage: PageMeta = {
  path: "/404",
  title: "Page not found | HarvestAttack",
  description: "There is no page at this address.",
};

export function pageFor(pathname: string): PageMeta {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return pages.find((page) => page.path === path) ?? notFoundPage;
}
