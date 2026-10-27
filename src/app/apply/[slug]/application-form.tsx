"use client";

import { useEffect, useMemo, useState, type FormEvent, type KeyboardEvent, type MouseEvent } from "react";
import { FIELDS, SECTIONS, collectFormValues, validateAnswers, visibleKeys } from "@/lib/form-schema";
import type { FieldDef, SectionDef } from "@/lib/form-types";
import { HONEYPOT_FIELD } from "@/lib/honeypot";
import { navigateTo } from "@/lib/navigate";
import { FieldInput } from "./field-input";

type Errors = Readonly<Record<string, string>>;
type Values = Readonly<Record<string, string>>;
type SubmitState = { readonly errors?: Errors; readonly formError?: string };

const NO_VALUES: Values = {};
const NO_ERRORS: Errors = {};
const NO_STATE: SubmitState = {};

const MESSAGES = {
  network:
    "We could not reach the server, so your application was not sent. Your answers are still on this page. Check your connection and try again.",
  unexpected: "Something went wrong sending your application. Your answers are still on this page. Please try again.",
} as const;

type Reply =
  | { readonly kind: "stored"; readonly redirectTo: string }
  | { readonly kind: "invalid"; readonly errors: Errors }
  | { readonly kind: "failed"; readonly message: string };

function onlyText(value: object): Errors {
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
}

// Makes sense of whatever came back, including a proxy's error page, without ever throwing.
function readReply(reply: unknown): Reply {
  if (typeof reply === "object" && reply !== null) {
    const body = reply as Record<string, unknown>;
    // Only ever follow a path on this site.
    if (body.kind === "stored" && typeof body.redirectTo === "string" && body.redirectTo.startsWith("/apply/")) {
      return { kind: "stored", redirectTo: body.redirectTo };
    }
    if (body.kind === "invalid" && typeof body.errors === "object" && body.errors !== null) {
      return { kind: "invalid", errors: onlyText(body.errors) };
    }
    if (body.kind !== "stored" && typeof body.message === "string") return { kind: "failed", message: body.message };
  }
  return { kind: "failed", message: MESSAGES.unexpected };
}

type Group = { readonly name: string | undefined; readonly fields: readonly FieldDef[] };

function groupFields(fields: readonly FieldDef[]): Group[] {
  const groups: { name: string | undefined; fields: FieldDef[] }[] = [];
  for (const field of fields) {
    const last = groups[groups.length - 1];
    if (last && last.name === field.group) last.fields.push(field);
    else groups.push({ name: field.group, fields: [field] });
  }
  return groups;
}

const GROUPS_BY_SECTION = new Map(SECTIONS.map((section) => [section.id, groupFields(section.fields)]));

function Intro({ lines }: { lines: readonly string[] }) {
  return (
    <>
      {lines.map((line) =>
        line.startsWith("# ") ? (
          <h3 key={line}>{line.slice(2)}</h3>
        ) : (
          <p key={line} className="muted">
            {line}
          </p>
        ),
      )}
    </>
  );
}

function SectionView({
  section,
  hidden,
  visible,
  errors,
}: {
  section: SectionDef;
  hidden: boolean;
  visible: ReadonlySet<string>;
  errors: Errors;
}) {
  return (
    <section hidden={hidden} className="stack" aria-label={section.title}>
      <h2>{section.title}</h2>
      {section.intro ? <Intro lines={section.intro} /> : null}
      {(GROUPS_BY_SECTION.get(section.id) ?? []).map((group, index) => (
        <div key={`${group.name ?? "group"}-${index}`} className="card stack" hidden={!group.fields.some((f) => visible.has(f.key))}>
          {group.name ? <h3>{group.name}</h3> : null}
          {group.fields.map((field) => (
            <FieldInput key={field.key} field={field} initial="" error={errors[field.key]} hidden={!visible.has(field.key)} />
          ))}
        </div>
      ))}
    </section>
  );
}

function nearestStepId(steps: readonly SectionDef[], wanted: string): string {
  if (steps.some((step) => step.id === wanted)) return wanted;
  const order = (id: string) => SECTIONS.findIndex((s) => s.id === id);
  return (steps.find((step) => order(step.id) > order(wanted)) ?? steps[steps.length - 1]).id;
}

export function ApplicationForm({ slug }: { slug: string }) {
  const [state, setState] = useState<SubmitState>(NO_STATE);
  const [pending, setPending] = useState(false);
  const [values, setValues] = useState<Values>(NO_VALUES);
  const [errors, setErrors] = useState<Errors>(NO_ERRORS);
  const [sectionId, setSectionId] = useState(SECTIONS[0].id);
  const [seenState, setSeenState] = useState(state);

  // When the server finds problems, show them and jump to the first step that needs attention.
  if (state !== seenState) {
    setSeenState(state);
    if (state.errors) {
      setErrors(state.errors);
      const first = FIELDS.find((field) => state.errors?.[field.key]);
      if (first) setSectionId(first.section);
    }
  }

  const visible = useMemo(() => visibleKeys(values), [values]);
  const steps = useMemo(() => SECTIONS.filter((s) => s.fields.some((f) => visible.has(f.key))), [visible]);
  const currentId = nearestStepId(steps, sectionId);
  const index = steps.findIndex((s) => s.id === currentId);
  const current = steps[index];
  const isLast = index === steps.length - 1;
  const errorSteps = steps.filter((s) => s.fields.some((f) => errors[f.key]));

  useEffect(() => {
    if (!state.errors && !state.formError) return;
    requestAnimationFrame(() => document.querySelector('[aria-invalid="true"]')?.scrollIntoView({ block: "center" }));
  }, [state]);

  const stepNumber = SECTIONS.findIndex((section) => section.id === current.id) + 1;
  const skipped = stepNumber - (index + 1);

  const goTo = (id: string) => {
    setSectionId(id);
    window.scrollTo({ top: 0 });
  };

  const onChange = (event: FormEvent<HTMLFormElement>) => {
    setValues(collectFormValues(new FormData(event.currentTarget)));
    const name = (event.target as Element).getAttribute("name");
    if (name && errors[name]) {
      setErrors(Object.fromEntries(Object.entries(errors).filter(([key]) => key !== name)));
    }
  };

  const advance = () => {
    const result = validateAnswers(values, [current.id]);
    if (!result.ok) {
      setErrors({ ...errors, ...result.errors });
      requestAnimationFrame(() => document.querySelector('[aria-invalid="true"]')?.scrollIntoView({ block: "center" }));
      return;
    }
    const following = steps[index + 1];
    if (following) goTo(following.id);
  };

  // Enter in a text field submits a form. Hold that off until the last step, and move ahead instead.
  const onKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key !== "Enter" || event.nativeEvent.isComposing || isLast) return;
    const target = event.target;
    if (target instanceof HTMLTextAreaElement || target instanceof HTMLButtonElement) return;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;
    event.preventDefault();
    if (target instanceof HTMLInputElement && (target.type === "checkbox" || target.type === "radio")) return;
    advance();
  };

  // The answers go to a plain endpoint whose address never changes. A server action cannot be used here: its identity
  // changes with every deployment, so a form opened before a deploy would crash on submit and the answers would be lost.
  // If sending fails for any reason the page stays exactly as it is, answers and all, so the person can try again.
  const send = async (form: HTMLFormElement) => {
    setPending(true);
    try {
      const response = await fetch(`/api/apply/${encodeURIComponent(slug)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ values: collectFormValues(new FormData(form)) }),
      });
      const reply = readReply(await response.json().catch(() => undefined));
      if (reply.kind === "stored") {
        navigateTo(reply.redirectTo);
        return;
      }
      setState(reply.kind === "invalid" ? { errors: reply.errors } : { formError: reply.message });
    } catch {
      setState({ formError: MESSAGES.network });
    }
    setPending(false);
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isLast || pending) return;
    void send(event.currentTarget);
  };

  const onNextClick = (event: MouseEvent<HTMLButtonElement>) => {
    // Cancel the click's default action before React swaps this control for Submit.
    event.preventDefault();
    advance();
  };

  return (
    <form onChange={onChange} onKeyDown={onKeyDown} onSubmit={onSubmit} noValidate className="stack">
      <div className="progress">
        <p>
          <strong>
            Step {stepNumber} of {SECTIONS.length}
          </strong>
          <span className="muted"> &middot; {current.title}</span>
          {skipped > 0 ? (
            <span className="muted">
              {" "}
              &middot; {skipped} earlier {skipped === 1 ? "section was" : "sections were"} skipped
            </span>
          ) : null}
        </p>
        <progress value={stepNumber} max={SECTIONS.length} aria-label="Progress through the application" />
      </div>

      {SECTIONS.map((section) => (
        <SectionView key={section.id} section={section} hidden={section.id !== current.id} visible={visible} errors={errors} />
      ))}

      <div className="trap" aria-hidden="true" inert>
        <label>
          Leave this empty
          <input
            name={HONEYPOT_FIELD}
            tabIndex={-1}
            autoComplete="off"
            data-lpignore="true"
            data-1p-ignore="true"
            data-form-type="other"
          />
        </label>
      </div>

      {state.formError ? (
        <p role="alert" className="error">
          {state.formError}
        </p>
      ) : null}

      {errorSteps.length > 0 ? (
        <div role="alert" className="card stack">
          <p className="error">
            {Object.keys(errors).length} {Object.keys(errors).length === 1 ? "answer needs" : "answers need"} attention.
          </p>
          <div className="bar">
            {errorSteps.map((step) => (
              <button key={step.id} type="button" className="button secondary" onClick={() => goTo(step.id)}>
                {step.title}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="bar">
        {index > 0 ? (
          <button type="button" className="button secondary" onClick={() => goTo(steps[index - 1].id)}>
            Back
          </button>
        ) : (
          <span />
        )}
        {/* Next and Submit have to be different DOM nodes. Reusing one button and flipping it to
            type="submit" during the click makes the browser submit before the last step is shown. */}
        {isLast ? (
          <button key="submit-application" type="submit" className="button" disabled={pending}>
            {pending ? "Sending..." : "Submit application"}
          </button>
        ) : (
          <button key="next-step" type="button" className="button" onClick={onNextClick}>
            Next
          </button>
        )}
      </div>
    </form>
  );
}
