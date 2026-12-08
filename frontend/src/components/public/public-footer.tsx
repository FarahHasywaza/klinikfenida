import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Instagram, MapPin } from "lucide-react";
import { clinicInfo } from "@/constants/clinic";

export function PublicFooter() {
  return (
    <footer className="bg-fenida-deep text-white [&_a]:rounded-sm [&_a]:focus-visible:outline-2 [&_a]:focus-visible:outline-offset-4 [&_a]:focus-visible:outline-fenida-yellow">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-x-10 gap-y-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_0.8fr_1.1fr_0.8fr] lg:py-16">
          <section aria-labelledby="footer-visit">
            <Link href="/" aria-label="Klinik Fenida — beranda" className="inline-flex items-center gap-3">
              <Image src="/images/logo-fenida.webp" alt="" width={48} height={48} className="h-12 w-12 rounded-sm bg-white object-contain p-1" />
              <span className="text-lg font-extrabold">Klinik Fenida</span>
            </Link>
            <h2 id="footer-visit" className="mt-6 text-xl font-bold">Rencanakan Kunjungan</h2>
            <p className="mt-3 max-w-xs text-sm leading-7 text-slate-300">Cek jadwal dokter dan lakukan pendaftaran pasien sebelum datang ke klinik.</p>
            <Link href="/jadwal-dokter" className="mt-5 inline-flex min-h-11 items-center gap-3 bg-fenida-yellow px-4 py-2.5 text-sm font-bold text-fenida-deep hover:bg-yellow-200">
              Lihat Jadwal Dokter <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </section>
          <nav aria-labelledby="footer-nav">
            <h2 id="footer-nav" className="text-base font-bold">Tautan Cepat</h2>
            <ul className="mt-5 space-y-1 text-sm text-slate-300 [&_a]:inline-flex [&_a]:min-h-10 [&_a]:items-center [&_a]:hover:text-white">
              <li><Link href="/">Beranda</Link></li>
              <li><Link href="/tentang">Tentang Klinik</Link></li>
              <li><Link href="/jadwal-dokter">Jadwal Dokter</Link></li>
              <li><Link href="/pendaftaran">Pendaftaran Pasien</Link></li>
              <li><Link href="/galeri">Galeri</Link></li>
              <li><Link href="/kontak">Kontak</Link></li>
            </ul>
          </nav>
          <section aria-labelledby="footer-contact">
            <h2 id="footer-contact" className="text-base font-bold">Kontak Klinik</h2>
            <address className="mt-6 flex items-start gap-3 text-sm leading-7 not-italic text-slate-300">
              <MapPin aria-hidden="true" className="mt-1 h-5 w-5 shrink-0" />
              <span>{clinicInfo.address}</span>
            </address>
            <p className="mt-4 text-sm leading-7 text-slate-300">Informasi layanan dan kunjungan dapat ditanyakan kepada petugas klinik.</p>
            <Link href="/kontak" className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold hover:text-fenida-yellow">Lihat informasi kontak <ArrowUpRight aria-hidden="true" className="h-4 w-4" /></Link>
          </section>
          <section aria-labelledby="footer-social">
            <h2 id="footer-social" className="text-base font-bold">Ikuti Kami</h2>
            <a href={clinicInfo.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram Klinik Fenida (buka tab baru)" className="mt-6 inline-flex min-h-11 items-center gap-3 text-sm text-slate-300 hover:text-white">
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25"><Instagram aria-hidden="true" className="h-5 w-5" /></span>
              {clinicInfo.instagramLabel}
            </a>
          </section>
        </div>
        <div className="flex flex-col gap-3 border-t border-white/20 py-6 text-xs leading-6 text-slate-300 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Klinik Fenida. Seluruh hak cipta dilindungi.</p>
          <p>{clinicInfo.tagline}</p>
        </div>
      </div>
    </footer>
  );
}
