import { describe, expect, it } from "vitest";
import { initialSignupArea, signupLocationFields, updateSignupZone } from "./signup-location";

const empty = initialSignupArea();
const selected = updateSignupZone(empty, { lat: 30, lng: 31 });
const address = "Cairo, Egypt";
const place = { lat: 30, lng: 31, formattedAddress: address, placeId: "place" };

describe("step two and signup payload", () => {
  it("blocks the default map, even after choosing a radius or a business address", () => {
    expect(signupLocationFields("store", empty, address)).toBeNull();
    const radiusOnly = updateSignupZone(empty, { radiusMeters: 2000 });
    expect(signupLocationFields("store", radiusOnly, address, place)).toBeNull();
  });

  it.each([{ lat: 91 }, { lng: NaN }, { radiusMeters: 499 }])("blocks invalid zones %o", patch => {
    expect(signupLocationFields("store", updateSignupZone(selected, patch), address)).toBeNull();
  });

  it("sends the chosen center and place", () => {
    expect(signupLocationFields("store", selected, address, place)).toEqual({
      deliveryCoverage: { mode: "zone", zone: { lat: 30, lng: 31, radiusMeters: 5000 }, governorateIds: [] },
      contactAddressLocation: place,
    });
  });

  it("requires governorates and excludes inactive zone data", () => {
    const draft = { ...selected.draft, mode: "governorates" as const };
    expect(signupLocationFields("store", { ...selected, draft }, address)).toBeNull();
    draft.governorateIds = ["id"];
    expect(signupLocationFields("store", { ...selected, draft }, address)).toEqual({
      deliveryCoverage: { mode: "governorates", governorateIds: ["id"], zone: null },
    });
  });

  it("omits coverage after switching vendor types and preserves a selected place", () => {
    expect(signupLocationFields("doctor", selected, address, place)).toEqual({ contactAddressLocation: place });
  });

  it("omits location for free text or an edited selection", () => {
    expect(signupLocationFields("clinic", empty, address)).toEqual({});
    expect(signupLocationFields("groomer", empty, "Different address", place)).toEqual({});
  });
});
