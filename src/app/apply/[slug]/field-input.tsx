"use client";

import { memo, type ReactNode } from "react";
import type { FieldDef } from "@/lib/form-types";

type Props = {
  readonly field: FieldDef;
  readonly initial: string;
  readonly error?: string;
  readonly hidden: boolean;
};

const YES_NO: readonly (readonly [string, string])[] = [
  ["Y", "Yes"],
  ["N", "No"],
];

function Choices({ field, initial }: { field: FieldDef; initial: string }) {
  const pairs: readonly (readonly [string, string])[] =
    field.type === "yesno" ? YES_NO : (field.options ?? []).map((option) => [option, option] as const);
  const selected = field.type === "multi" ? initial.split(",") : [initial];
  const inputType = field.type === "multi" ? "checkbox" : "radio";
  return (
    <div className="choices">
      {pairs.map(([value, text]) => (
        <label key={value} className="choice">
          <input type={inputType} name={field.key} value={value} defaultChecked={selected.includes(value)} />
          <span>{text}</span>
        </label>
      ))}
    </div>
  );
}

function FieldInputBase({ field, initial, error, hidden }: Props) {
  const errorId = `${field.key}-error`;
  const helpId = `${field.key}-help`;
  const common = {
    id: field.key,
    name: field.key,
    defaultValue: initial,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? errorId : field.help ? helpId : undefined,
  } as const;

  const notes = (
    <>
      {field.help ? (
        <small id={helpId} className="muted">
          {field.help}
        </small>
      ) : null}
      {error ? (
        <small id={errorId} role="alert" className="error">
          {error}
        </small>
      ) : null}
    </>
  );

  if (field.type === "ack") {
    return (
      <div className="field" hidden={hidden}>
        <label className="choice">
          <input type="checkbox" name={field.key} value="Y" defaultChecked={initial === "Y"} aria-invalid={error ? true : undefined} />
          <span>{field.label}</span>
        </label>
        {notes}
      </div>
    );
  }

  if (field.type === "yesno" || field.type === "radio" || field.type === "multi") {
    return (
      <fieldset className={`field choice-field${field.type === "yesno" ? " yesno" : ""}`} hidden={hidden}>
        <legend>
          {field.label}
          {field.required && field.type !== "yesno" ? <span aria-hidden="true"> *</span> : null}
        </legend>
        <Choices field={field} initial={initial} />
        {notes}
      </fieldset>
    );
  }

  let control: ReactNode;
  switch (field.type) {
    case "textarea":
      control = <textarea {...common} rows={3} maxLength={2000} />;
      break;
    case "select":
      // React does not re-apply a dropdown's default value after it has mounted, so after the server answers (and the form
      // resets) it would come back blank. Keying it on the value rebuilds it with the restored default.
      control = (
        <select key={initial} {...common}>
          <option value="">Choose</option>
          {field.options?.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      );
      break;
    case "number":
      control = <input {...common} type="number" inputMode="numeric" min={0} max={999} />;
      break;
    case "date":
      control = <input {...common} type="date" />;
      break;
    default:
      control = <input {...common} type={field.type} maxLength={200} autoComplete="off" />;
  }

  return (
    <div className="field" hidden={hidden}>
      <label htmlFor={field.key}>
        {field.label}
        {field.required ? <span aria-hidden="true"> *</span> : null}
      </label>
      {control}
      {notes}
    </div>
  );
}

export const FieldInput = memo(FieldInputBase);
