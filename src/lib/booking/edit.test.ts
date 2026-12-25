// src/lib/booking/edit.test.ts
import { describe, expect, it } from "vitest";
import { gameEdits, placeChanged, timeChanged, type EditableFields } from "./edit";

const was: EditableFields = {
  title: "Tuesday Pickup",
  date: "2099-06-02",
  start: "19:30",
  end: "21:00",
  capacity: 10,
  skillLevel: null,
  notes: "Bring water",
  place: { locationText: "Yard", city: "ganja", point: null, googlePlace: null, venueId: null },
};
const edits = (over: Partial<EditableFields>, from = was) => gameEdits(from, { ...from, ...over });

describe("gameEdits", () => {
  it("is empty for an untouched form", () => expect(edits({})).toEqual({}));

  it("sends only what changed, and null for what was emptied", () => {
    expect(edits({ title: "New", capacity: 12 })).toEqual({ title: "New", capacity: 12 });
    expect(edits({ end: "", notes: "" })).toEqual({ endsAt: null, notes: null });
    expect(edits({ skillLevel: "amateur" })).toEqual({ skillLevel: "amateur" });
  });

  it("moves the end along with the date", () => {
    expect(edits({ date: "2099-06-03" })).toEqual({
      startsAt: "2099-06-03T15:30:00.000Z",
      endsAt: "2099-06-03T17:00:00.000Z",
    });
    expect(edits({ end: "22:00" })).toEqual({ endsAt: "2099-06-02T18:00:00.000Z" });
  });

  it("replaces the place as a whole", () => {
    const place = { locationText: null, city: null, point: null, googlePlace: null, venueId: "v1" };
    expect(edits({ place })).toEqual({ place });
    expect(edits({ place: { ...was.place, city: null } })).toEqual({
      place: { locationText: "Yard", city: null, point: null, googlePlace: null, venueId: null },
    });
  });
});

describe("a better pin on the same place", () => {
  const pinned = { ...was, place: { ...was.place, point: { lat: 40.68, lng: 46.36 } } };
  it("is saved, but is no news to players", () => {
    expect(edits({ place: pinned.place })).toEqual({ place: pinned.place });
    expect(placeChanged(was, pinned)).toBe(false);
  });
});

describe("what players are told about", () => {
  it("is the time and the place, and nothing else", () => {
    const other = { ...was, title: "New", capacity: 4, notes: "", skillLevel: "amateur" as const };
    expect(timeChanged(was, other) || placeChanged(was, other)).toBe(false);
    expect(timeChanged(was, { ...was, end: "" })).toBe(true);
    expect(placeChanged(was, { ...was, place: { ...was.place, locationText: "Hall" } })).toBe(true);
  });
});
