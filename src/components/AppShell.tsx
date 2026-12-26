import Link from "next/link";
import type { ReactNode } from "react";
import { logoutAction } from "@/app/actions/auth";

const navigation = [
  { href: "/", label: "Ringkasan", glyph: "R" },
  { href: "/tasks", label: "Tugas", glyph: "T" },
  { href: "/links", label: "Link", glyph: "L" },
  { href: "/inbox", label: "Inbox WhatsApp", glyph: "W" },
];

const archiveNavigation = [
  { href: "/archive/incoming", label: "Surat Masuk", glyph: "SM" },
  { href: "/archive/outgoing", label: "Surat Keluar", glyph: "SK" },
  { href: "/archive/new", label: "Tambah Dokumen", glyph: "+" },
];

const roleLabels: Record<string, string> = {
  super_admin: "Super Admin",
  area_admin: "Admin Wilayah",
  manager: "Manajer KDKMP",
};

export function AppShell({
  user,
  children,
}: {
  user: { name: string; role: string };
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="flex flex-col border-b border-emerald-950/10 bg-[#123b2b] text-white lg:min-h-screen lg:border-b-0 lg:border-r">
        <div className="px-5 py-5">
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-200">KDKMP</div>
          <div className="mt-1 text-lg font-bold">Manager Dashboard</div>
        </div>
        <nav className="flex gap-2 overflow-x-auto px-3 pb-3 lg:flex-col lg:px-3 lg:py-4">
          {navigation.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-emerald-50 transition hover:bg-white/10"
            >
              <span className="grid size-7 place-items-center rounded-lg bg-white/10 text-xs font-bold">{item.glyph}</span>
              {item.label}
            </Link>
          ))}
          <div className="hidden px-3 pt-3 text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-200 lg:block">
            EBITDA MATRIX
          </div>
          <Link
            href="/revenue"
            className="flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-emerald-50 transition hover:bg-white/10 lg:ml-3"
          >
            <span className="grid size-7 place-items-center rounded-lg bg-white/10 text-xs font-bold">Rp</span>
            Input Revenue &amp; HPP
          </Link>
          <Link
            href="/pengeluaran"
            className="flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-emerald-50 transition hover:bg-white/10 lg:ml-3"
          >
            <span className="grid size-7 place-items-center rounded-lg bg-white/10">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-4" stroke="currentColor" strokeWidth="1.7">
                <rect x="3" y="6" width="18" height="13" rx="2" />
                <path d="M3 10h18m-5 4h2" strokeLinecap="round" />
                <path d="M7 6V4.5h10V6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            Pengeluaran
          </Link>
          <Link
            href="/pemasukan-lainnya"
            className="flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-emerald-50 transition hover:bg-white/10 lg:ml-3"
          >
            <span className="grid size-7 place-items-center rounded-lg bg-white/10">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-4" stroke="currentColor" strokeWidth="1.7">
                <rect x="3" y="6" width="18" height="13" rx="2" />
                <path d="M3 10h18m-5 4h2M12 16V8m-3 3 3-3 3 3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            Pemasukan Lainnya
          </Link>
          <div className="hidden px-3 pt-3 text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-200 lg:block">
            E-Arsip Digital
          </div>
          {archiveNavigation.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-emerald-50 transition hover:bg-white/10"
            >
              <span className="grid size-7 place-items-center rounded-lg bg-white/10 text-[10px] font-bold">{item.glyph}</span>
              {item.label}
            </Link>
          ))}
          <div className="hidden px-3 pt-3 text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-200 lg:block">
            OPERASIONAL / STOK
          </div>
          <Link
            href="/stock-opname"
            className="flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-emerald-50 transition hover:bg-white/10"
          >
            <span className="grid size-7 place-items-center rounded-lg bg-white/10">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-4" stroke="currentColor" strokeWidth="1.7">
                <path d="m3.75 7.25 8.25-4.5 8.25 4.5v9.5L12 21.25l-8.25-4.5v-9.5Z" strokeLinejoin="round" />
                <path d="m3.9 7.35 8.1 4.4 8.1-4.4M12 11.75v9.1" strokeLinejoin="round" />
              </svg>
            </span>
            Stock Opname
          </Link>
        </nav>
        <div className="mt-auto hidden border-t border-white/10 p-4 lg:block">
          <div className="truncate text-sm font-semibold">{user.name}</div>
          <div className="mt-1 text-xs text-emerald-100">{roleLabels[user.role] ?? user.role}</div>
          <form action={logoutAction} className="mt-4">
            <button className="w-full rounded-lg border border-white/20 px-3 py-2 text-left text-sm text-emerald-50 hover:bg-white/10">
              Keluar
            </button>
          </form>
        </div>
      </aside>
      <main className="min-w-0">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4 sm:px-8">
          <div className="text-sm font-semibold text-slate-700">Ruang kerja KDKMP</div>
          <div className="flex items-center gap-3">
            <span className="hidden text-right sm:block">
              <span className="block text-sm font-semibold">{user.name}</span>
              <span className="block text-xs text-slate-500">{roleLabels[user.role] ?? user.role}</span>
            </span>
            <form action={logoutAction} className="lg:hidden">
              <button className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">
                Keluar
              </button>
            </form>
          </div>
        </header>
        <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-8 sm:py-8">{children}</div>
      </main>
    </div>
  );
}
