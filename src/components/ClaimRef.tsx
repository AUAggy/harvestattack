import { Link } from "react-router-dom";
import { getClaim, isActiveClaim } from "@/content/claims";

/**
 * Inline citation for a registered claim. Links to the claim's record on the
 * Sources page, where scope, source, and checked date are shown. Citing an
 * unknown, withdrawn, or superseded claim throws, which fails the tests and the
 * prerender step, so a page can never ship with one.
 */
export function ClaimRef({ id, label }: { id: string; label: string }) {
  const claim = getClaim(id);
  if (!isActiveClaim(claim)) throw new Error(`Claim ${id} is no longer active; cite its replacement`);
  return (
    <Link
      to={`/sources#claim-${id}`}
      className="align-super text-xs text-link underline decoration-dotted underline-offset-2 hover:decoration-solid"
      aria-label={`${label.trim()}: source checked ${claim.reviewedDate}. Opens the sources page.`}
    >
      {label}
    </Link>
  );
}
