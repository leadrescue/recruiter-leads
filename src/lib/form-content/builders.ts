import type { Condition, FieldDef, FieldType } from "@/lib/form-types";

export type Opts = {
  readonly required?: boolean;
  readonly group?: string;
  readonly help?: string;
  readonly showIf?: Condition;
  readonly datePast?: boolean;
};

export type YesNoItem =
  | string
  | {
      readonly q: string;
      readonly help?: string;
      readonly showIf?: Condition;
      readonly detail?: string;
    };

export type YesNoListOpts = {
  readonly group?: string;
  readonly showIf?: Condition;
  // Adds one optional "explain your Yes answers" box that appears when any answer in the list is Yes.
  readonly notes?: boolean;
};

const NOTES_LABEL = 'Explain any "Yes" answers above';

export function sectionBuilder(section: string) {
  const counters = new Map<string, number>();

  const nextNumber = (name: string): number => {
    const next = (counters.get(name) ?? 0) + 1;
    counters.set(name, next);
    return next;
  };

  const make = (
    type: FieldType,
    key: string,
    label: string,
    o: Opts = {},
    options?: readonly string[],
  ): FieldDef => ({
    key,
    label,
    type,
    section,
    required: o.required ?? false,
    ...(o.group ? { group: o.group } : {}),
    ...(o.help ? { help: o.help } : {}),
    ...(o.showIf ? { showIf: o.showIf } : {}),
    ...(o.datePast ? { datePast: true } : {}),
    ...(options ? { options } : {}),
  });

  // Keys are permanent: they are stored with every submission. Append new questions at the end of a list; never reorder.
  const ynList = (prefix: string, items: readonly YesNoItem[], o: YesNoListOpts = {}): FieldDef[] => {
    const fields: FieldDef[] = [];
    const keys: string[] = [];
    for (const item of items) {
      const spec: Exclude<YesNoItem, string> = typeof item === "string" ? { q: item } : item;
      const key = `${prefix}${String(nextNumber(prefix)).padStart(3, "0")}`;
      keys.push(key);
      fields.push(
        make("yesno", key, spec.q, { required: true, group: o.group, help: spec.help, showIf: spec.showIf ?? o.showIf }),
      );
      if (spec.detail) {
        fields.push(make("textarea", `${key}d`, spec.detail, { group: o.group, showIf: { key, equals: "Y" } }));
      }
    }
    if (o.notes) {
      fields.push(
        make("textarea", `${prefix}N${nextNumber(`${prefix}#notes`)}`, NOTES_LABEL, {
          group: o.group,
          showIf: { anyYes: keys },
        }),
      );
    }
    return fields;
  };

  return {
    text: (key: string, label: string, o?: Opts) => make("text", key, label, o),
    area: (key: string, label: string, o?: Opts) => make("textarea", key, label, o),
    date: (key: string, label: string, o?: Opts) => make("date", key, label, o),
    email: (key: string, label: string, o?: Opts) => make("email", key, label, o),
    tel: (key: string, label: string, o?: Opts) => make("tel", key, label, o),
    num: (key: string, label: string, o?: Opts) => make("number", key, label, o),
    select: (key: string, label: string, options: readonly string[], o?: Opts) => make("select", key, label, o, options),
    radio: (key: string, label: string, options: readonly string[], o?: Opts) => make("radio", key, label, o, options),
    multi: (key: string, label: string, options: readonly string[], o?: Opts) => make("multi", key, label, o, options),
    ack: (key: string, label: string, o?: Opts) => make("ack", key, label, { required: true, ...o }),
    yn: (key: string, label: string, o?: Opts) => make("yesno", key, label, { required: true, ...o }),
    ynList,
  };
}

export type SectionBuilder = ReturnType<typeof sectionBuilder>;
