import { PengeluaranClient } from "@/components/PengeluaranClient";
import { getAccessibleKdkmps } from "@/lib/auth/queries";
import { requireAppContext } from "@/lib/auth/session";
import { todayInJakarta } from "@/lib/date";
import { getPengeluaranEntries } from "@/lib/pengeluaran-data";

export const dynamic = "force-dynamic";

export default async function PengeluaranPage() {
  const context = await requireAppContext();
  const today = todayInJakarta();
  const units = await getAccessibleKdkmps(context);
  const expenseData = await getPengeluaranEntries(context, units, today);

  return (
    <PengeluaranClient
      initialDate={today}
      units={units}
      initialEntries={expenseData.entries}
      fallbackMode={expenseData.fallbackMode}
    />
  );
}
