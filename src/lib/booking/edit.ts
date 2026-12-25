// src/lib/booking/edit.ts
// What the edit form starts with, and what it sends: only the fields that changed, so that
// everything else stays as it is on the server. Pure.
import type { OwnPlace } from "@/lib/places/types";
import type { EditGameBody, PlaceInput } from "./schemas";
import { bakuLocalToIso, bakuToday, formatTime } from "./time";
import { LOCATION_MAX, type GameDetail, type SkillLevel, type SportKey } from "./types";

// A game as the form holds it.
export type GameFields = {
  sport: SportKey;
  title: string;
  date: string; // Baku, YYYY-MM-DD
  start: string; // Baku, HH:mm
  end: string; // empty when not set
  capacity: number;
  place: OwnPlace | null; // also the saved one of a removed listing. None at a listed venue
  skillLevel: SkillLevel | null;
  notes: string;
};

export function gameFields(game: GameDetail): GameFields {
  const { startsAt, endsAt } = game;
  const date = bakuToday(new Date(startsAt));
  // the form has one date, so an end on another day can't be shown
  const sameDay = endsAt && bakuToday(new Date(endsAt)) === date;
  return {
    sport: game.sport,
    title: game.title,
    date,
    start: formatTime(startsAt),
    end: sameDay ? formatTime(endsAt) : "",
    capacity: game.capacity,
    place: ownPlace(game),
    skillLevel: game.skillLevel,
    notes: game.notes ?? "",
  };
}

function ownPlace({ venue, locationText, city, point, googlePlace }: GameDetail): OwnPlace | null {
  if (venue || !locationText) return null;
  // a removed listing's name and address can be longer than a place may be
  const name = locationText.slice(0, LOCATION_MAX).trim();
  return { name, city: city?.key ?? null, point, googlePlace };
}

export type EditableFields = Omit<GameFields, "sport" | "place"> & { place: PlaceInput };

const startMoved = (was: EditableFields, is: EditableFields) =>
  was.date !== is.date || was.start !== is.start;
export const timeChanged = (was: EditableFields, is: EditableFields) =>
  startMoved(was, is) || was.end !== is.end;
export const placeChanged = ({ place: was }: EditableFields, { place: is }: EditableFields) =>
  was.locationText !== is.locationText || was.city !== is.city || was.venueId !== is.venueId;

// A better pin on the same place is saved, but it is not a new place.
const spotMoved = (was: PlaceInput, is: PlaceInput) =>
  was.point?.lat !== is.point?.lat ||
  was.point?.lng !== is.point?.lng ||
  was.googlePlace?.id !== is.googlePlace?.id ||
  was.googlePlace?.ownSpot !== is.googlePlace?.ownSpot;

// Expects a checked form: a date or time that doesn't exist throws.
export function gameEdits(was: EditableFields, is: EditableFields): EditGameBody {
  const edits: EditGameBody = {};
  if (is.title !== was.title) edits.title = is.title;
  if (startMoved(was, is)) edits.startsAt = bakuLocalToIso(is.date, is.start);
  // the end is on the same date, so it moves along
  if (timeChanged(was, is)) edits.endsAt = is.end ? bakuLocalToIso(is.date, is.end) : null;
  if (is.capacity !== was.capacity) edits.capacity = is.capacity;
  if (placeChanged(was, is) || spotMoved(was.place, is.place)) edits.place = is.place;
  if (is.skillLevel !== was.skillLevel) edits.skillLevel = is.skillLevel;
  if (is.notes !== was.notes) edits.notes = is.notes || null;
  return edits;
}
