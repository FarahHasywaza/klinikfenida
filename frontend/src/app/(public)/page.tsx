import Image from "next/image";
import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import { AccreditationSection } from "@/components/public/accreditation-section";
import { DoctorScheduleList } from "@/components/public/doctor-schedule-list";
import { RegistrationCta } from "@/components/public/registration-cta";
import { Button } from "@/components/ui/button";
import { clinicInfo } from "@/constants/clinic";

export default function HomePage() {
  return <>
    <section data-home-hero className="-mt-[calc(var(--spacing)*14+1px)] border-b border-slate-200 bg-fenida-tint pt-[calc(var(--spacing)*14+1px)]">
      <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-10 sm:px-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-4 md:py-0 lg:px-8">
        <div className="md:py-12 lg:py-16">
          <p className="flex items-center gap-3 text-sm font-semibold text-fenida-deep">
            <span aria-hidden="true" className="h-1 w-8 border-l-8 border-fenida-red bg-fenida-yellow" /> Sukarame, Palembang
          </p>
          <h1 className="mt-4 max-w-xl text-4xl font-bold leading-[1.08] tracking-tight text-fenida-deep sm:text-5xl lg:text-6xl">Berobat di Klinik Fenida</h1>
          <div aria-hidden="true" className="my-5 h-1 w-20 bg-fenida" />
          <p className="max-w-md text-base leading-7 text-slate-700">Lihat jadwal dokter umum dan dokter gigi. Daftar online sebelum datang untuk mendapatkan nomor antrean.</p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button asChild size="lg" className="bg-fenida px-4 hover:bg-fenida-deep">
              <Link href="/pendaftaran">Daftar Berobat <ArrowRight data-icon="inline-end" aria-hidden="true" /></Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="border-fenida/30 px-4 text-fenida hover:bg-white hover:text-fenida">
              <Link href="/jadwal-dokter">Lihat Jadwal Dokter</Link>
            </Button>
          </div>
          <div className="mt-7 flex flex-wrap items-center gap-x-4 border-t border-fenida/15 pt-4 text-sm">
            <span className="flex items-center gap-2 text-slate-700"><MapPin size={16} aria-hidden="true" className="shrink-0 text-fenida" />{clinicInfo.address}</span>
            <Link href="/kontak" className="inline-flex min-h-11 items-center font-semibold text-fenida underline underline-offset-4">Lihat lokasi</Link>
          </div>
        </div>
        <figure className="clinic-hero-photo overflow-hidden rounded-md md:rounded-none">
          <Image src="/images/clinic-front.png" alt="Tim Klinik Fenida di depan gedung klinik" width={516} height={387} sizes="(min-width: 1280px) 600px, (min-width: 768px) 48vw, 100vw" preload className="h-auto w-full" />
        </figure>
      </div>
    </section>

    <section className="bg-white">
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-12 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-12 lg:px-8 lg:py-16">
        <div className="self-start border-l-4 border-fenida pl-4 lg:pl-5">
          <h2 className="text-3xl font-bold tracking-tight text-fenida-deep sm:text-4xl">Jadwal praktik dokter</h2>
          <p className="mt-3 max-w-xs text-sm leading-6 text-slate-600">Jadwal dapat berubah. Konfirmasi kepada petugas sebelum datang.</p>
          <Link href="/jadwal-dokter" className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-fenida underline underline-offset-4">Lihat semua jadwal <ArrowRight size={15} aria-hidden="true" /></Link>
        </div>
        <DoctorScheduleList />
      </div>
    </section>

    <section className="border-y border-fenida/15 bg-fenida-tint">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6">
          <h2 className="text-3xl font-bold tracking-tight text-fenida-deep sm:text-4xl">Mengenal Klinik Fenida</h2>
          <Link href="/galeri" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-fenida underline underline-offset-4">Lihat galeri <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
        <div className="mt-5 grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,1fr)] lg:gap-10">
          <div className="@container grid content-start gap-5 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <figure>
              <Image src="/images/clinic-examination.webp" alt="Petugas di ruang pemeriksaan Klinik Fenida" width={516} height={387} sizes="(min-width: 1280px) 540px, (min-width: 1024px) 45vw, (min-width: 640px) 60vw, 100vw" className="h-auto w-full rounded-sm object-cover sm:h-[36cqw]" />
              <figcaption className="mt-2 border-t border-fenida/20 pt-2 text-sm font-semibold text-fenida-deep">Ruang pemeriksaan</figcaption>
            </figure>
            <figure>
              <Image src="/images/clinic-activity.webp" alt="Kegiatan di area pelayanan Klinik Fenida" width={516} height={387} sizes="(min-width: 1280px) 355px, (min-width: 1024px) 30vw, (min-width: 640px) 40vw, 100vw" className="h-auto w-full rounded-sm object-cover sm:h-[36cqw]" />
              <figcaption className="mt-2 border-t border-fenida/20 pt-2 text-sm font-semibold text-fenida-deep">Aktivitas pelayanan</figcaption>
            </figure>
          </div>
          <AccreditationSection />
        </div>
      </div>
    </section>

    <RegistrationCta />
  </>;
}
