// src/lib/search/fold.ts
// Search folding, for venues and games: "genclik" finds "Gənclik". Pure. A SQL
// search has to fold the same letters, before lower(), or the two sides won't meet.
export const FOLD_FROM = "əƏıIİöÖüÜçÇşŞğĞ";
export const FOLD_TO = "eeiiioouuccssgg";

// Fold before lowercasing: "İ".toLowerCase() is two characters.
export function foldSearch(q: string): string {
  return Array.from(q, (c) => {
    const at = FOLD_FROM.indexOf(c);
    return at < 0 ? c : FOLD_TO[at];
  })
    .join("")
    .toLowerCase();
}

export function likePattern(q: string): string {
  return `%${foldSearch(q).replace(/[\\%_]/g, "\\$&")}%`;
}
