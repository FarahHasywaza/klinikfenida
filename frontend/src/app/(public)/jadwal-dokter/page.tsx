import Image from "next/image";
import { DoctorScheduleList } from "@/components/public/doctor-schedule-list";

export default function SchedulePage() {
  return <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8"><p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700">Informasi pelayanan</p><h1 className="mt-3 text-4xl font-black text-slate-900">Jadwal Praktik Dokter</h1><p className="mt-4 max-w-2xl leading-7 text-slate-600">Berikut jadwal praktik dokter berdasarkan poster jadwal Klinik Fenida. Jadwal dapat berubah; konfirmasi kembali kepada petugas sebelum berkunjung.</p><div className="mt-9"><DoctorScheduleList/></div><div className="mt-12 grid gap-8 md:grid-cols-[.7fr_1.3fr] md:items-center"><div><h2 className="text-2xl font-black text-slate-900">Poster jadwal dokter</h2><p className="mt-3 text-sm leading-7 text-slate-600">Poster asli yang diberikan digunakan sebagai referensi informasi jadwal praktik.</p></div><Image src="/images/doctor-schedule.webp" alt="Poster jadwal praktik dokter Klinik Fenida" width={600} height={1000} className="mx-auto max-h-[680px] w-auto rounded-2xl border border-slate-200 shadow-sm"/></div></div>;
}
