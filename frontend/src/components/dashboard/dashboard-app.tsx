"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Dialog, DropdownMenu } from "radix-ui";
import {
  Activity, CalendarDays, CheckCircle2, ClipboardList,
  Clock3, Download, FileBarChart2, FileHeart, FileText, LayoutDashboard, LogOut,
  Menu, Pill, Printer, Search, Stethoscope, Users, Wallet, X, RefreshCw,
  ChevronLeft, ChevronRight, ChevronsUpDown, Settings, Trash2,
} from "lucide-react";
import { apiFetch, apiPatch, apiPost, clearSession } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ActivityTrend } from "./activity-trend";

type Role = "ADMIN" | "DOCTOR" | "MEDICAL_RECORDS" | "CLINIC_HEAD";
type User = { id: number; name: string; username: string; role: Role; doctorId: number | null };
type AnyRow = Record<string, any>;
type View = string;

const roleMeta: Record<Role, { title: string; subtitle: string }> = {
  ADMIN: { title: "Dashboard Admin", subtitle: "Pengelolaan operasional Klinik Fenida" },
  DOCTOR: { title: "Dashboard Dokter", subtitle: "Pemeriksaan dan pelayanan pasien" },
  MEDICAL_RECORDS: { title: "Dashboard Rekam Medis", subtitle: "Pengelolaan dan verifikasi rekam medis" },
  CLINIC_HEAD: { title: "Dashboard Kepala Klinik", subtitle: "Monitoring pelayanan dan laporan klinik" },
};

const nav: Record<Role, { id: View; label: string; icon: ReactNode }[]> = {
  ADMIN: [
    { id: "overview", label: "Ringkasan", icon: <LayoutDashboard size={18}/> },
    { id: "patients", label: "Data Pasien", icon: <Users size={18}/> },
    { id: "registrations", label: "Pendaftaran", icon: <CalendarDays size={18}/> },
    { id: "queues", label: "Antrean Pasien", icon: <Clock3 size={18}/> },
    { id: "payments", label: "Pembayaran", icon: <Wallet size={18}/> },
    { id: "doctors", label: "Data Dokter", icon: <Stethoscope size={18}/> },
    { id: "reports", label: "Cetak Laporan", icon: <FileBarChart2 size={18}/> },
  ],
  DOCTOR: [
    { id: "overview", label: "Ringkasan", icon: <LayoutDashboard size={18}/> },
    { id: "patients", label: "Daftar Pasien", icon: <Users size={18}/> },
    { id: "examinations", label: "Pemeriksaan", icon: <Stethoscope size={18}/> },
    { id: "prescriptions", label: "Resep Obat", icon: <Pill size={18}/> },
    { id: "referrals", label: "Surat Rujukan", icon: <FileHeart size={18}/> },
    { id: "history", label: "Riwayat Pemeriksaan", icon: <ClipboardList size={18}/> },
  ],
  MEDICAL_RECORDS: [
    { id: "overview", label: "Ringkasan", icon: <LayoutDashboard size={18}/> },
    { id: "records", label: "Rekam Medis", icon: <FileHeart size={18}/> },
    { id: "prescriptions", label: "Resep Obat", icon: <Pill size={18}/> },
    { id: "referrals", label: "Surat Rujukan", icon: <FileText size={18}/> },
    { id: "patients", label: "Data Pasien", icon: <Users size={18}/> },
    { id: "services", label: "Data Pelayanan", icon: <Activity size={18}/> },
  ],
  CLINIC_HEAD: [
    { id: "overview", label: "Ringkasan", icon: <LayoutDashboard size={18}/> },
    { id: "patients", label: "Laporan Pasien", icon: <Users size={18}/> },
    { id: "services", label: "Laporan Pelayanan", icon: <Activity size={18}/> },
    { id: "payments", label: "Laporan Pembayaran", icon: <Wallet size={18}/> },
    { id: "records", label: "Rekam Medis", icon: <FileHeart size={18}/> },
    { id: "evaluation", label: "Evaluasi Klinik", icon: <FileBarChart2 size={18}/> },
  ],
};

const field = "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100";

function currency(value: unknown) { return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(value ?? 0)); }
function dateText(value: unknown) {
  if (!value) return "—";
  const raw = String(value).slice(0, 10);
  const parts = raw.split("-");
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : raw;
}
function todayJakartaISO() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
function printReferralLetter(item: AnyRow) {
  const escapeHtml = (value: unknown) =>
    String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "\"": "&quot;",
      "'": "&#39;",
    }[char] ?? char));

  const popup = window.open("", "_blank", "width=900,height=900");
  if (!popup) {
    window.alert("Izinkan pop-up browser untuk mencetak surat rujukan.");
    return;
  }

  const patientName = escapeHtml(item.patientName || "____________________________");
  const patientCode = escapeHtml(item.patientCode || "");
  const doctorNameRaw = String(item.doctorName ?? "").trim();
  const doctorName = escapeHtml(doctorNameRaw || "____________________________");
  const doctorLabel = /^dr\.?\s/i.test(doctorNameRaw) ? doctorName : `dr. ${doctorName}`;
  const destination = escapeHtml(item.destination || "____________________________");
  const diagnosis = escapeHtml(item.diagnosis || "");
  const reason = escapeHtml(item.reason || "");
  const notes = escapeHtml(item.notes || "");
  const age = item.age !== undefined && item.age !== null ? `${escapeHtml(item.age)} tahun` : "____________";
  const gender = item.gender === "LAKI_LAKI" ? "L" : item.gender === "PEREMPUAN" ? "P" : "___";
  const referralDate = escapeHtml(dateText(item.createdAt));
  const status = escapeHtml(statusLabel(item.status || "DITERBITKAN"));
  const logoUrl = `${window.location.origin}/images/logo-fenida.webp`;

  popup.document.open();
  popup.document.write(`<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Surat Rujukan - Klinik Fenida</title>
  <style>
    @page { size: A4 portrait; margin: 9mm; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; background: #fff; color: #202020; }
    body { font-family: Arial, Helvetica, sans-serif; font-size: 10px; line-height: 1.35; }
    .sheet { width: 100%; min-height: 279mm; border: 1px solid #666; display: flex; flex-direction: column; }
    .referral-part { min-height: 145mm; padding: 6mm 7mm 5mm; position: relative; }
    .return-part { min-height: 133mm; border-top: 1px solid #666; padding: 6mm 7mm 5mm; position: relative; }
    .brand { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 7mm; }
    .brand-left { display: flex; align-items: center; gap: 9px; min-width: 50%; }
    .brand-logo { width: 42px; height: 42px; object-fit: contain; }
    .brand-name { font-size: 16px; font-weight: 800; letter-spacing: .4px; color: #174b83; }
    .brand-sub { font-size: 8px; letter-spacing: 1.2px; color: #4b5563; margin-top: 2px; }
    .brand-right { text-align: right; font-size: 9px; line-height: 1.6; }
    .main-title { text-align: center; font-weight: 700; font-size: 13px; margin: 0 0 4mm; }
    .reference-box { border: 1px solid #777; min-height: 18mm; padding: 3mm 4mm; display: grid; grid-template-columns: 1fr 48mm; gap: 5mm; align-items: center; margin-bottom: 4mm; }
    .reference-lines { display: grid; grid-template-columns: 30mm 4mm 1fr; row-gap: 2mm; font-size: 9px; }
    .barcode-blank { height: 13mm; border: 1px solid transparent; }
    .recipient { margin: 2mm 0 3mm; line-height: 1.65; }
    .intro { margin: 3mm 0 2mm; }
    .patient-grid { display: grid; grid-template-columns: 1fr 1fr; column-gap: 12mm; row-gap: 2mm; margin: 2mm 0 3mm; }
    .field-row { display: grid; grid-template-columns: 29mm 4mm 1fr; min-height: 5mm; align-items: start; }
    .field-row .value { min-height: 4mm; }
    .blank-line { display: inline-block; min-width: 35mm; border-bottom: 1px dotted #555; height: 4mm; }
    .long-line { display: inline-block; width: 100%; border-bottom: 1px dotted #555; height: 4mm; }
    .closing { margin-top: 5mm; max-width: 78%; }
    .date-line { text-align: right; margin-top: 4mm; padding-right: 12mm; }
    .signature-top { text-align: right; margin: 8mm 13mm 0 0; min-height: 17mm; }
    .signature-name { display: inline-block; min-width: 48mm; border-bottom: 1px solid #555; padding-bottom: 2px; text-align: center; }
    .return-title { text-align: center; text-decoration: underline; font-weight: 700; font-size: 12px; margin: 0 0 6mm; }
    .return-intro { margin-bottom: 5mm; }
    .return-fields { width: 82%; margin: 0 auto 5mm; }
    .return-field { display: grid; grid-template-columns: 28mm 4mm 1fr; align-items: end; min-height: 9mm; }
    .dotted-fill { border-bottom: 1px dotted #555; min-height: 5mm; }
    .follow-title { margin: 3mm 0 2mm; }
    .follow-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 3mm 12mm; }
    .follow-item { display: flex; align-items: flex-start; gap: 3mm; min-height: 9mm; }
    .checkbox { display: inline-block; width: 7mm; height: 5mm; border: 1px solid #555; flex: 0 0 7mm; }
    .follow-text { flex: 1; }
    .follow-line { display: block; border-bottom: 1px dotted #555; height: 4mm; margin-top: 1mm; }
    .hospital-signature { text-align: right; margin: 7mm 16mm 0 0; min-height: 20mm; }
    .signature-bottom { position: absolute; right: 12mm; bottom: 5mm; width: 58mm; border-bottom: 1px dotted #555; height: 5mm; }
    .small { font-size: 8px; }
    @media screen {
      body { background: #e5e7eb; padding: 12px; }
      .sheet { max-width: 190mm; margin: 0 auto; box-shadow: 0 2px 12px rgba(0,0,0,.12); }
    }
    @media print {
      html, body { width: 192mm; min-height: 279mm; }
      .sheet { width: 100%; min-height: 279mm; page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  <main class="sheet">
    <section class="referral-part">
      <header class="brand">
        <div class="brand-left">
          <img class="brand-logo" src="${escapeHtml(logoUrl)}" alt="Logo Klinik Fenida">
          <div>
            <div class="brand-name">KLINIK FENIDA</div>
            <div class="brand-sub">PELAYANAN KESEHATAN KELUARGA</div>
          </div>
        </div>
        <div class="brand-right">
          <b>Dokumen Rujukan Pasien</b><br>
          Palembang, Sumatera Selatan
        </div>
      </header>

      <h1 class="main-title">SURAT RUJUKAN</h1>

      <div class="reference-box">
        <div class="reference-lines">
          <span>No. Rujukan</span><span>:</span><span>&nbsp;</span>
          <span>Puskesmas/Dokter</span><span>:</span><span>Klinik Fenida - ${doctorLabel}</span>
          <span>Kabupaten/Kota</span><span>:</span><span>Palembang</span>
        </div>
        <div class="barcode-blank" aria-label="Area barcode dikosongkan"></div>
      </div>

      <div class="recipient">
        Kepada Yth. Tenaga Medis / Dokter Tujuan<br>
        Di Fasilitas Kesehatan: <b>${destination}</b>
      </div>

      <p class="intro">Mohon pemeriksaan dan penanganan lebih lanjut penderita:</p>

      <div class="patient-grid">
        <div>
          <div class="field-row"><span>Nama</span><span>:</span><span class="value"><b>${patientName}</b></span></div>
          <div class="field-row"><span>Kode Pasien</span><span>:</span><span class="value">${patientCode}</span></div>
          <div class="field-row"><span>No. Kartu BPJS</span><span>:</span><span class="value">&nbsp;</span></div>
          <div class="field-row"><span>Diagnosis</span><span>:</span><span class="value">${diagnosis || "____________________________"}</span></div>
          <div class="field-row"><span>Alasan rujukan</span><span>:</span><span class="value">${reason || "____________________________"}</span></div>
        </div>
        <div>
          <div class="field-row"><span>Umur</span><span>:</span><span class="value">${age}</span></div>
          <div class="field-row"><span>Tanggal surat</span><span>:</span><span class="value">${referralDate}</span></div>
          <div class="field-row"><span>Status</span><span>:</span><span class="value">${status}</span></div>
          <div class="field-row"><span>Jenis kelamin</span><span>:</span><span class="value">${gender} (L / P)</span></div>
        </div>
      </div>

      <div class="field-row" style="grid-template-columns:29mm 4mm 1fr; margin-top:2mm">
        <span>Catatan / terapi</span><span>:</span><span>${notes || "____________________________________________"}</span>
      </div>

      <p class="closing">Demikian atas bantuan dan kerja samanya, diucapkan banyak terima kasih.</p>
      <div class="date-line">Salam sejawat, ${referralDate}</div>
      <div class="signature-top">
        <span class="signature-name">${doctorLabel}</span><br>
        <span class="small">Dokter yang merujuk</span>
      </div>
    </section>

    <section class="return-part">
      <h2 class="return-title">SURAT RUJUKAN BALIK</h2>
      <div class="return-intro">
        Teman sejawat Yth,<br>
        Mohon kontrol selanjutnya penderita:
      </div>

      <div class="return-fields">
        <div class="return-field"><span>Nama</span><span>:</span><b>${patientName}</b></div>
        <div class="return-field"><span>Diagnosis</span><span>:</span><span class="dotted-fill"></span></div>
        <div class="return-field"><span>Terapi</span><span>:</span><span class="dotted-fill"></span></div>
      </div>

      <p class="follow-title">Tindak lanjut yang dianjurkan:</p>
      <div class="follow-grid">
        <div class="follow-item"><span class="checkbox"></span><span class="follow-text">Pengobatan dengan obat-obatan:<span class="follow-line"></span></span></div>
        <div class="follow-item"><span class="checkbox"></span><span class="follow-text">Perlu rawat inap</span></div>
        <div class="follow-item"><span class="checkbox"></span><span class="follow-text">Kontrol kembali ke RS tanggal:<span class="follow-line"></span></span></div>
        <div class="follow-item"><span class="checkbox"></span><span class="follow-text">Konsultasi selesai</span></div>
        <div class="follow-item"><span class="checkbox"></span><span class="follow-text">Lain-lain:<span class="follow-line"></span></span></div>
        <div></div>
      </div>

      <div class="hospital-signature">
        Dokter RS,
      </div>
      <div class="signature-bottom"></div>
    </section>
  </main>
  <script>
    window.addEventListener("load", function () {
      const logo = document.querySelector(".brand-logo");
      if (logo && !logo.complete) {
        logo.addEventListener("load", function () { window.print(); }, { once: true });
        logo.addEventListener("error", function () { window.print(); }, { once: true });
      } else {
        window.print();
      }
    });
  </script>
</body>
</html>`);
  popup.document.close();
}


function printPrescription(item: AnyRow) {
  const escapeHtml = (value: unknown) => String(value ?? "—").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[char] ?? char));
  const popup = window.open("", "_blank", "width=900,height=720");
  if (!popup) return;
  const rows = (Array.isArray(item.items) ? item.items : []).map((drug: AnyRow) =>
    `<tr><td>${escapeHtml(drug.drugName)}</td><td>${escapeHtml(drug.dose)}</td><td>${escapeHtml(drug.frequency)}</td><td>${escapeHtml(drug.duration)}</td><td>${escapeHtml(drug.quantity)}</td><td>${escapeHtml(drug.instructions)}</td></tr>`
  ).join("") || '<tr><td colspan="6">Detail obat belum tersedia.</td></tr>';
  popup.document.write(`<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Resep Obat Klinik Fenida</title><style>body{font-family:Arial,sans-serif;color:#172033;margin:36px;line-height:1.5}header{text-align:center;border-bottom:3px solid #174b83;padding-bottom:14px;margin-bottom:22px}h1{font-size:22px;margin:0;color:#174b83}h2{text-align:center;font-size:18px;margin:22px 0}table{width:100%;border-collapse:collapse;margin-top:18px;font-size:12px}th,td{border:1px solid #cbd5e1;padding:9px;text-align:left;vertical-align:top}th{background:#f1f5f9}.meta{margin:5px 0;font-size:13px}.signature{margin-top:48px;text-align:right}@media print{body{margin:18mm}}</style></head><body><header><h1>KLINIK FENIDA</h1><div>Palembang, Sumatera Selatan</div></header><h2>RESEP OBAT</h2><p class="meta"><b>Nama pasien:</b> ${escapeHtml(item.patientName)}</p><p class="meta"><b>Kode pasien:</b> ${escapeHtml(item.patientCode)}</p><p class="meta"><b>Tanggal resep:</b> ${escapeHtml(dateText(item.createdAt))}</p><p class="meta"><b>Dokter:</b> ${escapeHtml(item.doctorName)}</p><p class="meta"><b>Diagnosis:</b> ${escapeHtml(item.diagnosis)}</p><table><thead><tr><th>Nama obat</th><th>Dosis</th><th>Frekuensi</th><th>Durasi</th><th>Jumlah</th><th>Aturan pakai</th></tr></thead><tbody>${rows}</tbody></table><p><b>Catatan:</b> ${escapeHtml(item.notes)}</p><div class="signature">Dokter pemeriksa,<br><br><br><br><b>${escapeHtml(item.doctorName)}</b><br>Nama dan tanda tangan / stempel</div><script>window.onload=()=>window.print();</script></body></html>`);
  popup.document.close();
}

function statusLabel(value: unknown) {
  const labels: Record<string, string> = { MENUNGGU: "Menunggu", DIKONFIRMASI: "Dikonfirmasi", SELESAI: "Selesai", DIBATALKAN: "Dibatalkan", DIPANGGIL: "Dipanggil", DIPERIKSA: "Diperiksa", DILEWATI: "Dilewati", BELUM_BAYAR: "Belum bayar", LUNAS: "Lunas", DITANGGUNG_ASURANSI: "Ditanggung asuransi", BELUM_DIVERIFIKASI: "Belum diverifikasi", TERVERIFIKASI: "Terverifikasi", DITERBITKAN: "Diterbitkan", DRAFT: "Draft" };
  return labels[String(value)] ?? String(value ?? "—");
}

function StatusBadge({ value }: { value: unknown }) {
  const key = String(value ?? "");
  const color = ["SELESAI", "LUNAS", "TERVERIFIKASI", "DITERBITKAN"].includes(key) ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : ["DIBATALKAN", "DILEWATI"].includes(key) ? "bg-rose-50 text-rose-700 ring-rose-200" : ["DIPANGGIL", "DIPERIKSA", "DIKONFIRMASI"].includes(key) ? "bg-sky-50 text-sky-700 ring-sky-200" : "bg-amber-50 text-amber-700 ring-amber-200";
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-bold ring-1 ring-inset ${color}`}>{statusLabel(value)}</span>;
}

function Card({ children, className = "" }: { children: ReactNode; className?: string }) { return <section className={`min-w-0 rounded-xl border border-slate-200 bg-white ${className}`}>{children}</section>; }
function Heading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-blue-700">{eyebrow}</p><h2 className="mt-1 text-2xl font-black tracking-tight text-slate-900">{title}</h2>{description && <p className="mt-1.5 text-sm text-slate-500">{description}</p>}</div>{action}</div>;
}
function Empty({ text }: { text: string }) { return <div className="px-5 py-12 text-center text-sm text-slate-400">{text}</div>; }

function DataTable({
  columns,
  rows,
  empty = "Belum ada data.",
  renderActions,
  onDeleteRow,
}: {
  columns: { key: string; label: string; render?: (row: AnyRow) => ReactNode }[];
  rows: AnyRow[];
  empty?: string;
  renderActions?: (row: AnyRow) => ReactNode;
  onDeleteRow?: (row: AnyRow) => void;
}) {
  const pageSize = 10;
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));

  const [previousRows, setPreviousRows] = useState(rows);
  if (rows !== previousRows) {
    setPreviousRows(rows);
    setPage(1);
  }

  if (!rows.length) return <Empty text={empty}/>;

  const startIndex = (page - 1) * pageSize;
  const visibleRows = rows.slice(startIndex, startIndex + pageSize);
  const firstVisible = startIndex + 1;
  const lastVisible = Math.min(startIndex + pageSize, rows.length);

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left">
          <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            <tr>
              {columns.map((column) => <th key={column.key} className="px-4 py-3">{column.label}</th>)}
              {(renderActions || onDeleteRow) && <th className="px-4 py-3">Aksi</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visibleRows.map((row, index) => (
              <tr key={row.id ?? row.patientCode ?? row.invoiceCode ?? `${page}-${index}`} className="text-xs text-slate-600 hover:bg-slate-50/70">
                {columns.map((column) => (
                  <td key={column.key} className="px-4 py-3.5 align-top">
                    {column.render ? column.render(row) : String(row[column.key] ?? "—")}
                  </td>
                ))}
                {(renderActions || onDeleteRow) && (
                  <td className="px-4 py-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {renderActions?.(row)}
                      {onDeleteRow && (
                        <Button
                          type="button"
                          variant="destructive" size="xs" className="border-rose-200 bg-transparent hover:bg-rose-50"
                          onClick={() => {
                            const patientLabel = row.name ?? row.patientName ?? row.patientCode ?? "data ini";
                            if (window.confirm(`Arsipkan ${patientLabel}? Data tidak dihapus permanen dan riwayat medis harus tetap dipertahankan.`)) {
                              onDeleteRow(row);
                            }
                          }}
                        >
                          <Trash2 size={12}/> Hapus
                        </Button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="no-print flex flex-col gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">
          Menampilkan <strong className="text-slate-700">{firstVisible}–{lastVisible}</strong> dari <strong className="text-slate-700">{rows.length}</strong> data · Maksimal 10 data per halaman
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline" size="sm"
            disabled={page <= 1}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          >
            <ChevronLeft size={14}/> Sebelumnya
          </Button>
          <span className="whitespace-nowrap text-xs font-semibold text-slate-600">Halaman {page} dari {totalPages}</span>
          <Button
            type="button"
            variant="outline" size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
          >
            Berikutnya <ChevronRight size={14}/>
          </Button>
        </div>
      </div>
    </div>
  );
}

function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return <div className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4"><div className="my-8 w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl"><div className="mb-5 flex items-center justify-between"><h3 className="text-lg font-black text-slate-900">{title}</h3><Button onClick={onClose} variant="ghost" size="icon-sm" aria-label="Tutup dialog"><X aria-hidden="true"/></Button></div>{children}</div></div>;
}

export function DashboardApp({ role }: { role: Role }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [view, setView] = useState<View>("overview");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [summary, setSummary] = useState<AnyRow>({});
  const [patients, setPatients] = useState<AnyRow[]>([]);
  const [registrations, setRegistrations] = useState<AnyRow[]>([]);
  const [queues, setQueues] = useState<AnyRow[]>([]);
  const [doctorQueueFilter, setDoctorQueueFilter] = useState<"today" | "upcoming" | "all">("upcoming");
  const [payments, setPayments] = useState<AnyRow[]>([]);
  const [doctors, setDoctors] = useState<AnyRow[]>([]);
  const [examinations, setExaminations] = useState<AnyRow[]>([]);
  const [prescriptions, setPrescriptions] = useState<AnyRow[]>([]);
  const [referrals, setReferrals] = useState<AnyRow[]>([]);
  const [medicalRecords, setMedicalRecords] = useState<AnyRow[]>([]);
  const [examTarget, setExamTarget] = useState<AnyRow | null>(null);
  const [patientEdit, setPatientEdit] = useState<AnyRow | null>(null);
  const [patientForm, setPatientForm] = useState({ name: "", gender: "PEREMPUAN", age: "", phone: "", address: "" });
  const [examForm, setExamForm] = useState({ result: "", diagnosis: "", action: "", therapy: "", prescriptionNotes: "", drugName: "", dose: "", frequency: "", duration: "", quantity: "", instructions: "", referralDestination: "", referralReason: "", referralNotes: "" });
  const [paymentDrafts, setPaymentDrafts] = useState<Record<number, { amount: string; method: string }>>({});
  const [mobileMenu, setMobileMenu] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const me = await apiFetch<User>("/auth/me");
      if (me.role !== role) { router.replace("/login"); return; }
      setUser(me);
      const tasks: Promise<void>[] = [];
      if (["ADMIN", "DOCTOR", "CLINIC_HEAD"].includes(role)) tasks.push(apiFetch<AnyRow>("/dashboard/summary").then(setSummary));
      if (["ADMIN", "MEDICAL_RECORDS", "CLINIC_HEAD"].includes(role)) tasks.push(apiFetch<AnyRow[]>("/patients").then(setPatients));
      if (["ADMIN", "DOCTOR", "CLINIC_HEAD"].includes(role)) tasks.push(apiFetch<AnyRow[]>("/registrations").then(setRegistrations));
      if (["ADMIN", "DOCTOR", "CLINIC_HEAD"].includes(role)) {
        const queueEndpoint = role === "DOCTOR" ? "/queues?range=all" : role === "ADMIN" ? "/queues?range=upcoming" : "/queues";
        tasks.push(
          apiFetch<AnyRow[]>(queueEndpoint).then((rows) => {
            const safeRows = Array.isArray(rows) ? rows : [];
            const visibleRows = role === "DOCTOR"
              ? safeRows.filter((row) => Number(me.doctorId) > 0 && Number(row.doctorId) === Number(me.doctorId))
              : safeRows;
            console.info("[Klinik Fenida] antrean dimuat", {
              role,
              endpoint: queueEndpoint,
              doctorId: me.doctorId,
              resultCount: safeRows.length,
              visibleCount: visibleRows.length,
            });
            setQueues(visibleRows);
          })
        );
      }
      if (["ADMIN", "CLINIC_HEAD"].includes(role)) tasks.push(apiFetch<AnyRow[]>("/payments").then(setPayments));
      if (["ADMIN", "MEDICAL_RECORDS"].includes(role)) tasks.push(apiFetch<AnyRow[]>("/doctors").then(setDoctors));
      if (["DOCTOR", "MEDICAL_RECORDS", "CLINIC_HEAD"].includes(role)) tasks.push(apiFetch<AnyRow[]>("/examinations").then(setExaminations));
      if (["DOCTOR", "MEDICAL_RECORDS", "CLINIC_HEAD"].includes(role)) tasks.push(apiFetch<AnyRow[]>("/prescriptions").then(setPrescriptions));
      if (["DOCTOR", "MEDICAL_RECORDS", "CLINIC_HEAD"].includes(role)) tasks.push(apiFetch<AnyRow[]>("/referrals").then(setReferrals));
      if (["MEDICAL_RECORDS", "CLINIC_HEAD"].includes(role)) tasks.push(apiFetch<AnyRow[]>("/medical-records").then(setMedicalRecords));
      await Promise.all(tasks);
    } catch (err) {
      if (err instanceof Error && /login|sesi|401/i.test(err.message)) { clearSession(); router.replace("/login"); }
      else setError(err instanceof Error ? err.message : "Gagal memuat data dashboard.");
    } finally { setLoading(false); }
  }, [role, router]);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => { void refresh(); }, 0);
    const polling = window.setInterval(() => { void refresh(); }, 30000);
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(polling);
    };
  }, [refresh]);

  async function act<T>(task: () => Promise<T>, successMessage: string) {
    setBusy(true); setError(""); setNotice("");
    try { await task(); setNotice(successMessage); await refresh(); }
    catch (err) { setError(err instanceof Error ? err.message : "Aksi gagal diproses."); }
    finally { setBusy(false); }
  }

  async function archivePatient(row: AnyRow) {
    if (role !== "ADMIN") return;
    await act(
      () => apiPatch(`/patients/${row.id}/archive`, { archived: true }),
      `Data pasien ${row.name ?? row.patientName ?? ""} berhasil diarsipkan. Riwayat medis tetap dipertahankan.`,
    );
  }

  async function clearAdminTable(table: "patients" | "registrations" | "queues" | "payments") {
    if (role !== "ADMIN") return;
    const labels: Record<typeof table, string> = {
      patients: "data pasien",
      registrations: "data pendaftaran",
      queues: "data antrean",
      payments: "data pembayaran",
    };
    const label = labels[table];
    if (!window.confirm(`Arsipkan SEMUA ${label} pada tabel ini? Data tidak dihapus permanen. Tindakan ini hanya untuk Admin.`)) return;
    await act(
      () => apiPatch(`/${table}/archive-all`, { archived: true }),
      `Semua ${label} berhasil diarsipkan.`,
    );
  }

  async function submitExamination(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!examTarget) return;
    if (examForm.drugName.trim() && (!examForm.dose.trim() || !examForm.frequency.trim() || !examForm.duration.trim() || !examForm.quantity.trim())) { setError("Lengkapi dosis, frekuensi, durasi, dan jumlah obat atau kosongkan nama obat."); return; }
    if (examForm.referralDestination.trim() && !examForm.referralReason.trim()) { setError("Alasan rujukan wajib diisi jika tujuan rujukan dicantumkan."); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      await apiPost<{ id: number }>("/examinations", {
        registrationId: examTarget.registrationId,
        result: examForm.result,
        diagnosis: examForm.diagnosis,
        action: examForm.action,
        therapy: examForm.therapy,
        ...(examForm.drugName.trim() ? { prescription: { notes: examForm.prescriptionNotes, items: [{ drugName: examForm.drugName, dose: examForm.dose, frequency: examForm.frequency, duration: examForm.duration, quantity: examForm.quantity, instructions: examForm.instructions }] } } : {}),
        ...(examForm.referralDestination.trim() ? { referral: { destination: examForm.referralDestination, reason: examForm.referralReason, notes: examForm.referralNotes } } : {}),
      });
      setExamTarget(null); setExamForm({ result: "", diagnosis: "", action: "", therapy: "", prescriptionNotes: "", drugName: "", dose: "", frequency: "", duration: "", quantity: "", instructions: "", referralDestination: "", referralReason: "", referralNotes: "" });
      setNotice("Pemeriksaan tersimpan dan data diperbarui pada modul terkait."); await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Pemeriksaan gagal disimpan."); }
    finally { setBusy(false); }
  }

  function logout() { clearSession(); router.replace("/login"); }

  const filteredPatients = useMemo(() => patients.filter((item) => `${item.name} ${item.patientCode} ${item.phone}`.toLowerCase().includes(search.toLowerCase())), [patients, search]);
  const filteredQueues = useMemo(() => {
    const parseQueue = (value: unknown) => {
      const match = String(value ?? "").match(/^([A-Za-z]+)-(\d+)$/);
      return {
        prefix: (match?.[1] ?? "").toUpperCase(),
        number: Number(match?.[2] ?? Number.MAX_SAFE_INTEGER),
      };
    };

    return queues
      .filter((item) => `${item.patientName} ${item.queueNumber} ${item.doctorName}`.toLowerCase().includes(search.toLowerCase()))
      .sort((a, b) => {
        const dateA = String(a.queueDate ?? "").slice(0, 10);
        const dateB = String(b.queueDate ?? "").slice(0, 10);
        const dateOrder = dateA.localeCompare(dateB);
        if (dateOrder !== 0) return dateOrder;

        const queueA = parseQueue(a.queueNumber);
        const queueB = parseQueue(b.queueNumber);
        return queueA.prefix.localeCompare(queueB.prefix)
          || queueA.number - queueB.number
          || Number(a.id ?? 0) - Number(b.id ?? 0);
      });
  }, [queues, search]);
  const filteredDoctorQueues = useMemo(() => {
    const today = todayJakartaISO();
    const assignedDoctorId = Number(user?.doctorId ?? 0);
    return queues.filter((item) => {
      const belongsToThisDoctor = assignedDoctorId > 0 && Number(item.doctorId) === assignedDoctorId;
      const text = `${item.patientName} ${item.queueNumber} ${item.doctorName}`.toLowerCase();
      const matchesSearch = text.includes(search.toLowerCase());
      const queueDate = String(item.queueDate ?? "").slice(0, 10);
      const matchesDate = doctorQueueFilter === "today"
        ? queueDate === today
        : doctorQueueFilter === "upcoming"
          ? queueDate >= today
          : true;
      return belongsToThisDoctor && matchesSearch && matchesDate;
    });
  }, [queues, search, doctorQueueFilter, user?.doctorId]);
  const filteredRegistrations = useMemo(() => registrations.filter((item) => `${item.patientName} ${item.registrationCode} ${item.doctorName}`.toLowerCase().includes(search.toLowerCase())), [registrations, search]);

  if (loading && !user) return <div className="grid min-h-screen place-items-center bg-[#f4f7fb]"><div className="text-center"><div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-blue-100 border-t-[#174b83]"/><p className="mt-4 text-sm font-semibold text-slate-500">Memuat dashboard Klinik Fenida...</p></div></div>;

  const menu = nav[role];
  const current = menu.find((item) => item.id === view);
  const title = current?.label ?? roleMeta[role].title;

  const renderSidebar = (mobile = false) => (
    <>
      <div className="flex h-16 shrink-0 items-center gap-3 border-b border-slate-200 px-4">
        <Image src="/images/logo-fenida.webp" alt="" width={32} height={32} className="size-8 shrink-0 object-contain"/>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-950">Klinik Fenida</p>
          <p className="truncate text-xs text-slate-600">{roleMeta[role].title}</p>
        </div>
        {mobile && <Dialog.Close asChild>
          <Button variant="ghost" size="icon-sm" aria-label="Tutup menu" className="ml-auto"><X aria-hidden="true"/></Button>
        </Dialog.Close>}
      </div>
      <div className="px-5 pb-2 pt-5 text-xs font-medium text-slate-600">Menu utama</div>
      <nav aria-label="Menu dashboard" className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 pb-3">
        {menu.map((item) => (
          <Button
            key={item.id}
            onClick={() => {
              setView(item.id);
              setSearch("");
              setMobileMenu(false);
            }}
            variant="ghost"
            aria-current={view === item.id ? "page" : undefined}
            className={cn("w-full justify-start gap-3 rounded-lg px-3 text-left", view === item.id && "bg-blue-50 font-semibold text-primary hover:bg-blue-50 hover:text-primary")}
          >
            {item.icon}{item.label}
          </Button>
        ))}
      </nav>
      {user && <div className="shrink-0 border-t border-slate-200 p-3">
        <DropdownMenu.Root modal={false}>
          <DropdownMenu.Trigger asChild>
            <Button variant="outline" aria-label={`Menu akun ${user.name}`} className="h-auto min-h-14 w-full justify-start gap-2 rounded-xl px-2 py-2 text-left data-[state=open]:bg-slate-50">
              <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-blue-50 text-xs font-semibold text-primary">{user.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("")}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-slate-950">{user.name}</span>
                <span className="block truncate text-xs text-slate-600">{roleMeta[role].title}</span>
              </span>
              <ChevronsUpDown aria-hidden="true" className="size-4 shrink-0 text-slate-500"/>
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Content side="top" align="start" sideOffset={6} className="z-[60] w-[var(--radix-dropdown-menu-trigger-width)] rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
            <DropdownMenu.Label className="px-2 py-2 text-xs text-slate-600 [overflow-wrap:anywhere]">Nama pengguna: {user.username}</DropdownMenu.Label>
            <DropdownMenu.Item onSelect={() => { setMobileMenu(false); router.push("/pengaturan-akun"); }} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm font-medium text-slate-800 outline-none data-highlighted:bg-slate-100">
              <Settings aria-hidden="true" className="size-4 shrink-0"/> Pengaturan akun
            </DropdownMenu.Item>
            <DropdownMenu.Separator className="my-1 h-px bg-slate-200"/>
            <DropdownMenu.Item onSelect={logout} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm font-medium text-rose-700 outline-none data-highlighted:bg-rose-50">
              <LogOut aria-hidden="true" className="size-4 shrink-0"/> Keluar
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      </div>}
    </>
  );

  return <Dialog.Root open={mobileMenu} onOpenChange={setMobileMenu}>
    <div className="flex min-h-screen bg-slate-50 text-slate-800 print:block print:bg-white">
      <aside className="no-print sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">{renderSidebar()}</aside>
      <Dialog.Portal>
        <Dialog.Overlay className="no-print fixed inset-0 z-40 bg-slate-950/40"/>
        <Dialog.Content aria-describedby={undefined} className="no-print fixed inset-y-0 left-0 z-50 flex w-72 max-w-[calc(100%-2rem)] flex-col border-r border-slate-200 bg-white">
          <Dialog.Title className="sr-only">Menu dashboard Klinik Fenida</Dialog.Title>
          {renderSidebar(true)}
        </Dialog.Content>
      </Dialog.Portal>
      <div className="min-w-0 flex-1">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200 bg-white px-4 sm:px-6">
          <Dialog.Trigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Buka menu" className="shrink-0 lg:hidden"><Menu aria-hidden="true"/></Button>
          </Dialog.Trigger>
          <h1 className="min-w-0 truncate text-base font-semibold text-slate-950 sm:text-lg">{title}</h1>
          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-3">
            <Button onClick={refresh} disabled={loading} variant="ghost" size="icon-sm" aria-label="Muat ulang data" title="Muat ulang data"><RefreshCw aria-hidden="true"/></Button>
          </div>
        </header>
        <main className="mx-auto max-w-[1500px] p-4 sm:p-6">
        {error && <div role="alert" className="no-print mb-5 flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"><span>{error}</span><Button variant="ghost" size="icon-xs" aria-label="Tutup pemberitahuan" className="text-current" onClick={() => setError("")}><X aria-hidden="true"/></Button></div>}
        {notice && <div className="no-print mb-5 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"><span className="flex items-center gap-2"><CheckCircle2 size={16}/>{notice}</span><Button variant="ghost" size="icon-xs" aria-label="Tutup pemberitahuan" className="text-current" onClick={() => setNotice("")}><X aria-hidden="true"/></Button></div>}

        {view === "overview" && <Overview role={role} summary={summary} patients={patients} queues={queues} registrations={registrations} prescriptions={prescriptions} referrals={referrals} onNavigate={setView}/>}

        {view === "patients" && role === "ADMIN" && <><Heading eyebrow="Patient management" title="Data Pasien" description="Daftar pasien yang masuk melalui formulir pendaftaran online atau petugas." action={<div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={() => window.print()}><Printer aria-hidden="true"/> Cetak tabel</Button><Button variant="destructive" size="sm" className="border-rose-200 bg-white hover:bg-rose-50" disabled={busy || !patients.length} onClick={() => void clearAdminTable("patients")}><Trash2 aria-hidden="true"/> Clear All</Button></div>}/><SearchBox value={search} onChange={setSearch} placeholder="Cari nama, kode pasien, atau telepon..."/><Card className="mt-4"><DataTable rows={filteredPatients} columns={[{key:"patientCode",label:"Kode pasien"},{key:"name",label:"Nama pasien",render:(r)=><span className="font-bold text-slate-800">{r.name}</span>},{key:"gender",label:"Jenis kelamin",render:(r)=>r.gender === "LAKI_LAKI" ? "Laki-laki" : "Perempuan"},{key:"age",label:"Umur"},{key:"phone",label:"Telepon"},{key:"address",label:"Alamat"},{key:"createdAt",label:"Terdaftar",render:(r)=>dateText(r.createdAt)}]} renderActions={(r)=><Button variant="outline" size="sm" onClick={()=>{setPatientEdit(r);setPatientForm({name:r.name,gender:r.gender,age:String(r.age),phone:r.phone,address:r.address});}}>Edit</Button>} onDeleteRow={archivePatient}/></Card></>}

        {view === "registrations" && role === "ADMIN" && <><Heading eyebrow="Registration management" title="Pendaftaran Pasien" description="Periksa pendaftaran, dokter tujuan, keluhan, dan status pembiayaan." action={<div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={() => window.print()}><Printer aria-hidden="true"/> Cetak</Button><Button variant="destructive" size="sm" className="border-rose-200 bg-white hover:bg-rose-50" disabled={busy || !registrations.length} onClick={() => void clearAdminTable("registrations")}><Trash2 aria-hidden="true"/> Clear All</Button></div>}/><SearchBox value={search} onChange={setSearch} placeholder="Cari pasien, kode pendaftaran, atau dokter..."/><Card className="mt-4"><DataTable rows={filteredRegistrations} columns={[{key:"registrationCode",label:"Kode daftar"},{key:"patientName",label:"Pasien",render:(r)=><span className="font-bold text-slate-800">{r.patientName}</span>},{key:"registrationDate",label:"Tanggal",render:(r)=>dateText(r.registrationDate)},{key:"doctorName",label:"Dokter"},{key:"complaint",label:"Keluhan"},{key:"payerType",label:"Pembiayaan"},{key:"queueNumber",label:"Antrean"},{key:"status",label:"Status",render:(r)=><StatusBadge value={r.status}/>}]} renderActions={(r)=><select className="rounded-lg border border-slate-200 px-2 py-1.5 text-[11px]" aria-label="Status pendaftaran" disabled={busy || ["SELESAI", "DIBATALKAN"].includes(r.status)} value={r.status} onChange={(e)=>act(()=>apiPatch(`/registrations/${r.id}/status`,{status:e.target.value}),"Status pendaftaran diperbarui.")}><option value="MENUNGGU">Menunggu</option><option value="DIKONFIRMASI">Dikonfirmasi</option>{r.status === "SELESAI" && <option value="SELESAI">Selesai</option>}<option value="DIBATALKAN">Dibatalkan</option></select>}/></Card></>}

        {view === "queues" && role === "ADMIN" && <><Heading eyebrow="Queue management" title="Antrean Pasien" description="Panggil, lewati, atau selesaikan antrean pasien." action={<div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={() => window.print()}><Printer aria-hidden="true"/> Cetak antrean</Button><Button variant="destructive" size="sm" className="border-rose-200 bg-white hover:bg-rose-50" disabled={busy || !queues.length} onClick={() => void clearAdminTable("queues")}><Trash2 aria-hidden="true"/> Clear All</Button></div>}/><SearchBox value={search} onChange={setSearch} placeholder="Cari nomor antrean atau pasien..."/><Card className="mt-4"><DataTable rows={filteredQueues} columns={[{key:"queueNumber",label:"Nomor antrean",render:(r)=><span className="font-black text-[#174b83]">{r.queueNumber}</span>},{key:"queueDate",label:"Tanggal kunjungan",render:(r)=>dateText(r.queueDate)},{key:"patientName",label:"Nama pasien",render:(r)=><span className="font-bold text-slate-800">{r.patientName}</span>},{key:"doctorName",label:"Dokter"},{key:"age",label:"Umur"},{key:"complaint",label:"Keluhan"},{key:"status",label:"Status",render:(r)=><StatusBadge value={r.status}/>}]} renderActions={(r)=><div className="flex gap-1"><Button disabled={busy || r.status === "SELESAI"} onClick={()=>act(()=>apiPatch(`/queues/${r.id}`,{status:"DIPANGGIL"}),"Pasien dipanggil.")} variant="secondary" size="xs" className="bg-blue-50 text-blue-700 border-transparent hover:bg-blue-100 disabled:opacity-40">Panggil</Button><Button disabled={busy || r.status === "SELESAI"} onClick={()=>act(()=>apiPatch(`/queues/${r.id}`,{status:"DILEWATI"}),"Antrean dilewati.")} variant="secondary" size="xs" className="bg-amber-50 text-amber-700 border-transparent hover:bg-amber-100 disabled:opacity-40">Lewati</Button></div>}/></Card></>}

        {view === "payments" && role === "ADMIN" && <><Heading eyebrow="Billing management" title="Pembayaran" description="Kelola nominal, metode, dan status pembayaran pasien." action={<div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={() => window.print()}><Printer aria-hidden="true"/> Cetak</Button><Button variant="destructive" size="sm" className="border-rose-200 bg-white hover:bg-rose-50" disabled={busy || !payments.length} onClick={() => void clearAdminTable("payments")}><Trash2 aria-hidden="true"/> Clear All</Button></div>}/><Card><DataTable rows={payments} columns={[{key:"invoiceCode",label:"Invoice"},{key:"patientName",label:"Pasien",render:(r)=><span className="font-bold text-slate-800">{r.patientName}</span>},{key:"payerType",label:"Penjamin"},{key:"amount",label:"Nominal",render:(r)=>currency(r.amount)},{key:"method",label:"Metode"},{key:"status",label:"Status",render:(r)=><StatusBadge value={r.status}/>}]} renderActions={(r)=><div className="flex items-center gap-1"><input aria-label="Nominal pembayaran" className="w-24 rounded-lg border border-slate-200 px-2 py-1.5 text-[11px]" type="number" min="0" max="9999999999.99" step="0.01" value={paymentDrafts[r.id]?.amount ?? String(r.amount ?? 0)} onChange={(e)=>setPaymentDrafts((old)=>({...old,[r.id]:{amount:e.target.value,method:old[r.id]?.method ?? r.method ?? "TUNAI"}}))}/><select aria-label="Metode pembayaran" className="max-w-24 rounded-lg border border-slate-200 px-1 py-1.5 text-[10px]" value={paymentDrafts[r.id]?.method ?? r.method ?? "TUNAI"} onChange={(e)=>setPaymentDrafts((old)=>({...old,[r.id]:{amount:old[r.id]?.amount ?? String(r.amount ?? 0),method:e.target.value}}))}><option value="TUNAI">Tunai</option><option value="TRANSFER">Transfer</option><option value="KARTU">Kartu</option><option value="BPJS">BPJS</option><option value="LAINNYA">Lainnya</option></select><Button disabled={busy || paymentDrafts[r.id]?.amount === ""} variant="secondary" size="xs" className="bg-emerald-50 text-emerald-700 border-transparent hover:bg-emerald-100" onClick={()=>{const draft=paymentDrafts[r.id]??{amount:String(r.amount??0),method:r.method??"TUNAI"};act(()=>apiPatch(`/payments/${r.id}`,{amount:Number(draft.amount),method:draft.method,status:"LUNAS"}),"Pembayaran ditandai lunas.");}}>Lunas</Button><Button disabled={busy || paymentDrafts[r.id]?.amount === ""} variant="secondary" size="xs" className="bg-blue-50 text-blue-700 border-transparent hover:bg-blue-100" onClick={()=>{const draft=paymentDrafts[r.id]??{amount:String(r.amount??0),method:r.method??"TUNAI"};act(()=>apiPatch("/payments/" + r.id,{amount:Number(draft.amount),method:draft.method,status:"DITANGGUNG_ASURANSI"}),"Pembayaran dicatat ditanggung asuransi.");}}>Asuransi</Button></div>}/></Card></>}

        {view === "doctors" && role === "ADMIN" && <><Heading eyebrow="Medical staff" title="Data Dokter" description="Informasi dokter dan jadwal praktik yang terdaftar di sistem."/><Card><DataTable rows={doctors} columns={[{key:"name",label:"Nama dokter",render:(r)=><span className="font-bold text-slate-800">{r.name}</span>},{key:"specialty",label:"Spesialisasi"},{key:"consultationFee",label:"Tarif tercatat",render:(r)=>currency(r.consultationFee)},{key:"schedules",label:"Jadwal",render:(r)=>(r.schedules??[]).map((s:AnyRow)=>`${["","Sen","Sel","Rab","Kam","Jum","Sab","Min"][s.weekday]} ${s.startTime}-${s.endTime}`).join(" · ") || "Belum diatur"},{key:"isActive",label:"Status",render:(r)=><StatusBadge value={r.isActive ? "AKTIF" : "NONAKTIF"}/>} ]}/></Card></>}

        {view === "reports" && role === "ADMIN" && <ReportPanel/>}

        {view === "patients" && role === "DOCTOR" && (
          <>
            <Heading
              eyebrow="Patient queue"
              title="Daftar Pasien"
              description="Daftar pasien yang memilih dokter ini sebagai tujuan kunjungan. Pasien dokter lain tidak ditampilkan."
            />
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <SearchBox value={search} onChange={setSearch} placeholder="Cari nama pasien, nomor antrean, atau dokter..." />
              <div className="flex items-center gap-2">
                <select
                  className={`${field} sm:w-56`}
                  value={doctorQueueFilter}
                  onChange={(event) => setDoctorQueueFilter(event.target.value as "today" | "upcoming" | "all")}
                >
                  <option value="today">Pasien hari ini</option>
                  <option value="upcoming">Hari ini dan mendatang</option>
                  <option value="all">Semua tanggal</option>
                </select>
                <span className="whitespace-nowrap text-xs font-bold text-slate-500">{filteredDoctorQueues.length} pasien</span>
              </div>
            </div>
            <Card className="mt-4">
              <DataTable
                rows={filteredDoctorQueues}
                empty="Belum ada pendaftaran yang dikonfirmasi pada rentang tanggal ini."
                columns={[
                  { key: "queueNumber", label: "Antrean", render: (row) => <span className="font-black text-[#174b83]">{row.queueNumber}</span> },
                  { key: "queueDate", label: "Tanggal kunjungan", render: (row) => dateText(row.queueDate) },
                  { key: "patientName", label: "Nama pasien", render: (row) => <span className="font-bold text-slate-800">{row.patientName}</span> },
                  { key: "doctorName", label: "Dokter tujuan" },
                  { key: "age", label: "Umur" },
                  { key: "gender", label: "Jenis kelamin", render: (row) => row.gender === "LAKI_LAKI" ? "Laki-laki" : "Perempuan" },
                  { key: "complaint", label: "Keluhan" },
                  { key: "status", label: "Status antrean", render: (row) => <StatusBadge value={row.status}/> },
                ]}
                renderActions={(row) => {
                  const isAssignedDoctor = Number(row.doctorId) === Number(user?.doctorId);
                  const alreadyFinished = row.registrationStatus === "SELESAI" || ["SELESAI", "DILEWATI"].includes(row.status);
                  if (!isAssignedDoctor) {
                    return <span className="text-[10px] font-semibold text-slate-400">Bukan dokter tujuan</span>;
                  }
                  return (
                    <Button disabled={busy || alreadyFinished} onClick={() => setExamTarget(row)}>
                      {alreadyFinished ? "Selesai" : "Periksa"}
                    </Button>
                  );
                }}
              />
            </Card>
          </>
        )}

        {view === "examinations" && role === "DOCTOR" && <><Heading eyebrow="Clinical workflow" title="Pemeriksaan" description="Catatan pemeriksaan yang sudah disimpan." action={<Button variant="outline" size="sm" onClick={()=>window.print()}><Printer aria-hidden="true"/> Cetak</Button>}/><Card><DataTable rows={examinations} columns={[{key:"patientCode",label:"Kode pasien"},{key:"patientName",label:"Pasien",render:(r)=><span className="font-bold text-slate-800">{r.patientName}</span>},{key:"examinationDate",label:"Tanggal",render:(r)=>dateText(r.examinationDate)},{key:"diagnosis",label:"Diagnosis"},{key:"action",label:"Tindakan"},{key:"therapy",label:"Terapi"}]}/></Card></>}

        {view === "prescriptions" && (role === "DOCTOR" || role === "MEDICAL_RECORDS") && (
          <>
            <Heading
              eyebrow="Prescription"
              title="Resep Obat"
              description="Seluruh resep yang dicatat dokter ditampilkan dalam satu tabel."
              action={
                <Button variant="outline" size="sm" onClick={() => window.print()}>
                  <Printer size={15}/> Cetak daftar
                </Button>
              }
            />
            <PrescriptionTable
              prescriptions={prescriptions}
              empty="Belum ada resep obat."
            />
          </>
        )}

        {view === "referrals" && (role === "DOCTOR" || role === "MEDICAL_RECORDS") && <><Heading eyebrow="Referral" title="Surat Rujukan" description="Surat rujukan yang telah diterbitkan."/><Card><DataTable rows={referrals} columns={[{key:"patientName",label:"Pasien",render:(r)=><span className="font-bold text-slate-800">{r.patientName}</span>},{key:"patientCode",label:"Kode pasien"},{key:"destination",label:"Fasilitas tujuan"},{key:"reason",label:"Alasan"},{key:"diagnosis",label:"Diagnosis"},{key:"status",label:"Status",render:(r)=><StatusBadge value={r.status}/>}]} renderActions={(r)=> <Button variant="outline" size="sm" onClick={()=>printReferralLetter(r)}><Printer aria-hidden="true"/> Cetak surat</Button>}/></Card></>}

        {view === "history" && role === "DOCTOR" && <><Heading eyebrow="Medical history" title="Riwayat Pemeriksaan" description="Riwayat diagnosis, hasil pemeriksaan, tindakan, dan terapi."/><Card><DataTable rows={examinations} columns={[{key:"patientName",label:"Pasien"},{key:"patientCode",label:"Kode pasien"},{key:"examinationDate",label:"Tanggal",render:(r)=>dateText(r.examinationDate)},{key:"result",label:"Hasil pemeriksaan"},{key:"diagnosis",label:"Diagnosis"},{key:"action",label:"Tindakan"},{key:"therapy",label:"Terapi"}]}/></Card></>}

        {view === "records" && role === "MEDICAL_RECORDS" && <RecordsPanel records={medicalRecords} busy={busy} act={act}/>}
        {view === "patients" && role === "MEDICAL_RECORDS" && <><Heading eyebrow="Patient registry" title="Data Pasien" description="Data identitas pasien yang telah mendaftar."/><SearchBox value={search} onChange={setSearch} placeholder="Cari nama atau kode pasien..."/><Card className="mt-4"><DataTable rows={filteredPatients} columns={[{key:"patientCode",label:"Kode pasien"},{key:"name",label:"Nama pasien"},{key:"gender",label:"Jenis kelamin",render:(r)=>r.gender === "LAKI_LAKI" ? "Laki-laki" : "Perempuan"},{key:"age",label:"Umur"},{key:"phone",label:"Telepon"},{key:"address",label:"Alamat"}]}/></Card></>}
        {view === "services" && role === "MEDICAL_RECORDS" && <><Heading eyebrow="Service records" title="Data Pelayanan" description="Hasil pemeriksaan dan tindakan yang menjadi bagian dari catatan pelayanan."/><Card><DataTable rows={examinations} columns={[{key:"patientCode",label:"Kode pasien"},{key:"patientName",label:"Pasien"},{key:"examinationDate",label:"Tanggal",render:(r)=>dateText(r.examinationDate)},{key:"doctorName",label:"Dokter"},{key:"diagnosis",label:"Diagnosis"},{key:"action",label:"Tindakan"},{key:"therapy",label:"Terapi"}]}/></Card></>}

        {view === "patients" && role === "CLINIC_HEAD" && <ReportPanel fixedType="patients"/>}
        {view === "services" && role === "CLINIC_HEAD" && <ReportPanel fixedType="services"/>}
        {view === "payments" && role === "CLINIC_HEAD" && <ReportPanel fixedType="payments"/>}
        {view === "records" && role === "CLINIC_HEAD" && <HeadMedicalActivitiesPanel prescriptions={prescriptions} referrals={referrals}/>}
        {view === "evaluation" && role === "CLINIC_HEAD" && <EvaluationPanel summary={summary} patients={patients} examinations={examinations} payments={payments} medicalRecords={medicalRecords}/>}
      </main>
    </div>

    {patientEdit && role === "ADMIN" && <Modal title={`Edit data pasien · ${patientEdit.patientCode}`} onClose={()=>setPatientEdit(null)}><form onSubmit={(event)=>{event.preventDefault();act(()=>apiPatch(`/patients/${patientEdit.id}`,{...patientForm,age:Number(patientForm.age)}),"Data pasien berhasil diperbarui.").then(()=>setPatientEdit(null));}} className="space-y-4"><Field label="Nama lengkap"><input required className={field} value={patientForm.name} onChange={(e)=>setPatientForm((s)=>({...s,name:e.target.value}))}/></Field><div className="grid gap-3 sm:grid-cols-2"><Field label="Jenis kelamin"><select className={field} value={patientForm.gender} onChange={(e)=>setPatientForm((s)=>({...s,gender:e.target.value}))}><option value="PEREMPUAN">Perempuan</option><option value="LAKI_LAKI">Laki-laki</option></select></Field><Field label="Umur"><input required type="number" min="0" max="120" className={field} value={patientForm.age} onChange={(e)=>setPatientForm((s)=>({...s,age:e.target.value}))}/></Field></div><Field label="Nomor telepon"><input required className={field} value={patientForm.phone} onChange={(e)=>setPatientForm((s)=>({...s,phone:e.target.value}))}/></Field><Field label="Alamat"><textarea required className={`${field} min-h-20`} value={patientForm.address} onChange={(e)=>setPatientForm((s)=>({...s,address:e.target.value}))}/></Field><div className="flex justify-end gap-2"><Button type="button" variant="outline" size="sm" onClick={()=>setPatientEdit(null)}>Batal</Button><Button type="submit" disabled={busy}>Simpan perubahan</Button></div></form></Modal>}
    {examTarget && role === "DOCTOR" && <Modal title={`Pemeriksaan · ${examTarget.patientName}`} onClose={()=>setExamTarget(null)}><form onSubmit={submitExamination} className="max-h-[75vh] space-y-4 overflow-y-auto pr-1"><div className="rounded-xl bg-blue-50 p-3 text-xs leading-6 text-blue-900"><strong>{examTarget.queueNumber}</strong> · {examTarget.patientName} · {examTarget.age} tahun<br/>Keluhan: {examTarget.complaint}</div><Field label="Hasil pemeriksaan *"><textarea required className={`${field} min-h-20`} value={examForm.result} onChange={(e)=>setExamForm((s)=>({...s,result:e.target.value}))}/></Field><Field label="Diagnosis *"><textarea required className={`${field} min-h-16`} value={examForm.diagnosis} onChange={(e)=>setExamForm((s)=>({...s,diagnosis:e.target.value}))}/></Field><Field label="Tindakan medis *"><textarea required className={`${field} min-h-16`} value={examForm.action} onChange={(e)=>setExamForm((s)=>({...s,action:e.target.value}))}/></Field><Field label="Terapi / rencana tindak lanjut"><textarea className={`${field} min-h-16`} value={examForm.therapy} onChange={(e)=>setExamForm((s)=>({...s,therapy:e.target.value}))}/></Field><div className="rounded-2xl border border-slate-200 p-4"><h4 className="font-extrabold text-slate-900">Resep obat (opsional)</h4><p className="mt-1 text-xs text-slate-500">Isi bila dokter memutuskan memberikan resep.</p><div className="mt-3 grid gap-3 sm:grid-cols-2"><Field label="Nama obat"><input className={field} value={examForm.drugName} onChange={(e)=>setExamForm((s)=>({...s,drugName:e.target.value}))}/></Field><Field label="Dosis"><input className={field} value={examForm.dose} onChange={(e)=>setExamForm((s)=>({...s,dose:e.target.value}))}/></Field><Field label="Frekuensi"><input className={field} placeholder="Contoh: sesuai instruksi dokter" value={examForm.frequency} onChange={(e)=>setExamForm((s)=>({...s,frequency:e.target.value}))}/></Field><Field label="Durasi"><input className={field} value={examForm.duration} onChange={(e)=>setExamForm((s)=>({...s,duration:e.target.value}))}/></Field><Field label="Jumlah"><input className={field} value={examForm.quantity} onChange={(e)=>setExamForm((s)=>({...s,quantity:e.target.value}))}/></Field><Field label="Aturan tambahan"><input className={field} value={examForm.instructions} onChange={(e)=>setExamForm((s)=>({...s,instructions:e.target.value}))}/></Field></div><Field label="Catatan resep"><textarea className={`${field} mt-2 min-h-16`} value={examForm.prescriptionNotes} onChange={(e)=>setExamForm((s)=>({...s,prescriptionNotes:e.target.value}))}/></Field></div><div className="rounded-2xl border border-slate-200 p-4"><h4 className="font-extrabold text-slate-900">Surat rujukan (opsional)</h4><div className="mt-3 grid gap-3"><Field label="Fasilitas tujuan"><input className={field} value={examForm.referralDestination} onChange={(e)=>setExamForm((s)=>({...s,referralDestination:e.target.value}))}/></Field><Field label="Alasan rujukan"><textarea className={`${field} min-h-16`} value={examForm.referralReason} onChange={(e)=>setExamForm((s)=>({...s,referralReason:e.target.value}))}/></Field><Field label="Catatan rujukan"><textarea className={`${field} min-h-16`} value={examForm.referralNotes} onChange={(e)=>setExamForm((s)=>({...s,referralNotes:e.target.value}))}/></Field></div></div><div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><Button type="button" onClick={()=>setExamTarget(null)} variant="outline" size="sm">Batal</Button><Button type="submit" disabled={busy}>{busy ? "Menyimpan..." : "Simpan pemeriksaan"}</Button></div></form></Modal>}
    </div>
  </Dialog.Root>;
}

function Field({ label, children }: { label: string; children: ReactNode }) { return <label className="block text-xs font-bold text-slate-600">{label}<div className="mt-2">{children}</div></label>; }
function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) { return <div className="relative max-w-md"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16}/><input className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100" value={value} onChange={(e)=>onChange(e.target.value)} placeholder={placeholder}/></div>; }

function Overview({ role, summary, patients, queues, registrations, prescriptions, referrals, onNavigate }: {
  role: Role;
  summary: AnyRow;
  patients: AnyRow[];
  queues: AnyRow[];
  registrations: AnyRow[];
  prescriptions: AnyRow[];
  referrals: AnyRow[];
  onNavigate: (view: string) => void;
}) {
  const showOperations = role === "ADMIN" || role === "CLINIC_HEAD";
  const cards = showOperations ? [
    { label: "Total pasien", value: summary.patients ?? patients.length, hint: "Pasien terdaftar", icon: Users },
    { label: "Pendaftaran", value: summary.registrationsToday ?? "—", hint: "Jadwal hari ini", icon: CalendarDays },
    { label: "Antrean aktif", value: summary.activeQueues ?? "—", hint: "Antrean hari ini", icon: Clock3 },
    { label: "Pembayaran lunas", value: summary.paidToday == null ? "—" : currency(summary.paidToday), hint: "Total hari ini", icon: Wallet },
  ] : [];
  const today = todayJakartaISO();
  const trend: Omit<React.ComponentProps<typeof ActivityTrend>, "today"> = role === "MEDICAL_RECORDS"
    ? { title: "Tren dokumen medis", labels: ["Resep obat", "Surat rujukan"], dates: [prescriptions.map((item) => item.createdAt), referrals.map((item) => item.createdAt)] }
    : role === "DOCTOR"
      ? { title: "Tren antrean dokter", labels: ["Total antrean", "Selesai"], dates: [queues.map((item) => item.queueDate), queues.filter((item) => item.status === "SELESAI").map((item) => item.queueDate)] }
      : { title: "Tren jadwal pendaftaran", labels: ["Total pendaftaran", "Dikonfirmasi"], dates: [registrations.map((item) => item.registrationDate), registrations.filter((item) => item.status === "DIKONFIRMASI").map((item) => item.registrationDate)] };
  const distributionTitle = role === "MEDICAL_RECORDS" ? "Jenis dokumen medis" : role === "DOCTOR" ? "Status antrean" : "Status pendaftaran";
  const distribution = role === "MEDICAL_RECORDS"
    ? [{ label: "Resep obat", count: prescriptions.length }, { label: "Surat rujukan", count: referrals.length }]
    : (role === "DOCTOR" ? ["MENUNGGU", "DIPANGGIL", "DIPERIKSA", "SELESAI", "DILEWATI"] : ["MENUNGGU", "DIKONFIRMASI", "DIBATALKAN"])
      .map((status) => ({ label: statusLabel(status), count: (role === "DOCTOR" ? queues : registrations).filter((item) => item.status === status).length }));
  const distributionTotal = distribution.reduce((total, item) => total + item.count, 0);

  // Gabungkan resep dan rujukan agar petugas rekam medis melihat seluruh tindak lanjut dokter.
  const medicalActivities = [
    ...prescriptions.map((item) => ({
      id: `prescription-${item.id}`,
      sourceId: item.id,
      targetView: "prescriptions" as const,
      createdAt: item.createdAt,
      activityType: "Resep Obat",
      patientName: item.patientName,
      patientCode: item.patientCode,
      doctorName: item.doctorName,
      details: Array.isArray(item.items) && item.items.length
        ? item.items.map((drug: AnyRow) => `${drug.drugName} (${drug.dose})`).join(", ")
        : item.notes || "Resep obat telah dibuat",
      status: "TERSIMPAN",
    })),
    ...referrals.map((item) => ({
      id: `referral-${item.id}`,
      sourceId: item.id,
      targetView: "referrals" as const,
      createdAt: item.createdAt,
      activityType: "Surat Rujukan",
      patientName: item.patientName,
      patientCode: item.patientCode,
      doctorName: item.doctorName,
      details: [item.destination, item.reason].filter(Boolean).join(" — ") || "Surat rujukan telah dibuat",
      status: item.status || "DITERBITKAN",
    })),
  ].sort((a, b) => {
    const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return timeB - timeA;
  }).slice(0, 20);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-950">{roleMeta[role].title}</h2>
          <p className="mt-1 text-sm text-slate-600">{roleMeta[role].subtitle}</p>
        </div>
        <time dateTime={today} className="text-sm text-slate-600">
          {new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeZone: "Asia/Jakarta" }).format(new Date())}
        </time>
      </div>

      {showOperations && (
        <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map(({ label, value, hint, icon: Icon }) => (
            <Card key={label} className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-medium text-slate-700">{label}</h3>
                <Icon aria-hidden="true" className="size-4 shrink-0 text-primary"/>
              </div>
              <p className="mt-3 text-xl font-semibold break-words tabular-nums text-slate-950 sm:text-2xl">{value}</p>
              <p className="mt-1 text-xs text-slate-600">{hint}</p>
            </Card>
          ))}
        </div>
      )}

      <ActivityTrend {...trend} today={today}/>

      <div className={cn("grid grid-cols-1 gap-6", role !== "MEDICAL_RECORDS" && "xl:grid-cols-2")}>
        <Card className="p-5">
          <h3 className="font-semibold text-slate-950">{distributionTitle}</h3>
          <p className="mt-1 text-sm text-slate-600">{distributionTotal} entri dari data yang dimuat, tanpa batas periode grafik.</p>
          <ul className="mt-5 space-y-4">
            {distribution.map(({ label, count }) => (
              <li key={label}>
                <div className="mb-1.5 flex justify-between gap-2 text-sm text-slate-700">
                  <span>{label}</span>
                  <span className="font-semibold tabular-nums">{count}</span>
                </div>
                <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${distributionTotal ? count / distributionTotal * 100 : 0}%` }}/>
                </div>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div>
              <h3 className="font-semibold text-slate-950">{role === "DOCTOR" ? "Antrean pasien" : role === "MEDICAL_RECORDS" ? "Aktivitas terbaru" : "Daftar pendaftaran"}</h3>
              <p className="mt-1 text-sm text-slate-600">
                {role === "MEDICAL_RECORDS" ? "Resep obat dan surat rujukan dari dokter" : role === "DOCTOR" ? "Antrean yang ditugaskan ke dokter ini" : "Lima pendaftaran teratas berdasarkan jadwal"}
              </p>
            </div>
            <Activity aria-hidden="true" className="size-4 shrink-0 text-primary"/>
          </div>

          {role === "MEDICAL_RECORDS" ? (
            <DataTable
              rows={medicalActivities}
              empty="Belum ada resep obat atau surat rujukan yang dibuat dokter."
              columns={[
                { key: "createdAt", label: "Tanggal", render: (item) => dateText(item.createdAt) },
                { key: "activityType", label: "Jenis aktivitas", render: (item) => <span className="font-bold text-[#174b83]">{item.activityType}</span> },
                { key: "patientName", label: "Nama pasien", render: (item) => <span className="font-bold text-slate-800">{item.patientName}</span> },
                { key: "patientCode", label: "Kode pasien" },
                { key: "doctorName", label: "Dokter" },
                { key: "details", label: "Detail" },
                { key: "status", label: "Status", render: (item) => <StatusBadge value={item.status}/> },
              ]}
              renderActions={(item) => (
                <Button variant="outline" size="sm" onClick={() => onNavigate(item.targetView)}>
                  Lihat detail
                </Button>
              )}
            />
          ) : role === "DOCTOR" ? (
            <div className="divide-y divide-slate-100">
              {queues.slice(0, 5).map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 px-5 py-4">
                  <div>
                    <p className="text-sm font-bold text-slate-800">{item.queueNumber} · {item.patientName}</p>
                    <p className="mt-1 text-xs text-slate-400">{item.complaint}</p>
                  </div>
                  <StatusBadge value={item.status}/>
                </div>
              ))}
              {!queues.length && <Empty text="Belum ada antrean pasien."/>}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {registrations.slice(0, 5).map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 px-5 py-4">
                  <div>
                    <p className="text-sm font-bold text-slate-800">{item.patientName}</p>
                    <p className="mt-1 text-xs text-slate-400">{item.registrationCode} · {item.doctorName}</p>
                  </div>
                  <StatusBadge value={item.status}/>
                </div>
              ))}
              {!registrations.length && <Empty text="Belum ada pendaftaran. Data akan muncul setelah pasien mendaftar."/>}
            </div>
          )}
        </Card>

      </div>
    </div>
  );
}
function ReportPanel({ fixedType }: { fixedType?: string }) {
  const titles: Record<string, string> = { patients: "Laporan Pasien", services: "Laporan Pelayanan", payments: "Laporan Pembayaran", "medical-records": "Laporan Rekam Medis" };
  const [selectedType, setSelectedType] = useState("patients");
  const reportType = fixedType ?? selectedType;
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ type: string; revision: number; rows?: AnyRow[]; error?: string }>();
  const current = result?.type === reportType && result.revision === revision ? result : undefined;
  const rows = current?.rows ?? [];
  const [exportError, setExportError] = useState("");
  const columns = rows.length ? Object.keys(rows[0]).map((key) => ({ key, label: key.replace(/([A-Z])/g, " $1").replace(/_/g, " ").replace(/^./, (s) => s.toUpperCase()) })) : [];

  useEffect(() => {
    const controller = new AbortController();
    apiFetch<AnyRow[]>(`/reports/${reportType}`, { signal: controller.signal })
      .then((rows) => { if (!controller.signal.aborted) setResult({ type: reportType, revision, rows }); })
      .catch((err) => { if (!controller.signal.aborted) setResult({ type: reportType, revision, error: err instanceof Error ? err.message : "Laporan gagal dimuat." }); });
    return () => controller.abort();
  }, [reportType, revision]);

  function reload() {
    setExportError("");
    setRevision((value) => value + 1);
  }

  async function exportExcel() {
    setExportError("");
    try {
      const XLSX = await import("xlsx");
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows), "Laporan Klinik");
      XLSX.writeFile(workbook, `laporan-klinik-fenida-${reportType}-${todayJakartaISO()}.xlsx`);
    } catch {
      setExportError("Laporan gagal diekspor.");
    }
  }

  return <>
    <Heading eyebrow="Clinic reporting" title={titles[reportType]} description="Data laporan diambil dari database dan dapat diekspor ke Excel." action={<div className="flex gap-2">
      <Button variant="outline" size="sm" disabled={!rows.length} onClick={() => window.print()}><Printer aria-hidden="true"/> Cetak</Button>
      <Button disabled={!rows.length} onClick={exportExcel}><Download aria-hidden="true"/> Export Excel</Button>
    </div>}/>
    <div className="mb-4 flex flex-wrap gap-2">
      {!fixedType && <select aria-label="Jenis laporan" className={`${field} max-w-xs`} value={reportType} onChange={(e) => { setSelectedType(e.target.value); reload(); }}>
        {Object.entries(titles).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>}
      <Button variant="outline" size="sm" onClick={reload}><RefreshCw aria-hidden="true"/> Muat laporan</Button>
    </div>
    {current?.error && <p role="alert">{current.error}</p>}
    {exportError && <p role="alert">{exportError}</p>}
    <Card className="print-area" aria-busy={!current}>
      <div className="border-b border-slate-100 px-5 py-4"><h3 className="font-extrabold text-slate-900">{titles[reportType]}</h3>
        {current?.rows && <p className="mt-1 text-xs text-slate-500">{rows.length} baris data</p>}
        {!current && <p role="status">Memuat laporan...</p>}
      </div>
      {current?.rows && <DataTable rows={rows} columns={columns} empty="Belum ada data laporan untuk ditampilkan."/>}
    </Card>
  </>;
}

function RecordsPanel({ records, busy, act }: { records: AnyRow[]; busy: boolean; act: <T>(task:()=>Promise<T>, message:string)=>Promise<void> }) {
  return <><Heading eyebrow="Medical records" title="Pengelolaan Rekam Medis" description="Tinjau catatan pemeriksaan, perbarui ringkasan pelayanan, dan verifikasi rekam medis." action={<Button variant="outline" size="sm" onClick={()=>window.print()}><Printer aria-hidden="true"/> Cetak</Button>}/><Card><DataTable rows={records} columns={[{key:"patientCode",label:"Kode pasien"},{key:"patientName",label:"Nama pasien",render:(r)=><span className="font-bold text-slate-800">{r.patientName}</span>},{key:"examinationDate",label:"Tanggal",render:(r)=>dateText(r.examinationDate)},{key:"doctorName",label:"Dokter"},{key:"diagnosis",label:"Diagnosis"},{key:"action",label:"Tindakan"},{key:"verificationStatus",label:"Verifikasi",render:(r)=><StatusBadge value={r.verificationStatus}/>}]} renderActions={(r)=><div className="flex gap-1"><Button onClick={()=>{const summary=window.prompt("Perbarui ringkasan rekam medis:",r.summary??"");if(summary!==null)void act(()=>apiPatch("/medical-records/" + r.id,{summary,verified:r.verificationStatus === "TERVERIFIKASI"}),"Ringkasan rekam medis diperbarui.");}} variant="outline" size="xs">Edit catatan</Button><Button disabled={busy || r.verificationStatus === "TERVERIFIKASI"} onClick={()=>act(()=>apiPatch("/medical-records/" + r.id,{summary:r.summary??"Catatan rekam medis telah ditinjau.",verified:true}),"Rekam medis berhasil diverifikasi.")} variant="secondary" size="xs" className="bg-emerald-50 text-emerald-700 border-transparent hover:bg-emerald-100 disabled:opacity-40">{r.verificationStatus === "TERVERIFIKASI" ? "Terverifikasi" : "Verifikasi"}</Button></div>}/></Card></>;
}

function PrescriptionTable({ prescriptions, empty }: { prescriptions: AnyRow[]; empty: string }) {
  return (
    <Card>
      <DataTable
        rows={prescriptions}
        empty={empty}
        columns={[
          { key: "createdAt", label: "Tanggal", render: (item) => dateText(item.createdAt) },
          { key: "patientName", label: "Nama pasien", render: (item) => <span className="font-bold text-slate-800">{item.patientName}</span> },
          { key: "patientCode", label: "Kode pasien" },
          { key: "doctorName", label: "Dokter" },
          { key: "diagnosis", label: "Diagnosis" },
          {
            key: "items",
            label: "Obat dan aturan pakai",
            render: (item) => (
              <div className="min-w-[260px] space-y-2">
                {Array.isArray(item.items) && item.items.length > 0 ? (
                  item.items.map((drug: AnyRow, index: number) => (
                    <div key={`${item.id ?? item.patientCode}-${index}`} className="rounded-lg bg-slate-50 px-3 py-2">
                      <p className="font-bold text-slate-800">{drug.drugName || "—"}</p>
                      <p className="mt-0.5 text-[11px] text-slate-600">
                        Dosis: {drug.dose || "—"} · Frekuensi: {drug.frequency || "—"}
                      </p>
                      <p className="text-[11px] text-slate-600">
                        Durasi: {drug.duration || "—"} · Jumlah: {drug.quantity || "—"}
                      </p>
                      <p className="text-[11px] text-slate-600">Aturan: {drug.instructions || "—"}</p>
                    </div>
                  ))
                ) : (
                  <span className="text-slate-400">Detail obat belum tersedia.</span>
                )}
              </div>
            ),
          },
          { key: "notes", label: "Catatan", render: (item) => item.notes || "—" },
        ]}
        renderActions={(item) => (
          <Button variant="outline" size="sm" onClick={() => printPrescription(item)}>
            <Printer size={14}/> Cetak resep
          </Button>
        )}
      />
    </Card>
  );
}

function HeadMedicalActivitiesPanel({ prescriptions, referrals }: { prescriptions: AnyRow[]; referrals: AnyRow[] }) {
  return (
    <>
      <Heading
        eyebrow="Medical records"
        title="Rekam Medis"
        description="Daftar resep obat dan surat rujukan pasien yang telah diinput oleh dokter."
        action={<Button variant="outline" size="sm" onClick={() => window.print()}><Printer aria-hidden="true"/> Cetak halaman</Button>}
      />

      <section className="mb-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">Resep Obat Pasien</h3>
            <p className="mt-1 text-xs text-slate-500">Satu baris untuk setiap resep agar banyak data dapat dilihat sekaligus.</p>
          </div>
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">{prescriptions.length} resep</span>
        </div>

        <PrescriptionTable
          prescriptions={prescriptions}
          empty="Belum ada resep obat pasien yang diinput oleh dokter."
        />
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">Surat Rujukan Pasien</h3>
            <p className="mt-1 text-xs text-slate-500">Surat rujukan yang telah diterbitkan oleh dokter.</p>
          </div>
          <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-bold text-violet-700">{referrals.length} rujukan</span>
        </div>

        <Card>
          <DataTable
            rows={referrals}
            empty="Belum ada surat rujukan pasien yang diinput oleh dokter."
            columns={[
              { key: "createdAt", label: "Tanggal", render: (item) => dateText(item.createdAt) },
              { key: "patientName", label: "Nama pasien", render: (item) => <span className="font-bold text-slate-800">{item.patientName}</span> },
              { key: "patientCode", label: "Kode pasien" },
              { key: "doctorName", label: "Dokter" },
              { key: "diagnosis", label: "Diagnosis" },
              { key: "destination", label: "Fasilitas tujuan" },
              { key: "reason", label: "Alasan rujukan" },
              { key: "status", label: "Status", render: (item) => <StatusBadge value={item.status}/> },
            ]}
            renderActions={(item) => (
              <Button variant="outline" size="sm" onClick={() => printReferralLetter(item)}>
                <Printer size={14}/> Cetak surat
              </Button>
            )}
          />
        </Card>
      </section>
    </>
  );
}

function EvaluationPanel({ summary, patients, examinations, payments, medicalRecords }: { summary:AnyRow; patients:AnyRow[]; examinations:AnyRow[]; payments:AnyRow[]; medicalRecords:AnyRow[] }) {
  const paid = payments.filter((item)=>item.status === "LUNAS").length;
  const unpaid = payments.filter((item)=>item.status === "BELUM_BAYAR").length;
  const verified = medicalRecords.filter((item)=>item.verificationStatus === "TERVERIFIKASI").length;
  const metrics = [{label:"Total pasien terdaftar",value:summary.patients??patients.length},{label:"Catatan pemeriksaan",value:examinations.length},{label:"Pembayaran lunas",value:paid},{label:"Pembayaran belum lunas",value:unpaid},{label:"Rekam medis terverifikasi",value:verified}];
  return <><Heading eyebrow="Management evaluation" title="Evaluasi Klinik" description="Ringkasan indikator operasional berdasarkan data yang tersedia pada sistem." action={<Button variant="outline" size="sm" onClick={()=>window.print()}><Printer aria-hidden="true"/> Cetak evaluasi</Button>}/><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{metrics.map((item)=><Card key={item.label} className="p-5"><p className="text-xs font-semibold text-slate-500">{item.label}</p><p className="mt-3 text-3xl font-black text-slate-900">{item.value}</p></Card>)}</div><Card className="mt-6 p-6"><h3 className="font-extrabold text-slate-900">Catatan evaluasi</h3><ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-7 text-slate-600"><li>Evaluasi jumlah pasien dan pendaftaran berdasarkan periode laporan.</li><li>Pantau antrean yang masih menunggu atau belum diproses.</li><li>Periksa pembayaran yang belum diselesaikan atau belum dicatat.</li><li>Pastikan rekam medis setelah pemeriksaan telah diverifikasi oleh petugas yang berwenang.</li><li>Data yang belum tersedia akan ditampilkan sebagai nol atau daftar kosong, bukan dianggap sebagai capaian klinik.</li></ul></Card></>;
}
