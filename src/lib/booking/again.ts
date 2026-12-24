// src/lib/booking/again.ts
// Play again: what Create game starts with when a past game is copied. Pure.
import { gameFields, type GameFields } from "./edit";
import { sameDayNextWeek } from "./time";
import type { GameDetail } from "./types";

export const copyGame = (game: GameDetail, now: Date): GameFields => ({
  ...gameFields(game),
  date: sameDayNextWeek(game.startsAt, now),
});
