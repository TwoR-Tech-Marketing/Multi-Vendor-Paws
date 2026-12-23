import { useSetupProgress } from "@/features/vendor/presentation/useSetupProgress";
import { useEffect, useState } from "react";
import { useStrings } from "@/shared/preferences/PreferencesContext";
import { hotelError } from "./hotel-copy";

export function useHotelData<T>(load: () => Promise<T>) {
  const { refresh: refreshSetup } = useSetupProgress();
  const [data, setData] = useState<T>();
  const [failure, setFailure] = useState<unknown>();
  const [version, setVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const strings = useStrings();

  useEffect(() => {
    let live = true;
    load().then(value => {
      if (live) setData(value);
    }).catch(error => {
      if (live) setFailure(error);
    });
    return () => { live = false; };
  }, [load, version]);

  function reset() {
    setFailure(undefined);
    setSaved(false);
  }

  function reload() {
    setFailure(undefined);
    setData(undefined);
    setVersion(v => v + 1);
  }

  async function run(write: () => Promise<unknown>, done?: () => void) {
    reset();
    setSaving(true);
    try {
      await write();
      refreshSetup();
      done?.();
      setSaved(true);
      reload();
    } catch (error) {
      setFailure(error);
    } finally {
      setSaving(false);
    }
  }

  const error = failure ? hotelError(failure, strings) : null;
  return { data, error, reload, run, saving, saved, reset };
}
