import { useState } from "react";
import { copyText } from "@/lib/browser";

const VENDOR_QUESTIONS = `Post-quantum capability questions

1. Purpose: Which cryptographic purpose does this cover: key establishment, signatures, symmetric encryption, or key custody?
2. Product, version, and mode: Exactly which product, version, and configuration mode does the capability apply to?
3. Protocol identifiers: Which protocol identifiers are actually negotiated (for example a TLS named group, an SSH kex name, or a signature algorithm identifier)?
4. Integration requirements: Which SDK, provider, firmware, or library versions are required on each side, including our counterparts?
5. Verifier support: Which clients, counterparties, or verifiers must also support this, and who owns updating them?
6. Validation boundary: If a validation statement is claimed, which exact module, version, mode, and operating environment does it cover?
7. Telemetry: Which log fields show what was actually negotiated (for example tlsDetails.keyExchange), and what does an absent field mean?
8. Downgrade controls: How does negotiation fall back, what is logged on a fallback, and how can we tell a fallback from a success?
9. Support lifecycle: How long is the capability supported, and how are changes or deprecations announced?
10. Documented limitations: Which constraints, exclusions, and known interoperability gaps are documented?`;

/** Reference material for the worksheet: what to ask a vendor, and how to stage a rollout. */
export function PlanningAids() {
  const [copyMessage, setCopyMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const handleCopy = async () => {
    const result = await copyText(VENDOR_QUESTIONS);
    setCopyMessage(
      result.ok
        ? { ok: true, text: "Copied. The question list is on your clipboard." }
        : { ok: false, text: result.error ?? "The copy failed." },
    );
  };

  return (
    <div className="mt-14 max-w-[74ch] space-y-10">
      <section
        id="vendor-questions"
        aria-labelledby="vendor-questions-heading"
        className="scroll-mt-20 border-t-2 border-foreground/80 pt-5"
      >
        <h2 id="vendor-questions-heading" className="text-xl font-semibold tracking-tight">
          Questions for a vendor
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Send these as they are. Each asks for a fact, and each answer fits an evidence row above.
        </p>
        <pre
          role="group"
          aria-label="Vendor question list, selectable text"
          className="mt-4 select-text whitespace-pre-wrap font-sans text-sm leading-relaxed"
        >
          {VENDOR_QUESTIONS}
        </pre>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleCopy}
            className="rounded-md border border-border bg-white px-4 py-2 text-sm font-medium hover:bg-secondary"
          >
            Copy the questions
          </button>
          <p
            aria-live="polite"
            className={`text-sm ${copyMessage?.ok === false ? "text-destructive" : "text-muted-foreground"}`}
          >
            {copyMessage?.text}
          </p>
        </div>
      </section>

      <section
        id="decision-framework"
        aria-labelledby="decision-framework-heading"
        className="scroll-mt-20 border-t-2 border-foreground/80 pt-5"
      >
        <h2 id="decision-framework-heading" className="text-xl font-semibold tracking-tight">
          Steps for planning a rollout
        </h2>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-relaxed">
          <li>Define one flow, signing asset, or scoped private PKI use case, and name its owner.</li>
          <li>
            Identify its purpose, its lifetime where relevant, the hops or verifiers involved,
            applicable requirements, third parties, and which evidence is still missing.
          </li>
          <li>
            Confirm documented support and constraints in the exact client, server, runtime, and
            provider combination you run.
          </li>
          <li>Test the supported protocol or signature format in an isolated, representative environment.</li>
          <li>
            Observe negotiation, interoperability, performance, downgrade and fallback behavior,
            and verifier acceptance.
          </li>
          <li>
            Define the pilot scope, coverage target, success criteria, stop and rollback
            conditions, and who owns the rollback decision.
          </li>
          <li>
            Deploy in stages that fit your environment, keep the compatibility evidence you
            gathered, and review what remains uncovered.
          </li>
          <li>Keep observing the supported use in production, and maintain a review and change process.</li>
        </ol>
        <p className="mt-4 border-l-4 border-border pl-4 text-sm leading-relaxed">
          <strong className="font-semibold">On rolling back.</strong> Going back to classical-only
          protection exposes new traffic again. You may need to do it to keep a service running.
          Record it as a decision, with an owner and a date to revisit it.
        </p>
      </section>
    </div>
  );
}
