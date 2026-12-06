import Image from "next/image";
import Link from "next/link";

const links = [
  ["Beranda", "/"],
  ["Tentang", "/tentang"],
  ["Jadwal Dokter", "/jadwal-dokter"],
  ["Galeri", "/galeri"],
  ["Kontak", "/kontak"],
] as const;

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-2 sm:px-6 lg:px-8">
        <details className="group relative">
          <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-800">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-blue-50 text-blue-700">↗</span>
            Login Petugas
          </summary>
          <div className="absolute left-0 top-12 z-50 w-60 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
            <p className="px-3 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">Pilih akses dashboard</p>
            <Link className="block rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-blue-50" href="/login?role=ADMIN">Admin / Petugas</Link>
            <Link className="block rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-blue-50" href="/login?role=DOCTOR">Dokter</Link>
            <Link className="block rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-blue-50" href="/login?role=MEDICAL_RECORDS">Rekam Medis</Link>
            <Link className="block rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-blue-50" href="/login?role=CLINIC_HEAD">Kepala Klinik</Link>
          </div>
        </details>
        <a href="https://www.instagram.com/klinikfenida/" target="_blank" rel="noreferrer" className="text-xs font-medium text-slate-500 hover:text-blue-700">Instagram @klinikfenida</a>
      </div>
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 pb-4 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <Link href="/" className="flex items-center gap-3">
          <Image src="/images/logo-fenida.webp" alt="Logo Klinik Fenida" width={54} height={54} className="h-12 w-12 object-contain" priority />
          <span><span className="block text-lg font-extrabold tracking-tight text-[#174b83]">KLINIK FENIDA</span><span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Pelayanan Kesehatan Keluarga</span></span>
        </Link>
        <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold text-slate-600">
          {links.map(([label, href]) => <Link key={href} href={href} className="transition hover:text-[#174b83]">{label}</Link>)}
          <Link href="/pendaftaran" className="rounded-full bg-[#174b83] px-5 py-2.5 text-white shadow-sm transition hover:bg-[#103b69]">Daftar Berobat</Link>
        </nav>
      </div>
    </header>
  );
}
