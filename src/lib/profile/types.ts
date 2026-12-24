// src/lib/profile/types.ts
// A player's own profile (discovery and profile spec). Pure: safe in server and browser code.
import type { SkillLevel, SportKey } from "@/lib/booking/types";
import type { AvatarKey } from "./avatars";
import type { City } from "@/lib/venues/types";

export type ProfileStats = {
  played: number; // confirmed spots in games that started, hosted games included
  hosted: number; // own games that started
  mostPlayed: SportKey | null; // null until the first game played
};

export type Profile = {
  name: string; // what other people see
  picture: string; // the address of what they see: the photo, or the avatar
  avatar: AvatarKey; // the chosen one, or the one everyone gets until they choose
  hasPhoto: boolean;
  email: string;
  city: City | null;
  sports: SportKey[]; // the ones to see first, in SPORT_KEYS order; empty = none picked
  levels: Record<SportKey, SkillLevel | null>; // null = not set
  stats: ProfileStats;
};
