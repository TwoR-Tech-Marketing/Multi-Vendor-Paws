import { loadMaps, type PlaceSelection } from "@/features/coverage/infrastructure/maps-sdk";
import type { ContactAddressLocation } from "../domain/types";

export async function attachAddressSearch(
  host: HTMLElement, locale: string, placeholder: string, signal: AbortSignal,
  select: (location: ContactAddressLocation) => void, fail: () => void,
) {
  const maps = await loadMaps(locale);
  const { PlaceAutocompleteElement } = await maps.importLibrary("places");
  signal.throwIfAborted();
  const input = new PlaceAutocompleteElement({
    includedRegionCodes: ["eg"], requestedLanguage: locale,
  });
  input.placeholder = placeholder;
  input.setAttribute("aria-label", placeholder);
  let revision = 0;
  input.addEventListener("gmp-error", fail, { signal });
  input.addEventListener("gmp-select", async event => {
    const current = ++revision;
    try {
      const place = (event as PlaceSelection).placePrediction.toPlace();
      await place.fetchFields({ fields: ["id", "location", "formattedAddress"] });
      if (signal.aborted || current !== revision) return;
      if (!place.location || !place.id || !place.formattedAddress) return fail();
      select({ ...place.location.toJSON(), placeId: place.id, formattedAddress: place.formattedAddress });
    } catch {
      if (!signal.aborted && current === revision) fail();
    }
  }, { signal });
  host.replaceChildren(input);
  signal.addEventListener("abort", () => input.remove());
  return () => { revision++; };
}

export async function lookupCenter(location: { lat: number; lng: number }, language: string) {
  const maps = await loadMaps(language);
  const { results } = await new maps.Geocoder().geocode({ location, language });
  return results[0]?.formatted_address;
}
