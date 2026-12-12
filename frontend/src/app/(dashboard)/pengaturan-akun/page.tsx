"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ApiError, apiFetch, apiPatch, clearSession, rolePaths, type AppRole } from "@/lib/api-client";

const roleLabels: Record<AppRole, string> = {
  ADMIN: "Admin", DOCTOR: "Dokter", MEDICAL_RECORDS: "Rekam Medis", CLINIC_HEAD: "Kepala Klinik",
};

export default function AccountSettings() {
  const router = useRouter();
  const [user, setUser] = useState<{ name: string; username: string; role: AppRole }>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    apiFetch<NonNullable<typeof user>>("/auth/me", { signal: controller.signal }).then(setUser).catch((err: unknown) => {
      if (controller.signal.aborted) return;
      if (err instanceof ApiError && err.status === 401) {
        clearSession();
        router.replace("/login");
      } else setError(err instanceof Error ? err.message : "Akun tidak dapat dimuat.");
    });
    return () => controller.abort();
  }, [router]);

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError("");
    const form = new FormData(event.currentTarget);
    const currentPassword = form.get("currentPassword");
    const newPassword = form.get("newPassword");
    if (newPassword !== form.get("confirmPassword")) {
      setError("Konfirmasi kata sandi tidak cocok.");
      return;
    }
    setBusy(true);
    try {
      await apiPatch("/auth/password", { currentPassword, newPassword });
      clearSession();
      router.replace("/login");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearSession();
        router.replace("/login");
      } else setError(err instanceof Error ? err.message : "Kata sandi tidak dapat diubah.");
      setBusy(false);
    }
  }

  return <main className="mx-auto max-w-xl space-y-5 px-4 py-8 sm:px-6">
    {user && <Link href={rolePaths[user.role]} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline underline-offset-4">Kembali ke dashboard</Link>}
    <h1 className="text-3xl font-bold text-slate-950">Pengaturan akun</h1>
    {!user && (error ? <p role="alert">{error}</p> : <p role="status">Memuat akun…</p>)}
    {user && <>
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-xl font-semibold">Profil</h2>
        <dl className="mt-3 space-y-2 text-sm">
          <div><dt className="text-slate-600">Nama lengkap</dt><dd className="break-words font-medium">{user.name}</dd></div>
          <div><dt className="text-slate-600">Nama pengguna</dt><dd className="break-words font-medium">{user.username}</dd></div>
          <div><dt className="text-slate-600">Peran</dt><dd className="font-medium">{roleLabels[user.role]}</dd></div>
        </dl>
      </section>
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-xl font-semibold">Ganti kata sandi</h2>
        <p id="password-hint" className="mt-1 text-sm text-slate-600">Gunakan 15–128 karakter. Setelah disimpan, kamu perlu masuk lagi di perangkat ini.</p>
        <form method="post" className="mt-4 space-y-4" onSubmit={changePassword}>
          <fieldset className="space-y-3" disabled={busy}>
            <legend className="sr-only">Kata sandi akun</legend>
            {[["currentPassword", "Kata sandi saat ini"], ["newPassword", "Kata sandi baru"], ["confirmPassword", "Konfirmasi kata sandi baru"]].map(([name, label]) => <label key={name} className="block text-sm font-medium">
              {label}
              <input type="password" name={name} required autoComplete={name === "currentPassword" ? "current-password" : "new-password"}
                minLength={name === "currentPassword" ? undefined : 15} maxLength={name === "currentPassword" ? 256 : 128}
                aria-describedby={name === "newPassword" ? "password-hint" : undefined}
                className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>)}
          </fieldset>
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
          <Button type="submit" size="lg" disabled={busy}>{busy ? "Menyimpan…" : "Simpan kata sandi"}</Button>
        </form>
      </section>
    </>}
  </main>;
}
