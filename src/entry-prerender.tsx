/** Build-time entry used by scripts/prerender.mjs. It never ships to the browser. */
/* eslint-disable react-refresh/only-export-components -- no fast refresh here: this runs once, at build time */
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom";
import App from "./App";

export { SITE_URL, notFoundPage, pages } from "./content/pages";

export function render(path: string): string {
  return renderToString(
    <StaticRouter location={path}>
      <App />
    </StaticRouter>,
  );
}
