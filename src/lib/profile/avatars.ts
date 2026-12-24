// src/lib/profile/avatars.ts
// The avatars SQUAD draws (public/avatars, made by scripts/draw-avatars.mjs), and the picture
// each person has: their photo, or else an avatar. Pure: safe in server and browser code.

export const AVATAR_SETS = {
  men: ["man-1", "man-2", "man-3", "man-4", "man-5", "man-6", "man-7", "man-8"],
  women: ["woman-1", "woman-2", "woman-3", "woman-4", "woman-5", "woman-6", "woman-7", "woman-8"],
  anyone: ["any-1", "any-2", "any-3", "any-4"],
} as const;
export type AvatarSet = keyof typeof AVATAR_SETS;
export type AvatarKey = (typeof AVATAR_SETS)[AvatarSet][number];

export const AVATAR_KEYS: readonly AvatarKey[] = Object.values(AVATAR_SETS).flat();

// What each one looks like, for someone who can't see it.
export const AVATAR_LABELS: Record<AvatarKey, string> = {
  "man-1": "Swept black hair",
  "man-2": "Brown beard",
  "man-3": "Curly black hair",
  "man-4": "Very short hair",
  "man-5": "Brown hair and glasses",
  "man-6": "Long hair and a headband",
  "man-7": "Gray hair and a mustache",
  "man-8": "Hair tied up and a beard",
  "woman-1": "Ponytail",
  "woman-2": "Long black hair",
  "woman-3": "Red bob",
  "woman-4": "Blue headscarf",
  "woman-5": "Big curly hair",
  "woman-6": "Braid and a headband",
  "woman-7": "Blond hair tied up",
  "woman-8": "Gray hair and glasses",
  "any-1": "Swimming cap and goggles",
  "any-2": "Hood",
  "any-3": "Green cap",
  "any-4": "Purple beanie",
};

const isAvatar = (key: string | null): key is AvatarKey =>
  (AVATAR_KEYS as readonly (string | null)[]).includes(key);

export const avatarUrl = (key: AvatarKey): string => `/avatars/${key}.svg`;

// The chosen avatar. Someone who never chose gets one that is neither a man's nor a woman's,
// always the same one: the app doesn't know which they are, and must not guess from a name.
export function avatarOf(profileId: string, chosen: string | null): AvatarKey {
  if (isAvatar(chosen)) return chosen;
  const { anyone } = AVATAR_SETS;
  return anyone[parseInt(profileId.slice(-6), 16) % anyone.length] ?? anyone[0];
}

export const PHOTO_SIZES = ["small", "large"] as const; // for lists, and for one's own profile
export type PhotoSize = (typeof PHOTO_SIZES)[number];
export const PHOTO_MAX_BYTES = 4 * 1024 * 1024; // Vercel refuses a request over 4.5 MB

// A new photo has a new address, so a browser can keep each one for good.
const photoUrl = (profileId: string, photoId: string, size: PhotoSize): string =>
  `/api/v1/players/${profileId}/photo?v=${photoId}&size=${size}`;

export type PictureRow = { avatar: string | null; photoId: string | null };

// The address of what to show for a person, wherever they appear.
export const pictureOf = (
  profileId: string,
  { avatar, photoId }: PictureRow,
  size: PhotoSize = "small",
): string =>
  photoId ? photoUrl(profileId, photoId, size) : avatarUrl(avatarOf(profileId, avatar));
