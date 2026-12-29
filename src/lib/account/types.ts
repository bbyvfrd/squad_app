// src/lib/account/types.ts
// Pure: safe in server and browser code.

// What everyone sees in place of a deleted account's name.
export const DELETED_NAME = "Deleted account";

// What to call someone where the whole name doesn't fit or isn't needed.
export const firstName = (name: string): string =>
  name === DELETED_NAME ? name : name.trim().split(/\s+/)[0];
