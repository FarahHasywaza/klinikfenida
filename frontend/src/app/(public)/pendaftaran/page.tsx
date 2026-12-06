import { RegistrationForm } from "@/components/public/registration-form";

export default function RegistrationPage() {
  return <div className="bg-gradient-to-b from-[#f0f7fb] to-white"><div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8"><div className="mx-auto max-w-3xl text-center"><p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700">Pendaftaran online</p><h1 className="mt-3 text-4xl font-black tracking-tight text-slate-900">Daftar kunjungan Klinik Fenida</h1><p className="mt-4 text-sm leading-7 text-slate-600">Isi data pasien, tentukan tanggal kunjungan, pilih dokter, dan dapatkan nomor antrean otomatis setelah pendaftaran berhasil.</p></div><div className="mx-auto mt-9 max-w-3xl"><RegistrationForm/></div></div></div>;
}
