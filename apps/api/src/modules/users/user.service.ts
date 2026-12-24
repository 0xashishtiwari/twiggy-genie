import type { Diet, SpicePreference, User, UserProfile } from "@prisma/client";
import { prisma } from "../../config/database";
import { ApiError } from "../../utils/api-error";
import { withDbRetry } from "../../utils/db-retry";
import type {
  DietInput,
  SpicePreferenceInput,
  UpdateProfileInput,
} from "./user.validation";

export interface UserResponse {
  id: string;
  email: string;
  name: string;
}

export interface ProfileResponse {
  id: string;
  userId: string;
  phone: string | null;
  diet: DietInput;
  allergens: string[];
  city: string;
  defaultBudget: number;
  spicePreference: SpicePreferenceInput;
  notifications: boolean;
  deliveryAddress: string | null;
  latitude: number | null;
  longitude: number | null;
  createdAt: string;
  updatedAt: string;
}

const DIET_TO_API: Record<Diet, DietInput> = {
  VEG: "veg",
  NONVEG: "nonveg",
  JAIN: "jain",
  EGGETARIAN: "eggetarian",
};

const DIET_TO_DB: Record<DietInput, Diet> = {
  veg: "VEG",
  nonveg: "NONVEG",
  jain: "JAIN",
  eggetarian: "EGGETARIAN",
};

export function dietToDb(diet: DietInput): Diet {
  return DIET_TO_DB[diet];
}

const SPICE_TO_API: Record<SpicePreference, SpicePreferenceInput> = {
  MILD: "mild",
  MEDIUM: "medium",
  HOT: "hot",
};

const SPICE_TO_DB: Record<SpicePreferenceInput, SpicePreference> = {
  mild: "MILD",
  medium: "MEDIUM",
  hot: "HOT",
};

export function toUserResponse(user: User): UserResponse {
  return { id: user.id, email: user.email, name: user.name };
}

export function toProfileResponse(profile: UserProfile): ProfileResponse {
  return {
    id: profile.id,
    userId: profile.userId,
    phone: profile.phone,
    diet: DIET_TO_API[profile.diet],
    allergens: profile.allergens,
    city: profile.city,
    defaultBudget: profile.defaultBudget,
    spicePreference: SPICE_TO_API[profile.spicePreference],
    notifications: profile.notifications,
    deliveryAddress: profile.deliveryAddress,
    latitude: profile.latitude,
    longitude: profile.longitude,
    createdAt: profile.createdAt.toISOString(),
    updatedAt: profile.updatedAt.toISOString(),
  };
}

export interface MeResponse {
  user: UserResponse;
  profile: ProfileResponse;
}

async function loadMe(userId: string): Promise<MeResponse> {
  const user = await withDbRetry(() =>
    prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true },
    }),
  );
  if (!user || !user.profile) {
    throw ApiError.notFound("User profile not found");
  }
  return {
    user: toUserResponse(user),
    profile: toProfileResponse(user.profile),
  };
}

export async function getMe(userId: string): Promise<MeResponse> {
  return loadMe(userId);
}

export async function updateMe(
  userId: string,
  input: UpdateProfileInput,
): Promise<MeResponse> {
  const allowedKeys = [
    "name",
    "phone",
    "city",
    "deliveryAddress",
    "latitude",
    "longitude",
    "diet",
    "allergens",
    "defaultBudget",
    "spicePreference",
    "notifications",
  ] as const;
  const hasAnyField = allowedKeys.some((key) => input[key] !== undefined);
  if (!hasAnyField) {
    throw ApiError.badRequest("No updatable fields were provided");
  }

  await prisma.$transaction(async (tx) => {
    if (input.name !== undefined) {
      await tx.user.update({
        where: { id: userId },
        data: { name: input.name },
      });
    }

    const profileData: {
      phone?: string | null;
      city?: string;
      deliveryAddress?: string | null;
      latitude?: number | null;
      longitude?: number | null;
      diet?: Diet;
      allergens?: string[];
      defaultBudget?: number;
      spicePreference?: SpicePreference;
      notifications?: boolean;
    } = {};
    if (input.phone !== undefined) profileData.phone = input.phone;
    if (input.city !== undefined) profileData.city = input.city;
    if (input.deliveryAddress !== undefined) {
      profileData.deliveryAddress = input.deliveryAddress;
    }
    if (input.latitude !== undefined) profileData.latitude = input.latitude;
    if (input.longitude !== undefined) profileData.longitude = input.longitude;
    if (input.diet !== undefined) profileData.diet = dietToDb(input.diet);
    if (input.allergens !== undefined) profileData.allergens = input.allergens;
    if (input.defaultBudget !== undefined) {
      profileData.defaultBudget = input.defaultBudget;
    }
    if (input.spicePreference !== undefined) {
      profileData.spicePreference = SPICE_TO_DB[input.spicePreference];
    }
    if (input.notifications !== undefined) {
      profileData.notifications = input.notifications;
    }

    if (Object.keys(profileData).length > 0) {
      await tx.userProfile.update({
        where: { userId },
        data: profileData,
      });
    }
  });

  return loadMe(userId);
}
