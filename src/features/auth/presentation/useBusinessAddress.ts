import { useEffect, useRef, useState } from "react";
import { createAddressSearch, locateBusiness } from "../application/signup-places";
import type { ContactAddressLocation } from "../domain/types";

type Suggestion = Awaited<ReturnType<ReturnType<typeof createAddressSearch>>>[number];
type Status = "idle" | "locating" | "selecting" | "locationFailed" | "addressFallback";

export function useBusinessAddress(
  locale: string, change: (address: string, location?: ContactAddressLocation) => void,
  setPending: (pending: boolean) => void,
) {
  const [search] = useState(createAddressSearch);
  const [options, setOptions] = useState<Suggestion[]>([]);
  const [active, setActive] = useState(-1);
  const [status, setStatus] = useState<Status>("idle");
  const revision = useRef(0);
  const timer = useRef<number>(undefined);

  useEffect(() => () => {
    revision.current++;
    window.clearTimeout(timer.current);
  }, []);

  function close() {
    window.clearTimeout(timer.current);
    setOptions([]);
    setActive(-1);
  }

  function edit(value: string) {
    const id = ++revision.current;
    close();
    setPending(false);
    setStatus("idle");
    change(value);
    if (value.trim().length < 2) return;
    timer.current = window.setTimeout(async () => {
      try {
        const results = await search(value.trim(), locale);
        if (id === revision.current) setOptions(results);
      } catch {
        if (id === revision.current) setStatus("addressFallback");
      }
    }, 250);
  }

  async function pick(option?: Suggestion) {
    const id = ++revision.current;
    close();
    setPending(true);
    setStatus(option ? "selecting" : "locating");
    try {
      const point = await (option ? option.resolve() : locateBusiness(locale));
      if (id !== revision.current) return;
      change(point.formattedAddress, point);
      setStatus("idle");
    } catch {
      if (id === revision.current) setStatus(option ? "addressFallback" : "locationFailed");
    } finally {
      if (id === revision.current) setPending(false);
    }
  }

  function dismiss() {
    if (status === "idle") revision.current++;
    close();
  }

  function move(point: ContactAddressLocation) {
    revision.current++;
    setPending(false);
    setStatus("idle");
    change(point.formattedAddress, point);
  }

  return { options, active, setActive, status, edit, pick, dismiss, move };
}
