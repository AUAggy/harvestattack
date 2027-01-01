/**
 * The site mark: two striped bars and one solid bar. It is the lesson in
 * miniature: older copies keep their striped protection after the change.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <defs>
        <pattern id="logo-stripe" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="5" height="5" className="fill-[#fbe3cc]" />
          <rect width="2.5" height="5" className="fill-link" />
        </pattern>
      </defs>
      <rect x="2" y="4" width="8" height="24" rx="1.5" fill="url(#logo-stripe)" />
      <rect x="12" y="4" width="8" height="24" rx="1.5" fill="url(#logo-stripe)" />
      <rect x="22" y="4" width="8" height="24" rx="1.5" className="fill-cool" />
    </svg>
  );
}
