import Link from "next/link";
import { ArchiveDocumentForm } from "@/components/ArchiveDocumentForm";
import { getAccessibleKdkmps } from "@/lib/auth/queries";
import { requireAppContext } from "@/lib/auth/session";

export default async function NewArchiveDocumentPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const context = await requireAppContext();
  const [units, params] = await Promise.all([
    getAccessibleKdkmps(context),
    searchParams,
  ]);
  const defaultType = params.type === "outgoing" ? "outgoing" : "incoming";

  return (
    <div>
      <p className="text-sm font-semibold text-emerald-800">E-Arsip Digital</p>
      <h1 className="mt-1 text-3xl font-bold text-slate-900">Tambah Dokumen</h1>
      <p className="mt-2 text-sm text-slate-500">Lengkapi informasi surat, lalu unggah berkas atau simpan tautan dokumen.</p>

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
        {units.length === 0 ? (
          <div>
            <p className="text-sm text-amber-800">Akun ini belum memiliki KDKMP yang dapat dikelola.</p>
            <Link href="/archive/incoming" className="mt-3 inline-block text-sm font-semibold text-emerald-800">Kembali ke arsip</Link>
          </div>
        ) : (
          <ArchiveDocumentForm
            units={units}
            role={context.profile.role}
            defaultType={defaultType}
          />
        )}
      </section>
    </div>
  );
}
