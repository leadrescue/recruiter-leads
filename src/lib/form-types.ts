export type FieldType =
  | "text"
  | "textarea"
  | "date"
  | "select"
  | "radio"
  | "yesno"
  | "email"
  | "tel"
  | "number"
  | "multi"
  | "ack";

// A field is shown only while its condition holds. Conditions may only point at fields that come earlier in the form.
export type Condition =
  | { readonly key: string; readonly equals: string }
  | { readonly filled: string }
  | { readonly anyYes: readonly string[] };

export type FieldDef = {
  readonly key: string;
  readonly label: string;
  readonly type: FieldType;
  readonly required: boolean;
  readonly section: string;
  readonly group?: string;
  readonly help?: string;
  readonly options?: readonly string[];
  readonly showIf?: Condition;
  readonly datePast?: boolean;
};

export type SectionDef = {
  readonly id: string;
  readonly title: string;
  // Lines starting with "# " are rendered as small headings.
  readonly intro?: readonly string[];
  readonly fields: readonly FieldDef[];
};
