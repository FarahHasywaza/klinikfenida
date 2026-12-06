import Image from "next/image";
import Link from "next/link";
import { clinicInfo } from "@/constants/clinic";

export function PublicFooter() {
  return (
    <footer className="mt-20 bg-[#102f4c] text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.3fr_1fr_1fr] lg:px-8">
        <div>
          <div className="flex items-center gap-3"><Image src="/images/logo-fenida.webp" alt="Logo Klinik Fenida" width={52} height={52} className="h-12 w-12 rounded-full bg-white object-contain p-1"/><div className="font-extrabold tracking-wide">KLINIK FENIDA</div></div>
          <p className="mt-4 max-w-sm text-sm leading-7 text-blue-100/80">Portal informasi dan pendaftaran pasien Klinik Fenida. Informasi pelayanan dapat diperbarui melalui petugas klinik.</p>
        </div>
        <div><h3 className="font-bold">Navigasi</h3><div className="mt-4 grid gap-2 text-sm text-blue-100/80"><Link href="/tentang">Tentang Klinik</Link><Link href="/jadwal-dokter">Jadwal Dokter</Link><Link href="/pendaftaran">Pendaftaran</Link><Link href="/galeri">Galeri</Link><Link href="/kontak">Kontak</Link></div></div>
        <div><h3 className="font-bold">Kontak</h3><p className="mt-4 text-sm leading-7 text-blue-100/80">{clinicInfo.address}</p><a href={clinicInfo.instagram} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm font-semibold text-amber-300">{clinicInfo.instagramLabel}</a></div>
      </div>
      <div className="border-t border-white/10 px-4 py-4 text-center text-xs text-blue-100/60">© {new Date().getFullYear()} Klinik Fenida. Sistem Informasi Klinik.</div>
    </footer>
  );
}
