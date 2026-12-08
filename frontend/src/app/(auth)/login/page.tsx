"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Eye, EyeOff, LoaderCircle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiPost, rolePaths, saveSession, type AppRole } from "@/lib/api-client";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setError("");
    setLoading(true);
    try {
      const result = await apiPost<{ token: string; user: { id: number; name: string; username: string; role: AppRole; doctorId: number | null } }>("/auth/login", { username, password });
      if (!Object.hasOwn(rolePaths, result.user.role)) throw new Error("Peran akun tidak dikenali. Hubungi administrator klinik.");
      saveSession(result.token, result.user);
      router.replace(rolePaths[result.user.role]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login gagal. Periksa kembali data akun.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-dvh flex-col bg-[#fafbfe] text-slate-900 md:flex-row">
      <section aria-labelledby="login-title" className="flex flex-1 flex-col px-6 py-4 sm:px-10 lg:px-16">
        <Link href="/" className="inline-flex w-fit items-center gap-2 rounded-md text-sm text-slate-600 transition-colors hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700">
          <ArrowLeft size={16} aria-hidden="true" /> Kembali ke website
        </Link>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-4">
          <div className="mb-5 flex items-center gap-3">
            <Image src="/images/logo-fenida.webp" alt="Logo Klinik Fenida" width={48} height={48} />
            <div>
              <p className="text-base font-bold text-[#174b83]">Klinik Fenida</p>
              <p className="mt-0.5 text-xs text-slate-500">Portal petugas</p>
            </div>
          </div>

          <h1 id="login-title" className="text-3xl font-normal leading-tight tracking-tight">Selamat datang kembali.</h1>
          <p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">Masuk ke akun Anda untuk melanjutkan pelayanan di Klinik Fenida.</p>

          <form onSubmit={submit} aria-busy={loading} className="mt-5 space-y-3">
            <div>
              <label htmlFor="username" className="mb-2 block text-sm font-medium text-slate-700">Username</label>
              <input id="username" name="username" required autoComplete="username" autoCapitalize="none" spellCheck={false} value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Masukkan username Anda" className="w-full rounded-2xl border border-slate-200 bg-slate-100/60 p-4 text-sm outline-none transition-colors focus:border-blue-500 focus:bg-blue-50/60 focus:ring-2 focus:ring-blue-100" />
            </div>
            <div>
              <label htmlFor="password" className="mb-2 block text-sm font-medium text-slate-700">Password</label>
              <div className="relative rounded-2xl border border-slate-200 bg-slate-100/60 transition-colors focus-within:border-blue-500 focus-within:bg-blue-50/60 focus-within:ring-2 focus-within:ring-blue-100">
                <input id="password" name="password" required autoComplete="current-password" type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Masukkan password Anda" className="w-full rounded-2xl bg-transparent p-4 pr-14 text-sm outline-none" />
                <button type="button" aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"} aria-pressed={showPassword} aria-controls="password" onClick={() => setShowPassword(!showPassword)} className="absolute inset-y-1 right-1 flex w-11 items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-700">
                  {showPassword ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
                </button>
              </div>
            </div>
            <p className="text-xs leading-5 text-slate-500">Akses admin, dokter, petugas rekam medis, dan kepala klinik mengikuti peran akun Anda.</p>
            {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
            <Button type="submit" disabled={loading} aria-busy={loading} className="h-12 w-full rounded-2xl text-sm font-semibold">
              {loading ? <><LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" /> Memeriksa akun...</> : <>Masuk <ArrowRight size={18} aria-hidden="true" /></>}
            </Button>
          </form>

          <p className="mt-3 text-center text-xs leading-5 text-slate-500">Lupa password atau belum memiliki akun?<br />Hubungi administrator Klinik Fenida.</p>
          <div className="my-4 flex items-center gap-4" aria-hidden="true"><span className="h-px flex-1 bg-slate-200" /><span className="text-xs text-slate-400">Untuk pasien</span><span className="h-px flex-1 bg-slate-200" /></div>
          <Link href="/pendaftaran" className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-slate-200 text-sm font-medium transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700">Daftar kunjungan tanpa akun <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>

        <p className="text-center text-xs text-slate-400">Sistem Informasi Klinik Fenida</p>
      </section>

      <section aria-label="Pelayanan Klinik Fenida" className="relative hidden flex-1 p-4 md:block">
        <div className="sticky top-4 h-[calc(100dvh-2rem)] overflow-hidden rounded-3xl bg-[#163c57]">
          <Image src="/images/clinic-examination.webp" alt="Ruang pelayanan dan pemeriksaan Klinik Fenida" fill sizes="50vw" loading="eager" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0c253f]/95 via-[#0c253f]/20 to-[#0c253f]/10" />
          <div className="absolute left-7 top-7 flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-4 py-2.5 text-xs text-white backdrop-blur-xl"><ShieldCheck size={16} aria-hidden="true" /> Portal internal klinik</div>
          <div className="absolute inset-x-0 bottom-0 p-7 lg:p-10">
            <p className="mb-4 text-sm text-white/75">Melayani dengan sepenuh hati</p>
            <h2 className="max-w-lg text-3xl font-normal leading-tight tracking-tight text-white lg:text-5xl">Pelayanan yang baik<br />dimulai dari sini.</h2>
            <p className="mt-5 max-w-sm text-sm leading-7 text-white/75">Satu ruang kerja untuk mendukung setiap langkah pelayanan pasien.</p>
            <div className="mt-8 rounded-3xl border border-white/25 bg-white/15 p-5 text-white backdrop-blur-xl lg:p-6">
              <div className="flex items-center gap-3"><ShieldCheck size={22} aria-hidden="true" /><p className="text-sm font-medium">Akses sesuai tanggung jawab</p></div>
              <p className="mt-3 text-sm leading-7 text-white/80">Gunakan akun pribadi Anda. Jaga kerahasiaan data pasien dan keluar dari sistem setelah selesai bertugas.</p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
