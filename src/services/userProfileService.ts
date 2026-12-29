import type { User } from 'firebase/auth';
import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  PROFILE_CONSTRAINTS,
  type UserProfile,
  type UserProfileInput,
} from '../types/analytics';

function clampString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

function validateEnum<T extends readonly string[]>(
  value: string,
  allowed: T,
  fallback: T[number],
): T[number] {
  return (allowed as readonly string[]).includes(value) ? (value as T[number]) : fallback;
}

export function validateProfileInput(input: UserProfileInput): string | null {
  const displayName = input.displayName.trim();
  if (
    displayName.length < PROFILE_CONSTRAINTS.displayNameMinLength ||
    displayName.length > PROFILE_CONSTRAINTS.displayNameMaxLength
  ) {
    return `Full name must be between ${PROFILE_CONSTRAINTS.displayNameMinLength} and ${PROFILE_CONSTRAINTS.displayNameMaxLength} characters.`;
  }

  const roleTitle = input.roleTitle.trim();
  if (
    roleTitle.length < PROFILE_CONSTRAINTS.roleTitleMinLength ||
    roleTitle.length > PROFILE_CONSTRAINTS.roleTitleMaxLength
  ) {
    return `Role or title must be between ${PROFILE_CONSTRAINTS.roleTitleMinLength} and ${PROFILE_CONSTRAINTS.roleTitleMaxLength} characters.`;
  }

  if (input.organization.trim().length > PROFILE_CONSTRAINTS.organizationMaxLength) {
    return `Organization must be ${PROFILE_CONSTRAINTS.organizationMaxLength} characters or fewer.`;
  }

  if (input.primaryGoal.trim().length > PROFILE_CONSTRAINTS.primaryGoalMaxLength) {
    return `Primary goal must be ${PROFILE_CONSTRAINTS.primaryGoalMaxLength} characters or fewer.`;
  }

  return null;
}

function sanitizeProfileInput(input: UserProfileInput): UserProfileInput {
  return {
    displayName: clampString(input.displayName, PROFILE_CONSTRAINTS.displayNameMaxLength),
    roleTitle: clampString(input.roleTitle, PROFILE_CONSTRAINTS.roleTitleMaxLength),
    organization: clampString(input.organization, PROFILE_CONSTRAINTS.organizationMaxLength),
    primaryGoal: clampString(input.primaryGoal, PROFILE_CONSTRAINTS.primaryGoalMaxLength),
    defaultDomainContext: validateEnum(
      input.defaultDomainContext,
      PROFILE_CONSTRAINTS.domainOptions,
      'general',
    ),
    missingValueStrategy: validateEnum(
      input.missingValueStrategy,
      PROFILE_CONSTRAINTS.missingValueOptions,
      'flag-only',
    ),
    confidenceThreshold: validateEnum(
      input.confidenceThreshold,
      PROFILE_CONSTRAINTS.confidenceOptions,
      '0.95',
    ),
    defaultExportFormat: validateEnum(
      input.defaultExportFormat,
      PROFILE_CONSTRAINTS.exportFormatOptions,
      'print',
    ),
  };
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  if (!uid || !PROFILE_CONSTRAINTS.uidPattern.test(uid)) {
    return null;
  }
  const path = `users/${uid}`;
  try {
    const snapshot = await getDoc(doc(db, 'users', uid));
    if (!snapshot.exists()) return null;
    const data = snapshot.data() as Partial<UserProfile>;
    if (!data.uid || !data.email || !data.displayName || !data.roleTitle) {
      return null;
    }
    return {
      uid: data.uid,
      email: data.email,
      displayName: data.displayName,
      roleTitle: data.roleTitle,
      organization: typeof data.organization === 'string' ? data.organization : '',
      primaryGoal: typeof data.primaryGoal === 'string' ? data.primaryGoal : '',
      defaultDomainContext: validateEnum(
        String(data.defaultDomainContext ?? 'general'),
        PROFILE_CONSTRAINTS.domainOptions,
        'general',
      ),
      missingValueStrategy: validateEnum(
        String(data.missingValueStrategy ?? 'flag-only'),
        PROFILE_CONSTRAINTS.missingValueOptions,
        'flag-only',
      ),
      confidenceThreshold: validateEnum(
        String(data.confidenceThreshold ?? '0.95'),
        PROFILE_CONSTRAINTS.confidenceOptions,
        '0.95',
      ),
      defaultExportFormat: validateEnum(
        String(data.defaultExportFormat ?? 'print'),
        PROFILE_CONSTRAINTS.exportFormatOptions,
        'print',
      ),
      photoURL: typeof data.photoURL === 'string' ? data.photoURL : '',
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createUserProfile(
  user: User,
  input: UserProfileInput,
): Promise<UserProfile> {
  const validationError = validateProfileInput(input);
  if (validationError) {
    throw new Error(validationError);
  }

  const email = (user.email ?? '').trim();
  if (
    email.length < PROFILE_CONSTRAINTS.emailMinLength ||
    email.length > PROFILE_CONSTRAINTS.emailMaxLength
  ) {
    throw new Error('A verified account email is required to create your profile.');
  }

  const sanitized = sanitizeProfileInput(input);
  const photoURL = clampString(user.photoURL ?? '', PROFILE_CONSTRAINTS.photoUrlMaxLength);
  const path = `users/${user.uid}`;

  try {
    await setDoc(doc(db, 'users', user.uid), {
      uid: user.uid,
      email,
      displayName: sanitized.displayName,
      roleTitle: sanitized.roleTitle,
      organization: sanitized.organization,
      primaryGoal: sanitized.primaryGoal,
      defaultDomainContext: sanitized.defaultDomainContext,
      missingValueStrategy: sanitized.missingValueStrategy,
      confidenceThreshold: sanitized.confidenceThreshold,
      defaultExportFormat: sanitized.defaultExportFormat,
      photoURL,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      uid: user.uid,
      email,
      photoURL,
      ...sanitized,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  input: UserProfileInput,
  photoURL = '',
): Promise<Partial<UserProfile>> {
  const validationError = validateProfileInput(input);
  if (validationError) {
    throw new Error(validationError);
  }

  const sanitized = sanitizeProfileInput(input);
  const clampedPhoto = clampString(photoURL, PROFILE_CONSTRAINTS.photoUrlMaxLength);
  const path = `users/${uid}`;

  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: sanitized.displayName,
      roleTitle: sanitized.roleTitle,
      organization: sanitized.organization,
      primaryGoal: sanitized.primaryGoal,
      defaultDomainContext: sanitized.defaultDomainContext,
      missingValueStrategy: sanitized.missingValueStrategy,
      confidenceThreshold: sanitized.confidenceThreshold,
      defaultExportFormat: sanitized.defaultExportFormat,
      photoURL: clampedPhoto,
      updatedAt: serverTimestamp(),
    });

    return {
      ...sanitized,
      photoURL: clampedPhoto,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserProfile(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
