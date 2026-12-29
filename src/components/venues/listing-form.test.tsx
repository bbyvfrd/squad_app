// src/components/venues/listing-form.test.tsx
// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "@/components/ui/toast";
import { ApiClientError } from "@/lib/api/client";
import { venuesClient } from "@/lib/venues/client";
import { shrinkPhoto } from "@/lib/ui/shrink-photo";
import type { VenueDetail } from "@/lib/venues/types";
import { ListingForm } from "./listing-form";

const { replace, refresh } = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/venue/listings/v1/edit",
  useRouter: () => ({ replace, refresh }),
}));
vi.mock("@/components/ui/toast", () => ({ toast: vi.fn() }));
vi.mock("@/lib/venues/client", () => ({
  venuesClient: {
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    addPhoto: vi.fn(),
    arrangePhotos: vi.fn(),
  },
}));
vi.mock("@/lib/ui/shrink-photo", () => ({ shrinkPhoto: vi.fn() }));
const { SPOT } = vi.hoisted(() => ({ SPOT: { lat: 40.4, lng: 49.85 } }));
vi.mock("@/components/map/spot-picker", () => ({
  // the map itself has its own tests
  SpotPicker: ({
    open,
    near,
    onPick,
  }: {
    open: boolean;
    near: unknown;
    onPick: (spot: typeof SPOT) => void;
  }) =>
    open && (
      <button data-near={JSON.stringify(near)} onClick={() => onPick(SPOT)}>
        Pick
      </button>
    ),
}));
vi.mock("@/components/map/place-map", () => ({ StillMap: () => "a map", PlaceMap: () => null }));
const { FOUND } = vi.hoisted(() => ({
  FOUND: {
    name: "Ganja Arena",
    address: "4 Mill Lane" as string | null,
    city: "ganja" as string | null,
    point: { lat: 40.68, lng: 46.36 },
    googlePlace: { id: "ChIJ1", ownSpot: false },
  },
}));
vi.mock("@/components/places/address-search", () => ({
  AddressSearch: ({ near, onFound }: { near: unknown; onFound: (place: typeof FOUND) => void }) => (
    <>
      <button type="button" data-near={JSON.stringify(near)} onClick={() => onFound(FOUND)}>
        Find
      </button>
      <button type="button" onClick={() => onFound({ ...FOUND, address: null, city: null })}>
        Find a park with no street
      </button>
    </>
  ),
}));
const { create, update, remove, addPhoto, arrangePhotos } = vi.mocked(venuesClient);

const CITIES = [
  { key: "baku", name: "Baku", center: { lat: 40.4093, lng: 49.8671 } },
  { key: "ganja", name: "Ganja", center: null },
];
const VENUE: VenueDetail = {
  id: "v1",
  name: "Sahil Park",
  sports: ["football", "running"],
  city: CITIES[0],
  address: "12 Shore Street, Sabail",
  phone: "+994005550101",
  price: { amount: 80, unit: "hour" },
  photos: [],
  amenities: [],
  point: null,
  googlePlace: null,
  description: "Two outdoor turf pitches.",
  updatedAt: "2026-05-28T09:00:00.000Z",
};
const BODY = {
  name: "Sahil Park",
  sports: ["football"],
  city: "baku",
  address: "12 Shore Street",
  point: null,
  googlePlace: null,
  phone: "+994005550101",
  amenities: [],
  description: null,
  price: null,
};

const SMALL = new Blob(["small"], { type: "image/jpeg" });

const field = (label: RegExp) => screen.getByLabelText(label);
const type = (label: RegExp, value: string) =>
  fireEvent.change(field(label), { target: { value } });
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));

const showNew = () => render(<ListingForm cities={CITIES} phone="+994005550101" />);
const showEdit = (initialView?: "preview") =>
  render(
    <ListingForm cities={CITIES} phone="+994005550101" venue={VENUE} initialView={initialView} />,
  );
function fillValid() {
  type(/^name/i, " Sahil Park ");
  click("Football");
  type(/^city/i, "baku");
  type(/^address/i, "12 Shore Street");
}

beforeAll(() => {
  // jsdom has no modal dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});
beforeEach(() => {
  vi.resetAllMocks();
  // jsdom tells of a step back only when it leads to a place it hasn't been back to before
  window.history.pushState(null, "");
  vi.stubGlobal("scrollTo", vi.fn());
  URL.createObjectURL = vi.fn(() => "blob:chosen"); // jsdom has none of these
  Element.prototype.scrollTo = vi.fn();
  URL.revokeObjectURL = vi.fn();
  vi.mocked(shrinkPhoto).mockResolvedValue(SMALL);
  create.mockResolvedValue({ id: "v1", replayed: false });
  update.mockResolvedValue(undefined);
  remove.mockResolvedValue(undefined);
});

describe("the exact spot", () => {
  it("is chosen near the city, and saved", async () => {
    showNew();
    fillValid();
    click("Set on the map");
    expect(button("Pick").dataset.near).toBe(JSON.stringify(CITIES[0].center));
    click("Pick");
    click("Publish venue");
    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(create.mock.calls[0]![0]).toEqual({ ...BODY, point: SPOT });
  });
  it("shows in the preview, as an unsaved change", () => {
    showEdit();
    click("Set on the map");
    click("Pick");
    click("Preview");
    expect(screen.getByText("a map")).toBeInTheDocument();
    expect(button("Save changes")).toBeInTheDocument();
  });
  it("can be taken away again", async () => {
    render(<ListingForm cities={CITIES} phone="+994005550101" venue={{ ...VENUE, point: SPOT }} />);
    click("Remove the spot");
    click("Save changes");
    await waitFor(() => expect(update).toHaveBeenCalled());
    expect(update.mock.calls[0]![1]).toMatchObject({ point: null });
  });
});

describe("an address from Google Maps", () => {
  const spots = () => create.mock.calls[0]![0];
  const publish = async () => {
    click("Publish venue");
    await waitFor(() => expect(create).toHaveBeenCalled());
  };

  it("fills in the name, the address, the city and the spot", async () => {
    showNew();
    click("Football");
    click("Find");
    expect(field(/^name/i)).toHaveValue("Ganja Arena");
    expect(field(/^address/i)).toHaveValue("4 Mill Lane");
    expect(field(/^city/i)).toHaveValue("ganja");
    await publish();
    const { point, googlePlace } = FOUND;
    expect(spots()).toMatchObject({ address: "4 Mill Lane", city: "ganja", point, googlePlace });
  });
  it("keeps the name and the city that are there already", () => {
    showNew();
    type(/^name/i, "My hall");
    type(/^city/i, "baku");
    expect(button("Find").dataset.near).toBe(JSON.stringify(CITIES[0].center));
    click("Find a park with no street");
    expect(field(/^name/i)).toHaveValue("My hall");
    expect(field(/^address/i)).toHaveValue("Ganja Arena"); // all there is to go by
    expect(field(/^city/i)).toHaveValue("baku");
  });
  it("takes the messages of the fields it fills away", () => {
    showNew();
    click("Publish venue");
    click("Find");
    expect(screen.queryByText("Name your venue")).toBeNull();
    expect(screen.queryByText("Enter the address")).toBeNull();
    expect(screen.getByText("Choose at least one sport")).toBeInTheDocument();
  });
  it("makes the spot the owner's when they move it", async () => {
    showNew();
    click("Football");
    click("Find");
    click("Change the spot");
    click("Pick");
    await publish();
    expect(spots()).toMatchObject({ point: SPOT, googlePlace: { id: "ChIJ1", ownSpot: true } });
  });
  it("forgets the place with its spot", async () => {
    showNew();
    click("Football");
    click("Find");
    click("Remove the spot");
    await publish();
    expect(spots()).toMatchObject({ point: null, googlePlace: null });
  });
});

describe("a new listing", () => {
  it("names every missing field, focuses the first and sends nothing", async () => {
    showNew();
    click("Publish venue");
    for (const message of ["Name your venue", "Choose at least one sport", "Enter the address"]) {
      expect(screen.getByText(message)).toBeInTheDocument();
    }
    // also the text of the select's empty option
    expect(field(/^city/i)).toHaveAccessibleDescription("Choose a city");
    await waitFor(() => expect(field(/^name/i)).toHaveFocus());
    expect(create).not.toHaveBeenCalled();
    type(/^name/i, "S");
    expect(screen.queryByText("Name your venue")).toBeNull();
  });

  it("focuses the first sport when that is what is missing", async () => {
    showNew();
    fillValid();
    click("Football"); // off again
    click("Publish venue");
    await waitFor(() => expect(button("Football")).toHaveFocus());
  });

  it("starts with the phone from setup, and needs one", () => {
    showNew();
    expect(field(/^phone/i)).toHaveValue("+994 00 555 01 01");
    fillValid();
    type(/^phone/i, "abc");
    click("Publish venue");
    expect(screen.getByText("Enter a phone number")).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });

  it.each([
    ["12.5", "Enter a whole number, or leave it empty"],
    ["-5", "Enter a whole number, or leave it empty"],
    ["abc", "Enter a whole number, or leave it empty"],
    ["20000", "Enter 1 to 10000, or leave it empty"],
    ["0", "Enter 1 to 10000, or leave it empty"],
  ])("refuses the price %s", async (value, message) => {
    showNew();
    fillValid();
    type(/price in manat/i, value);
    click("Publish venue");
    expect(screen.getByText(message)).toBeInTheDocument();
    await waitFor(() => expect(field(/price in manat/i)).toHaveFocus());
    expect(create).not.toHaveBeenCalled();
  });

  it("sends the price with its unit", async () => {
    showNew();
    fillValid();
    type(/price in manat/i, " 12 ");
    fireEvent.click(screen.getByRole("radio", { name: "Per visit" }));
    click("Publish venue");
    await waitFor(() =>
      expect(create).toHaveBeenCalledWith(
        { ...BODY, price: { amount: 12, unit: "visit" } },
        expect.any(String),
      ),
    );
  });

  it("counts the description", () => {
    showNew();
    expect(screen.getByText("0 / 1000")).toBeInTheDocument();
    type(/^description/i, "Turf");
    expect(screen.getByText("4 / 1000")).toBeInTheDocument();
    expect(field(/^description/i)).toHaveAttribute("maxlength", "1000");
  });

  it("publishes once for two quick taps, and takes the form out of history", async () => {
    showNew();
    fillValid();
    click("Publish venue");
    fireEvent.submit(field(/^name/i).closest("form")!);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/venue"));
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith(BODY, expect.any(String));
    expect(toast).toHaveBeenCalledWith({ message: "Venue published", variant: "success" });
    expect(refresh).toHaveBeenCalled();
  });

  it("a second try after a lost answer sends the same key, and a replay counts", async () => {
    create
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce({ id: "v1", replayed: true });
    showNew();
    fillValid();
    click("Publish venue");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Something went wrong. Try again.");
    expect(alert).toHaveTextContent("We could not confirm it was saved. It is safe to try again.");
    await waitFor(() => expect(alert).toHaveFocus());
    expect(refresh).not.toHaveBeenCalled(); // offline it would lose the input
    expect(field(/^name/i)).toHaveValue(" Sahil Park ");

    click("Publish venue");
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/venue"));
    expect(create.mock.calls[1][1]).toBe(create.mock.calls[0][1]);
    expect(toast).toHaveBeenCalledWith({ message: "Venue published", variant: "success" });
    expect(update).not.toHaveBeenCalled();
  });

  it("saves what was changed between a lost answer and the retry", async () => {
    create
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce({ id: "v1", replayed: true });
    showNew();
    fillValid();
    click("Publish venue");
    await screen.findByRole("alert");
    type(/^name/i, "Sahil Arena");
    click("Publish venue");
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/venue"));
    expect(update).toHaveBeenCalledWith("v1", { ...BODY, name: "Sahil Arena" });
  });

  it("says that nothing was saved after a clear refusal", async () => {
    create.mockRejectedValue(new ApiClientError("INVALID_INPUT", 400, "Check your details."));
    showNew();
    fillValid();
    click("Publish venue");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Check your details.");
    expect(alert).toHaveTextContent("Your venue was not saved. Nothing you entered is lost.");
  });

  it("says so at the limit", async () => {
    create.mockRejectedValue(
      new ApiClientError("VENUE_LIMIT", 409, "You can list up to 10 venues."),
    );
    showNew();
    fillValid();
    click("Publish venue");
    expect(await screen.findByRole("alert")).toHaveTextContent("You can list up to 10 venues.");
  });
});

describe("the preview", () => {
  it("needs the same valid fields", () => {
    showNew();
    click("Preview");
    expect(screen.getByText("Name your venue")).toBeInTheDocument();
    expect(screen.queryByText("Preview.")).toBeNull();
  });

  it("shows what is in the form, and Edit returns with every value", async () => {
    showNew();
    fillValid();
    type(/price in manat/i, "45");
    type(/^description/i, "Turf");
    click("Preview");
    const heading = screen.getByRole("heading", { level: 1, name: "Sahil Park" });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(screen.getByText("From 45 ₼ / hour")).toBeInTheDocument();
    expect(screen.getByText("Baku")).toBeInTheDocument();
    expect(screen.getByText("Updated today")).toBeInTheDocument();

    click("Edit");
    await waitFor(() => expect(field(/^name/i)).toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole("heading", { level: 1 })).toHaveFocus());
    expect(field(/^name/i)).toHaveValue(" Sahil Park ");
    expect(button("Football")).toHaveAttribute("aria-pressed", "true");
    expect(field(/^city/i)).toHaveValue("baku");
    expect(field(/price in manat/i)).toHaveValue("45");
    expect(field(/^description/i)).toHaveValue("Turf");
    expect(create).not.toHaveBeenCalled();
  });

  it("publishes, and shows a failure where the button is", async () => {
    create.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    showNew();
    fillValid();
    click("Preview");
    click("Publish venue");
    expect(await screen.findByRole("alert")).toHaveTextContent("It is safe to try again.");
    expect(screen.getByText("Preview.")).toBeInTheDocument();
    click("Publish venue");
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/venue"));
    expect(create).toHaveBeenCalledTimes(2);
  });

  it("gives way to the form on the phone's Back, with nothing lost", async () => {
    showNew();
    fillValid();
    click("Preview");
    expect(screen.getByText("Preview.")).toBeInTheDocument();
    window.history.back();
    await waitFor(() => expect(field(/^name/i)).toHaveValue(" Sahil Park "));
    expect(replace).not.toHaveBeenCalled();
  });

  it("goes back once for two quick taps on Edit", async () => {
    showNew();
    fillValid();
    click("Preview");
    const back = vi.spyOn(window.history, "back");
    click("Edit");
    click("Edit");
    await waitFor(() => expect(field(/^name/i)).toBeInTheDocument());
    expect(back).toHaveBeenCalledOnce();
    back.mockRestore();
  });

  it("of a live listing has only Edit until something changes", async () => {
    showEdit("preview");
    expect(screen.getByRole("heading", { level: 1, name: "Sahil Park" })).toBeInTheDocument();
    expect(screen.getByText("Updated 28 May 2026")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save changes" })).toBeNull();
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/venue");

    click("Edit");
    type(/^name/i, "Sahil Arena");
    click("Preview");
    expect(screen.getByRole("heading", { level: 1, name: "Sahil Arena" })).toBeInTheDocument();
    expect(screen.getByText("Updated today")).toBeInTheDocument();
    expect(button("Edit")).toBeInTheDocument();
    expect(button("Save changes")).toBeInTheDocument();
    click("Back"); // to the form now, not away from the changes
    await waitFor(() => expect(field(/^name/i)).toHaveValue("Sahil Arena"));
  });
});

describe("editing a listing", () => {
  it("starts with everything in it, and saves the whole of it", async () => {
    showEdit();
    expect(screen.getByRole("heading", { level: 1, name: "Edit venue" })).toBeInTheDocument();
    expect(field(/^city/i)).toHaveValue("baku");
    expect(field(/price in manat/i)).toHaveValue("80");
    type(/price in manat/i, "");
    type(/^description/i, " ");
    type(/^city/i, "ganja");
    click("Running");
    click("Tennis");
    click("Save changes");
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/venue"));
    expect(update).toHaveBeenCalledWith("v1", {
      ...BODY,
      address: VENUE.address,
      city: "ganja",
      sports: ["football", "tennis"],
    });
    expect(toast).toHaveBeenCalledWith({ message: "Changes saved", variant: "success" });
    expect(create).not.toHaveBeenCalled();
  });

  it("asks before removing, and Keep venue sends nothing", () => {
    showEdit();
    click("Remove venue");
    const sheet = screen.getByRole("dialog", { name: "Remove Sahil Park?" });
    expect(sheet).toHaveTextContent(
      "Players can't find it any more. Games already planned here keep its name and address. This cannot be undone.",
    );
    fireEvent.click(within(sheet).getByRole("button", { name: "Keep venue" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(remove).not.toHaveBeenCalled();
  });

  const confirmRemoval = () => {
    click("Remove venue");
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Remove venue" }),
    );
  };

  it("removes it and goes back to the list", async () => {
    showEdit();
    confirmRemoval();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/venue"));
    expect(remove).toHaveBeenCalledWith("v1");
    expect(toast).toHaveBeenCalledWith({ message: "Venue removed", variant: "success" });
  });

  it("counts a listing that is already gone as removed", async () => {
    remove.mockRejectedValue(new ApiClientError("NOT_FOUND", 404, "This venue is not available."));
    showEdit();
    confirmRemoval();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/venue"));
  });

  it("closes the sheet and says so when removing fails", async () => {
    remove.mockRejectedValue(new TypeError("Failed to fetch"));
    showEdit();
    confirmRemoval();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Something went wrong. Try again.");
    expect(alert).toHaveTextContent(
      "We could not confirm it was removed. It is safe to try again.",
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(replace).not.toHaveBeenCalled();
  });

  it("a new listing has nothing to remove", () => {
    showNew();
    expect(screen.queryByRole("button", { name: "Remove venue" })).toBeNull();
  });
});

describe("the amenities", () => {
  it("are chosen and taken back with a tap, and saved in the app's order", async () => {
    showNew();
    fillValid();
    click("Cafe");
    click("Showers");
    click("Parking");
    expect(button("Showers")).toHaveAttribute("aria-pressed", "true");
    click("Showers");
    expect(button("Showers")).toHaveAttribute("aria-pressed", "false");
    click("Publish venue");
    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(create.mock.calls[0]![0]).toMatchObject({ amenities: ["parking", "cafe"] });
  });
  it("of a live listing are there to change, and show in the preview", () => {
    const venue = { ...VENUE, amenities: ["lights" as const] };
    render(<ListingForm cities={CITIES} phone="+994005550101" venue={venue} />);
    expect(button("Lights")).toHaveAttribute("aria-pressed", "true");
    click("Toilets");
    click("Preview");
    expect(screen.getAllByRole("listitem").map((li) => li.lastChild?.textContent)).toEqual([
      "Toilets",
      "Lights",
    ]);
  });
});

describe("the photos", () => {
  const photo = (id: string) => ({ id, card: `/${id}/card`, wide: `/${id}/wide`, page: `/${id}` });
  const file = (name: string) => new File(["large"], name, { type: "image/jpeg" });
  const choose = (...names: string[]) =>
    fireEvent.change(screen.getByLabelText("Photo files"), {
      target: { files: names.map(file) },
    });
  const tiles = () => screen.queryAllByRole("button", { name: /^Photo \d+ of/ });
  const shown = () => tiles().map((tile) => tile.querySelector("img")!.getAttribute("src"));
  const arrive = (count: number) => waitFor(() => expect(tiles()).toHaveLength(count));
  const saved = () => waitFor(() => expect(replace).toHaveBeenCalledWith("/venue"));
  const editWith = (...ids: string[]) =>
    render(
      <ListingForm
        cities={CITIES}
        phone="+994005550101"
        venue={{ ...VENUE, photos: ids.map(photo) }}
      />,
    );
  const keys = () => addPhoto.mock.calls.map(([, , key]) => key);

  beforeEach(() => {
    let made = 0;
    URL.createObjectURL = vi.fn(() => `blob:${++made}`);
  });

  it("are optional: without one nothing about photos is sent", async () => {
    showNew();
    fillValid();
    click("Publish venue");
    await saved();
    expect(addPhoto).not.toHaveBeenCalled();
    expect(arrangePhotos).not.toHaveBeenCalled();
  });

  it("are shown at once, also in the preview, and sent in order after the venue is made", async () => {
    showNew();
    fillValid();
    choose("a.jpg", "b.jpg");
    await arrive(2);
    expect(shown()).toEqual(["blob:1", "blob:2"]);
    expect(addPhoto).not.toHaveBeenCalled();
    click("Preview");
    expect(screen.getByAltText("Photo 1 of 2, Sahil Park")).toHaveAttribute("src", "blob:1");
    click("Publish venue");
    await saved();
    expect(addPhoto).toHaveBeenCalledTimes(2);
    expect(addPhoto.mock.calls[0]!.slice(0, 2)).toEqual(["v1", SMALL]);
    expect(create.mock.invocationCallOrder[0]).toBeLessThan(addPhoto.mock.invocationCallOrder[0]!);
    // the uploads may arrive in any order, so the order is sent last
    expect(arrangePhotos).toHaveBeenCalledExactlyOnceWith("v1", keys());
    expect(new Set(keys()).size).toBe(2);
  });

  it("can't be left behind: saving waits until they are ready", async () => {
    let ready: (photo: Blob) => void = () => {};
    vi.mocked(shrinkPhoto).mockReturnValue(new Promise((done) => (ready = done)));
    showNew();
    fillValid();
    choose("a.jpg");
    expect(await screen.findByText("Adding")).toBeInTheDocument();
    expect(button("Publish venue")).toBeDisabled();
    fireEvent.submit(field(/^name/i).closest("form")!);
    expect(create).not.toHaveBeenCalled();
    ready(SMALL);
    await waitFor(() => expect(button("Publish venue")).toBeEnabled());
  });

  it("say so when a file is not a photo, and keep the ones that are", async () => {
    vi.mocked(shrinkPhoto).mockRejectedValueOnce(new Error("not a picture"));
    showNew();
    choose("notes.txt");
    expect(await screen.findByText("Choose a JPEG, PNG or WebP photo")).toBeInTheDocument();
    expect(button("Add photos")).toHaveAccessibleDescription("Choose a JPEG, PNG or WebP photo");
    vi.mocked(shrinkPhoto).mockRejectedValueOnce(new Error("not a picture"));
    choose("notes.txt", "a.jpg");
    expect(await screen.findByText(/^Some photos could not be read/)).toBeInTheDocument();
    expect(tiles()).toHaveLength(1);
  });

  it("stop at eight", async () => {
    editWith("p1", "p2", "p3", "p4", "p5", "p6");
    choose("a.jpg", "b.jpg", "c.jpg");
    await arrive(8);
    expect(await screen.findByText(/up to 8 photos, so some were left out/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Add/ })).toBeNull();
  });

  it("that fail leave the venue saved, say so, and a retry sends only what is missing", async () => {
    addPhoto.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new TypeError("offline"));
    create
      .mockResolvedValueOnce({ id: "v1", replayed: false })
      .mockResolvedValueOnce({ id: "v1", replayed: true });
    showNew();
    fillValid();
    choose("a.jpg", "b.jpg");
    await arrive(2);
    click("Publish venue");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your venue is saved, but not all of its photos. It is safe to try again.",
    );
    expect(replace).not.toHaveBeenCalled();
    expect(arrangePhotos).not.toHaveBeenCalled();
    click("Publish venue");
    await saved();
    expect(create.mock.calls[1]![1]).toBe(create.mock.calls[0]![1]); // the same venue
    const [first, second, again] = keys();
    expect(again).toBe(second); // with the same key
    expect(addPhoto).toHaveBeenCalledTimes(3);
    expect(arrangePhotos).toHaveBeenCalledExactlyOnceWith("v1", [first, second]);
  });

  it("dropped after a lost answer are taken off the venue too", async () => {
    addPhoto.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    showNew();
    fillValid();
    choose("a.jpg");
    await arrive(1);
    click("Publish venue");
    await screen.findByRole("alert");
    click("Photo 1 of 1, cover");
    click("Remove photo");
    click("Publish venue");
    await saved();
    expect(arrangePhotos).toHaveBeenCalledExactlyOnceWith("v1", []);
  });

  it("of a live listing stay when nothing about them changed", async () => {
    editWith("p1", "p2");
    expect(shown()).toEqual(["/p1", "/p2"]);
    click("Save changes");
    await saved();
    expect(addPhoto).not.toHaveBeenCalled();
    expect(arrangePhotos).not.toHaveBeenCalled();
  });

  it("get another cover, and the focus stays on it", async () => {
    editWith("p1", "p2", "p3");
    click("Photo 1 of 3, cover");
    expect(screen.queryByRole("button", { name: "Make it cover" })).toBeNull();
    click("Close");
    click("Photo 3 of 3");
    click("Make it cover");
    expect(shown()).toEqual(["/p3", "/p1", "/p2"]);
    await waitFor(() => expect(button("Photo 1 of 3, cover")).toHaveFocus());
    click("Preview"); // the order alone is a change
    click("Save changes");
    await saved();
    expect(arrangePhotos).toHaveBeenCalledExactlyOnceWith("v1", ["p3", "p1", "p2"]);
  });

  it("are removed before others are sent, which may need their room", async () => {
    editWith("p1", "p2");
    click("Photo 2 of 2");
    click("Remove photo");
    await waitFor(() => expect(button("Add more")).toHaveFocus());
    expect(arrangePhotos).not.toHaveBeenCalled(); // not before the form is saved
    choose("a.jpg");
    await arrive(2);
    click("Save changes");
    await saved();
    const [key] = keys();
    expect(arrangePhotos.mock.calls).toEqual([
      ["v1", ["p1", key]],
      ["v1", ["p1", key]],
    ]);
    const [removed] = arrangePhotos.mock.invocationCallOrder;
    expect(removed).toBeLessThan(addPhoto.mock.invocationCallOrder[0]!);
  });
});
