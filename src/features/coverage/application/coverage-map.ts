import { validCenter, type Zone } from "../domain/form";
import { createCoverageMap } from "../infrastructure/coverage-map";

export async function connectCoverageMap(
  host: HTMLElement, search: HTMLElement | null,
  options: Parameters<typeof createCoverageMap>[2], signal: AbortSignal,
) {
  const update = await createCoverageMap(host, search, options, signal);
  return (zone: Zone) => {
    if (validCenter(zone)) update(zone);
  };
}
