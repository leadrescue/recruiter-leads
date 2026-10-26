"use client";

import { useActionState, useEffect, useMemo, useState, type FormEvent, type KeyboardEvent, type MouseEvent } from "react";
import { FIELDS, SECTIONS, collectFormValues, validateAnswers, visibleKeys } from "@/lib/form-schema";
import type { FieldDef, SectionDef } from "@/lib/form-types";
import { HONEYPOT_FIELD } from "@/lib/honeypot";
import { submitApplication, type ApplyState } from "./actions";
import { FieldInput } from "./field-input";

type Errors = Readonly<Record<string, string>>;
type Values = Readonly<Record<string, string>>;

const NO_VALUES: Values = {};
const NO_ERRORS: Errors = {};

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
  initial,
  errors,
}: {
  section: SectionDef;
  hidden: boolean;
  visible: ReadonlySet<string>;
  initial: Values;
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
            <FieldInput
              key={field.key}
              field={field}
              initial={initial[field.key] ?? ""}
              error={errors[field.key]}
              hidden={!visible.has(field.key)}
            />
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
  const [state, action, pending] = useActionState(submitApplication.bind(null, slug), {} as ApplyState);
  const [values, setValues] = useState<Values>(NO_VALUES);
  const [errors, setErrors] = useState<Errors>(NO_ERRORS);
  const [sectionId, setSectionId] = useState(SECTIONS[0].id);
  const [seenState, setSeenState] = useState(state);

  // When the server answers, take its echo of the form and jump to the first step that needs attention.
  if (state !== seenState) {
    setSeenState(state);
    if (state.values) setValues(state.values);
    if (state.errors) {
      setErrors(state.errors);
      const first = FIELDS.find((field) => state.errors?.[field.key]);
      if (first) setSectionId(first.section);
    }
  }

  const initial = state.values ?? NO_VALUES;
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

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (!isLast) event.preventDefault();
  };

  const onNextClick = (event: MouseEvent<HTMLButtonElement>) => {
    // Cancel the click's default action before React swaps this control for Submit.
    event.preventDefault();
    advance();
  };

  return (
    <form action={action} onChange={onChange} onKeyDown={onKeyDown} onSubmit={onSubmit} noValidate className="stack">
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
        <SectionView
          key={section.id}
          section={section}
          hidden={section.id !== current.id}
          visible={visible}
          initial={initial}
          errors={errors}
        />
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
