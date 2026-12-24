"use client";

import { useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Segmented } from "@/components/ui/segmented";
import {
  AVATAR_KEYS,
  AVATAR_LABELS,
  AVATAR_SETS,
  avatarUrl,
  type AvatarKey,
  type AvatarSet,
} from "@/lib/profile/avatars";
import { profileClient } from "@/lib/profile/client";
import type { Profile } from "@/lib/profile/types";
import { readPhoto, toJpeg } from "@/lib/ui/shrink-photo";
import { EditSheet, useEdit } from "./edit-sheet";
import { PhotoCrop } from "./photo-crop";

const SETS: { value: AvatarSet; label: string }[] = [
  { value: "men", label: "Men" },
  { value: "women", label: "Women" },
  { value: "anyone", label: "Anyone" },
];
const setOf = (key: AvatarKey) =>
  SETS.find(({ value }) => (AVATAR_SETS[value] as readonly AvatarKey[]).includes(key))!.value;

// What the picture is, or becomes. `photo` is a new one, only while it is being saved.
type Picture = { url: string; avatar: AvatarKey; hasPhoto: boolean; photo?: HTMLCanvasElement };

// The player's picture, and the sheet to change it: a photo of their own, or one of our
// avatars. A photo takes the place of the avatar, and picking an avatar deletes the photo.
export function PictureEdit({
  picture,
  avatar,
  hasPhoto,
}: Pick<Profile, "picture" | "avatar" | "hasPhoto">) {
  const edit = useEdit<Picture>({
    saved: { url: picture, avatar, hasPhoto },
    write: async (now) => {
      if (now.photo) return profileClient.setPhoto(await toJpeg(now.photo));
      // the same avatar as before the photo: only the photo goes
      if (now.avatar === avatar) return profileClient.removePhoto();
      return profileClient.update({ avatar: now.avatar });
    },
    done: "Picture saved",
  });
  const { shown, draft, setDraft, busy } = edit;
  // not by the address: that of a photo just saved is still to come from the server
  const same = draft.hasPhoto === shown.hasPhoto && draft.avatar === shown.avatar;
  const [set, setSet] = useState<AvatarSet>(setOf(avatar));
  const [photo, setPhoto] = useState<HTMLCanvasElement | null>(null); // being fitted
  const [reading, setReading] = useState(false);
  const [unreadable, setUnreadable] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const cropped = useRef<HTMLCanvasElement>(null);

  function open() {
    if (!edit.failure && !busy) {
      setPhoto(null);
      setUnreadable(false);
      setSet(setOf(shown.avatar));
    }
    edit.show();
  }

  async function read(file: File) {
    setReading(true);
    setUnreadable(false);
    try {
      setPhoto(await readPhoto(file));
    } catch {
      setUnreadable(true);
    }
    setReading(false);
  }

  function submit() {
    const square = photo && cropped.current;
    void edit.save(
      square
        ? {
            url: square.toDataURL("image/jpeg"), // shown until the page has its address
            avatar: draft.avatar,
            hasPhoto: true,
            photo: square,
          }
        : draft,
    );
  }

  const pick = (key: AvatarKey) => setDraft({ url: avatarUrl(key), avatar: key, hasPhoto: false });
  const choose = () => input.current?.click();

  return (
    <>
      <button
        type="button"
        className="pf-picture"
        aria-label="Change your picture"
        aria-haspopup="dialog"
        onClick={open}
      >
        <Avatar picture={shown.url} className="pf-av" />
        <span className="pf-picture-edit">
          <Icon name="edit" size={16} />
        </span>
      </button>
      <EditSheet
        edit={edit}
        title={photo ? "Fit your photo" : "Your picture"}
        sub={photo ? "Drag it, and zoom in on your face." : "Players and organizers see it."}
        incomplete={reading || (!photo && same)}
        onSubmit={submit}
      >
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label="Photo file"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ""; // so the same file can be chosen again
            if (file) void read(file);
          }}
        />
        {photo ? (
          <>
            <PhotoCrop photo={photo} canvas={cropped} disabled={busy} />
            <div className="pf-picture-do">
              <Button variant="outline" size="sm" onClick={choose}>
                Choose another
              </Button>
              <Button variant="outline" size="sm" onClick={() => setPhoto(null)}>
                Use an avatar
              </Button>
            </div>
          </>
        ) : (
          <>
            <Avatar picture={draft.url} className="pf-av-big" />
            <div className="pf-picture-do">
              <Button variant="outline" size="sm" onClick={choose}>
                {reading && <span className="v1-spin" aria-hidden />}
                {draft.hasPhoto ? "Change photo" : "Upload photo"}
              </Button>
              {draft.hasPhoto && (
                <Button variant="outline" size="sm" onClick={() => pick(draft.avatar)}>
                  Remove photo
                </Button>
              )}
            </div>
            {unreadable && (
              <p className="pf-picture-error" role="alert">
                Choose a JPEG, PNG or WebP photo.
              </p>
            )}
            <Segmented
              label="Avatars for"
              className="pf-sets"
              options={SETS}
              value={set}
              onChange={setSet}
            />
            <div className="pf-avatars" role="radiogroup" aria-label="Avatar">
              {AVATAR_KEYS.filter((key) => setOf(key) === set).map((key) => (
                <label key={key} className="pf-avatar">
                  <input
                    type="radio"
                    name="avatar"
                    aria-label={AVATAR_LABELS[key]}
                    checked={!draft.hasPhoto && draft.avatar === key}
                    onChange={() => pick(key)}
                  />
                  <Avatar picture={avatarUrl(key)} />
                </label>
              ))}
            </div>
          </>
        )}
      </EditSheet>
    </>
  );
}
