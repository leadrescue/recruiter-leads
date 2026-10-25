import type { SectionDef } from "@/lib/form-types";
import { sectionBuilder } from "./builders";

const b = sectionBuilder("medical");

const MALE = { key: "gender", equals: "Male" } as const;
const FEMALE = { key: "gender", equals: "Female" } as const;
const CRISIS = "If you are in crisis or thinking about harming yourself, call or text 988 (Suicide & Crisis Lifeline, United States) right now.";

const eyes = b.ynList(
  "med",
  [
    "Double vision",
    "Detached retina or surgery to repair a detached retina",
    "Cataracts or surgery for cataracts",
    "Eye surgery to improve vision (RK, PRK, LASIK, etc.)",
    "Night blindness",
    "Glaucoma",
    'Strabismus or "lazy eye" or any surgery to correct these',
    {
      q: "Worn/wear contact lenses or glasses",
      help: "Bring your contact lens kit and solution so you can remove contacts during vision testing, or for best results remove them 72 hours prior. Bring your eyeglasses no matter how old they are.",
    },
    "Loss of vision in either eye",
    "Color vision deficiency or color blindness",
  ],
  { group: "Eyes", notes: true },
);

const earsNoseThroat = b.ynList(
  "med",
  [
    "Perforated ear drum or tubes in ear drum(s)",
    "Ear surgery, to include mastoidectomy or repair of perforated ear drum",
    "Loss of balance or vertigo",
    "Hearing loss or wear a hearing aid",
    "Ear, nose, or throat trouble including tonsillectomy",
    "Absence of, or disturbance of sense of smell",
    "Any surgery of your face, mandible or jaw",
    "Tooth or gum problems (other than cavities)",
  ],
  { group: "Ears, nose, throat and mouth", notes: true },
);

const lungs = b.ynList(
  "med",
  [
    "Asthma",
    "Wheezing",
    "Shortness of breath",
    "Bronchitis",
    "Other breathing problems worsened by exercise, weather, pollens, etc.",
    "Used inhaler(s) or steroids for breathing problem(s)",
    "Chronic cough or frequent coughing at night",
    "Collapsed lung or other lung condition",
    "History of chest, chest wall, breast surgery (to include breast augmentation)",
  ],
  { group: "Lungs and breathing", notes: true },
);

const heart = b.ynList(
  "med",
  [
    "Heart murmur, valve problem or mitral valve prolapse",
    "Palpitation, pounding heart or abnormal heartbeat",
    "Heart surgery",
    "Pain or pressure in the chest",
    "An abnormal electrocardiogram (EKG)",
    "Any other heart problems",
  ],
  { group: "Heart", notes: true },
);

const digestive = b.ynList(
  "med",
  [
    "Stomach, esophageal or intestinal ulcer",
    "Difficulty swallowing",
    "Frequent indigestion or heartburn",
    "Gall bladder trouble or gallstones",
    "Jaundice (except neonatal) or hepatitis (liver disease)",
    "Rupture/hernia",
    "Surgery to remove or repair a portion of the intestine or spleen (other than the appendix)",
    "Chronic or recurrent intestinal problem of the small or large bowel such as Irritable Bowel Syndrome, Crohn's Disease, Ulcerative Colitis, or Celiac disease",
    "Rectal disease, hemorrhoids, or blood from the rectum",
    "Hemorrhoid surgery",
    "Bariatric surgery (weight loss surgery)",
  ],
  { group: "Digestive system", notes: true },
);

const urinaryReproductive = b.ynList(
  "med",
  [
    { q: "MALES: Missing a testicle, testicular implant, or undescended testicle", showIf: MALE },
    { q: "MALES: Varicocele, hydrocele, or any scrotal mass, swelling or pain", showIf: MALE },
    { q: "MALES: Prostate problems", showIf: MALE },
    { q: "FEMALES: A change of menstrual pattern (other than pregnancy)", showIf: FEMALE },
    { q: "FEMALES: Pregnancy, abortion, or miscarriage", showIf: FEMALE },
    { q: "FEMALES: Any abnormal PAP smear(s)", showIf: FEMALE },
    { q: "FEMALES: Diagnosed with endometriosis or ovarian cysts", showIf: FEMALE },
    { q: "FEMALES: Evaluation, treatment or surgery for any other gynecological (female) disorder", showIf: FEMALE },
    "Sexually transmitted disease (syphilis, gonorrhea, chlamydia, genital warts, herpes, etc.)",
    "Missing a kidney",
    "Kidney stone, infection or disease",
    "Blood or protein in urine",
    "Painful or difficult urination",
    "Bedwetting or treatment for bedwetting (after childhood)",
    "Hernia",
  ],
  { group: "Urinary and reproductive health", notes: true },
);

const bonesJoints = b.ynList(
  "med",
  [
    "Recurrent back pain or back problem",
    "Herniated disk",
    "Recurrent neck pain",
    "Back or neck surgery",
    "Abnormal curvature of your spine (any part)",
    "Painful shoulder, elbow, wrist, hand or fingers",
    "Dislocated shoulder, elbow, wrist, hand or fingers",
    "Foot trouble (e.g., pain, corns, bunions, warts, ingrown toenails, etc.)",
    "Knee trouble (e.g., locking, giving out, or ligament injury, etc.)",
    "Painful hip, knee, ankle, foot or toes",
    "Dislocated hip, knee, ankle, foot or toes",
    "Bone, joint, or other orthopedic deformity",
    "Loss of finger or toe, or extra finger or toe",
    "Loss of the ability to fully flex (bend) or fully extend a finger, toe, or other joint",
    "Impaired use of arms, hands, legs, or feet (any reason)",
    "Arthritis, rheumatism, or bursitis",
    "Any swollen joint(s)",
    "Surgery on any joint/bone (including arthroscopy)",
    "Plate(s), screw(s), rod(s), or pin(s) in any bone",
    "Pain or swelling at the site of an old fracture",
    "Any need to use corrective devices such as prosthetic devices, knee brace(s), back support(s), lifts or orthotics",
    "Any other orthopedic, muscle, or sports injury problems",
  ],
  { group: "Back, bones and joints", notes: true },
);

const bloodSkinImmune = b.ynList(
  "med",
  [
    "High or low blood pressure",
    "Raynaud's phenomenon or disease",
    "Deep Vein Thrombosis (blood clot; leg or elsewhere)",
    "Pulmonary embolism (blood clot in lung)",
    "Acne or psoriasis",
    "Eczema",
    "Atopic dermatitis",
    "Large or painful scars",
    "Any other skin problems",
    "Anemia",
    "Blood clots requiring blood thinner medicine",
    "Absence or removal of the spleen",
    "Prolonged bleeding (after an injury or tooth extraction)",
    "Any other blood or circulation problems",
    "Adverse reaction to medication",
    "Adverse reaction to serum, insect stings, or tree nuts",
    "Allergy to common foods (milk, eggs, fish, meat, etc.)",
    "Allergy to wool, latex, or other material(s)",
    "Tuberculosis or lived with someone who had tuberculosis",
    "Positive test for tuberculosis (PPD or blood test)",
    "Malaria",
    "Disorder(s) of your immune system (including HIV)",
    "Car, train, sea, or air sickness",
    "Thyroid trouble or goiter",
    "High or low blood sugar",
    "Diabetes or told that you should be tested for diabetes",
  ],
  { group: "Blood, skin, allergies and immune system", notes: true },
);

const nervousSystem = b.ynList(
  "med",
  [
    "Cerebrovascular incident (stroke)",
    "Frequent or severe headaches, including migraines",
    "Taking medication to prevent headaches",
    "Lost time from work or school due to frequent or severe headaches",
    "A skull fracture",
    "A head injury, memory loss, or amnesia",
    "A period of unconsciousness or concussion",
    "Loss of memory or amnesia, or neurological symptoms",
    "Paralysis",
    "Meningitis, encephalitis, or other neurological problems",
    "Seizures, convulsions, epilepsy or fits",
    "Dizziness or fainting spells",
    "Any other neurologic problems",
    "Sleepwalking or narcolepsy",
    "Frequent trouble sleeping",
  ],
  { group: "Nervous system and sleep", notes: true },
);

const mentalHealth = b.ynList(
  "med",
  [
    "Evaluated or treated for Attention Deficit Disorder (ADD) or Attention Deficit Hyperactivity Disorder (ADHD)",
    "Taken (or taking) medication, drugs, or any substance to improve attention, behavior, or physical performance",
    "Diagnosed with a learning disorder, to include dyslexia",
    "Received counseling of any type",
    "Been expelled or suspended from school",
    {
      q: "Seen a psychiatrist, psychologist, social worker, counselor or other professional for any reason (inpatient or out-patient) including counseling or treatment for school, adjustment, family, marriage, divorce, depression, anxiety, or treatment of alcohol, drug or substance abuse",
      help: 'Applicant or recruiter will request sealed medical supporting documents from health care providers marked "CONFIDENTIAL: MEPS MEDICAL DEPARTMENT" and submit them directly to MEPS medical personnel.',
    },
    "Been kicked out or removed from your home",
    "Been arrested or other encounters with law enforcement",
    "Been evaluated or treated, either with medication or counseling, for a mental condition, depression or excessive worry",
    "Nervous trouble of any sort (anxiety or panic attacks)",
    "Anorexia, bulimia, or other eating disorder",
    "Habitual stammering or stuttering",
    { q: "Have you ever purposely cut or harmed yourself?", help: CRISIS },
    { q: "Have you ever attempted or considered suicide?", help: CRISIS },
    "Used illegal drugs or abused prescription drugs",
    "Have you been evaluated, treated, or hospitalized for substance abuse, addiction or dependence (including illegal drugs, prescription medications or other substances)?",
    "Have you been evaluated, treated, or hospitalized for alcohol abuse, dependence, or addiction?",
    "Post-traumatic Stress Disorder or excessive stress requiring counseling and/or medication following a traumatic experience",
    "Any other learning, psychiatric, or behavioral problems",
  ],
  { group: "Mental health and behavior", notes: true },
);

const otherConditions = b.ynList(
  "med",
  [
    "Tumor, growth, cyst, or cancer of any type",
    "Cold injury, frostbite or cold intolerance",
    "Heat injury, heat stroke or heat intolerance",
    {
      q: "Are you taking any medications, to include over-the-counter medications, vitamins, herbal, or nutritional supplements?",
      detail: "List all medications and supplements",
    },
    "Any recent unexplained gain or loss of weight",
    "Artificial or replacement body part (eye, bone, palate, hip, knee, joint, leg, arm, etc.)",
    {
      q: "Have you ever had any illness or injury other than those already noted?",
      detail: "Specify when, where and give details",
    },
    { q: "Have you ever been treated in an Emergency Room?", detail: "Explain" },
    "Have you ever been a patient in any type of hospital (including being kept overnight)?",
    "Have you ever had, or have you been advised to have any operations or surgery?",
    { q: "Have you ever been rejected for military service for any reason?", detail: "Give the date and reason" },
    {
      q: "Have you ever been discharged from the military service for any reason?",
      detail: "Give the date, reason, and type of discharge (honorable, other than honorable, for unfitness or unsuitability)",
    },
    "Have you ever been refused employment or been unable to hold a job or stay in school because of any of the following: sensitivity to chemicals, dust, sunlight, etc.; inability to perform certain motions; inability to stand, sit, kneel, lie down, etc.; other medical reasons?",
    {
      q: "Applied for and/or received disability evaluation and/or compensation for an injury or other medical conditions",
      detail: "Provide details",
    },
    { q: "Have you ever been denied life insurance?", detail: "Provide the reason(s)" },
    "Do you use any tobacco products?",
    "Do you have any current insurance and/or pharmacy benefit manager(s)?",
    "Have you had any previous insurance and/or pharmacy benefit manager(s)?",
    "Do you have any current primary care physician(s)/practitioner(s) and/or clinics?",
    "Have you had any previous primary care physician(s)/practitioner(s) and/or clinics?",
    "Do you have tattoos?",
    "Do you have any body piercings?",
    "Do you have any brandings?",
  ],
  { group: "Other medical history" },
);

export const medical: SectionDef = {
  id: "medical",
  title: "Medical and health history",
  intro: [
    'For each item, answer "Yes" if you currently have it or have ANY history of it.',
    "Some of these questions are about mental health and self-harm. " + CRISIS,
  ],
  fields: [
    ...eyes,
    ...earsNoseThroat,
    ...lungs,
    ...heart,
    ...digestive,
    ...urinaryReproductive,
    ...bonesJoints,
    ...bloodSkinImmune,
    ...nervousSystem,
    ...mentalHealth,
    ...otherConditions,
  ],
};
