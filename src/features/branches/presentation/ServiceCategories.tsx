import { useEffect, useState } from "react";
import { SkeletonField } from "@/components/ui/skeleton";
import { CategoryChoices } from "@/features/auth/presentation/TypeChoices";
import { useStrings } from "@/shared/preferences/PreferencesContext";
import { loadCategories } from "../application/section-categories";

export function ServiceCategories() {
  const strings = useStrings();
  const [items, setItems] = useState<Awaited<ReturnType<typeof loadCategories>> | null>();
  useEffect(() => {
    void loadCategories().then(setItems, () => setItems(null));
  }, []);
  if (items === undefined)
    return (
      <div role="status" aria-busy="true" aria-label={strings.common.loading}>
        <SkeletonField />
      </div>
    );
  if (!items?.length)
    return <p role="alert">{items ? strings.sections.empty : strings.errors.generic}</p>;
  return <CategoryChoices categories={items} suggest={false} />;
}
