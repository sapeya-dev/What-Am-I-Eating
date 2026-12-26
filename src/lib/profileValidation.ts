export interface ProfileFormErrors {
  name?: string;
  age?: string;
}

export function validateProfileInput(name: string, ageRaw: string): {
  valid: boolean;
  errors: ProfileFormErrors;
  parsedAge: number | null;
} {
  const errors: ProfileFormErrors = {};
  const trimmedName = name.trim();
  if (trimmedName.length === 0) {
    errors.name = 'Enter a display name for your profile.';
  } else if (trimmedName.length > 60) {
    errors.name = 'Name must be 60 characters or fewer.';
  }

  const trimmedAge = ageRaw.trim();
  const parsed = Number(trimmedAge);
  if (!trimmedAge) {
    errors.age = 'Enter your age.';
  } else if (!Number.isInteger(parsed) || parsed < 1 || parsed > 120) {
    errors.age = 'Enter a whole age between 1 and 120.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    parsedAge: Object.keys(errors).length === 0 ? parsed : null,
  };
}
