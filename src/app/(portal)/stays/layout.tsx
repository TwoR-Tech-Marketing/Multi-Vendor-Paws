import { VendorScreenGuard } from "@/features/vendor/presentation/VendorScreenGuard";

export default function StaysLayout({ children }: { children: React.ReactNode }) {
  return <VendorScreenGuard screen="stays">{children}</VendorScreenGuard>;
}
