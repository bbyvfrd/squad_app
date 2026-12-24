// src/lib/storage/types.ts
// File storage as the app sees it (architecture §3). One adapter implements it, so another
// S3-like store can take its place.
export interface FileStorage {
  // A path is written once: replacing a file means a new path.
  put(path: string, bytes: Uint8Array, contentType: string): Promise<void>;
  // null when there is no such file.
  get(path: string): Promise<Uint8Array | null>;
  // A file that is already gone is not an error.
  remove(paths: string[]): Promise<void>;
}
