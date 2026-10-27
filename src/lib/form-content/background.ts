import type { SectionDef } from "@/lib/form-types";
import { sectionBuilder } from "./builders";
import { slots } from "./repeats";
import { US_STATES } from "./shared";

const fgn = sectionBuilder("foreign");
const bg = sectionBuilder("background");
const edu = sectionBuilder("education");
const fin = sectionBuilder("financial");

const visit = (i: number) => {
  const g = `Foreign country visited ${i}`;
  return [
    fgn.date(`visit${i}_from`, "From", { group: g }),
    fgn.date(`visit${i}_to`, "To", { group: g }),
    fgn.text(`visit${i}_purpose`, "Purpose of visit", { group: g }),
    fgn.text(`visit${i}_country`, "Country", { group: g }),
  ];
};

export const foreignHistory: SectionDef = {
  id: "foreign",
  title: "Foreign history",
  fields: [
    ...fgn.ynList(
      "fgn",
      [
        "Do you have, or have you had, close and/or continuing contact with a foreign national within the last seven (7) years with whom you, or your spouse, or cohabitant are bound by affection, influence, common interests, and/or obligation? Include associates as well as relatives, not previously listed in Family & Associates.",
        "Have you, your spouse, cohabitant, or dependent children EVER had any foreign financial interests (such as stocks, property, investments, bank accounts, ownership of corporate entities, corporate interests or businesses) in which you or have direct control or direct ownership? (Exclude financial interests in companies or diversified mutual funds that are publicly traded on a U.S. exchange.)",
        "Have you, your spouse, cohabitant, or dependent children EVER had any foreign financial interests that someone controlled on your behalf?",
        "Have you, your spouse, cohabitant, or dependent children EVER owned, or do you anticipate owning, or plan to purchase real estate in a foreign country?",
        "As a U.S. citizen, have you, your spouse, cohabitant, or dependent children received in the past seven (7) years, or are eligible to receive in the future, any educational, medical, retirement, social welfare, or other such benefit from a foreign country?",
        "Have you EVER provided financial support for any foreign national?",
        "Have you in the past seven (7) years provided advice or support to any individual associated with a foreign business or other foreign organization that you have not previously listed as a former employer? (Answer 'No' if all your advice or support was authorized pursuant to official U.S. Government business.)",
        "Have you, your spouse, cohabitant, or any member of your immediate family in the past seven (7) years been asked to provide advice or serve as a consultant, even informally, by any foreign government official or agency? (Answer 'No' if all the advice or support was authorized pursuant to official U.S. Government business.) \"Immediate family\" means your spouse, parent, step-parents, siblings, half and step-siblings, children, step-children, and cohabitant.",
        "Has any foreign national in the past seven (7) years offered you a job, asked you to work as a consultant, or consider employment with them?",
        "Have you in the past seven (7) years been involved in any other type of business venture with a foreign national not described above (own, co-own, serve as business consultant, provide financial support, etc.)?",
        "Have you in the past seven (7) years attended or participated in any conferences, trade shows, seminars, or meetings outside the U.S.? (Do not include those you attended or participated in on official business for the U.S. government.)",
        "Have you or any member of your immediate family in the past seven (7) years had any contact with a foreign government, its establishment (such as embassy, consulate, agency, military service, intelligence or security service, etc.) or its representatives, whether inside or outside the U.S.? (Answer 'No' if the contact was for routine visa applications and border crossings related to either official U.S. Government travel or foreign travel on a U.S. passport.)",
        "Have you in the past seven (7) years sponsored any foreign national to come to the U.S. as a student, for work, or for permanent residence?",
        "Have you EVER held political office in a foreign country?",
        "Have you EVER voted in the election of a foreign country?",
        "Have you EVER been issued a passport (or identity card for travel) by a country other than the U.S.?",
        "Have you traveled outside the U.S. in the last seven (7) years?",
      ],
      { group: "Foreign contacts, finances and activities" },
    ),
    fgn.yn("hasPassport", "Do you have any passport?", {
      group: "Passport",
      help: "Do not enter your passport number. Bring your passport to your appointment.",
    }),
    fgn.date("passportIssued", "Issue date", { group: "Passport", showIf: { key: "hasPassport", equals: "Y" } }),
    fgn.date("passportExpires", "Expiration date", { group: "Passport", showIf: { key: "hasPassport", equals: "Y" } }),
    ...slots("visit", visit),
  ],
};

export const background: SectionDef = {
  id: "background",
  title: "Background and investigation",
  fields: bg.ynList(
    "bg",
    [
      "Have you EVER served in the U.S. Military?",
      "Have you EVER served, as a civilian or military member in a foreign country's military, intelligence, diplomatic, security forces, militia, other defense force, or government agency?",
      "Have you EVER received a discharge that was not honorable?",
      "In the last 7 years, have you been subject to court martial or other disciplinary procedure under the Uniform Code of Military Justice (UCMJ), such as Article 15, Captain's mast, Article 135 Court of Inquiry, etc.?",
      "Are you now or have you ever been a deserter from any branch of the armed forces of the United States?",
      "Have you ever been employed by the United States Government?",
      "Are you now drawing, or do you have an application pending, or approval for: retired pay, disability allowance, severance pay, or pension from any agency of the government of the United States?",
      "Are you now or have you ever been a conscientious objector? (That is, do you have, or have you ever had, a firm, fixed, and sincere objection to participation in war in any form or to the bearing of arms because of religious belief or training?)",
      "Is there anything which would preclude you from performing military duties or participating in military activities whenever necessary (i.e., do you have any personal restrictions or religious practices which would restrict your availability)?",
      "Have you ever been discharged by any branch of the Armed Forces of the United States for reasons pertaining to being a conscientious objector?",
      "Have you ever been an officer or a member or made a contribution to an organization dedicated to the violent overthrow of the United States Government and which engages in illegal activities to that end, knowing that the organization engages in such activities with the specific intent to further such activities?",
      "Have you ever knowingly engaged in any acts or activities designed to overthrow the United States Government by force?",
      "Has the U.S. Government (or a foreign government) EVER investigated your background and/or granted you a security clearance eligibility/access?",
      "Have you EVER had a security clearance eligibility/access authorization denied, suspended, or revoked? (Note: An administrative downgrade or administrative termination of a security clearance is not a revocation.)",
      "Have you EVER been debarred from government employment?",
      {
        q: "Were you born a male after December 31, 1959?",
        help: "If yes, bring your Selective Service number (you can find it on SSS.gov) to your appointment. Do not enter it here.",
      },
    ],
    { group: "Background and investigation" },
  ),
};

const school = (i: number) => {
  const g = `School ${i}`;
  const p = `school${i}_`;
  return [
    edu.text(`${p}name`, "School name", { group: g }),
    edu.date(`${p}from`, "From", { group: g }),
    edu.date(`${p}to`, "To", { group: g }),
    edu.select(`${p}type`, "Type of school", ["College", "Technical college", "High school", "GED"], { group: g }),
    edu.num(`${p}credits`, "Credit hours", { group: g }),
    edu.select(`${p}creditType`, "Semester or quarter hours", ["Semester", "Quarter"], { group: g }),
    edu.text(`${p}city`, "School city", { group: g }),
    edu.select(`${p}state`, "School state", US_STATES, { group: g }),
    edu.text(`${p}zip`, "School ZIP code", { group: g }),
    edu.select(`${p}refType`, "Person who knew you at the school", ["Teacher", "Counselor", "Administrator", "Friend"], {
      group: g,
      help: "For schools attended in the last 3 years only.",
    }),
    edu.text(`${p}refLast`, "Their last name", { group: g }),
    edu.text(`${p}refFirst`, "Their first name", { group: g }),
    edu.text(`${p}refMiddle`, "Their middle name", { group: g }),
    edu.text(`${p}refStreet`, "Their street", { group: g }),
    edu.text(`${p}refCity`, "Their city", { group: g }),
    edu.select(`${p}refState`, "Their state", US_STATES, { group: g }),
    edu.text(`${p}refZip`, "Their ZIP code", { group: g }),
    edu.tel(`${p}refPhone`, "Their phone", { group: g }),
    edu.email(`${p}refEmail`, "Their email", { group: g }),
  ];
};

export const education: SectionDef = {
  id: "education",
  title: "Education",
  intro: [
    "List all high school, undergraduate and graduate education. For schools you attended in the last 3 years, list a person who knew you at the school (instructor, student, etc.). Do not list people for education completed more than 3 years ago.",
  ],
  fields: [
    edu.yn("eduAttended", "Have you attended any schools in the last 10 years?"),
    edu.yn("eduCredits", "Do you have any college credits?"),
    edu.text("eduCreditHours", "How many hours?", { showIf: { key: "eduCredits", equals: "Y" } }),
    edu.select("eduCreditType", "Quarter, semester or clock hours", ["Quarter", "Semester", "Clock"], {
      showIf: { key: "eduCredits", equals: "Y" },
    }),
    edu.yn("eduRotc", "Have you ever been enrolled in ROTC or Junior ROTC?"),
    edu.text("eduRotcWhere", "College or high school", { showIf: { key: "eduRotc", equals: "Y" } }),
    edu.yn(
      "eduAward",
      "Have you received the Billy Mitchell Award, Naval Sea Cadet Corps (NSCC) and been awarded NSCADM, Boy Scout Eagle certificate, Sea Scout Quartermaster Award Certificate, Venturing Scout Silver Award or Girl Scout Gold Award Certificate?",
    ),
    edu.text("eduAwardName", "Award received", { showIf: { key: "eduAward", equals: "Y" } }),
    edu.yn(
      "eduTestScores",
      "Do you authorize the Army to access your SAT/ACT scores from the civilian testing organizations to enhance your career opportunities?",
    ),
    ...slots("school", school),
  ],
};

export const financial: SectionDef = {
  id: "financial",
  title: "Financial history",
  fields: fin.ynList(
    "fin",
    [
      "In the last seven (7) years have you filed a petition under any chapter of the bankruptcy code?",
      "Have you EVER experienced financial problems due to gambling?",
      "In the past seven (7) years have you failed to file or pay Federal, state, or other taxes when required by law or ordinance?",
      "In the past seven (7) years have you been counseled, warned, or disciplined for violating the terms of agreement for a travel or credit card provided by your employer?",
      "Are you currently utilizing, or seeking assistance from, a credit counseling service or other similar resource to resolve your financial difficulties?",
      "In the past seven (7) years, have you been delinquent on alimony or child support payments?",
      "In the past seven (7) years, have you had a judgment entered against you? (Include financial obligations for which you were the sole debtor, as well as those for which you were a cosigner or guarantor.)",
      "In the past seven (7) years, have you had a lien placed against your property for failing to pay taxes or other debts? (Include financial obligations for which you were the sole debtor, as well as those for which you were a cosigner or guarantor.)",
      "Are you currently delinquent on any Federal debt? (Include financial obligations for which you are the sole debtor, as well as those for which you are a cosigner or guarantor.)",
      "In the past seven (7) years, have you had any possessions or property voluntarily or involuntarily repossessed or foreclosed? (Include financial obligations for which you were the sole debtor, as well as those where you were a cosigner or guarantor.)",
      "In the past seven (7) years, have you defaulted on any type of loan? (Include financial obligations for which you were the sole debtor, as well as those where you were a cosigner or guarantor.)",
      "In the past seven (7) years, have you had bills or debts turned over to a collection agency? (Include financial obligations for which you were the sole debtor, as well as those where you were a cosigner or guarantor.)",
      "In the past seven (7) years, have you had any account or credit card suspended, charged off, or cancelled for failing to pay as agreed? (Include financial obligations for which you were the sole debtor, as well as those where you were a cosigner or guarantor.)",
      "In the past seven (7) years, were you evicted for non-payment?",
      "In the past seven (7) years, have you had your wages, benefits, or assets garnished or attached for any reason?",
      "In the past seven (7) years, have you been over 120 days delinquent on any debt not previously entered? (Include financial obligations for which you were the sole debtor, as well as those where you were a cosigner or guarantor.)",
      "Are you currently over 120 days delinquent on any debt? (Include financial obligations for which you were the sole debtor, as well as those where you were a cosigner or guarantor.)",
    ],
    { group: "Financial history", notes: true },
  ),
};
