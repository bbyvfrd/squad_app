// src/lib/booking/again.ts
// Play again: what Create game starts with when a past game is copied. Pure.
import type { Point } from "@/lib/map/point";
import { bakuToday, formatTime, sameDayNextWeek } from "./time";
import { LOCATION_MAX, type GameDetail, type SkillLevel, type SportKey } from "./types";

export type GameCopy = {
  sport: SportKey;
  title: string;
  date: string; // Baku, YYYY-MM-DD
  start: string; // Baku, HH:mm
  end: string; // empty when not set
  capacity: number;
  place: string; // a typed place, or the saved one of a removed listing; empty at a listed venue
  point: Point | null; // that place's exact spot
  skillLevel: SkillLevel | null;
  notes: string;
};

export function copyGame(game: GameDetail, now: Date): GameCopy {
  const { startsAt, endsAt } = game;
  // the form has one date, so an end on another day can't be copied
  const sameDay = endsAt && bakuToday(new Date(endsAt)) === bakuToday(new Date(startsAt));
  return {
    sport: game.sport,
    title: game.title,
    date: sameDayNextWeek(startsAt, now),
    start: formatTime(startsAt),
    end: sameDay ? formatTime(endsAt) : "",
    capacity: game.capacity,
    // a removed listing's name and address can be longer than a typed place may be
    place: game.venue ? "" : (game.locationText ?? "").slice(0, LOCATION_MAX).trim(),
    point: game.venue || !game.locationText ? null : game.point,
    skillLevel: game.skillLevel,
    notes: game.notes ?? "",
  };
}
