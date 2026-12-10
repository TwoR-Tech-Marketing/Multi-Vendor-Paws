import type { Metadata } from "next";

import { AccountDeletionPublicPage } from "@/features/account-deletion/presentation/AccountDeletionPublicPage";
import { getStrings } from "@/shared/i18n/get-strings";
import { PreferencesProvider } from "@/shared/preferences/PreferencesContext";

const copy = getStrings("en").accountDeletionPublic;

export const metadata: Metadata = {
  title: copy.metaTitle,
  description: copy.metaDescription,
};

export default function AccountDeletionInfoPage() {
  return (
    <PreferencesProvider>
      <AccountDeletionPublicPage />
    </PreferencesProvider>
  );
}
