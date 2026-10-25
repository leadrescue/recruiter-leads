import type { SectionDef } from "@/lib/form-types";
import { sectionBuilder } from "./builders";

const b = sectionBuilder("start");

export const start: SectionDef = {
  id: "start",
  title: "Before you begin",
  intro: [
    "Answer every question completely and truthfully. Providing this information is voluntary, but if you do not provide each item, your application may not be able to be processed.",
    "The U.S. Criminal Code (title 18, section 1001) provides that knowingly falsifying or concealing a material fact is a felony which may result in fines and/or up to five (5) years imprisonment.",
    "Your answers go only to the recruiter who gave you this link. This form does not ask for your Social Security number, driver's license number or other ID numbers. Bring those documents to your appointment and do not type them into any box.",
    "You will need details for the last 10 years: where you have lived, where you have worked and studied, plus references and family information. You can move back and forth between steps, but nothing is saved until you submit at the end, so keep this page open until you are done.",
    "# Fair Credit Reporting disclosure and authorization",
    "Disclosure: One or more reports from consumer reporting agencies may be obtained for employment purposes pursuant to the Fair Credit Reporting Act, codified at 15 U.S.C. § 1681 et seq.",
    "Purpose: Information provided by you on this form will be furnished to the consumer reporting agency in order to obtain information in connection with a background investigation to determine your 1) fitness for Federal employment, 2) clearance to perform contractual service for the Federal government, and/or 3) eligibility for a sensitive position or access to classified information. The information obtained may be disclosed to other Federal agencies for the above purposes in fulfillment of official responsibilities to the extent that such disclosure is permitted by law. Information from the consumer report will not be used in violation of any applicable Federal or state equal employment opportunity law or regulation.",
    "Note: If you have a security freeze on your consumer or credit report file, then we may not be able to complete your investigation, which can adversely affect your eligibility for a national security position. To avoid such delays, you should request that the consumer reporting agencies lift the freeze in these instances.",
  ],
  fields: [
    b.ack(
      "ackInstructions",
      "I have read the instructions and I understand that if I withhold, misrepresent, or falsify information on this form, I am subject to the penalties for inaccurate or false statement (per U.S. Criminal Code, Title 18, section 1001), denial or revocation of a security clearance, and/or removal and debarment from Federal Service.",
      { group: "Agreements" },
    ),
    b.ack(
      "ackFcra",
      "I hereby authorize the investigative agency conducting my background to obtain such reports from any consumer reporting agency for employment purposes described above.",
      { group: "Agreements" },
    ),
    b.text("signatureName", "Type your full legal name to sign", {
      required: true,
      group: "Agreements",
      help: "Typing your name is your electronic signature. The date is recorded when you submit.",
    }),
  ],
};
