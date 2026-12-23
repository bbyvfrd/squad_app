// src/lib/search/sql.ts
// The search in Postgres, for every list that takes a `q`.
import "server-only";
import { or, sql, type AnyColumn, type SQL } from "drizzle-orm";
import { FOLD_FROM, FOLD_TO, likePattern } from "./fold";

// Folds a column the way foldSearch folds the text it is compared with. A game's text can
// hold a letter as a base and a mark, so it is composed first, as searchSchema does.
const folded = (column: AnyColumn) =>
  sql`lower(translate(normalize(${column}, NFC), ${FOLD_FROM}::text, ${FOLD_TO}::text))`;

// Any of the columns has the text.
export function hasText(text: string, ...columns: AnyColumn[]): SQL | undefined {
  const pattern = likePattern(text);
  return or(...columns.map((column) => sql`${folded(column)} like ${pattern}`));
}
