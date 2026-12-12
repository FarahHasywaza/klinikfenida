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
    <section data-home-hero aria-labelledby="home-hero-title" className="-mt-[calc(var(--spacing)*14+1px)] border-b border-slate-200 bg-fenida-tint pt-[calc(var(--spacing)*14+1px)]">
      <div className="mx-auto grid max-w-7xl items-center gap-6 px-4 py-8 sm:px-6 lg:grid-cols-2 lg:gap-8 lg:px-8 lg:py-10">
        <div>
          <h1 id="home-hero-title" className="max-w-xl text-4xl leading-[1.08] font-bold tracking-tight text-balance text-fenida-deep lg:text-5xl">Layanan dokter umum dan dokter gigi</h1>
          <p className="mt-4 max-w-sm text-base leading-relaxed text-slate-700">Cek jadwal praktik Klinik Fenida dan daftar online untuk mendapat nomor antrean sebelum datang.</p>
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1">
            <Button asChild size="lg" className="rounded-full bg-fenida-deep px-5 hover:bg-fenida">
              <Link href="/pendaftaran">Daftar Berobat <ArrowRight data-icon="inline-end" aria-hidden="true" /></Link>
            </Button>
            <Link href="/jadwal-dokter" className="inline-flex min-h-11 items-center rounded-sm text-sm font-semibold text-fenida underline underline-offset-4">Lihat Jadwal Dokter</Link>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 text-sm">
            <span className="flex items-center gap-2 text-slate-700"><MapPin size={16} aria-hidden="true" className="shrink-0 text-fenida" />{clinicInfo.address}</span>
            <Link href="/kontak" className="inline-flex min-h-11 items-center font-semibold text-fenida underline underline-offset-4">Lihat lokasi</Link>
          </div>
        </div>
        <div className="relative aspect-[4/3] overflow-hidden rounded-md">
          <Image src="/images/clinic-front.png" alt="Tim Klinik Fenida di depan gedung klinik" fill sizes="(min-width: 80rem) 37rem, (min-width: 64rem) calc(50vw - 3rem), (min-width: 40rem) calc(100vw - 3rem), calc(100vw - 2rem)" preload className="object-cover" />
        </div>
      </div>
    </section>

    <section className="bg-white">
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-12 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-12 lg:px-8 lg:py-16">
        <div>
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
