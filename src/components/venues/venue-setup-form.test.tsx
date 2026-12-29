// src/components/venues/venue-setup-form.test.tsx
// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectOwner } from "@/components/auth/owner-goes-home";
import { ApiClientError } from "@/lib/api/client";
import { venuesClient } from "@/lib/venues/client";
import { VenueSetupForm } from "./venue-setup-form";

const { push, replace, refresh } = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace, refresh }) }));
vi.mock("@/lib/venues/client", () => ({ venuesClient: { createProfile: vi.fn() } }));
vi.mock("@/components/auth/owner-goes-home", () => ({ expectOwner: vi.fn() }));

const createProfile = vi.mocked(venuesClient.createProfile);
const name = () => screen.getByLabelText(/business name/i);
const phone = () => screen.getByLabelText(/phone/i);
const type = (input: HTMLElement, value: string) => fireEvent.change(input, { target: { value } });
const submit = () => fireEvent.click(screen.getByRole("button", { name: /continue/i }));
function fillValid() {
  type(name(), " Sahil Sports ");
  type(phone(), "+994 00 555 01 01");
}

beforeEach(() => {
  vi.resetAllMocks();
  createProfile.mockResolvedValue(undefined);
});

describe("VenueSetupForm", () => {
  it("says what the account is for", () => {
    render(<VenueSetupForm />);
    expect(
      screen.getByText(
        "This account manages venues only. To play or organize games, sign up with another email.",
      ),
    ).toBeInTheDocument();
  });

  it("names both missing fields, focuses the first and sends nothing", async () => {
    render(<VenueSetupForm />);
    submit();
    expect(screen.getByText("Enter your business name")).toBeInTheDocument();
    expect(screen.getByText("Enter a phone number")).toBeInTheDocument();
    await waitFor(() => expect(name()).toHaveFocus());
    expect(createProfile).not.toHaveBeenCalled();
  });

  it("refuses a phone that is not a number, until it is changed", async () => {
    render(<VenueSetupForm />);
    fillValid();
    type(phone(), "abc");
    submit();
    expect(screen.queryByText("Enter your business name")).not.toBeInTheDocument();
    expect(phone()).toHaveAccessibleDescription("Enter a phone number");
    expect(phone()).toBeInvalid();
    await waitFor(() => expect(phone()).toHaveFocus());
    type(phone(), "1234");
    expect(phone()).toBeValid();
    expect(createProfile).not.toHaveBeenCalled();
  });

  it("saves the cleaned details once for two quick taps, then opens the venues", async () => {
    render(<VenueSetupForm />);
    fillValid();
    const button = screen.getByRole("button", { name: /continue/i });
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/venue/listings/new"));
    // the button stays locked while the next page loads
    fireEvent.submit(name().closest("form")!);
    expect(createProfile).toHaveBeenCalledTimes(1);
    expect(createProfile).toHaveBeenCalledWith({
      businessName: "Sahil Sports",
      contactPhone: "+994005550101",
    });
    expect(replace).toHaveBeenCalledTimes(1);
  });

  it("sends an account that already plays to its own side", async () => {
    createProfile.mockRejectedValue(new ApiClientError("WRONG_ACCOUNT_TYPE", 403, "No."));
    render(<VenueSetupForm />);
    fillValid();
    submit();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/app"));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps the input after a clear refusal, and can send again", async () => {
    createProfile.mockRejectedValueOnce(
      new ApiClientError("UNAUTHORIZED", 401, "Sign in to continue."),
    );
    render(<VenueSetupForm />);
    fillValid();
    submit();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Sign in to continue.");
    expect(alert).toHaveTextContent("Your details were not saved. Nothing you entered is lost.");
    await waitFor(() => expect(alert).toHaveFocus());
    expect(name()).toHaveValue(" Sahil Sports ");
    expect(phone()).toHaveValue("+994 00 555 01 01");
    expect(refresh).not.toHaveBeenCalled(); // offline it would lose the input
    expect(expectOwner).not.toHaveBeenCalled(); // Back still leads to the choice of sports

    submit();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/venue/listings/new"));
    expect(expectOwner).toHaveBeenCalled(); // and now it doesn't
  });

  it.each([
    ["no answer", new TypeError("Failed to fetch")],
    ["a server error", new ApiClientError("UNEXPECTED", 500, "Something went wrong. Try again.")],
  ])("does not claim that nothing was saved after %s", async (_, err) => {
    createProfile.mockRejectedValue(err);
    render(<VenueSetupForm />);
    fillValid();
    submit();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Something went wrong. Try again.");
    expect(alert).toHaveTextContent("We could not confirm it was saved. It is safe to try again.");
  });

  it("Back goes to the intent screen and writes nothing", () => {
    render(<VenueSetupForm />);
    fillValid();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(push).toHaveBeenCalledWith("/intent");
    expect(createProfile).not.toHaveBeenCalled();
  });

  it("Back keeps the game of an invite link", () => {
    window.history.replaceState(null, "", "/venue/setup?next=%2Fapp%2Fgames%2F1");
    render(<VenueSetupForm />);
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(push).toHaveBeenCalledWith("/intent?next=%2Fapp%2Fgames%2F1");
    window.history.replaceState(null, "", "/");
  });
});
