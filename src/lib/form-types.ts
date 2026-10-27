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

// A group of questions that can be filled in several times (residence 1 to 4, and so on). Slots are numbered from 1.
export type RepeatSet = {
  readonly id: string;
  // What one entry is called, for the "Add another ..." button.
  readonly noun: string;
  // Entries that are always shown and cannot be removed.
  readonly min: number;
  readonly max: number;
};

export type SlotRef = { readonly set: string; readonly index: number };

export type FieldDef = {
  readonly key: string;
  readonly label: string;
  readonly type: FieldType;
  readonly required: boolean;
  readonly section: string;
  readonly group?: string;
  // Set when the field belongs to one entry of a repeated group.
  readonly slot?: SlotRef;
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
