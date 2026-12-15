import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ChipGroup } from '@/components/ui/ChipGroup';
import { OptionList } from '@/components/ui/OptionList';
import { Screen } from '@/components/ui/Screen';
import { SearchPicker, type PickerItem } from '@/components/ui/SearchPicker';
import { TextField } from '@/components/ui/TextField';
import { COUNTRIES, countryByCode } from '@/data/countries';
import { useOnboardingDraft } from '@/features/onboarding/useOnboardingDraft';
import { buildProfile, parsePhone, validateStep } from '@/features/onboarding/validate';
import { useAuth } from '@/state/AuthContext';
import { colors, radii, spacing, typography } from '@/theme';
import {
  NAME_PREFIXES,
  ONBOARDING_STEPS,
  ORGANIZATION_TYPES,
  PROFESSIONAL_DESIGNATIONS,
  TAXA_OF_FOCUS,
  type CountryCode,
  type OnboardingFieldError,
  type OnboardingStep,
} from '@/types';

const STEP_TITLES: Record<OnboardingStep, { title: string; subtitle: string }> = {
  identity: { title: 'Your name', subtitle: 'As it appears on your professional registration.' },
  contact: { title: 'Contact', subtitle: 'How your team or institution can reach you.' },
  location: { title: 'Location', subtitle: 'Where you practise.' },
  designation: { title: 'Your role', subtitle: 'Choose the one that best describes you.' },
  credentials: { title: 'Credentials', subtitle: 'Where you trained.' },
  affiliation: { title: 'Workplace', subtitle: 'Your current practice or organisation.' },
  interests: { title: 'Areas of focus', subtitle: 'Choose all that apply.' },
  review: { title: 'Check your details', subtitle: 'Tap Edit on any section to change it.' },
};

const PREFIX_OPTIONS = NAME_PREFIXES.map((p) => ({ id: p, label: p }));

/** Country list for location: name, searchable by code. */
const COUNTRY_ITEMS: PickerItem[] = COUNTRIES.map((c) => ({ id: c.code, label: c.name }));
/** Same countries for the phone field, with the dialling code alongside. */
const DIAL_ITEMS: PickerItem[] = COUNTRIES.map((c) => ({ id: c.code, label: c.name, detail: c.dialCode }));

const optionLabel = <T extends string>(opts: readonly { id: T; label: string }[], id: T | undefined) =>
  opts.find((o) => o.id === id)?.label ?? '';

export function ProfileOnboardingScreen() {
  const { session, completeProfile, signOut } = useAuth();
  const userId = session?.userId ?? '';
  const { draft, hydrated, update, goTo, discard } = useOnboardingDraft(userId, session?.email ?? '');

  /* Errors are shown only once the user has tried to leave a step. Flagging an
     empty form before they have typed anything reads as scolding. */
  const [attempted, setAttempted] = useState<Set<OnboardingStep>>(new Set());
  /* When a section is edited from the review screen, Continue returns there. */
  const [returnToReview, setReturnToReview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string>();

  const step = draft.step;
  const index = ONBOARDING_STEPS.indexOf(step);
  const isStudent = draft.designation === 'vet_student';

  const errors = useMemo(() => validateStep(step, draft), [step, draft]);
  const shown = attempted.has(step) ? errors : [];
  const errorFor = (field: string) => shown.find((e) => e.field === field)?.message;

  if (!session || !hydrated) return null;

  const next = () => {
    setAttempted((a) => new Set(a).add(step));
    if (errors.length > 0) return;
    if (returnToReview) {
      setReturnToReview(false);
      goTo('review');
    } else {
      goTo(ONBOARDING_STEPS[index + 1]);
    }
  };

  const back = () => {
    if (returnToReview) {
      setReturnToReview(false);
      goTo('review');
    } else if (index > 0) {
      goTo(ONBOARDING_STEPS[index - 1]);
    }
  };

  const edit = (target: OnboardingStep) => {
    setReturnToReview(true);
    goTo(target);
  };

  const submit = async () => {
    setSubmitError(undefined);
    const result = buildProfile(draft, userId);
    if (!result.ok) {
      // Should be unreachable -- every step validated on the way here -- but a
      // restored draft could predate a rule change. Send them to the first gap.
      const first: OnboardingFieldError = result.errors[0];
      setAttempted((a) => new Set(a).add(first.step));
      edit(first.step);
      return;
    }
    setSubmitting(true);
    try {
      await completeProfile(result.profile);
      await discard();
      // No navigation here: completing the profile changes the auth status,
      // and the onboarding layout redirects into the app.
    } catch {
      setSubmitError('Your profile could not be saved. Check storage space and try again.');
      setSubmitting(false);
    }
  };

  const { title, subtitle } = STEP_TITLES[step];

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen title={title} subtitle={subtitle}>
        <Progress index={index} total={ONBOARDING_STEPS.length} />

        {step === 'identity' && (
          <>
            <View style={styles.group}>
              <Text style={styles.groupLabel}>Title (optional)</Text>
              <ChipGroup
                options={PREFIX_OPTIONS}
                value={draft.prefix ? [draft.prefix] : []}
                // Single choice on a chip row: keep only the newest selection,
                // and tapping the selected one clears it.
                onChange={(sel) => update({ prefix: sel.find((p) => p !== draft.prefix) })}
              />
            </View>
            <TextField
              label="Full legal and professional name"
              value={draft.fullName ?? ''}
              onChangeText={(v) => update({ fullName: v })}
              autoComplete="name"
              textContentType="name"
              autoCapitalize="words"
              error={errorFor('fullName')}
            />
          </>
        )}

        {step === 'contact' && (
          <>
            <TextField
              label="Primary email address"
              value={draft.email ?? ''}
              onChangeText={(v) => update({ email: v })}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              error={errorFor('email')}
            />
            <SearchPicker
              label="Country dialling code"
              placeholder="Choose a country"
              items={DIAL_ITEMS}
              value={draft.phone?.country}
              onChange={(code) => update({ phone: { country: code as CountryCode } })}
              display={(i) => `${i.label}  ${i.detail}`}
              error={errorFor('phone.country')}
            />
            <TextField
              label={`Phone number${draft.phone?.country ? ` (${countryByCode(draft.phone.country)?.dialCode})` : ''}`}
              value={draft.phone?.nationalNumber ?? ''}
              onChangeText={(v) => update({ phone: { nationalNumber: v } })}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              error={errorFor('phone.nationalNumber')}
            />
          </>
        )}

        {step === 'location' && (
          <>
            <SearchPicker
              label="Country"
              placeholder="Choose a country"
              items={COUNTRY_ITEMS}
              value={draft.location?.country}
              onChange={(code) => update({ location: { country: code as CountryCode } })}
              error={errorFor('location.country')}
            />
            <TextField
              label="State / Province"
              value={draft.location?.stateProvince ?? ''}
              onChangeText={(v) => update({ location: { stateProvince: v } })}
              autoCapitalize="words"
              error={errorFor('location.stateProvince')}
            />
            <TextField
              label="City"
              value={draft.location?.city ?? ''}
              onChangeText={(v) => update({ location: { city: v } })}
              autoCapitalize="words"
              textContentType="addressCity"
              error={errorFor('location.city')}
            />
          </>
        )}

        {step === 'designation' && (
          <OptionList
            options={PROFESSIONAL_DESIGNATIONS}
            value={draft.designation}
            onChange={(id) => update({ designation: id })}
            error={errorFor('designation')}
          />
        )}

        {step === 'credentials' && (
          <>
            <TextField
              label="Veterinary school, university or institute"
              value={draft.credentials?.institution ?? ''}
              onChangeText={(v) => update({ credentials: { institution: v } })}
              autoCapitalize="words"
              error={errorFor('credentials.institution')}
            />
            <TextField
              label={isStudent ? 'Expected year of graduation' : 'Year of graduation'}
              value={draft.credentials?.graduationYear?.toString() ?? ''}
              // Digits only, at most four. An empty field is "not entered", not zero.
              onChangeText={(v) => {
                const digits = v.replace(/\D/g, '').slice(0, 4);
                update({ credentials: { graduationYear: digits ? Number(digits) : undefined } });
              }}
              keyboardType="number-pad"
              maxLength={4}
              error={errorFor('credentials.graduationYear')}
            />
            <TextField
              label="Licence / registration number (optional)"
              value={draft.credentials?.licenseNumber ?? ''}
              onChangeText={(v) => update({ credentials: { licenseNumber: v } })}
              autoCapitalize="characters"
              autoCorrect={false}
              error={errorFor('credentials.licenseNumber')}
            />
            <Text style={styles.hint}>
              Your registration number is recorded as you enter it. ApexRx does not check it against any
              register.
            </Text>
          </>
        )}

        {step === 'affiliation' && (
          <>
            <View style={styles.group}>
              <Text style={styles.groupLabel}>Type of workplace</Text>
              <OptionList
                options={ORGANIZATION_TYPES}
                value={draft.affiliation?.organizationType}
                onChange={(id) => update({ affiliation: { organizationType: id } })}
                error={errorFor('affiliation.organizationType')}
              />
            </View>
            <TextField
              label="Practice or organisation name"
              value={draft.affiliation?.organizationName ?? ''}
              onChangeText={(v) => update({ affiliation: { organizationName: v } })}
              autoCapitalize="words"
              textContentType="organizationName"
              error={errorFor('affiliation.organizationName')}
            />
          </>
        )}

        {step === 'interests' && (
          <ChipGroup
            options={TAXA_OF_FOCUS}
            value={draft.taxaOfFocus ?? []}
            onChange={(v) => update({ taxaOfFocus: v })}
            error={errorFor('taxaOfFocus')}
          />
        )}

        {step === 'review' && (
          <>
            <ReviewCard
              title="Name"
              onEdit={() => edit('identity')}
              rows={[{ label: 'Name', value: [draft.prefix, draft.fullName?.trim()].filter(Boolean).join(' ') }]}
            />
            <ReviewCard
              title="Contact"
              onEdit={() => edit('contact')}
              rows={[
                { label: 'Email', value: draft.email?.trim() ?? '' },
                {
                  label: 'Phone',
                  // International format from the parsed number, so the trunk
                  // prefix is dropped: "+44 7400 123456", not "+44 07400 123456".
                  value:
                    parsePhone(draft.phone?.country, draft.phone?.nationalNumber)?.formatInternational() ??
                    `${countryByCode(draft.phone?.country)?.dialCode ?? ''} ${draft.phone?.nationalNumber ?? ''}`.trim(),
                },
              ]}
            />
            <ReviewCard
              title="Location"
              onEdit={() => edit('location')}
              rows={[
                { label: 'Country', value: countryByCode(draft.location?.country)?.name ?? '' },
                { label: 'State / Province', value: draft.location?.stateProvince?.trim() ?? '' },
                { label: 'City', value: draft.location?.city?.trim() ?? '' },
              ]}
            />
            <ReviewCard
              title="Role and credentials"
              onEdit={() => edit('designation')}
              rows={[
                { label: 'Role', value: optionLabel(PROFESSIONAL_DESIGNATIONS, draft.designation) },
                { label: 'Institution', value: draft.credentials?.institution?.trim() ?? '' },
                {
                  label: isStudent ? 'Expected graduation' : 'Graduated',
                  value: draft.credentials?.graduationYear?.toString() ?? '',
                },
                ...(draft.credentials?.licenseNumber?.trim()
                  ? [{ label: 'Registration number', value: draft.credentials.licenseNumber.trim() }]
                  : []),
              ]}
            />
            <ReviewCard
              title="Workplace"
              onEdit={() => edit('affiliation')}
              rows={[
                { label: 'Type', value: optionLabel(ORGANIZATION_TYPES, draft.affiliation?.organizationType) },
                { label: 'Name', value: draft.affiliation?.organizationName?.trim() ?? '' },
              ]}
            />
            <ReviewCard
              title="Areas of focus"
              onEdit={() => edit('interests')}
              rows={(draft.taxaOfFocus ?? []).map((t) => ({ label: '', value: optionLabel(TAXA_OF_FOCUS, t) }))}
            />
            {submitError ? <Text style={styles.submitError}>{submitError}</Text> : null}
          </>
        )}

        <View style={styles.nav}>
          {step === 'review' ? (
            <Button label="Save profile" onPress={submit} loading={submitting} />
          ) : (
            <Button label={returnToReview ? 'Save and return to review' : 'Continue'} onPress={next} />
          )}
          {index > 0 || returnToReview ? (
            <Button label="Back" variant="secondary" onPress={back} disabled={submitting} />
          ) : (
            // Onboarding cannot be swiped away, so the first step needs an exit.
            <Button label="Sign out" variant="secondary" onPress={signOut} />
          )}
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

function Progress({ index, total }: { index: number; total: number }) {
  return (
    <View
      style={styles.progress}
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${index + 1} of ${total}`}
      accessibilityValue={{ min: 1, max: total, now: index + 1 }}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[styles.progressSeg, i <= index && styles.progressSegOn]} />
      ))}
    </View>
  );
}

function ReviewCard({
  title,
  rows,
  onEdit,
}: {
  title: string;
  rows: { label: string; value: string }[];
  onEdit: () => void;
}) {
  return <Card title={title} rows={rows} action={{ label: 'Edit', onPress: onEdit }} />;
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
  group: { gap: spacing.sm },
  groupLabel: { ...typography.label, color: colors.textSecondary },
  hint: { ...typography.caption, color: colors.textSecondary },
  nav: { gap: spacing.md, marginTop: spacing.lg },
  progress: { flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.sm },
  progressSeg: { flex: 1, height: 4, borderRadius: radii.pill, backgroundColor: colors.border },
  progressSegOn: { backgroundColor: colors.accent },
  submitError: { ...typography.body, color: colors.accent },
});
