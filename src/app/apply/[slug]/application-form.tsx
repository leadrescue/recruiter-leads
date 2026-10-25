"use client";

import { useActionState } from "react";
import { FIELDS, type FieldDef } from "@/lib/form-schema";
import { submitApplication, type ApplyState } from "./actions";

const SECTIONS = [...new Set(FIELDS.map((f) => f.section))];

function Field({ field, state }: { field: FieldDef; state: ApplyState }) {
  const error = state.errors?.[field.key];
  const value = state.values?.[field.key] ?? "";
  const common = {
    id: field.key,
    name: field.key,
    required: field.required,
    defaultValue: value,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${field.key}-error` : undefined,
  } as const;

  return (
    <div className="field">
      <label htmlFor={field.key}>
        {field.label}
        {field.required ? <span aria-hidden="true"> *</span> : null}
      </label>
      {field.type === "select" ? (
        <select {...common}>
          <option value="">Choose</option>
          {field.options?.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : (
        <input
          {...common}
          type={field.type}
          maxLength={200}
          autoComplete={field.type === "email" ? "email" : field.type === "tel" ? "tel" : "off"}
        />
      )}
      {field.help ? <small className="muted">{field.help}</small> : null}
      {error ? (
        <small id={`${field.key}-error`} className="error">
          {error}
        </small>
      ) : null}
    </div>
  );
}

export function ApplicationForm({ slug }: { slug: string }) {
  const [state, action, pending] = useActionState(submitApplication.bind(null, slug), {} as ApplyState);
  return (
    <form action={action} className="stack" noValidate>
      {SECTIONS.map((section) => (
        <fieldset key={section} className="card stack">
          <legend>{section}</legend>
          {FIELDS.filter((f) => f.section === section).map((field) => (
            <Field key={field.key} field={field} state={state} />
          ))}
        </fieldset>
      ))}
      <div className="trap" aria-hidden="true">
        <label>
          Leave this empty
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {state.formError ? (
        <p role="alert" className="error">
          {state.formError}
        </p>
      ) : null}
      <button type="submit" className="button" disabled={pending}>
        {pending ? "Sending..." : "Submit application"}
      </button>
    </form>
  );
}
