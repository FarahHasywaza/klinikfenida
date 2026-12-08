import Image from "next/image";
import Link from "next/link";
import { Header } from "@/components/ui/header-3";
import { Button } from "@/components/ui/button";

const links = [
  ["Beranda", "/"],
  ["Tentang", "/tentang", [["Galeri", "/galeri"], ["Kontak", "/kontak"]]],
  ["Jadwal Dokter", "/jadwal-dokter"],
] as const;

export function PublicHeader() {
  return (
    <Header
      brand={
        <Link href="/" className="flex min-h-12 shrink-0 items-center gap-2">
          <Image src="/images/logo-fenida.webp" alt="" width={54} height={43} className="h-8 w-auto" />
          <span className="text-base font-bold tracking-tight text-fenida-deep sm:text-lg">Klinik Fenida</span>
        </Link>
      }
      links={links}
      staffLink={
        <Button asChild variant="outline" className="rounded-lg px-3">
          <Link href="/login">Login Petugas</Link>
        </Button>
      }
      action={
        <Button asChild className="rounded-lg bg-fenida-deep px-3 hover:bg-fenida sm:px-4">
          <Link href="/pendaftaran">Daftar Berobat</Link>
        </Button>
      }
    />
  );
}
