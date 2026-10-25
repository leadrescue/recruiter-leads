import type { SectionDef } from "@/lib/form-types";
import { background, education, financial, foreignHistory } from "./background";
import { documents, family, references, spouse } from "./family";
import { employment, priorService, residences } from "./history";
import { start } from "./intro";
import { medical } from "./medical";
import { personal } from "./personal";
import { lifeScreen, moralScreening, securityScreening } from "./screening";

export const SECTIONS: readonly SectionDef[] = [
  start,
  personal,
  medical,
  lifeScreen,
  moralScreening,
  securityScreening,
  residences,
  employment,
  priorService,
  foreignHistory,
  background,
  education,
  financial,
  family,
  spouse,
  references,
  documents,
];
