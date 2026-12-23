// src/lib/search/text.ts
// What someone types into a search box, for every list that has one. Pure.
import { z } from "zod";

export const SEARCH_MAX = 80;

// The `q` of a list. NFC: a letter typed as a base and a mark is searched as one. Postgres
// can't store NUL, and would raise it as a 500. A blank text is no search.
export const searchSchema = z
  .string()
  .normalize("NFC")
  .trim()
  .max(SEARCH_MAX)
  .refine((v) => !v.includes("\u0000"))
  .transform((v) => v || undefined)
  .optional();

// Trimmed, or undefined when it is blank or can't be searched for.
export const searchText = (text: string | undefined): string | undefined =>
  searchSchema.safeParse(text).data;
