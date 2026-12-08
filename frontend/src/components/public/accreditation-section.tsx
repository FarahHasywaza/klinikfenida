"use client";

import Image from "next/image";
import { ArrowRight, X } from "lucide-react";
import { useId, useRef } from "react";

const certificate = "/images/accreditation.webp";

export function AccreditationSection() {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const showCertificate = () => dialog.current?.showModal();

  return (
    <section className="border-t border-fenida/20 pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
      <div className="grid items-start gap-x-4 gap-y-3 sm:grid-cols-[minmax(0,1fr)_10rem] lg:grid-cols-1">
        <div>
          <h3 className="text-xl font-bold text-fenida-deep">Akreditasi klinik</h3>
          <p className="mt-2 text-sm leading-6 text-slate-700">Peringkat pada sertifikat: <strong className="text-fenida-deep">Utama</strong>. Konfirmasi status terkini dan masa berlaku ke petugas klinik.</p>
          <button type="button" aria-haspopup="dialog" onClick={showCertificate} className="mt-2 inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-fenida underline underline-offset-4">
            Lihat sertifikat <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
        <button type="button" aria-label="Perbesar foto sertifikat akreditasi" aria-haspopup="dialog" onClick={showCertificate} className="w-fit cursor-zoom-in rounded-sm border border-slate-200 bg-white p-2 hover:border-fenida">
          <Image src={certificate} alt="" width={259} height={194} className="h-auto w-36" />
        </button>
      </div>
      <dialog ref={dialog} aria-labelledby={titleId} className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-3xl overflow-auto rounded-lg bg-white p-3 shadow-xl backdrop:bg-black/50 sm:p-4">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h4 id={titleId} className="text-base font-semibold text-fenida-deep">Sertifikat akreditasi Klinik Fenida</h4>
          <form method="dialog">
            <button type="submit" aria-label="Tutup sertifikat" className="grid size-11 cursor-pointer place-items-center rounded-md text-slate-700 hover:bg-slate-100">
              <X size={20} aria-hidden="true" />
            </button>
          </form>
        </div>
        <Image src={certificate} alt="Sertifikat Klinik Fenida dengan peringkat Utama" width={900} height={650} unoptimized loading="eager" className="max-h-[calc(100dvh-8rem)] w-full object-contain" />
      </dialog>
    </section>
  );
}
