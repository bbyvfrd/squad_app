// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiClientError } from "@/lib/api/client";
import { AVATAR_LABELS } from "@/lib/profile/avatars";
import { profileClient } from "@/lib/profile/client";
import { readPhoto, toJpeg } from "@/lib/ui/shrink-photo";
import { PictureEdit } from "./picture-edit";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/components/ui/toast", () => ({ toast: vi.fn() }));
vi.mock("@/lib/profile/client", () => ({
  profileClient: { update: vi.fn(), setPhoto: vi.fn(), removePhoto: vi.fn() },
}));
vi.mock("@/lib/ui/shrink-photo", () => ({ readPhoto: vi.fn(), toJpeg: vi.fn() }));

const context = { drawImage: vi.fn() };
beforeAll(() => {
  // jsdom has no modal dialogs and no canvas.
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
  HTMLElement.prototype.setPointerCapture = vi.fn();
  HTMLCanvasElement.prototype.getContext = vi.fn(() => context) as never;
  HTMLCanvasElement.prototype.toDataURL = () => "data:image/jpeg;base64,AA==";
});

const jpeg = new Blob(["square"], { type: "image/jpeg" });
beforeEach(() => {
  const photo = document.createElement("canvas");
  photo.width = 600;
  photo.height = 1200;
  vi.mocked(readPhoto).mockResolvedValue(photo);
  vi.mocked(toJpeg).mockResolvedValue(jpeg);
});
afterEach(() => vi.clearAllMocks());

const AVATAR = { picture: "/avatars/any-1.svg", avatar: "any-1", hasPhoto: false } as const;
const PHOTO = {
  picture: "/api/v1/players/u1/photo?v=p1&size=large",
  avatar: "man-2",
  hasPhoto: true,
} as const;

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const tap = (name: string | RegExp) => fireEvent.click(button(name));
const show = (picture: React.ComponentProps<typeof PictureEdit>) => {
  render(<PictureEdit {...picture} />);
  tap("Change your picture");
};
const shown = () => button("Change your picture").querySelector("img")!.getAttribute("src");
const closed = () => expect(screen.queryByRole("dialog")).toBeNull();
const avatars = () =>
  within(screen.getByRole("radiogroup", { name: "Avatar" })).getAllByRole("radio");
const upload = () =>
  fireEvent.change(screen.getByLabelText("Photo file"), {
    target: { files: [new File(["x"], "me.jpg", { type: "image/jpeg" })] },
  });
const box = () => screen.findByRole("group", { name: /Your photo in the circle/ });

describe("the picture sheet", () => {
  it("opens on the set of the current avatar, with nothing to save", () => {
    show(AVATAR);
    expect(screen.getByRole("radio", { name: AVATAR_LABELS["any-1"] })).toBeChecked();
    expect(screen.queryByRole("radio", { name: AVATAR_LABELS["man-1"] })).toBeNull();
    expect(button("Upload photo")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove photo" })).toBeNull();
    expect(button("Save")).toBeDisabled();
  });

  it("saves an avatar from any set", async () => {
    show(AVATAR);
    fireEvent.click(screen.getByRole("radio", { name: "Women" }));
    expect(avatars()).toHaveLength(8);
    fireEvent.click(screen.getByRole("radio", { name: AVATAR_LABELS["woman-4"] }));
    tap("Save");
    await waitFor(closed);
    expect(profileClient.update).toHaveBeenCalledExactlyOnceWith({ avatar: "woman-4" });
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });

  it("removes a photo, which brings the avatar back", async () => {
    show(PHOTO);
    expect(button("Change photo")).toBeInTheDocument();
    for (const radio of avatars()) expect(radio).not.toBeChecked();
    tap("Remove photo");
    expect(screen.getByRole("radio", { name: AVATAR_LABELS["man-2"] })).toBeChecked();
    tap("Save");
    await waitFor(closed);
    expect(profileClient.removePhoto).toHaveBeenCalledTimes(1);
    expect(profileClient.update).not.toHaveBeenCalled();
  });

  it("puts another avatar in the photo's place with one save", async () => {
    show(PHOTO);
    fireEvent.click(screen.getByRole("radio", { name: AVATAR_LABELS["man-3"] }));
    tap("Save");
    await waitFor(closed);
    expect(profileClient.update).toHaveBeenCalledExactlyOnceWith({ avatar: "man-3" });
    expect(profileClient.removePhoto).not.toHaveBeenCalled();
  });

  it("lets go of what was not saved when the sheet is closed", () => {
    show(PHOTO);
    tap("Remove photo");
    fireEvent(screen.getByRole("dialog"), new Event("close"));
    expect(shown()).toBe(PHOTO.picture);
    tap("Change your picture");
    expect(button("Remove photo")).toBeInTheDocument();
  });
});

describe("a photo of one's own", () => {
  it("is fitted, then sent as the square on screen", async () => {
    show(AVATAR);
    upload();
    await box();
    expect(screen.getByRole("dialog", { name: "Fit your photo" })).toBeInTheDocument();
    expect(context.drawImage.mock.lastCall!.slice(1, 5)).toEqual([0, 180, 600, 600]);
    tap("Save");
    await waitFor(closed);
    expect(profileClient.setPhoto).toHaveBeenCalledExactlyOnceWith(jpeg);
  });

  it("moves with the arrow keys and a finger, and zooms with the slider", async () => {
    show(AVATAR);
    upload();
    const area = await box();
    const square = () => context.drawImage.mock.lastCall!.slice(1, 5) as number[];
    fireEvent.keyDown(area, { key: "ArrowUp" }); // the photo goes up, by a twentieth
    expect(square()[1]).toBeCloseTo(210);
    fireEvent.change(screen.getByRole("slider", { name: "Zoom" }), { target: { value: "2" } });
    expect(square().slice(2)).toEqual([300, 300]);
    const [x] = square();
    Object.defineProperty(area, "clientWidth", { value: 300 });
    fireEvent.pointerDown(area, { pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(area, { pointerId: 1, clientX: 130, clientY: 100 });
    expect(square()[0]).toBeCloseTo(x! - 30);
    fireEvent.pointerUp(area, { pointerId: 1 });
    fireEvent.pointerMove(area, { pointerId: 1, clientX: 200, clientY: 100 });
    expect(square()[0]).toBeCloseTo(x! - 30); // lifted
  });

  it("can be swapped for an avatar before it is saved", async () => {
    show(AVATAR);
    upload();
    await box();
    tap("Use an avatar");
    expect(screen.getByRole("radiogroup", { name: "Avatar" })).toBeInTheDocument();
    expect(button("Save")).toBeDisabled();
  });

  it("says so when the file is no photo", async () => {
    vi.mocked(readPhoto).mockRejectedValue(new Error("not a picture"));
    show(AVATAR);
    upload();
    expect(await screen.findByRole("alert")).toHaveTextContent("Choose a JPEG, PNG or WebP photo.");
    expect(button("Save")).toBeDisabled();
  });

  it("stays when saving fails, and the next try sends it again", async () => {
    vi.mocked(profileClient.setPhoto).mockRejectedValueOnce(
      new ApiClientError("TOO_MANY_ATTEMPTS", 429, "Try again later."),
    );
    show(AVATAR);
    upload();
    await box();
    tap("Save");
    expect(await screen.findByText(/Try again later/)).toBeInTheDocument();
    expect(await box()).toBeInTheDocument();
    tap("Save");
    await waitFor(closed);
    expect(profileClient.setPhoto).toHaveBeenCalledTimes(2);
  });
});
