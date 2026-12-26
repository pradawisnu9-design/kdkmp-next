import { PemasukanLainnyaClient } from "@/components/PemasukanLainnyaClient";
import { getAccessibleKdkmps } from "@/lib/auth/queries";
import { requireAppContext } from "@/lib/auth/session";
import { todayInJakarta } from "@/lib/date";
import { getPemasukanLainnyaEntries } from "@/lib/pemasukan-lainnya-data";

export const dynamic = "force-dynamic";

export default async function PemasukanLainnyaPage() {
  const context = await requireAppContext();
  const today = todayInJakarta();
  const units = await getAccessibleKdkmps(context);
  const incomeData = await getPemasukanLainnyaEntries(context, units, today);

  return (
    <PemasukanLainnyaClient
      initialDate={today}
      units={units}
      initialEntries={incomeData.entries}
      fallbackMode={incomeData.fallbackMode}
    />
  );
}
