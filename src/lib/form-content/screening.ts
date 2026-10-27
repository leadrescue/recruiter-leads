import type { SectionDef } from "@/lib/form-types";
import { sectionBuilder } from "./builders";
import { slots } from "./repeats";
import { range } from "./shared";

const life = sectionBuilder("lifeScreen");
const moral = sectionBuilder("moral");
const security = sectionBuilder("security");

export const lifeScreen: SectionDef = {
  id: "lifeScreen",
  title: "Personal screening",
  fields: [
    ...life.ynList(
      "life",
      [
        "Do you have a previous marriage?",
        "Have you ever been divorced?",
        "Are you legally separated?",
        "Did you have a marriage annulled?",
        "Have you been widowed?",
        "Do you presently reside with a cohabitant?",
        "Have you used any other names?",
        "Have you fathered/mothered any children?",
        "Is anyone dependent on you for financial support?",
        "Do you have custody of any minor children?",
        "Have you relinquished custody of any minor child/children?",
        "Is there any court order or judgment in effect that directs you to provide alimony and/or child support?",
      ],
      { group: "Marriage, family and dependents" },
    ),
    ...life.ynList(
      "life",
      [
        "Have you served in any branch of the Armed Services to include the National Guard?",
        "Been rejected for military service (temporary or permanent) for medical or other reasons?",
        "Do you have an immediate relative (father, mother, brother, sister) who: (1) is now a prisoner of war or missing in action (MIA), or (2) died or became 100% permanently disabled while serving in the Armed Services?",
        "Are you the only living child in your immediate family?",
        "Have you ever been rejected for enlistment, reenlistment, or induction by any branch of the Armed Forces of the United States?",
      ],
      { group: "Military" },
    ),
  ],
};

const LEGAL_COUNT = 17;

const legal = moral.ynList(
  "moral",
  [
    "In the past seven (7) years have you been issued a summons, citation, or ticket to appear in court in a criminal proceeding against you? (Do not check if all the citations involved traffic infractions where the fine was less than $300 and did not include alcohol or drugs.)",
    "In the past seven (7) years have you been arrested by any police officer, sheriff, marshal or any other type of law enforcement official?",
    "In the past seven (7) years have you been charged, convicted, or sentenced of a crime in any court? (Include all qualifying charges, convictions or sentences in any Federal, state, local, military, or non-U.S. court, even if previously listed on this form.)",
    "In the past seven (7) years have you been or are you currently on probation or parole?",
    "Are you currently on trial or awaiting a trial on criminal charges?",
    "Have you EVER been convicted in any court of the United States of a crime, sentenced to imprisonment for a term exceeding 1 year for that crime, and incarcerated as a result of that sentence for not less than 1 year? (Include all qualifying convictions in Federal, state, local, or military court, even if previously listed on this form.)",
    "Have you EVER been charged with any felony offense? (Include those under the Uniform Code of Military Justice and nonmilitary/civilian felony offenses.)",
    "Have you EVER been convicted of an offense involving domestic violence or a crime of violence (such as battery or assault) against your child, dependent, cohabitant, spouse, former spouse, or someone with whom you share a child in common?",
    "Have you EVER been charged with an offense involving firearms or explosives?",
    "Have you EVER been charged with an offense involving alcohol or drugs?",
    "Have you EVER been issued a summons, citation, or ticket to appear in court in a proceeding against you? (Include all traffic infractions regardless of the fine amount.)",
    "Have you EVER been arrested by any police officer, sheriff, marshal or any other type of law enforcement official?",
    "Have you EVER been charged, convicted, or sentenced of a crime in any court? (Include all qualifying charges, convictions or sentences in any Federal, state, local, military, or non-U.S. court, even if previously listed on this form.)",
    "Have you EVER been or are you currently on probation or parole?",
    "Is there currently a domestic violence protective order or restraining order issued against you?",
    {
      q: "In the last seven (7) years, have you consulted with a health care professional regarding an emotional or mental health condition or were you hospitalized for such a condition?",
      help: "Answer 'No' if the counseling was for any of the following reasons and was not court ordered: 1) strictly marital, family, grief not related to violence by you; or 2) strictly related to adjustments from service in a military combat environment. Victims of sexual assault who have consulted a health care professional regarding an emotional or mental health condition during this period strictly in relation to the sexual assault are instructed to answer 'No'.",
    },
    "In the last ten (10) years, have you been a party to any public record civil court action not listed elsewhere on this form?",
  ],
  { group: "Legal history" },
);

const alcohol = moral.ynList(
  "moral",
  [
    "Has your use of alcoholic beverages (such as liquor, beer, wine) resulted in any alcohol-related treatment or counseling (such as for alcohol abuse or alcoholism)?",
    "In the last seven (7) years has your use of alcohol had a negative impact on your work performance, your professional or personal relationships, your finances, or resulted in intervention by law enforcement/public safety personnel?",
    "Have you EVER been ordered, advised, or asked to seek counseling or treatment as a result of your use of alcohol?",
    "Have you EVER voluntarily sought counseling or treatment as a result of your use of alcohol?",
    "Have you EVER received counseling or treatment as a result of your use of alcohol in addition to what you have already listed on this form?",
  ],
  { group: "Alcohol" },
);

const drugs = moral.ynList(
  "moral",
  [
    {
      q: "In the last seven (7) years, have you illegally used any drugs or controlled substances? (Use includes injecting, snorting, inhaling, swallowing, experimenting with or otherwise consuming any drug or controlled substance.)",
      detail: "Date last used",
    },
    "In the last seven (7) years, have you been involved in the illegal purchase, manufacture, cultivation, trafficking, production, transfer, shipping, receiving, handling or sale of any drug or controlled substance?",
    "Have you EVER illegally used or otherwise been involved with a drug or controlled substance while possessing a security clearance other than previously listed?",
    "Have you EVER illegally used or otherwise been involved with a drug or controlled substance while employed as a law enforcement officer, prosecutor, or courtroom official; or while in a position directly and immediately affecting the public safety other than previously listed?",
    "In the last seven (7) years have you intentionally engaged in the misuse of prescription drugs, regardless of whether or not the drugs were prescribed for you or someone else?",
    "Have you EVER been ordered, advised, or asked to seek counseling or treatment as a result of your illegal use of drugs or controlled substances?",
    "Have you EVER voluntarily sought counseling or treatment as a result of your use of a drug or controlled substance?",
    "Have you ever tried, used, sold, supplied, or possessed any narcotic (to include heroin or cocaine), depressant (to include quaaludes), stimulant, hallucinogen (to include LSD or PCP), or cannabis (to include marijuana or hashish), or any mind-altering substance (to include glue or paint), or anabolic steroid, except as prescribed by a licensed physician?",
  ],
  { group: "Drugs and controlled substances" },
);

const legalKeys = range(LEGAL_COUNT).map((n) => `moral${String(n).padStart(3, "0")}`);

const chargeRow = (i: number) => {
  const g = `Charge ${i}`;
  const showIf = { anyYes: legalKeys.slice(0, 15) };
  return [
    moral.text(`charge${i}_violation`, "Violation", { group: g, showIf }),
    moral.date(`charge${i}_date`, "Date", { group: g, showIf }),
    moral.text(`charge${i}_court`, "Court", { group: g, showIf }),
    moral.text(`charge${i}_disposition`, "Fine / disposition / judgment", { group: g, showIf }),
  ];
};

export const moralScreening: SectionDef = {
  id: "moral",
  title: "Moral screening",
  intro: [
    "Report information regardless of whether the record in your case has been sealed, expunged, or otherwise stricken from the court record, or the charge was dismissed. You need not report convictions under the Federal Controlled Substances Act for which the court issued an expungement order under the authority of 21 U.S.C. 844 or 18 U.S.C. 3607. Be sure to include all incidents whether occurring in the U.S. or abroad.",
    "List all involvement with any agency if you have ever been arrested, charged, cited, held, or detained in any way by any law enforcement agency (to include juvenile authorities, police officers, sheriff, Department of Natural Resources, Fish and Game wardens, Military Police, etc.) regardless of the disposition (whether the case resulted in no charges filed, fine, probation, dismissal, or other disposition). This includes traffic tickets. Do not list charges more than once.",
  ],
  fields: [...legal, ...alcohol, ...drugs, ...slots("charge", chargeRow)],
};

export const securityScreening: SectionDef = {
  id: "security",
  title: "Technology and associations",
  fields: [
    ...security.ynList(
      "tech",
      [
        "In the last seven (7) years have you illegally or without proper authorization accessed or attempted to access any information technology system?",
        "In the last seven (7) years have you illegally or without authorization, modified, destroyed, manipulated, or denied others access to information residing on an information technology system or attempted any of the above?",
        "In the last seven (7) years have you introduced, removed, or used hardware, software, or media in connection with any information technology system without authorization, when specifically prohibited by rules, procedures, guidelines, or regulations or attempted any of the above?",
      ],
      { group: "Technology information" },
    ),
    ...security.ynList(
      "assoc",
      [
        "Are you now or have you EVER been a member of an organization dedicated to terrorism, either with an awareness of the organization's dedication to that end, or with the specific intent to further such activities?",
        "Have you EVER knowingly engaged in any acts of terrorism?",
        "Have you EVER advocated any acts of terrorism or activities designed to overthrow the U.S. Government by force?",
        "Have you EVER been a member of an organization dedicated to the use of violence or force to overthrow the United States Government, and which engaged in activities to that end with an awareness of the organization's dedication to that end or with the specific intent to further such activities?",
        "Have you EVER been a member of an organization that advocates or practices commission of acts of force or violence to discourage others from exercising their rights under the U.S. Constitution or any state of the United States with the specific intent to further such action?",
        "Have you EVER knowingly engaged in activities designed to overthrow the U.S. Government by force?",
        "Have you EVER associated with anyone involved in activities to further terrorism?",
      ],
      { group: "Group and member associations" },
    ),
  ],
};
