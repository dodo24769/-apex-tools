import { isSupportedCountry, parsePhoneNumberFromString } from 'libphonenumber-js';

import type {
  CountryCode,
  OnboardingDraft,
  OnboardingFieldError,
  OnboardingStep,
  UserProfile,
} from '@/types';

/**
 * Pure onboarding validation. No React, no storage, and only type imports
 * from the app -- which keeps it runnable in plain Node for testing.
 *
 * Every rule lives here, once. The screen asks this module whether a step may
 * advance and renders the errors it returns; it never re-implements a check.
 */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const EARLIEST_GRADUATION = 1940;
/** How far ahead a student's expected graduation year may be. */
const MAX_YEARS_TO_GRADUATION = 8;

const text = (v: string | undefined) => (v ?? '').trim();

type Errors = OnboardingFieldError[];

function err(errors: Errors, step: OnboardingStep, field: string, message: string) {
  errors.push({ step, field, message });
}

/** Parses a phone number for a country. Null when it is not a valid number there. */
export function parsePhone(country: string | undefined, national: string | undefined) {
  const raw = text(national);
  if (!country || !raw || !isSupportedCountry(country)) return null;
  const parsed = parsePhoneNumberFromString(raw, country);
  return parsed && parsed.isValid() ? parsed : null;
}

function checkIdentity(d: OnboardingDraft, e: Errors) {
  const name = text(d.fullName);
  if (name.length < 2) err(e, 'identity', 'fullName', 'Enter your full name.');
  else if (name.length > 120) err(e, 'identity', 'fullName', 'That name is too long.');
}

function checkContact(d: OnboardingDraft, e: Errors) {
  const email = text(d.email);
  if (!email) err(e, 'contact', 'email', 'Enter your email address.');
  else if (!EMAIL.test(email)) err(e, 'contact', 'email', 'Enter a valid email address.');

  if (!d.phone?.country) {
    err(e, 'contact', 'phone.country', 'Choose your country dialling code.');
  } else if (!text(d.phone.nationalNumber)) {
    err(e, 'contact', 'phone.nationalNumber', 'Enter your phone number.');
  } else if (!parsePhone(d.phone.country, d.phone.nationalNumber)) {
    err(e, 'contact', 'phone.nationalNumber', 'That is not a valid number for the selected country.');
  }
}

function checkLocation(d: OnboardingDraft, e: Errors) {
  if (!d.location?.country) err(e, 'location', 'location.country', 'Choose your country.');
  if (!text(d.location?.stateProvince)) {
    err(e, 'location', 'location.stateProvince', 'Enter your state or province.');
  }
  if (!text(d.location?.city)) err(e, 'location', 'location.city', 'Enter your city.');
}

function checkDesignation(d: OnboardingDraft, e: Errors) {
  if (!d.designation) err(e, 'designation', 'designation', 'Choose the role that best describes you.');
}

function checkCredentials(d: OnboardingDraft, e: Errors, now: Date) {
  if (!text(d.credentials?.institution)) {
    err(e, 'credentials', 'credentials.institution', 'Enter your university or institute.');
  }

  const year = d.credentials?.graduationYear;
  const thisYear = now.getFullYear();
  const student = d.designation === 'vet_student';

  if (year === undefined || !Number.isInteger(year)) {
    err(
      e,
      'credentials',
      'credentials.graduationYear',
      student ? 'Enter your expected graduation year.' : 'Enter your graduation year.',
    );
  } else if (student) {
    // A student's year is in the future (or this year). Anything earlier means
    // they have graduated and picked the wrong designation.
    if (year < thisYear || year > thisYear + MAX_YEARS_TO_GRADUATION) {
      err(
        e,
        'credentials',
        'credentials.graduationYear',
        `Expected graduation must be between ${thisYear} and ${thisYear + MAX_YEARS_TO_GRADUATION}.`,
      );
    }
  } else if (year < EARLIEST_GRADUATION || year > thisYear) {
    err(
      e,
      'credentials',
      'credentials.graduationYear',
      `Graduation year must be between ${EARLIEST_GRADUATION} and ${thisYear}.`,
    );
  }

  const licence = text(d.credentials?.licenseNumber);
  if (licence && (licence.length < 2 || licence.length > 40)) {
    err(e, 'credentials', 'credentials.licenseNumber', 'Registration numbers are 2 to 40 characters.');
  }
}

function checkAffiliation(d: OnboardingDraft, e: Errors) {
  if (!d.affiliation?.organizationType) {
    err(e, 'affiliation', 'affiliation.organizationType', 'Choose your type of workplace.');
  }
  if (!text(d.affiliation?.organizationName)) {
    err(e, 'affiliation', 'affiliation.organizationName', 'Enter your practice or organisation name.');
  }
}

function checkInterests(d: OnboardingDraft, e: Errors) {
  if (!d.taxaOfFocus || d.taxaOfFocus.length === 0) {
    err(e, 'interests', 'taxaOfFocus', 'Choose at least one area of focus.');
  }
}

/** Errors for one step only. `review` validates everything. */
export function validateStep(step: OnboardingStep, draft: OnboardingDraft, now = new Date()): Errors {
  const e: Errors = [];
  switch (step) {
    case 'identity':
      checkIdentity(draft, e);
      break;
    case 'contact':
      checkContact(draft, e);
      break;
    case 'location':
      checkLocation(draft, e);
      break;
    case 'designation':
      checkDesignation(draft, e);
      break;
    case 'credentials':
      checkCredentials(draft, e, now);
      break;
    case 'affiliation':
      checkAffiliation(draft, e);
      break;
    case 'interests':
      checkInterests(draft, e);
      break;
    case 'review':
      checkIdentity(draft, e);
      checkContact(draft, e);
      checkLocation(draft, e);
      checkDesignation(draft, e);
      checkCredentials(draft, e, now);
      checkAffiliation(draft, e);
      checkInterests(draft, e);
      break;
  }
  return e;
}

export type BuildResult = { ok: true; profile: UserProfile } | { ok: false; errors: Errors };

/**
 * Turns a complete draft into a stored profile, normalising as it goes:
 * trimmed text, a lower-cased email, the phone number reduced to its national
 * significant digits, and the dialling code DERIVED from parsing that number
 * rather than trusted from the draft -- so the two can never disagree.
 */
export function buildProfile(draft: OnboardingDraft, userId: string, now = new Date()): BuildResult {
  const errors = validateStep('review', draft, now);
  if (errors.length > 0) return { ok: false, errors };

  // validateStep('review') has established every field below is present and valid.
  const phone = parsePhone(draft.phone!.country, draft.phone!.nationalNumber)!;
  const phoneCountry = draft.phone!.country as CountryCode;
  const licence = text(draft.credentials!.licenseNumber);

  const profile: UserProfile = {
    userId,
    ...(draft.prefix ? { prefix: draft.prefix } : {}),
    fullName: text(draft.fullName),
    email: text(draft.email).toLowerCase(),
    phone: {
      country: phoneCountry,
      // From the parse itself, so the code and the number cannot disagree.
      dialCode: `+${phone.countryCallingCode}`,
      nationalNumber: phone.nationalNumber,
    },
    location: {
      country: draft.location!.country as CountryCode,
      stateProvince: text(draft.location!.stateProvince),
      city: text(draft.location!.city),
    },
    designation: draft.designation!,
    credentials: {
      institution: text(draft.credentials!.institution),
      graduationYear: draft.credentials!.graduationYear!,
      graduationYearIsExpected: draft.designation === 'vet_student',
      ...(licence ? { licenseNumber: licence } : {}),
    },
    affiliation: {
      organizationType: draft.affiliation!.organizationType!,
      organizationName: text(draft.affiliation!.organizationName),
    },
    // De-duplicated, so a double-tap on a chip cannot store an interest twice.
    taxaOfFocus: [...new Set(draft.taxaOfFocus)],
    completedAt: now.toISOString(),
    schemaVersion: 1,
  };
  return { ok: true, profile };
}
