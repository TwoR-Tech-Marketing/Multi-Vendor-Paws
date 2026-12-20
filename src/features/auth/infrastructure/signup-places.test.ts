import { afterEach, expect, it, vi } from "vitest";
import { createAddressSearch, lookupCenter } from "./signup-places";

afterEach(() => vi.unstubAllGlobals());

it("restricts suggestions to Egypt, reuses the session and resolves the selected place", async () => {
  const point = { lat: 30, lng: 31 };
  const place = {
    id: "id", formattedAddress: "القاهرة", location: { toJSON: () => point },
    fetchFields: vi.fn(async () => ({})),
  };
  const fetchAutocompleteSuggestions = vi.fn(async (request: { sessionToken: object }) => ({
    token: request.sessionToken,
    suggestions: [{ placePrediction: { text: "القاهرة", toPlace: () => place } }],
  }));
  const maps = {
    Map: class {},
    importLibrary: vi.fn(async () => ({
      AutocompleteSessionToken: class {},
      AutocompleteSuggestion: { fetchAutocompleteSuggestions },
    })),
  };
  vi.stubGlobal("window", { google: { maps } });
  const search = createAddressSearch();
  await search("ال", "ar");
  const [option] = await search("الق", "ar");
  expect(maps.importLibrary).toHaveBeenCalledWith("places");
  const calls = fetchAutocompleteSuggestions.mock.calls;
  expect(calls[1][0]).toMatchObject({ input: "الق", language: "ar", includedRegionCodes: ["eg"] });
  expect(calls[1][0].sessionToken).toBe(calls[0][0].sessionToken);
  expect(await option.resolve()).toEqual({ ...point, placeId: place.id, formattedAddress: place.formattedAddress });
  await search("ال", "ar");
  expect(calls[2][0].sessionToken).not.toBe(calls[0][0].sessionToken);
});

it("looks up the review address for the selected center in the current language", async () => {
  const geocode = vi.fn(async () => ({ results: [{ formatted_address: "القاهرة" }] }));
  const maps = { Map: class {}, Geocoder: class { geocode = geocode; } };
  vi.stubGlobal("window", { google: { maps } });
  const location = { lat: 30, lng: 31 };
  expect(await lookupCenter(location, "ar")).toBe("القاهرة");
  expect(geocode).toHaveBeenCalledWith({ location, language: "ar" });
});
