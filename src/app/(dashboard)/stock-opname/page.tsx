import { StockOpnameClient } from "@/components/StockOpnameClient";
import { todayInJakarta } from "@/lib/date";

export const dynamic = "force-dynamic";

export default function StockOpnamePage() {
  return <StockOpnameClient initialDate={todayInJakarta()} />;
}
