import type { Condition, SectionDef } from "@/lib/form-types";
import { sectionBuilder } from "./builders";
import { slots } from "./repeats";
import { US_STATES } from "./shared";

const res = sectionBuilder("residences");
const emp = sectionBuilder("employment");
const svc = sectionBuilder("service");

const HOUSING = ["Military housing", "Owned by you", "Rented", "Other"] as const;
const REFERENCE_RELATIONSHIPS = ["Business associate", "Friend", "Landlord", "Neighbor", "Other"] as const;
const HOURS = ["Part time", "Full time"] as const;
const DISCHARGES = ["Honorable", "Dishonorable", "General", "Bad conduct", "Other", "Under other than honorable"] as const;

const residence = (i: number) => {
  const g = `Residence ${i}`;
  const p = `res${i}_`;
  const first = i === 1;
  return [
    res.date(`${p}from`, "From", { group: g, required: first, help: first ? "Your present residence. Work back 10 years." : undefined }),
    ...(first ? [] : [res.date(`${p}to`, "To", { group: g })]),
    res.select(`${p}type`, "Type of housing", HOUSING, { group: g }),
    res.text(`${p}typeOther`, "If other, explain", { group: g, showIf: { key: `${p}type`, equals: "Other" } }),
    res.text(`${p}street`, "Street", { group: g, required: first }),
    res.text(`${p}city`, "City", { group: g, required: first }),
    res.select(`${p}state`, "State", US_STATES, { group: g, required: first }),
    res.text(`${p}zip`, "ZIP code", { group: g, required: first }),
    res.select(`${p}refRel`, "Person who knew you: relationship", REFERENCE_RELATIONSHIPS, {
      group: g,
      help: "For any address in the last 3 years, list a person who knows you lived there. Do not use family members, a spouse, a cohabitant or other relatives. Skip this for addresses older than 3 years.",
    }),
    res.text(`${p}refRelOther`, "If other, explain", { group: g, showIf: { key: `${p}refRel`, equals: "Other" } }),
    res.date(`${p}refLastContact`, "Date of last contact", { group: g, datePast: true }),
    res.text(`${p}refLast`, "Their last name", { group: g }),
    res.text(`${p}refFirst`, "Their first name", { group: g }),
    res.text(`${p}refMiddle`, "Their middle name", { group: g }),
    res.text(`${p}refStreet`, "Their street", { group: g }),
    res.text(`${p}refCity`, "Their city", { group: g }),
    res.select(`${p}refState`, "Their state", US_STATES, { group: g }),
    res.text(`${p}refZip`, "Their ZIP code", { group: g }),
    res.text(`${p}refCounty`, "Their county", { group: g }),
    res.email(`${p}refEmail`, "Their email", { group: g }),
    res.tel(`${p}refHome`, "Their home phone", { group: g }),
    res.tel(`${p}refCell`, "Their cell phone", { group: g }),
  ];
};

export const residences: SectionDef = {
  id: "residences",
  title: "Residences",
  intro: [
    "List the places where you have lived, beginning with your present residence and working back 10 years.",
  ],
  fields: slots("residence", residence),
};

const job = (i: number) => {
  const g = `Job ${i}`;
  const p = `job${i}_`;
  const worked: Condition = { filled: `${p}employer` };
  return [
    emp.text(`${p}employer`, "Employer name", { group: g }),
    emp.date(`${p}from`, "From", { group: g }),
    emp.date(`${p}to`, "To", { group: g }),
    emp.text(`${p}street`, "Employer street", { group: g }),
    emp.text(`${p}city`, "Employer city", { group: g }),
    emp.select(`${p}state`, "Employer state", US_STATES, { group: g }),
    emp.text(`${p}zip`, "Employer ZIP code", { group: g }),
    emp.text(`${p}supLast`, "Supervisor last name", { group: g }),
    emp.text(`${p}supFirst`, "Supervisor first name", { group: g }),
    emp.text(`${p}supMiddle`, "Supervisor middle name", { group: g }),
    emp.text(`${p}supStreet`, "Supervisor street", { group: g }),
    emp.text(`${p}supCity`, "Supervisor city", { group: g }),
    emp.select(`${p}supState`, "Supervisor state", US_STATES, { group: g }),
    emp.text(`${p}supZip`, "Supervisor ZIP code", { group: g }),
    emp.text(`${p}supCounty`, "Supervisor county", { group: g }),
    emp.email(`${p}supEmail`, "Supervisor email", { group: g }),
    emp.tel(`${p}supPhone`, "Supervisor phone", { group: g }),
    emp.text(`${p}reasonLeaving`, "Reason for leaving", { group: g }),
    emp.text(`${p}title`, "Your job title", { group: g }),
    emp.select(`${p}hoursType`, "Part time or full time", HOURS, { group: g }),
    emp.num(`${p}hoursPerWeek`, "Hours worked per week", { group: g }),
    emp.yn(`${p}previously`, "Did you previously work for this employer?", { group: g, showIf: worked }),
    emp.yn(
      `${p}discipline`,
      "For this employment, in the last seven (7) years have you received a written warning, been officially reprimanded, suspended, or disciplined for misconduct in the workplace, such as a violation of security policy?",
      { group: g, showIf: worked },
    ),
  ];
};

export const employment: SectionDef = {
  id: "employment",
  title: "Employment",
  intro: [
    "List the places you have worked in the last 10 years and a person who worked with you who can confirm your employment history.",
  ],
  fields: [
    emp.yn("fedEmployment", "Do you have former federal civilian employment, excluding military service, NOT indicated previously, to report?"),
    emp.yn(
      "empMisconduct",
      "Have any of the following happened to you in the last seven (7) years at employment activities that you have not previously listed? Fired from a job; quit a job after being told you would be fired; left a job by mutual agreement following charges or allegations of misconduct; left a job by mutual agreement following notice of unsatisfactory performance; received a written warning, been officially reprimanded, suspended, or disciplined for misconduct in the workplace, such as a violation of security policy.",
      { help: 'If "Yes", also list that job below.' },
    ),
    ...slots("job", job),
    emp.text("unemp_last", "Last name", { group: "For periods of unemployment: list your father or mother" }),
    emp.text("unemp_first", "First name", { group: "For periods of unemployment: list your father or mother" }),
    emp.text("unemp_middle", "Middle name", { group: "For periods of unemployment: list your father or mother" }),
    emp.text("unemp_street", "Street", { group: "For periods of unemployment: list your father or mother" }),
    emp.text("unemp_city", "City", { group: "For periods of unemployment: list your father or mother" }),
    emp.select("unemp_state", "State", US_STATES, { group: "For periods of unemployment: list your father or mother" }),
    emp.text("unemp_zip", "ZIP code", { group: "For periods of unemployment: list your father or mother" }),
    emp.tel("unemp_phone", "Phone number", { group: "For periods of unemployment: list your father or mother" }),
  ],
};

const serviceStint = (i: number) => {
  const g = `Service ${i}`;
  const p = `svc${i}_`;
  const showIf: Condition = i === 1 ? { key: "svcServed", equals: "Y" } : { filled: "svc1_branch" };
  return [
    svc.text(`${p}branch`, "Branch", { group: g, showIf }),
    svc.text(`${p}rank`, "Rank", { group: g, showIf }),
    svc.text(`${p}grade`, "Grade", { group: g, showIf }),
    svc.date(`${p}gradeDate`, "Effective date of grade", { group: g, showIf }),
    svc.date(`${p}from`, "Date of service: from", { group: g, showIf, datePast: true }),
    svc.date(`${p}to`, "Date of service: to", { group: g, showIf, datePast: true }),
    svc.select(`${p}discharge`, "Discharge type", DISCHARGES, { group: g, showIf }),
    svc.date(`${p}dischargeDate`, "Date of discharge", { group: g, showIf, datePast: true }),
    svc.text(`${p}sepCode`, "Separation code", { group: g, showIf }),
    svc.text(`${p}reCode`, "RE code", { group: g, showIf }),
    svc.text(`${p}mos`, "MOS", { group: g, showIf }),
    svc.text(`${p}asi`, "ASI", { group: g, showIf }),
    svc.text(`${p}mosLanguage`, "MOS language", { group: g, showIf }),
    svc.text(`${p}unitName`, "Unit name", { group: g, showIf }),
    svc.text(`${p}unitStreet`, "Unit street", { group: g, showIf }),
    svc.text(`${p}unitCity`, "Unit city", { group: g, showIf }),
    svc.select(`${p}unitState`, "Unit state", US_STATES, { group: g, showIf }),
    svc.text(`${p}unitZip`, "Unit ZIP code", { group: g, showIf }),
    svc.text(`${p}supLast`, "Supervisor last name", { group: g, showIf }),
    svc.text(`${p}supFirst`, "Supervisor first name", { group: g, showIf }),
    svc.text(`${p}supMiddle`, "Supervisor middle name", { group: g, showIf }),
    svc.text(`${p}supRank`, "Supervisor rank", { group: g, showIf }),
  ];
};

export const priorService: SectionDef = {
  id: "service",
  title: "Prior service",
  fields: [
    svc.yn("svcServed", "Have you ever served in any branch of the military?", {
      help: "If yes, bring a copy of all discharge papers you have: DD214, promotion orders, discharge orders.",
    }),
    ...slots("service", serviceStint),
  ],
};
