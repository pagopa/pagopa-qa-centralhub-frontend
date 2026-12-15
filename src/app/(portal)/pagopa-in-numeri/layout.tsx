import type { ReactNode } from "react";
import { RouteGuard } from "@/components/auth/RouteGuard";

export default function PagopaNumbersLayout({ children }: { children: ReactNode }) {
  return <RouteGuard action="view:pagopa_numbers">{children}</RouteGuard>;
}
