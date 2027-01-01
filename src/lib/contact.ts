/** Where error reports go. Visitors write from their own mail app. */
export const REPORT_EMAIL = "hello+HarvestAttack@miaggy.com";
/** The plus sign is encoded because some mail apps read a bare one as a space. */
export const REPORT_MAILTO = `mailto:${REPORT_EMAIL.replace("+", "%2B")}?subject=${encodeURIComponent("HarvestAttack error report")}`;
