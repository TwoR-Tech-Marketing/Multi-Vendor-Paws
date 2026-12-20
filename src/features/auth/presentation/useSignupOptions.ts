import { useEffect, useMemo, useState } from "react";
import { loadSignupOptions } from "../application/vendor-signup";
import { DEFAULT_OPTIONS } from "../domain/signup-options";
import { usePreferences } from "@/shared/preferences/PreferencesContext";

export function useSignupOptions() {
  const { locale } = usePreferences();
  const [options, setOptions] = useState(DEFAULT_OPTIONS);
  const [category, setCategory] = useState({ serviceCategoryId: "", categorySuggestion: "" });
  useEffect(() => {
    let active = true;
    void loadSignupOptions().then(data => {
      if (active) setOptions(data);
    });
    return () => { active = false; };
  }, []);

  const categories = useMemo(() => options.categories.map(item => ({
    value: item.id,
    label: locale === "ar" ? item.nameAr : item.nameEn,
  })), [options.categories, locale]);
  return { signupTypes: options.signupTypes, categories, category, setCategory };
}
