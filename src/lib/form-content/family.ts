import type { Condition, SectionDef } from "@/lib/form-types";
import { sectionBuilder } from "./builders";
import { slots } from "./repeats";
import { US_STATES } from "./shared";

const fam = sectionBuilder("family");
const sp = sectionBuilder("spouse");
const ref = sectionBuilder("references");
const docs = sectionBuilder("documents");

const RELATIVES = [
  "Sister",
  "Brother",
  "Son",
  "Daughter",
  "Step brother",
  "Step sister",
  "Mother-in-law",
  "Father-in-law",
  "Step-mother",
  "Step-father",
] as const;

const person = (prefix: string, group: string, withRelationship = false) => [
  ...(withRelationship ? [fam.select(`${prefix}_rel`, "Relationship", RELATIVES, { group })] : []),
  fam.text(`${prefix}_last`, "Last name", { group }),
  fam.text(`${prefix}_first`, "First name", { group }),
  fam.text(`${prefix}_middle`, "Middle name(s)", { group }),
  fam.date(`${prefix}_dob`, "Date of birth", { group, datePast: true }),
  fam.text(`${prefix}_address`, "Address (street, city, state, zip)", { group }),
  fam.tel(`${prefix}_phone`, "Phone number", { group }),
  fam.text(`${prefix}_pobCity`, "Place of birth: city", { group }),
  fam.text(`${prefix}_pobState`, "Place of birth: state or country", { group }),
];

const previousName = (i: number) => {
  const g = `Previous names for family ${i}`;
  return [
    fam.text(`prevName${i}_relation`, "Relation", { group: g }),
    fam.text(`prevName${i}_name`, "Maiden / previous name", { group: g }),
    fam.text(`prevName${i}_dates`, "Dates", { group: g }),
  ];
};

export const family: SectionDef = {
  id: "family",
  title: "Family",
  intro: [
    "Give all information requested for each relative listed, whether living or dead. If you have more relatives to list, tell your recruiter.",
  ],
  fields: [
    fam.text("motherMaiden", "Mother's maiden name", { group: "Mother" }),
    fam.date("motherMarriageDate", "Date of marriage / name change", { group: "Mother" }),
    ...person("mother", "Mother"),
    ...person("father", "Father"),
    ...slots("relative", (i) => person(`relative${i}`, `Other relative ${i}`, true)),
    fam.area(
      "famForeignDocs",
      "If any relative was born outside the U.S., list the type of document that supports their citizenship, residence or naturalization (for example U.S. passport, naturalization certificate, visa, Born Abroad certificate)",
      { group: "Relatives born outside the U.S.", help: "Describe the document type only. Do not enter document numbers." },
    ),
    ...slots("prevName", previousName),
  ],
};

const married: Condition = { key: "maritalStatus", equals: "Married" };
const hadSpouse: Condition = { anyYes: ["life001", "life002", "life004", "life005"] };

const otherSpouseName = (prefix: string, group: string, label: string, showIf: Condition) => [
  sp.text(`${prefix}_last`, `${label}: last name`, { group, showIf }),
  sp.text(`${prefix}_first`, `${label}: first name`, { group, showIf }),
  sp.text(`${prefix}_middle`, `${label}: middle name`, { group, showIf }),
  sp.date(`${prefix}_from`, `${label}: from`, { group, showIf }),
  sp.date(`${prefix}_to`, `${label}: to`, { group, showIf }),
];

export const spouse: SectionDef = {
  id: "spouse",
  title: "Spouse",
  intro: [
    "Complete the current spouse questions only if you are married. The former spouse questions appear if you reported a previous marriage, divorce, annulment or widowhood.",
  ],
  fields: [
    sp.text("sp_last", "Last name", { group: "Current spouse", showIf: married }),
    sp.text("sp_first", "First name", { group: "Current spouse", showIf: married }),
    sp.text("sp_middle", "Middle name", { group: "Current spouse", showIf: married }),
    sp.text("sp_citizenship", "Citizenship", { group: "Current spouse", showIf: married }),
    sp.date("sp_dob", "Date of birth", { group: "Current spouse", showIf: married, datePast: true }),
    sp.text("sp_pobCity", "Place of birth: city", { group: "Current spouse", showIf: married }),
    sp.text("sp_pobState", "Place of birth: state or country", { group: "Current spouse", showIf: married }),
    sp.yn("sp_military", "Is your spouse now or have they been in the military?", { group: "Current spouse", showIf: married }),
    sp.date("sp_marriedDate", "Date married", { group: "Current spouse", showIf: married, datePast: true }),
    sp.text("sp_marriedCity", "City married", { group: "Current spouse", showIf: married }),
    sp.text("sp_marriedCounty", "County married", { group: "Current spouse", showIf: married }),
    sp.select("sp_marriedState", "State married", US_STATES, { group: "Current spouse", showIf: married }),
    ...otherSpouseName("spMaiden", "Current spouse: other names", "Maiden name", married),
    ...otherSpouseName("spFormer", "Current spouse: other names", "Former name", married),

    sp.text("fs_last", "Last name", { group: "Former spouse", showIf: hadSpouse }),
    sp.text("fs_first", "First name", { group: "Former spouse", showIf: hadSpouse }),
    sp.text("fs_middle", "Middle name", { group: "Former spouse", showIf: hadSpouse }),
    sp.date("fs_dob", "Date of birth", { group: "Former spouse", showIf: hadSpouse, datePast: true }),
    sp.text("fs_pob", "Place of birth", { group: "Former spouse", showIf: hadSpouse }),
    sp.text("fs_citizenship", "Country of citizenship", { group: "Former spouse", showIf: hadSpouse }),
    sp.date("fs_marriedDate", "Date married", { group: "Former spouse", showIf: hadSpouse, datePast: true }),
    sp.text("fs_marriedPlace", "Place married (city/state)", { group: "Former spouse", showIf: hadSpouse }),
    sp.select("fs_status", "Divorced or widowed", ["Divorced", "Widowed"], { group: "Former spouse", showIf: hadSpouse }),
    sp.date("fs_statusDate", "Date of divorce or death", { group: "Former spouse", showIf: hadSpouse, datePast: true }),
    sp.text("fs_recordLocation", "If divorced, where is the record located?", {
      group: "Former spouse",
      showIf: { key: "fs_status", equals: "Divorced" },
    }),
    sp.text("fs_street", "Street", { group: "Former spouse address", showIf: hadSpouse }),
    sp.text("fs_city", "City", { group: "Former spouse address", showIf: hadSpouse }),
    sp.select("fs_state", "State", US_STATES, { group: "Former spouse address", showIf: hadSpouse }),
    sp.text("fs_county", "County", { group: "Former spouse address", showIf: hadSpouse }),
    sp.text("fs_zip", "ZIP code", { group: "Former spouse address", showIf: hadSpouse }),
    sp.tel("fs_phone", "Telephone number", { group: "Former spouse address", showIf: hadSpouse }),
    ...otherSpouseName("fsOther", "Former spouse: other names", "Other name", hadSpouse),
  ],
};

// Everything is required for all three references except the email and the home phone.
const reference = (i: number) => {
  const g = `Reference ${i}`;
  const p = `ref${i}_`;
  return [
    ref.date(`${p}known`, "Date you first knew them", { group: g, required: true, datePast: true }),
    ref.text(`${p}last`, "Last name", { group: g, required: true }),
    ref.text(`${p}first`, "First name", { group: g, required: true }),
    ref.text(`${p}middle`, "Middle name", { group: g, required: true, help: "Enter NMN if they have no middle name." }),
    ref.text(`${p}street`, "Street", { group: g, required: true }),
    ref.text(`${p}city`, "City", { group: g, required: true }),
    ref.select(`${p}state`, "State", US_STATES, { group: g, required: true }),
    ref.text(`${p}zip`, "ZIP code", { group: g, required: true }),
    ref.email(`${p}email`, "Email (optional)", { group: g }),
    ref.text(`${p}relationship`, "Relationship", { group: g, required: true }),
    ref.tel(`${p}home`, "Home phone (optional)", { group: g }),
    ref.tel(`${p}cell`, "Cell phone", { group: g, required: true }),
  ];
};

export const references: SectionDef = {
  id: "references",
  title: "Citizenship and references",
  intro: [
    "List three people who know you well. One must have known you for 10 years or more. Do not use family members or a person you have already listed on this form.",
  ],
  fields: [
    ref.yn("usPassport", "Do you possess a U.S. passport (current or expired)?", { group: "Citizenship" }),
    ref.yn("dualCitizenship", "Do you now or have you EVER held dual/multiple citizenships?", { group: "Citizenship" }),
    ...slots("reference", reference),
  ],
};

export const documents: SectionDef = {
  id: "documents",
  title: "Documents to bring",
  intro: [
    "You will need these documents at your appointment. Tick the ones you already have. This does not upload anything, and no ID numbers are collected here.",
  ],
  fields: [
    docs.multi(
      "documents",
      "Documents I have ready",
      [
        "Driver's license",
        "Social Security card",
        "Birth certificate",
        "High school diploma",
        "GED certificate",
        "High school transcripts (if needed)",
        "Marriage license",
        "Children's birth certificates",
        "Court documents showing children's custody",
        "DD 214",
        "Eagle Scout certificate",
      ],
      { group: "Documents" },
    ),
    docs.text("docOther1", "Other document", { group: "Documents" }),
    docs.text("docOther2", "Other document", { group: "Documents" }),
    docs.text("docOther3", "Other document", { group: "Documents" }),
  ],
};
