import type { SectionDef } from "@/lib/form-types";
import { sectionBuilder } from "./builders";
import { slots } from "./repeats";
import { US_STATES } from "./shared";

const b = sectionBuilder("personal");

const NAME_TYPES = ["Alias", "Former married", "Former name", "Maiden name", "Married", "Nickname"] as const;
const SUFFIXES = ["First", "Second", "Third", "Fourth", "Fifth", "Junior", "Senior"] as const;
const MARITAL_STATUSES = ["Divorced", "Marriage Annulled", "Married", "Never Married", "Separated (Legally)", "Widowed"] as const;
const ETHNICITIES = [
  "American Indian",
  "Alaskan Native",
  "Asian",
  "Black or African American",
  "Pacific Islander or Hawaii Native",
  "White",
] as const;
const EDUCATION_STATUSES = [
  "High school junior",
  "High school senior",
  "GED/HSED",
  "High school graduate",
  "College student",
  "College graduate",
] as const;

const otherName = (i: number) => {
  const g = `Other name ${i}`;
  const p = `alias${i}_`;
  return [
    b.select(`${p}type`, "Name type", NAME_TYPES, { group: g }),
    b.text(`${p}last`, "Last name", { group: g }),
    b.text(`${p}first`, "First name", { group: g }),
    b.text(`${p}middle`, "Middle name", { group: g }),
    b.select(`${p}suffix`, "Suffix", SUFFIXES, { group: g }),
    b.date(`${p}from`, "From date", { group: g }),
    b.date(`${p}to`, "To date", { group: g }),
  ];
};

export const personal: SectionDef = {
  id: "personal",
  title: "Personal information",
  intro: ["Fields marked * are required."],
  fields: [
    b.text("lastName", "Last name", { required: true, group: "Name" }),
    b.text("firstName", "First name", { required: true, group: "Name" }),
    b.text("middleName", "Middle name", { group: "Name", help: "Enter NMN if you have no middle name." }),
    b.text("suffix", "Suffix (Jr., Sr., II, etc.)", { group: "Name" }),

    b.email("email", "Email", { required: true, group: "Contact" }),
    b.tel("cellPhone", "Cell phone", { group: "Contact" }),
    b.tel("homePhone", "Home phone", { group: "Contact" }),

    b.text("curStreet", "Street", { group: "Current address" }),
    b.text("curCity", "City", { group: "Current address" }),
    b.select("curState", "State", US_STATES, { group: "Current address" }),
    b.text("curCounty", "County", { group: "Current address" }),
    b.text("curZip", "ZIP code", { group: "Current address" }),

    b.text("porStreet", "Street", { group: "Home of record" }),
    b.text("porCity", "City", { group: "Home of record" }),
    b.select("porState", "State", US_STATES, { group: "Home of record" }),
    b.text("porCounty", "County", { group: "Home of record" }),
    b.text("porZip", "ZIP code", { group: "Home of record" }),

    b.date("dateOfBirth", "Date of birth", { required: true, group: "Birth", datePast: true }),
    b.text("cityOfBirth", "City of birth", { required: true, group: "Birth" }),
    b.text("countyOfBirth", "County of birth", { group: "Birth" }),
    b.select("stateOfBirth", "State of birth", US_STATES, { group: "Birth" }),
    b.text("countryOfBirth", "Country of birth", { required: true, group: "Birth" }),

    b.radio("gender", "Gender", ["Male", "Female"], { required: true, group: "About you" }),
    b.radio("maritalStatus", "Marital status", MARITAL_STATUSES, { required: true, group: "About you" }),
    b.num("dependents", "Number of dependents", { group: "About you" }),
    b.num("minorDependents", "Number of minor dependents", { group: "About you" }),
    b.yn("registeredToVote", "Registered to vote?", { group: "About you" }),
    b.yn("priorServiceFlag", "Prior service?", { group: "About you" }),
    b.radio("ethnicity", "Ethnicity", ETHNICITIES, { group: "About you" }),
    b.text("religion", "Religion", { group: "About you", help: "If you have no religious preference, write NRP." }),
    b.text("height", "Height", { group: "About you" }),
    b.text("weight", "Weight", { group: "About you" }),
    b.text("eyeColor", "Eye color", { group: "About you" }),
    b.text("hairColor", "Hair color", { group: "About you" }),
    b.date("lastMenstrualCycle", "Females only: last menstrual cycle", {
      group: "About you",
      datePast: true,
      showIf: { key: "gender", equals: "Female" },
    }),
    b.yn("processedForMilitary", "Have you ever processed for military service?", { group: "Military processing" }),
    b.text("processedLocation", "Location", {
      group: "Military processing",
      showIf: { key: "processedForMilitary", equals: "Y" },
    }),
    b.date("processedDate", "Date", {
      group: "Military processing",
      datePast: true,
      showIf: { key: "processedForMilitary", equals: "Y" },
    }),
    b.yn("mepsBefore", "Have you ever been to MEPS before?", { group: "Military processing" }),

    b.radio("educationStatus", "Education status", EDUCATION_STATUSES, { group: "Education" }),
    b.text("educationSchool", "School name", { group: "Education" }),
    b.text("educationYear", "Graduation year (if you have graduated)", { group: "Education" }),
    b.select("collegeYear", "College year", ["Freshman", "Sophomore", "Junior", "Senior"], {
      group: "Education",
      showIf: { key: "educationStatus", equals: "College student" },
    }),
    b.select("collegeDegree", "College degree", ["Associate", "Bachelors", "Masters"], {
      group: "Education",
      showIf: { key: "educationStatus", equals: "College graduate" },
    }),

    b.text("foreignLanguage", "Foreign language", { group: "Languages" }),
    b.multi("foreignLanguageSkills", "How well do you use it?", ["Read", "Speak", "Understand", "Write"], {
      group: "Languages",
    }),

    ...slots("alias", otherName),
  ],
};
