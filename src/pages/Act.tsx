/**
 * Exercises (/act). Five questions on sample data, and how to look at a real
 * connection with the visitor's own tools. Correct answers give an explanation
 * and an optional worksheet action; wrong answers explain the distinction.
 * Nothing on this page runs a command, inspects a connection, or contacts a
 * system.
 */
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ClaimRef } from "@/components/ClaimRef";
import { deriveScenario, formatMonth, known, type ScenarioInputs } from "@/domain/model";
import { CRYPTO_PURPOSE_LABELS, type WorksheetAction } from "@/lib/contracts";
import { nextLocalId, useSession } from "@/state/session";

// ---------------------------------------------------------------------------
// Sample data. Everything here is fictional and labelled as such.
// ---------------------------------------------------------------------------

const NEGOTIATION_ARTIFACT = `Fictional sample data for practice. Not a real connection.

TLS connection (fictional):
  protocol version:           TLS 1.3
  key agreement group:        X25519MLKEM768
  cipher:                     TLS_AES_256_GCM_SHA384
  certificate, signed by CA:  sha256WithRSAEncryption
  server handshake signature: rsa_pss_rsae_sha256

SSH connection (fictional):
  kex algorithm:              mlkem768x25519-sha256
  host key algorithm:         ssh-ed25519`;

const PKI_SCENARIO = `Synthetic scenario for practice. No real CA, product, or organization.

Hierarchy (fictional):
  root CA:            RSA-4096, self-signed trust anchor
  issuing CA:         RSA-4096, signs with SHA-256
  leaf certificate:
    subject key:          ML-DSA-65 (post-quantum)
    issuer signature:     RSA-4096 with SHA-256 (classical)
    issuance result:      success, certificate deployed

Observation (fictional):
  one representative relying party, an older internal client build,
  cannot validate the certificate path`;

const SECTIONS = [
  { id: "exercise-negotiation", label: "Read a connection" },
  { id: "check-your-own", label: "Check a real connection" },
  { id: "exercise-aws", label: "Separate a capability from its use" },
  { id: "exercise-migration", label: "Count what is exposed" },
  { id: "exercise-pki", label: "Test a certificate with its verifier" },
];

/** The lesson's example. The answer is worked out by the model, never typed in. */
const MIGRATION_INPUTS: ScenarioInputs = {
  migrationStartMonth: 0,
  migrationDurationMonths: 24,
  confidentialityLifetimeMonths: known(120),
  attackAssumption: { kind: "assumed", month: 60 },
  assumeCapture: true,
  includeHistoricalCohorts: false,
  horizonMonths: 120,
};

// ---------------------------------------------------------------------------
// Shared exercise pieces
// ---------------------------------------------------------------------------

function Code({ children }: { children: string }) {
  return <span className="font-mono text-[0.9em]">{children}</span>;
}

function ArtifactBlock({ label, text }: { label: string; text: string }) {
  return (
    <div className="mt-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <pre
        role="group"
        aria-label={label}
        tabIndex={0}
        className="mt-2 max-w-full select-text overflow-x-auto rounded-md bg-surface-2 p-3 font-mono text-xs leading-relaxed"
      >
        {text}
      </pre>
    </div>
  );
}

interface QuestionOption {
  id: string;
  text: string;
}

interface ExerciseQuestionProps {
  checkId: string;
  prompt: string;
  options: QuestionOption[];
  correctId: string;
  correctNote: ReactNode;
  wrongNote: ReactNode;
  /** Set on questions whose correct answer produces a worksheet action. */
  actionText?: string;
}

/**
 * One optional multiple-choice question. The answer is stored in the local
 * session (never sent anywhere), feedback is announced politely, and a correct
 * answer may offer a worksheet action. No aggregate score exists anywhere.
 */
function ExerciseQuestion({
  checkId,
  prompt,
  options,
  correctId,
  correctNote,
  wrongNote,
  actionText,
}: ExerciseQuestionProps) {
  const { state, dispatch } = useSession();
  const answer = state.comprehension[checkId] ?? null;
  const [added, setAdded] = useState(false);
  const isCorrect = answer === correctId;

  const addAction = () => {
    if (!actionText || added) return;
    const action: WorksheetAction = { localId: nextLocalId("action"), text: actionText };
    dispatch({ type: "add-action", action });
    setAdded(true);
  };

  return (
    <fieldset className="mt-5">
      <legend className="text-sm font-medium">{prompt}</legend>
      <div className="mt-2 space-y-2 text-sm">
        {options.map((option) => (
          <label key={option.id} className="flex items-start gap-2">
            <input
              type="radio"
              name={checkId}
              checked={answer === option.id}
              onChange={() => dispatch({ type: "answer-check", checkId, answer: option.id })}
              className="mt-1"
            />
            <span>{option.text}</span>
          </label>
        ))}
      </div>
      {answer && (
        <div aria-live="polite">
          <p className="mt-3 rounded-md bg-surface-2 p-3 text-sm leading-relaxed">
            <strong className="font-semibold">{isCorrect ? "Right." : "Not quite."}</strong>{" "}
            {isCorrect ? correctNote : wrongNote}
          </p>
        </div>
      )}
      {answer && isCorrect && actionText && (
        <button
          type="button"
          onClick={addAction}
          disabled={added}
          className="mt-2 rounded-md border border-border bg-white px-3 py-2 text-sm font-medium hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
        >
          {added ? "Action added to the worksheet" : "Add as action"}
        </button>
      )}
    </fieldset>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function Act() {
  // The migration exercise derives its answer from the same model as the
  // lesson, so the exercise can never disagree with the teaching.
  const migrationResult = useMemo(() => deriveScenario(MIGRATION_INPUTS, 0), []);
  const overlapList = migrationResult.cohorts
    .filter((c) => c.preArrivalOverlap === "yes")
    .map((c) => formatMonth(c.cohort.transmittedMonth))
    .join(", ");
  const migrationCorrectId = String(migrationResult.overlapCount);

  const migrationOptions: QuestionOption[] = [
    { id: "0", text: "None. Once the switch finishes, every recorded copy is protected." },
    { id: "2", text: "2. Only the items sent closest to the switch." },
    {
      id: migrationCorrectId,
      text: `${migrationCorrectId}. Every item sent before the switch, because all of them must still be secret in Year 5.`,
    },
    { id: "all", text: "Every item sent before Year 5, including the hybrid ones." },
  ];

  const migrationCorrectNote = `They were sent at ${overlapList}. Each was recorded with classical protection and must stay secret for 10 years, which reaches past Year 5. The switch changed what was sent from Year 2 onward. It did not rewrite the copies already recorded.`;

  const migrationWrongNote = `Migration changes the protection of whatever is sent after it. It never upgrades a copy an attacker already holds. The items sent at ${overlapList} keep their classical protection, and under these assumptions they must still be secret in Year 5.`;

  return (
    <div className="container px-4 py-8 sm:px-6">
      <div className="lg:grid lg:grid-cols-[minmax(0,74ch)_16rem] lg:justify-between lg:gap-x-12">
        <header className="max-w-[72ch]">
          <p className="text-sm font-medium uppercase tracking-wide text-link">Exercises</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">Read the evidence</h1>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            Five short questions on made-up sample data, and a way to look at a real connection
            yourself. Answers are optional, stay in your browser, and are never scored.
          </p>
        </header>

        <nav aria-label="On this page" className="mt-6 border-y border-border py-4 lg:sticky lg:top-20 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-2 lg:self-start lg:border-y-0 lg:border-l lg:py-0 lg:pl-5">
          <h2 className="text-sm font-semibold">On this page</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
            {SECTIONS.map(({ id, label }) => (
              <li key={id}>
                <a className="text-link underline underline-offset-2" href={`#${id}`}>
                  {label}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="mt-10 min-w-0 space-y-14">
          {/* -------------------------------------------------------------- */}
          {/* 1. Negotiation exercise */}
          {/* -------------------------------------------------------------- */}
          <section
            id="exercise-negotiation"
            aria-labelledby="exercise-negotiation-heading"
            className="scroll-mt-20 border-t-2 border-foreground/80 pt-5"
          >
            <h2 id="exercise-negotiation-heading" className="text-xl font-semibold tracking-tight">
              Read a connection
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Two computers agree on their protection at the start of every connection. The record of
              that agreement is the evidence. Read the fictional sample below, then answer.
            </p>

            <ArtifactBlock label="Sample negotiation lines (fictional)" text={NEGOTIATION_ARTIFACT} />

            <ExerciseQuestion
              checkId="act-neg-keyagree"
              prompt="Which lines show how the two sides agreed on a key?"
              options={[
                { id: "version", text: "TLS 1.3, the protocol version." },
                { id: "cipher", text: "TLS_AES_256_GCM_SHA384, the cipher." },
                {
                  id: "keyshare",
                  text: "X25519MLKEM768 (TLS) and mlkem768x25519-sha256 (SSH).",
                },
              ]}
              correctId="keyshare"
              correctNote={
                <>
                  Both are hybrids: a classical method (X25519) combined with ML-KEM, the standardized
                  post-quantum one
                  <ClaimRef id="fips-203-final" label=" (FIPS 203)" />.
                </>
              }
              wrongNote={
                <>
                  TLS 1.3 is a protocol version, and the cipher encrypts the traffic once both sides
                  have a key. Neither says how that key was agreed. Look for the key agreement group in
                  TLS and the kex algorithm in SSH.
                </>
              }
              actionText="Record the negotiated key agreement identifier for one real connection hop you are authorized to observe."
            />

            <ExerciseQuestion
              checkId="act-neg-auth"
              prompt="Which lines show the server proving who it is on this connection?"
              options={[
                { id: "keyshare", text: "The key agreement lines, because both sides contributed to them." },
                {
                  id: "ca-signature",
                  text: "sha256WithRSAEncryption (TLS), because a certificate authority signed the certificate.",
                },
                {
                  id: "signature",
                  text: "rsa_pss_rsae_sha256, the handshake signature (TLS), and the ssh-ed25519 host key (SSH).",
                },
              ]}
              correctId="signature"
              correctNote={
                <>
                  The server signs this particular conversation with its own private key, and only the
                  holder of that key can do it. The CA's signature has a different job: it was made
                  earlier, by someone else, and says the certificate is genuine. Both signatures here
                  are classical, even though the key agreement is a hybrid. The two migrate
                  separately.
                </>
              }
              wrongNote={
                <>
                  A certificate is public, so anyone can send a copy of one. Its CA signature shows the
                  certificate is genuine, not that the sender owns it. Key agreement produces a shared
                  secret, not an identity. The proof is the signature the server makes over this
                  conversation with its own private key.
                </>
              }
              actionText="Record which signature authenticates the server on the same connection, and whether it is classical or post-quantum."
            />

            <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
              A browser may talk to a delivery network (CDN), which then opens a second connection to
              the real server. Each leg, or hop, negotiates on its own. Evidence from one says nothing
              about the other, so record each separately.
            </p>
          </section>

          {/* -------------------------------------------------------------- */}
          {/* 2. The visitor's own tools */}
          {/* -------------------------------------------------------------- */}
          <section
            id="check-your-own"
            aria-labelledby="check-your-own-heading"
            className="scroll-mt-20 border-t-2 border-foreground/80 pt-5"
          >
            <h2 id="check-your-own-heading" className="text-xl font-semibold tracking-tight">
              Check a real connection
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              You run these on your own computer, against systems you are allowed to test. Replace the
              example address with yours. We ran the two commands with OpenSSL 4.1 and OpenSSH 10.5 in
              January 2027. Other versions may word the output differently.
            </p>

            <h3 className="mt-5 font-semibold">In a browser</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              In Chrome, open the site, then Developer Tools, then the security panel. The connection
              section names the key agreement. <Code>X25519MLKEM768</Code> is a hybrid.{" "}
              <Code>X25519</Code> alone is classical.
            </p>

            <h3 className="mt-5 font-semibold">With OpenSSL</h3>
            <ArtifactBlock
              label="Command"
              text="openssl s_client -brief -connect www.example.com:443 </dev/null"
            />
            <ArtifactBlock
              label="Lines to look for"
              text={`Signature type: ecdsa_secp256r1_sha256
Negotiated TLS1.3 group: X25519MLKEM768`}
            />
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              The first line is the server's handshake signature, here classical. The second is the key
              agreement, here a hybrid. OpenSSL offers this hybrid by default from version 3.5
              <ClaimRef id="openssl-3-5-mlkem" label=" (OpenSSL 3.5)" />, so an older copy can report a
              classical result from a server that supports the hybrid.
            </p>

            <h3 className="mt-5 font-semibold">With SSH</h3>
            <ArtifactBlock label="Command" text={'ssh -v you@server.example.com exit 2>&1 | grep "kex: algorithm\\|kex: host key"'} />
            <ArtifactBlock
              label="Lines to look for"
              text={`debug1: kex: algorithm: mlkem768x25519-sha256
debug1: kex: host key algorithm: ssh-ed25519`}
            />
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Names containing <Code>mlkem768</Code> or <Code>sntrup761</Code> are hybrids
              <ClaimRef id="openssh-hybrid-kex" label=" (OpenSSH)" />. The second line is the server's
              identity key, a separate signature.
            </p>

            <p className="mt-5 border-l-4 border-border pl-4 text-sm leading-relaxed">
              The result describes one client, one server, and one moment. A different browser or an
              older app may agree on something else with the same server. If the line is missing, the
              answer is unknown.
            </p>
          </section>

          {/* -------------------------------------------------------------- */}
          {/* 3. AWS capability versus use */}
          {/* -------------------------------------------------------------- */}
          <section
            id="exercise-aws"
            aria-labelledby="exercise-aws-heading"
            className="scroll-mt-20 border-t-2 border-foreground/80 pt-5"
          >
            <h2 id="exercise-aws-heading" className="text-xl font-semibold tracking-tight">
              Separate a capability from its use
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              One service, two post-quantum features, two different jobs.
            </p>

            <dl className="mt-4 divide-y divide-border border-y border-border text-sm leading-relaxed">
              <div className="py-3">
                <dt className="font-semibold">
                  AWS KMS, post-quantum TLS ({CRYPTO_PURPOSE_LABELS["key-establishment"].toLowerCase()})
                </dt>
                <dd className="mt-1 text-muted-foreground">
                  Protects calls made to KMS itself. Some log entries name the method in{" "}
                  <Code>tlsDetails.keyExchange</Code>. If that field is missing, the method is unknown,
                  never assumed classical
                  <ClaimRef id="aws-kms-pq-tls-telemetry" label=" (AWS KMS PQ TLS)" />.
                </dd>
              </div>
              <div className="py-3">
                <dt className="font-semibold">
                  AWS KMS, ML-DSA keys ({CRYPTO_PURPOSE_LABELS.signature.toLowerCase()})
                </dt>
                <dd className="mt-1 text-muted-foreground">
                  Signs and verifies data with a post-quantum key. It does not change how any
                  connection agrees on a key
                  <ClaimRef id="aws-kms-mldsa-signing" label=" (KMS ML-DSA key specs)" />.
                </dd>
              </div>
            </dl>

            <p className="mt-4 text-sm leading-relaxed">
              Evidence comes in three strengths. A vendor page <strong>documents</strong> a feature.
              Your settings show it is <strong>configured</strong>. Only looking at a real connection
              or signature shows it was <strong>observed</strong> in use.
            </p>

            <ExerciseQuestion
              checkId="act-aws-purpose"
              prompt="A team starts signing with an ML-DSA key in KMS. What does that tell them about how their application's connections agree on a key?"
              options={[
                {
                  id: "traffic-pq",
                  text: "Those connections now use post-quantum key agreement.",
                },
                {
                  id: "nothing",
                  text: "Nothing. Signing and key agreement are different jobs.",
                },
                {
                  id: "recorded-safe",
                  text: "Their recorded traffic can no longer be attacked later.",
                },
              ]}
              correctId="nothing"
              correctNote={
                <>
                  ML-DSA is a signature scheme
                  <ClaimRef id="fips-204-final" label=" (FIPS 204)" />. To learn how a connection
                  agreed on a key, look at that connection.
                </>
              }
              wrongNote={
                <>
                  Signing proves who made something. Key agreement keeps a conversation secret. Turning
                  on one does not turn on the other, and neither changes traffic that was already
                  recorded.
                </>
              }
              actionText="Record each capability you plan to rely on at its evidence level: documented, configured, or observed."
            />

          </section>

          {/* -------------------------------------------------------------- */}
          {/* 4. Migration timing exercise */}
          {/* -------------------------------------------------------------- */}
          <section
            id="exercise-migration"
            aria-labelledby="exercise-migration-heading"
            className="scroll-mt-20 border-t-2 border-foreground/80 pt-5"
          >
            <h2 id="exercise-migration-heading" className="text-xl font-semibold tracking-tight">
              Count what is exposed
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              This is the lesson's example. One item is sent every six months from Year 0, and someone
              records them all. The switch to hybrid protection finishes in Year 2. Every item must
              stay secret for 10 years. Assume an attack on classical protection arrives in Year 5.
            </p>

            <ExerciseQuestion
              checkId="act-migration-count"
              prompt="How many recorded items are exposed?"
              options={migrationOptions}
              correctId={migrationCorrectId}
              correctNote={migrationCorrectNote}
              wrongNote={migrationWrongNote}
              actionText="Record the confidentiality lifetime and its basis for the flow you plan to migrate. What is exposed depends on it."
            />

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Link
                to="/understand"
                className="rounded-md border border-border bg-white px-4 py-2 text-sm font-medium hover:bg-secondary"
              >
                Open the lesson
              </Link>
            </div>

          </section>

          {/* -------------------------------------------------------------- */}
          {/* 5. Private-PKI exercise */}
          {/* -------------------------------------------------------------- */}
          <section
            id="exercise-pki"
            aria-labelledby="exercise-pki-heading"
            className="scroll-mt-20 border-t-2 border-foreground/80 pt-5"
          >
            <h2 id="exercise-pki-heading" className="text-xl font-semibold tracking-tight">
              Test a certificate with its verifier
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              A private certificate authority issues a certificate that carries a post-quantum ML-DSA
              key
              <ClaimRef id="fips-204-final" label=" (FIPS 204)" />. Issuing it works. Then one older
              client refuses it.
            </p>

            <ArtifactBlock label="Synthetic scenario" text={PKI_SCENARIO} />

            <ExerciseQuestion
              checkId="act-pki-acceptance"
              prompt="Issuing the certificate succeeded. Does that prove every client will accept it?"
              options={[
                {
                  id: "yes",
                  text: "Yes. Issuance succeeded, so the path validates everywhere.",
                },
                {
                  id: "no",
                  text: "No. Acceptance is decided by each relying party when it parses and validates the path.",
                },
                {
                  id: "depends",
                  text: "It depends entirely on the subject key algorithm.",
                },
              ]}
              correctId="no"
              correctNote={
                <>
                  The CA builds and signs the certificate; each relying party then parses it, builds
                  a path to a trust anchor, checks constraints and status, and applies its own policy
                  and algorithm support. RFC 5280 defines those path rules
                  <ClaimRef id="rfc5280-path-validation" label=" (RFC 5280)" />, and the rejecting
                  client shows they can disagree with a successful issuance.
                </>
              }
              wrongNote={
                <>
                  Issuance and acceptance are different events. The CA builds and signs the
                  certificate; each relying party separately parses it, builds the path, checks
                  constraints and status, and applies its own policy and algorithm support. The
                  rejecting client is direct evidence that acceptance is not guaranteed by issuance.
                </>
              }
              actionText="Run a path validation test on the client that rejected the certificate and record where it fails."
            />

            <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
              The useful next step is small: run path validation on the client that refused, and
              record where it fails. Changing the key and the trust store together would hide which one
              was the cause. The certificate's post-quantum key also says nothing about how the
              connection agreed on its traffic key.
            </p>
          </section>

          {/* -------------------------------------------------------------- */}
          {/* Exit */}
          {/* -------------------------------------------------------------- */}
          <section aria-labelledby="act-exit-heading" className="scroll-mt-20 border-t-2 border-foreground/80 pt-5">
            <h2 id="act-exit-heading" className="text-lg font-semibold">
              Take this to the worksheet
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              The actions you added are waiting there. So are{" "}
              <Link id="vendor-questions" to="/assess#vendor-questions" className="text-link underline underline-offset-2">
                ten questions to send a vendor
              </Link>{" "}
              and{" "}
              <Link id="decision-framework" to="/assess#decision-framework" className="text-link underline underline-offset-2">
                eight steps for planning a rollout
              </Link>
              .
            </p>
            <Link
              to="/assess"
              className="mt-4 inline-block rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Record this in the worksheet
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
