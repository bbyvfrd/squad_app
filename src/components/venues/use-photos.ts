"use client";

import { useEffect, useRef, useState } from "react";
import { newIdempotencyKey } from "@/lib/api/client";
import { shrinkPhoto } from "@/lib/ui/shrink-photo";
import { venuesClient } from "@/lib/venues/client";
import { PHOTO_CAP, type VenuePhoto } from "@/lib/venues/types";

const UNREADABLE = "Choose a JPEG, PNG or WebP photo";
const SOME_UNREADABLE = "Some photos could not be read. Choose JPEG, PNG or WebP";
const TOO_MANY = `A venue can have up to ${PHOTO_CAP} photos, so some were left out`;
const AT_ONCE = 3; // sent side by side: faster, and still fine on a phone's connection

// `file` while the photo is not saved yet. Its id is the key it is sent with, so the server
// knows it by the same one.
export type FormPhoto = { id: string; url: string; file?: Blob };

// The photos in the listing form, in order, the cover first. Nothing is sent until the form is
// saved. `save` can be called again after a failure and does only what is left.
export function usePhotos(saved: VenuePhoto[]) {
  const [initial] = useState(() => saved.map(({ id, page }): FormPhoto => ({ id, url: page })));
  const [photos, setPhotos] = useState(initial);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string>();
  const [sending, setSending] = useState<{ done: number; total: number } | null>(null);
  const known = useRef(new Set(initial.map((p) => p.id))); // the server has, or may have, these
  const sent = useRef(new Set<string>()); // new ones it has for sure
  const tried = useRef(false); // something was sent, and its answer may have got lost
  const left = useRef(false);

  const urls = useRef<string[]>([]);
  useEffect(() => {
    left.current = false;
    const made = urls.current;
    return () => {
      left.current = true;
      made.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  // One after the other: several photos of 12 MB at once are too much for some phones.
  async function add(files: File[]) {
    if (reading || files.length === 0) return;
    const chosen = files.slice(0, PHOTO_CAP - photos.length);
    let unreadable = 0;
    setError(undefined);
    setReading(true);
    for (const file of chosen) {
      try {
        const small = await shrinkPhoto(file);
        if (left.current) return;
        const url = URL.createObjectURL(small);
        urls.current.push(url);
        setPhotos((all) => [...all, { id: newIdempotencyKey(), url, file: small }]);
      } catch {
        unreadable++;
      }
    }
    setReading(false);
    if (unreadable) setError(files.length === 1 ? UNREADABLE : SOME_UNREADABLE);
    else if (chosen.length < files.length) setError(TOO_MANY);
  }

  function remove(id: string) {
    setError(undefined);
    setPhotos((all) => all.filter((p) => p.id !== id));
  }

  const makeCover = (id: string) =>
    setPhotos((all) => [...all].sort((a, b) => Number(b.id === id) - Number(a.id === id)));

  const order = photos.map((p) => p.id);
  const changed = order.join() !== initial.map((p) => p.id).join();

  async function save(venueId: string): Promise<void> {
    if (!changed && !tried.current) return;
    tried.current = true;
    const fresh = photos.filter((p) => p.file && !sent.current.has(p.id));
    // The removed ones go first when others need their room. The server leaves out the ids it
    // doesn't have yet.
    const removed = [...known.current].some((id) => !order.includes(id));
    if (removed && fresh.length > 0) await venuesClient.arrangePhotos(venueId, order);

    const queue = [...fresh];
    let done = 0;
    if (fresh.length > 0) setSending({ done, total: fresh.length });
    const send = async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        known.current.add(next.id);
        await venuesClient.addPhoto(venueId, next.file!, next.id);
        sent.current.add(next.id);
        setSending({ done: ++done, total: fresh.length });
      }
    };
    // All of them end before a failure is reported, so that a retry doesn't run beside them.
    const results = await Promise.allSettled(Array.from({ length: AT_ONCE }, send));
    setSending(null);
    const failed = results.find((r) => r.status === "rejected");
    if (failed) throw failed.reason;
    // They arrived in any order.
    await venuesClient.arrangePhotos(venueId, order);
  }

  return { photos, reading, error, changed, sending, add, remove, makeCover, save };
}
