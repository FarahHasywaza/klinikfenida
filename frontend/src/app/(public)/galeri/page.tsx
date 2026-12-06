import Image from "next/image";

const photos = [
  { src: "/images/clinic-front.png", title: "Tampak depan Klinik Fenida", description: "Dokumentasi bagian depan klinik." },
  { src: "/images/clinic-activity.webp", title: "Aktivitas pelayanan", description: "Dokumentasi aktivitas di area pelayanan." },
  { src: "/images/clinic-examination.webp", title: "Ruang pemeriksaan", description: "Dokumentasi ruang dan kegiatan pemeriksaan." },
];
export default function GalleryPage() {
  return <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8"><p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700">Dokumentasi</p><h1 className="mt-3 text-4xl font-black text-slate-900">Galeri Klinik Fenida</h1><p className="mt-4 max-w-2xl leading-7 text-slate-600">Foto-foto berikut merupakan dokumentasi yang diberikan untuk memperkenalkan lokasi dan suasana pelayanan Klinik Fenida.</p><div className="mt-9 grid gap-6 md:grid-cols-2 lg:grid-cols-3">{photos.map((photo) => <article key={photo.src} className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"><Image src={photo.src} alt={photo.title} width={900} height={675} className="h-64 w-full object-cover"/><div className="p-5"><h2 className="font-extrabold text-slate-900">{photo.title}</h2><p className="mt-2 text-sm text-slate-500">{photo.description}</p></div></article>)}</div></div>;
}
