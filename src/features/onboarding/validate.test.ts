import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildProfile, parsePhone, validateStep } from './validate.ts';

const NOW = new Date('2026-09-14T10:00:00Z'); // this year = 2026
const fields = (errs: { field: string }[]) => errs.map((e) => e.field).sort();

const COMPLETE = {
  step: 'review',
  prefix: 'Dr.',
  fullName: '  Alex Rivera  ',
  email: '  Alex@Example.COM ',
  phone: { country: 'GB', nationalNumber: '07400 123456' },
  location: { country: 'GB', stateProvince: ' England ', city: ' Shropshire ' },
  designation: 'vet_exotic_wildlife',
  credentials: { institution: 'RVC', graduationYear: 2020, licenseNumber: '' },
  affiliation: { organizationType: 'private_exotic_clinic', organizationName: 'The Dodo Vet' },
  taxaOfFocus: ['avian', 'herptiles', 'avian'],
} as any;

/* ---------------- identity ---------------- */
test('identity: empty and whitespace-only names are rejected', () => {
  assert.deepEqual(fields(validateStep('identity', { step: 'identity' } as any, NOW)), ['fullName']);
  assert.deepEqual(fields(validateStep('identity', { step: 'identity', fullName: '   ' } as any, NOW)), ['fullName']);
});
test('identity: a single character is too short, two is fine', () => {
  assert.equal(validateStep('identity', { step: 'identity', fullName: 'A' } as any, NOW).length, 1);
  assert.equal(validateStep('identity', { step: 'identity', fullName: 'Al' } as any, NOW).length, 0);
});

/* ---------------- contact ---------------- */
test('contact: bad email, missing country, missing number all reported', () => {
  const e = validateStep('contact', { step: 'contact', email: 'not-an-email', phone: {} } as any, NOW);
  assert.deepEqual(fields(e), ['email', 'phone.country']);
});
test('contact: a number that is invalid FOR THE COUNTRY is rejected', () => {
  // 123 is not a valid UK number.
  const e = validateStep('contact', { step: 'contact', email: 'a@b.co', phone: { country: 'GB', nationalNumber: '123' } } as any, NOW);
  assert.deepEqual(fields(e), ['phone.nationalNumber']);
});
test('contact: valid UK mobile passes', () => {
  const e = validateStep('contact', { step: 'contact', email: 'a@b.co', phone: { country: 'GB', nationalNumber: '07400 123456' } } as any, NOW);
  assert.equal(e.length, 0);
});
test('phone: UK trunk 0 is stripped to the national significant number', () => {
  assert.equal(parsePhone('GB', '07400 123456')?.nationalNumber, '7400123456');
});
test('phone: an unsupported country code yields null, not a throw', () => {
  assert.equal(parsePhone('ZZ', '07400123456'), null);
});

/* ---------------- location ---------------- */
test('location: all three fields required, whitespace does not count', () => {
  const e = validateStep('location', { step: 'location', location: { stateProvince: ' ', city: '' } } as any, NOW);
  assert.deepEqual(fields(e), ['location.city', 'location.country', 'location.stateProvince']);
});

/* ---------------- credentials ---------------- */
const cred = (designation: string, graduationYear: unknown, extra = {}) =>
  validateStep('credentials', { step: 'credentials', designation, credentials: { institution: 'RVC', graduationYear, ...extra } } as any, NOW);

test('credentials: practitioner cannot graduate in the future', () => {
  assert.deepEqual(fields(cred('vet_exotic_wildlife', 2027)), ['credentials.graduationYear']);
});
test('credentials: practitioner year boundaries 1940..2026 inclusive', () => {
  assert.equal(cred('vet_exotic_wildlife', 1940).length, 0);
  assert.equal(cred('vet_exotic_wildlife', 2026).length, 0);
  assert.equal(cred('vet_exotic_wildlife', 1939).length, 1);
});
test('credentials: student year boundaries 2026..2034 inclusive', () => {
  assert.equal(cred('vet_student', 2026).length, 0);
  assert.equal(cred('vet_student', 2034).length, 0);
  assert.equal(cred('vet_student', 2025).length, 1);
  assert.equal(cred('vet_student', 2035).length, 1);
});
test('credentials: non-integer and missing years rejected', () => {
  assert.equal(cred('vet_exotic_wildlife', 2020.5).length, 1);
  assert.equal(cred('vet_exotic_wildlife', undefined).length, 1);
  assert.equal(cred('vet_exotic_wildlife', NaN).length, 1);
});
test('credentials: licence optional, but if given must be 2..40 chars', () => {
  assert.equal(cred('vet_exotic_wildlife', 2020, { licenseNumber: '' }).length, 0);
  assert.equal(cred('vet_exotic_wildlife', 2020, { licenseNumber: 'X' }).length, 1);
  assert.equal(cred('vet_exotic_wildlife', 2020, { licenseNumber: 'X'.repeat(41) }).length, 1);
});

/* ---------------- interests ---------------- */
test('interests: at least one required', () => {
  assert.equal(validateStep('interests', { step: 'interests', taxaOfFocus: [] } as any, NOW).length, 1);
});

/* ---------------- review / build ---------------- */
test('review: an empty draft reports every required field', () => {
  const e = validateStep('review', { step: 'review' } as any, NOW);
  assert.deepEqual(fields(e), [
    'affiliation.organizationName', 'affiliation.organizationType', 'credentials.graduationYear',
    'credentials.institution', 'designation', 'email', 'fullName', 'location.city',
    'location.country', 'location.stateProvince', 'phone.country', 'taxaOfFocus',
  ]);
});
test('build: refuses an incomplete draft', () => {
  const r = buildProfile({ ...COMPLETE, fullName: '' }, 'u1', NOW);
  assert.equal(r.ok, false);
});
test('build: normalises a complete draft', () => {
  const r = buildProfile(COMPLETE, 'u1', NOW);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  const p = r.profile;
  assert.equal(p.fullName, 'Alex Rivera');
  assert.equal(p.email, 'alex@example.com');
  assert.deepEqual(p.phone, { country: 'GB', dialCode: '+44', nationalNumber: '7400123456' });
  assert.deepEqual(p.location, { country: 'GB', stateProvince: 'England', city: 'Shropshire' });
  assert.deepEqual(p.taxaOfFocus, ['avian', 'herptiles']);          // de-duplicated
  assert.equal('licenseNumber' in p.credentials, false);            // empty licence omitted
  assert.equal(p.credentials.graduationYearIsExpected, false);
  assert.equal(p.completedAt, '2026-09-14T10:00:00.000Z');
  assert.equal(p.schemaVersion, 1);
});
test('build: dialling code is derived from country, not trusted from the draft', () => {
  const r = buildProfile({ ...COMPLETE, phone: { ...COMPLETE.phone, dialCode: '+999' } }, 'u1', NOW);
  assert.equal(r.ok && r.profile.phone.dialCode, '+44');
});
test('build: student profile marks the year as expected', () => {
  const r = buildProfile({ ...COMPLETE, designation: 'vet_student', credentials: { institution: 'RVC', graduationYear: 2028 } }, 'u1', NOW);
  assert.equal(r.ok && r.profile.credentials.graduationYearIsExpected, true);
});
