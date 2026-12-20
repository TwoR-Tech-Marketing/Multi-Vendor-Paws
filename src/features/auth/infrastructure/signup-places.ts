import { loadMaps } from "@/features/coverage/infrastructure/maps-sdk";
import type { ContactAddressLocation } from "../domain/types";

export function createAddressSearch() {
  let sessionToken: object | undefined;
  return async (input: string, language: string) => {
    const maps = await loadMaps(language);
    const { AutocompleteSessionToken, AutocompleteSuggestion } = await maps.importLibrary("places");
    sessionToken ??= new AutocompleteSessionToken();
    const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
      input, language, includedRegionCodes: ["eg"], sessionToken,
    });
    return suggestions.flatMap(({ placePrediction }) => {
      if (!placePrediction) return [];
      return [{
        label: placePrediction.text.toString(),
        async resolve(): Promise<ContactAddressLocation> {
          sessionToken = undefined;
          const place = placePrediction.toPlace();
          await place.fetchFields({ fields: ["id", "location", "formattedAddress"] });
          if (!place.location || !place.id || !place.formattedAddress) throw new Error("Incomplete place");
          return { ...place.location.toJSON(), placeId: place.id, formattedAddress: place.formattedAddress };
        },
      }];
    });
  };
}

async function geocode(location: { lat: number; lng: number }, language: string) {
  const maps = await loadMaps(language);
  const { results } = await new maps.Geocoder().geocode({ location, language });
  return results[0];
}

export async function lookupCenter(location: { lat: number; lng: number }, language: string) {
  return (await geocode(location, language))?.formatted_address;
}

export async function locateBusiness(language: string): Promise<ContactAddressLocation> {
  const { coords } = await new Promise<GeolocationPosition>((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 10000 }));
  const point = { lat: coords.latitude, lng: coords.longitude };
  const result = await geocode(point, language);
  if (!result?.formatted_address) throw new Error("No address");
  return { ...point, formattedAddress: result.formatted_address, placeId: result.place_id };
}
