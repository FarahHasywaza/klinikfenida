"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, LockKeyhole, UserRound } from "lucide-react";
import { apiPost, rolePaths, saveSession } from "@/lib/api-client";

type Role = "ADMIN" | "DOCTOR" | "MEDICAL_RECORDS" | "CLINIC_HEAD";
const roles: { id: Role; label: string }[] = [{ id: "ADMIN", label: "Admin / Petugas" }, { id: "DOCTOR", label: "Dokter" }, { id: "MEDICAL_RECORDS", label: "Rekam Medis" }, { id: "CLINIC_HEAD", label: "Kepala Klinik" }];

export default function LoginPage() {
  const router = useRouter();
  const [role, setRole] = useState<Role>("ADMIN");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const queryRole = new URLSearchParams(window.location.search).get("role") as Role | null;
    if (queryRole && roles.some((item) => item.id === queryRole)) setRole(queryRole);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setLoading(true);
    try {
      const result = await apiPost<{ token: string; user: { id: number; name: string; username: string; role: Role; doctorId: number | null } }>("/auth/login", { username, password, role });
      saveSession(result.token, result.user);
      router.replace(rolePaths[result.user.role] ?? "/");
    } catch (err) { setError(err instanceof Error ? err.message : "Login gagal. Periksa kembali data akun."); }
    finally { setLoading(false); }
  }

  return <main className="grid min-h-screen bg-[#f3f8fb] lg:grid-cols-[1fr_.9fr]">
    <section className="relative hidden overflow-hidden bg-[#123b5d] p-12 text-white lg:flex lg:flex-col lg:justify-between"><div className="absolute -right-24 -top-20 h-96 w-96 rounded-full border-[50px] border-white/5"/><div className="relative"><Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-100"><ArrowLeft size={16}/> Kembali ke website</Link><div className="mt-20 flex items-center gap-4"><Image src="/images/logo-fenida.webp" alt="Logo Klinik Fenida" width={76} height={76} className="rounded-2xl bg-white p-2"/><div><p className="text-2xl font-black">KLINIK FENIDA</p><p className="text-xs uppercase tracking-[0.2em] text-blue-200">Sistem Informasi Klinik</p></div></div><h1 className="mt-12 max-w-xl text-4xl font-black leading-tight">Satu sistem untuk mendukung pelayanan klinik yang terorganisasi.</h1><p className="mt-5 max-w-lg text-sm leading-8 text-blue-100/80">Masuk sesuai peran untuk mengakses pendaftaran, antrean, pemeriksaan, rekam medis, dan laporan klinik.</p></div><p className="relative text-xs text-blue-100/60">Portal internal Klinik Fenida · Akses petugas</p></section>
    <section className="flex items-center justify-center px-5 py-12"><div className="w-full max-w-md"><div className="mb-8 lg:hidden"><Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500"><ArrowLeft size={16}/> Kembali ke website</Link><div className="mt-6 flex items-center gap-3"><Image src="/images/logo-fenida.webp" alt="Logo Klinik Fenida" width={54} height={54}/><div className="font-black text-[#174b83]">KLINIK FENIDA</div></div></div><p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700">Portal petugas</p><h2 className="mt-2 text-3xl font-black text-slate-900">Masuk ke akun</h2><p className="mt-2 text-sm text-slate-500">Pilih jenis akses, lalu masukkan username dan password.</p><div className="mt-7 grid grid-cols-2 gap-2">{roles.map((item) => <button key={item.id} type="button" onClick={() => setRole(item.id)} className={`rounded-xl border px-3 py-3 text-xs font-bold transition ${role === item.id ? "border-blue-700 bg-blue-50 text-blue-800 ring-2 ring-blue-100" : "border-slate-200 bg-white text-slate-600 hover:border-blue-200"}`}>{item.label}</button>)}</div><form onSubmit={submit} className="mt-6 space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-900/5"><label className="block text-sm font-semibold text-slate-700">Username<div className="relative mt-2"><UserRound className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={17}/><input required autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-3 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100" placeholder="Masukkan username"/></div></label><label className="block text-sm font-semibold text-slate-700">Password<div className="relative mt-2"><LockKeyhole className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={17}/><input required autoComplete="current-password" type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-11 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100" placeholder="Masukkan password"/><button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div></label>{error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{error}</p>}<button disabled={loading} className="w-full rounded-full bg-[#174b83] px-5 py-3.5 text-sm font-extrabold text-white hover:bg-[#103b69] disabled:opacity-60">{loading ? "Memeriksa akun..." : "Login"}</button></form></div></section>
  </main>;
}
