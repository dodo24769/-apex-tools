/**
 * The professional profile collected during onboarding.
 *
 * Option lists are `as const` arrays with types derived from them, so the
 * questionnaire UI renders straight from the same source the type checker
 * uses -- adding a designation is one line, and it cannot drift from the form.
 */

export const NAME_PREFIXES = ['Dr.', 'Prof.', 'Mr.', 'Ms.', 'Mx.'] as const;
export type NamePrefix = (typeof NAME_PREFIXES)[number];

export const PROFESSIONAL_DESIGNATIONS = [
  { id: 'vet_exotic_wildlife', label: 'Licensed Veterinarian (Exotic / Wildlife)' },
  { id: 'vet_general_practice', label: 'General Practice Veterinarian' },
  { id: 'vet_resident_intern', label: 'Veterinary Resident / Intern' },
  { id: 'vet_student', label: 'Veterinary Student' },
  { id: 'vet_nurse_technician', label: 'Veterinary Nurse / Technician' },
  { id: 'wildlife_biologist', label: 'Wildlife Biologist / Field Researcher' },
  { id: 'wildlife_rehabilitator', label: 'Certified Wildlife Rehabilitator' },
  { id: 'zoo_curator', label: 'Zoo / Sanctuary Curator' },
] as const;
export type ProfessionalDesignation = (typeof PROFESSIONAL_DESIGNATIONS)[number]['id'];

export const ORGANIZATION_TYPES = [
  { id: 'private_exotic_clinic', label: 'Private Exotic Clinic' },
  { id: 'university_teaching_hospital', label: 'University Teaching Hospital' },
  { id: 'wildlife_rescue_ngo', label: 'Wildlife Rescue / NGO' },
  { id: 'zoo_safari_park', label: 'Zoo / Safari Park' },
  { id: 'government_forestry', label: 'Government / Forestry Department' },
] as const;
export type OrganizationType = (typeof ORGANIZATION_TYPES)[number]['id'];

export const TAXA_OF_FOCUS = [
  { id: 'avian', label: 'Avian (Raptors, Psittacines, Waterfowl)' },
  { id: 'herptiles', label: 'Reptiles & Amphibians' },
  { id: 'small_mammals', label: 'Small Exotic Mammals (Lagomorphs, Rodents, Ferrets)' },
  { id: 'wildlife_megafauna', label: 'Free-Ranging Wildlife & Megafauna' },
  { id: 'aquatic', label: 'Marine / Aquatic Species' },
  { id: 'zoological', label: 'Zoological Collections' },
] as const;
export type TaxonOfFocus = (typeof TAXA_OF_FOCUS)[number]['id'];

/**
 * Designations whose holders are not (yet) licensed prescribers. The app uses
 * this to show dosing as reference material rather than as an instruction --
 * it is a presentation default, not an access control, and must never be
 * treated as one: a questionnaire answer is self-declared and unverified.
 */
export const NON_PRESCRIBER_DESIGNATIONS: readonly ProfessionalDesignation[] = [
  'vet_student',
  'vet_nurse_technician',
  'wildlife_biologist',
  'wildlife_rehabilitator',
  'zoo_curator',
];

/** ISO 3166-1 alpha-2, e.g. "GB", "IN". Never a free-text country name. */
export type CountryCode = string & { readonly __brand: 'CountryCode' };

export interface PhoneNumber {
  country: CountryCode;
  /** E.164 dialling prefix including '+', e.g. "+44". */
  dialCode: string;
  /** National significant number, digits only. */
  nationalNumber: string;
}

export interface Location {
  country: CountryCode;
  stateProvince: string;
  city: string;
}

export interface Credentials {
  institution: string;
  graduationYear: number;
  /** True for students: `graduationYear` is expected, not achieved. */
  graduationYearIsExpected: boolean;
  /** Self-declared. The app does not verify it against any register. */
  licenseNumber?: string;
}

export interface Affiliation {
  organizationType: OrganizationType;
  organizationName: string;
}

export interface UserProfile {
  userId: string;
  prefix?: NamePrefix;
  fullName: string;
  email: string;
  phone: PhoneNumber;
  location: Location;
  designation: ProfessionalDesignation;
  credentials: Credentials;
  affiliation: Affiliation;
  taxaOfFocus: TaxonOfFocus[];
  /** ISO 8601. */
  completedAt: string;
  /** Bumped when the questionnaire changes, so old profiles can be re-prompted. */
  schemaVersion: 1;
}

/* ----------------------------- onboarding flow ---------------------------- */

export const ONBOARDING_STEPS = [
  'identity',
  'contact',
  'location',
  'designation',
  'credentials',
  'affiliation',
  'interests',
  'review',
] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

/**
 * What the questionnaire holds while it is being filled in. Every field is
 * optional because the user is mid-way through; `UserProfile` is only built
 * once `validateOnboarding` returns no errors.
 */
export type OnboardingDraft = {
  [K in keyof Omit<UserProfile, 'userId' | 'completedAt' | 'schemaVersion'>]?: UserProfile[K] extends readonly unknown[]
    ? UserProfile[K]
    : UserProfile[K] extends object
      ? Partial<UserProfile[K]>
      : UserProfile[K];
} & { step: OnboardingStep };

export interface OnboardingFieldError {
  step: OnboardingStep;
  /** Dotted path into the draft, e.g. "credentials.graduationYear". */
  field: string;
  message: string;
}
