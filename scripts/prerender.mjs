/**
 * Write one complete HTML file per page after the client build.
 *
 * dist/index.html is the template. Each page gets its own title, description,
 * canonical link, and content. 404.html makes Cloudflare Pages answer a missing
 * address with a real 404. The checks at the end fail the build if a page is
 * empty, repeats a title, or contains something the CSP would block.
 */
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const dist = resolve("dist");
const serverDir = resolve("dist-ssr");
const { SITE_URL, notFoundPage, pages, render } = await import(
  pathToFileURL(resolve(serverDir, "entry-prerender.js")).href
);

const HEAD = "<!--page-head-->";
const ROOT = '<div id="root"></div>';
const template = readFileSync(resolve(dist, "index.html"), "utf8");
for (const marker of [HEAD, ROOT]) {
  if (template.split(marker).length !== 2) throw new Error(`index.html must contain ${marker} exactly once`);
}

const escape = (text) =>
  text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

function head(page) {
  const title = escape(page.title);
  const description = escape(page.description);
  const url = SITE_URL + page.path;
  const address =
    page === notFoundPage
      ? ['<meta name="robots" content="noindex" />']
      : [`<link rel="canonical" href="${url}" />`, `<meta property="og:url" content="${url}" />`];
  return [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    ...address,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
  ].join("\n  ");
}

const titles = new Set();
for (const page of [...pages, notFoundPage]) {
  const body = render(page.path);
  const html = template
    .replace(HEAD, () => head(page))
    .replace(ROOT, () => `<div id="root">${body}</div>`);

  const problems = [];
  if (titles.has(page.title)) problems.push("repeats another page's title");
  if ((body.match(/<h1[ >]/g) ?? []).length !== 1) problems.push("needs exactly one h1");
  if (body.replace(/<[^>]+>/g, " ").trim().length < 400) problems.push("has almost no text");
  if (/\sstyle="/.test(html)) problems.push("has an inline style, which the CSP blocks");
  if (problems.length) throw new Error(`${page.path} ${problems.join("; ")}`);
  titles.add(page.title);

  const file = page.path === "/" ? "index.html" : `${page.path.slice(1)}.html`;
  writeFileSync(resolve(dist, file), html);
  console.log(`prerendered ${page.path} -> dist/${file}`);
}

rmSync(serverDir, { recursive: true });
