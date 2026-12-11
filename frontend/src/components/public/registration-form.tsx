"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, ClipboardCheck, Download, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiFetch, apiPost } from "@/lib/api-client";

type Doctor = { id: number; name: string; specialty: string };
type RegistrationResult = {
  patientCode: string;
  registrationCode: string;
  queueNumber: string;
  registrationDate: string;
  doctorName: string;
  status: string;
};
type RegistrationFormState = {
  registrationDate: string;
  name: string;
  gender: string;
  age: string;
  address: string;
  phone: string;
  complaint: string;
  doctorId: string;
  payerType: string;
  insurerName: string;
};

const fieldClass = "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-4 focus:ring-blue-100";
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

function pdfSafeText(value: unknown) {
  return String(value ?? "-")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/[\\()]/g, "\\$&");
}

function pdfText(value: unknown, x: number, y: number, size: number, font = "F1", color = "0.12 0.16 0.22") {
  return `${color} rg BT /${font} ${size} Tf ${x} ${y} Td (${pdfSafeText(value)}) Tj ET`;
}

function createQueueTicketPdf(
  result: RegistrationResult,
  form: RegistrationFormState,
  doctorName: string,
) {
  const content = [
    "0.09 0.29 0.51 rg 48 754 499 3 re f",
    pdfText("KLINIK FENIDA", 50, 795, 23, "F2", "0.09 0.29 0.51"),
    pdfText("BUKTI PENDAFTARAN DAN NOMOR ANTREAN", 50, 770, 11, "F2"),
    pdfText("Simpan tiket ini dan tunjukkan kepada petugas saat datang.", 50, 733, 10),
    "0.91 0.94 0.97 rg 48 620 499 92 re f",
    pdfText("NOMOR ANTREAN", 68, 685, 11, "F2", "0.31 0.38 0.46"),
    pdfText(result.queueNumber, 68, 642, 31, "F2", "0.09 0.29 0.51"),
    "0.82 0.87 0.91 RG 0.8 w 48 596 m 547 596 l S",
    pdfText("DATA PASIEN", 50, 570, 12, "F2", "0.09 0.29 0.51"),
    pdfText(`Nama pasien: ${form.name}`, 50, 540, 10),
    pdfText(`Kode pasien: ${result.patientCode}`, 50, 518, 10),
    pdfText(`Jenis kelamin: ${form.gender === "LAKI_LAKI" ? "Laki-laki" : "Perempuan"}`, 50, 496, 10),
    pdfText(`Umur: ${form.age} tahun`, 50, 474, 10),
    pdfText("DATA KUNJUNGAN", 50, 432, 12, "F2", "0.09 0.29 0.51"),
    pdfText(`Tanggal kunjungan: ${result.registrationDate}`, 50, 402, 10),
    pdfText(`Dokter tujuan: ${doctorName}`, 50, 380, 10),
    pdfText(`Pembiayaan: ${form.payerType === "UMUM" ? "Pasien Umum" : form.payerType === "BPJS" ? "BPJS" : `Asuransi Lain - ${form.insurerName}`}`, 50, 358, 10),
    pdfText(`Kode pendaftaran: ${result.registrationCode}`, 50, 336, 10),
    "0.82 0.87 0.91 RG 0.8 w 48 310 m 547 310 l S",
    pdfText("STATUS PENDAFTARAN", 50, 282, 11, "F2", "0.09 0.29 0.51"),
    pdfText("Menunggu konfirmasi petugas klinik", 50, 258, 10, "F2", "0.55 0.32 0.04"),
    pdfText("Nomor antrean dibuat otomatis oleh sistem berdasarkan tanggal kunjungan.", 50, 210, 9),
    pdfText("Harap datang pada tanggal kunjungan yang dipilih dan ikuti arahan petugas klinik.", 50, 192, 9),
    pdfText("KLINIK FENIDA - Palembang", 50, 92, 10, "F2", "0.09 0.29 0.51"),
    pdfText("Tiket ini merupakan bukti pendaftaran elektronik.", 50, 72, 8, "F1", "0.40 0.45 0.52"),
  ].join("\n") + "\n";

  const encoder = new TextEncoder();
  const streamLength = encoder.encode(content).length;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${streamLength} >>\nstream\n${content}endstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(encoder.encode(pdf).length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });

  const xrefOffset = encoder.encode(pdf).length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((offset) => {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return new Blob([encoder.encode(pdf)], { type: "application/pdf" });
}

function downloadQueueTicket(result: RegistrationResult, form: RegistrationFormState, doctorName: string) {
  const blob = createQueueTicketPdf(result, form, doctorName);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const safeQueueNumber = result.queueNumber.replace(/[^A-Za-z0-9-]/g, "");
  link.href = url;
  link.download = `tiket-antrean-${safeQueueNumber}-${result.registrationDate}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function RegistrationForm() {
  const [doctors, setDoctors] = useState<Doctor[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [doctorError, setDoctorError] = useState("");
  const [doctorReload, setDoctorReload] = useState(0);
  const [error, setError] = useState("");
  const [result, setResult] = useState<RegistrationResult | null>(null);
  const [form, setForm] = useState<RegistrationFormState>({
    registrationDate: today(),
    name: "",
    gender: "PEREMPUAN",
    age: "",
    address: "",
    phone: "",
    complaint: "",
    doctorId: "",
    payerType: "UMUM",
    insurerName: "",
  });

  useEffect(() => {
    const controller = new AbortController();
    apiFetch<Doctor[]>("/public/doctors", { signal: controller.signal })
      .then((items) => {
        if (controller.signal.aborted) return;
        setDoctors(items);
        setForm((current) => ({ ...current, doctorId: items.some((item) => String(item.id) === current.doctorId) ? current.doctorId : "" }));
      })
      .catch(() => {
        if (!controller.signal.aborted) setDoctorError("Daftar dokter gagal dimuat. Coba lagi sebelum mendaftar.");
      });
    return () => controller.abort();
  }, [doctorReload]);

  function update(key: keyof RegistrationFormState, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || !doctors?.some((doctor) => String(doctor.id) === form.doctorId)) return;
    setError("");
    setLoading(true);
    try {
      const data = await apiPost<RegistrationResult>("/public/registrations", {
        ...form,
        age: Number(form.age),
        doctorId: Number(form.doctorId),
      });
      setResult(data);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pendaftaran gagal. Periksa koneksi dan coba kembali.");
    } finally {
      setLoading(false);
    }
  }


  if (result) {
    return (
      <div className="mx-auto max-w-2xl rounded-3xl border border-emerald-200 bg-white p-8 text-center shadow-xl shadow-emerald-900/5 sm:p-10">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 size={34} />
        </div>
        <p className="mt-5 text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">Pendaftaran berhasil</p>
        <h2 className="mt-2 text-2xl font-black text-slate-900">Terima kasih, {form.name}</h2>
        <p className="mt-3 text-sm leading-7 text-slate-600">
          Data pendaftaran telah dikirim ke sistem Klinik Fenida. Simpan nomor antrean berikut dan tunjukkan kepada petugas saat datang.
        </p>
        <div className="mt-7 rounded-2xl bg-[#f3f8fb] p-6">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">Nomor antrean Anda</p>
          <p className="mt-2 text-5xl font-black tracking-tight text-[#174b83]">{result.queueNumber}</p>
          <div className="mt-5 grid grid-cols-2 gap-3 text-left text-xs">
            <div><p className="text-slate-400">Kode pasien</p><p className="mt-1 font-bold text-slate-800">{result.patientCode}</p></div>
            <div><p className="text-slate-400">Kode pendaftaran</p><p className="mt-1 font-bold text-slate-800">{result.registrationCode}</p></div>
            <div><p className="text-slate-400">Tanggal kunjungan</p><p className="mt-1 font-bold text-slate-800">{result.registrationDate}</p></div>
            <div><p className="text-slate-400">Dokter tujuan</p><p className="mt-1 font-bold text-slate-800">{result.doctorName}</p></div>
            <div><p className="text-slate-400">Status</p><p className="mt-1 font-bold text-amber-700">Menunggu konfirmasi</p></div>
          </div>
        </div>
        <Button
          type="button"
          onClick={() => downloadQueueTicket(result, form, result.doctorName)}
          size="lg"
          className="mt-7 h-auto min-h-11 w-full whitespace-normal"
        >
          <Download data-icon="inline-start" aria-hidden="true" /> Unduh Nomor Antrean (PDF)
        </Button>
        <Button
          type="button"
          onClick={() => {
            setResult(null);
            setForm((current) => ({ ...current, name: "", age: "", address: "", phone: "", complaint: "", insurerName: "" }));
          }}
          variant="outline"
          className="mt-3"
        >
          Daftarkan pasien lain
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-900/5 sm:p-8">
      <div className="mb-7 flex items-start gap-3">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#174b83]"><ClipboardCheck size={22} /></div>
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Formulir pendaftaran pasien</h2>
          <p className="mt-1 text-sm leading-6 text-slate-500">Isi data dengan benar. Kolom bertanda * wajib diisi.</p>
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-slate-700">
          Tanggal kunjungan *
          <input className={`${fieldClass} mt-2`} type="date" min={today()} required value={form.registrationDate} onChange={(event) => update("registrationDate", event.target.value)} />
          <p className="mt-1 text-[11px] font-normal text-slate-500">Pilih tanggal mulai hari ini. Tidak ada batas tanggal akhir; pendaftaran dapat dikirim kapan saja.</p>
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Nama lengkap *
          <input className={`${fieldClass} mt-2`} required maxLength={150} placeholder="Nama sesuai identitas" value={form.name} onChange={(event) => update("name", event.target.value)} />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Jenis kelamin *
          <select className={`${fieldClass} mt-2`} value={form.gender} onChange={(event) => update("gender", event.target.value)}>
            <option value="PEREMPUAN">Perempuan</option>
            <option value="LAKI_LAKI">Laki-laki</option>
          </select>
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Umur (tahun) *
          <input className={`${fieldClass} mt-2`} type="number" min="0" max="120" required placeholder="Contoh: 28" value={form.age} onChange={(event) => update("age", event.target.value)} />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Nomor telepon / WhatsApp *
          <input className={`${fieldClass} mt-2`} type="tel" required maxLength={30} placeholder="08xxxxxxxxxx" value={form.phone} onChange={(event) => update("phone", event.target.value)} />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Dokter tujuan *
          <select className={`${fieldClass} mt-2`} required disabled={loading || !doctors?.length} value={form.doctorId} onChange={(event) => update("doctorId", event.target.value)}>
            <option value="">Pilih dokter</option>
            {doctors?.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name} — {doctor.specialty}</option>)}
          </select>
        </label>
        {doctorError && <div className="sm:col-span-2"><p role="alert">{doctorError}</p><Button type="button" variant="outline" onClick={() => { setDoctorError(""); setDoctorReload((n) => n + 1); }}>Coba lagi</Button></div>}
        {!doctorError && !doctors && <p role="status">Memuat daftar dokter...</p>}
        {doctors?.length === 0 && <p role="status">Belum ada dokter yang tersedia untuk pendaftaran.</p>}
        <label className="block text-sm font-semibold text-slate-700 sm:col-span-2">
          Alamat lengkap *
          <textarea className={`${fieldClass} mt-2 min-h-24 resize-y`} required placeholder="Alamat domisili pasien" value={form.address} onChange={(event) => update("address", event.target.value)} />
        </label>
        <label className="block text-sm font-semibold text-slate-700 sm:col-span-2">
          Keluhan pasien *
          <textarea className={`${fieldClass} mt-2 min-h-28 resize-y`} required placeholder="Jelaskan keluhan atau alasan kunjungan" value={form.complaint} onChange={(event) => update("complaint", event.target.value)} />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Status pembiayaan *
          <select className={`${fieldClass} mt-2`} value={form.payerType} onChange={(event) => update("payerType", event.target.value)}>
            <option value="UMUM">Pasien Umum</option>
            <option value="BPJS">BPJS</option>
            <option value="ASURANSI_LAIN">Asuransi Lain</option>
          </select>
        </label>
        {form.payerType === "ASURANSI_LAIN" && (
          <label className="block text-sm font-semibold text-slate-700">
            Nama asuransi *
            <input className={`${fieldClass} mt-2`} required maxLength={120} placeholder="Nama perusahaan asuransi" value={form.insurerName} onChange={(event) => update("insurerName", event.target.value)} />
          </label>
        )}
      </div>

      <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-6 text-amber-900">
        <strong>Catatan medis:</strong> Diagnosis, tindakan, dan terapi akan dicatat oleh dokter setelah pemeriksaan. Pasien cukup mengisi keluhan dan informasi kunjungan pada formulir ini.
      </div>
      {error && <div role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
      <Button type="submit" size="lg" disabled={loading || !doctors?.some((doctor) => String(doctor.id) === form.doctorId)} aria-busy={loading} className="mt-7 w-full">
        {loading ? <><LoaderCircle data-icon="inline-start" aria-hidden="true" className="motion-safe:animate-spin" /> Mengirim pendaftaran...</> : "Kirim pendaftaran"}
      </Button>
      <p className="mt-3 text-center text-[11px] leading-5 text-slate-400">
        Dengan mengirim formulir, Anda menyatakan data yang diberikan benar dan bersedia dihubungi petugas terkait pendaftaran.
      </p>
    </form>
  );
}
