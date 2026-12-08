"use client";

import type { PointerEvent } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import styles from "./registration-cta.module.css";

export function RegistrationCta() {
  const setOrigin = (event: PointerEvent<HTMLAnchorElement>) => {
    const link = event.currentTarget;
    if (event.pointerType !== "mouse" || link.matches(":focus-visible")) return;
    const rect = link.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, event.clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, event.clientY - rect.top));
    link.style.setProperty("--entry-x", `${x}px`);
    link.style.setProperty("--entry-y", `${y}px`);
    link.style.setProperty("--entry-radius", `${Math.hypot(Math.max(x, rect.width - x), Math.max(y, rect.height - y)) + 1}px`);
  };

  const face = <>
    <div className={styles.top}>
      <span>Klinik Fenida · Pendaftaran online</span>
      <ArrowUpRight className={styles.arrow} aria-hidden="true" strokeWidth={1.5} />
    </div>
    <h2 className={styles.headline}>Daftar berobat<br />sebelum datang.</h2>
    <div className={styles.bottom}>
      <p>Pilih dokter dan isi data pasien untuk mendapatkan nomor antrean.</p>
      <span className={styles.action}>Mulai pendaftaran <span aria-hidden="true">↗</span></span>
    </div>
  </>;

  return <section aria-label="Pendaftaran pasien" className={styles.section}>
    <Link
      href="/pendaftaran"
      className={styles.link}
      onPointerEnter={setOrigin}
      onPointerLeave={setOrigin}
      onFocus={(event) => {
        if (!event.currentTarget.matches(":focus-visible")) return;
        event.currentTarget.style.removeProperty("--entry-x");
        event.currentTarget.style.removeProperty("--entry-y");
        event.currentTarget.style.removeProperty("--entry-radius");
      }}
    >
      <div className={styles.face}>{face}</div>
      <div className={`${styles.face} ${styles.fill}`} aria-hidden="true">{face}</div>
    </Link>
  </section>;
}
