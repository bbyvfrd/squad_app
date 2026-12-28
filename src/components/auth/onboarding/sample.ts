// The made-up games and people of the introduction on /welcome. They look like real ones, in
// the sport someone picked, so that the steps show the app as it will be for them.
import type { Person, SkillLevel, SportKey } from "@/lib/booking/types";
import { avatarUrl, type AvatarKey } from "@/lib/profile/avatars";

const person = (name: string, avatar: AvatarKey): Person => ({
  id: name,
  name,
  picture: avatarUrl(avatar),
});

export const ELVIN = person("Elvin", "man-2");
export const LEYLA = person("Leyla", "woman-1");
export const MURAD = person("Murad", "man-5");
export const NIGAR = person("Nigar", "woman-2");
export const KAMRAN = person("Kamran", "man-1");
export const AYSEL = person("Aysel", "woman-4");
export const RASHAD = person("Rashad", "man-3");
export const SEVDA = person("Sevda", "woman-7");
export const YOU = person("You", "any-3");

export type SampleGame = {
  sport: SportKey;
  title: string;
  place: string;
  capacity: number;
  level: SkillLevel | null;
};

const GAMES: Record<SportKey, Omit<SampleGame, "sport">> = {
  football: { title: "Tuesday football", place: "City pitch", capacity: 10, level: null },
  basketball: { title: "Evening hoops", place: "Park court", capacity: 10, level: "amateur" },
  tennis: { title: "Tennis doubles", place: "Court 2", capacity: 4, level: "intermediate" },
  volleyball: { title: "Evening volleyball", place: "Sports hall", capacity: 12, level: null },
  padel: { title: "Padel doubles", place: "Court 1", capacity: 4, level: "intermediate" },
  running: { title: "Seaside run", place: "Boulevard", capacity: 12, level: null },
  gym: { title: "Gym session", place: "City gym", capacity: 6, level: "beginner" },
  swimming: { title: "Swim laps", place: "City pool", capacity: 6, level: "amateur" },
};

export const sampleGame = (sport: SportKey): SampleGame => ({ sport, ...GAMES[sport] });

/** Two games in other sports, for the list that the filter then narrows. */
export const otherGames = (sport: SportKey): SampleGame[] =>
  (["basketball", "tennis", "football"] as const)
    .filter((s) => s !== sport)
    .slice(0, 2)
    .map(sampleGame);
