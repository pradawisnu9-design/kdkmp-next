import { loginAction } from "@/app/actions/auth";

const errorMessages: Record<string, string> = {
  credentials: "Email atau kata sandi tidak valid, atau email belum diverifikasi.",
  access: "Akun belum diaktifkan atau belum diprovisikan sebagai pengguna aplikasi.",
  configuration: "Konfigurasi Supabase belum lengkap. Hubungi administrator.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <main className="grid min-h-screen place-items-center bg-[#123b2b] px-4 py-10">
      <section className="w-full max-w-md rounded-3xl bg-white p-7 shadow-2xl sm:p-9">
        <div className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-800">KDKMP</div>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">Masuk ke dashboard</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Gunakan akun Supabase Auth yang emailnya terdaftar dan aktif pada data pengguna KDKMP.
        </p>
        {error && errorMessages[error] ? (
          <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {errorMessages[error]}
          </p>
        ) : null}
        <form action={loginAction} className="mt-6 space-y-4">
          <label className="block text-sm font-semibold text-slate-700">
            Email
            <input
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-3 font-normal outline-none focus:border-emerald-700"
              name="email"
              type="email"
              autoComplete="email"
              required
            />
          </label>
          <label className="block text-sm font-semibold text-slate-700">
            Kata sandi
            <input
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-3 font-normal outline-none focus:border-emerald-700"
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          <button className="w-full rounded-xl bg-emerald-800 px-4 py-3 font-semibold text-white hover:bg-emerald-900">
            Masuk
          </button>
        </form>
        <p className="mt-5 text-xs leading-5 text-slate-500">
          Registrasi publik dinonaktifkan. Akun harus dibuat oleh administrator melalui Supabase Auth dan dicocokkan dengan profil aplikasi.
        </p>
      </section>
    </main>
  );
}
