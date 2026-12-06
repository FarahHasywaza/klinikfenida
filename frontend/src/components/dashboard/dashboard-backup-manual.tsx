"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Activity, BadgeCheck, Banknote, CalendarDays, Check, CheckCircle2, ChevronDown, ClipboardList,
  Clock3, Download, FileBarChart2, FileHeart, FileText, HeartPulse, LayoutDashboard, LogOut,
  Menu, Pill, Printer, Search, ShieldCheck, Stethoscope, Users, Wallet, X, Plus, RefreshCw,
} from "lucide-react";
import { apiFetch, apiPatch, apiPost, clearSession } from "@/lib/api-client";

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
const buttonPrimary = "inline-flex items-center justify-center gap-2 rounded-xl bg-[#174b83] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#103b69] disabled:opacity-50";
const buttonSecondary = "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-600 transition hover:border-blue-200 hover:text-blue-800";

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
  const escapeHtml = (value: unknown) => String(value ?? "—").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[char] ?? char));
  const popup = window.open("", "_blank", "width=900,height=720");
  if (!popup) return;
  popup.document.write(`<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Surat Rujukan Klinik Fenida</title><style>body{font-family:Arial,sans-serif;color:#172033;margin:42px;line-height:1.6}header{text-align:center;border-bottom:3px solid #174b83;padding-bottom:16px;margin-bottom:28px}h1{font-size:22px;margin:0;color:#174b83}h2{text-align:center;font-size:18px;text-decoration:underline;margin:26px 0}table{width:100%;border-collapse:collapse;margin:20px 0}td{padding:7px 4px;vertical-align:top}td:first-child{width:175px}.signature{margin-top:56px;text-align:right}.note{font-size:11px;color:#64748b;margin-top:36px;border-top:1px solid #cbd5e1;padding-top:10px}@media print{body{margin:20mm}}</style></head><body><header><h1>KLINIK FENIDA</h1><div>Palembang, Sumatera Selatan</div></header><h2>SURAT RUJUKAN</h2><p>Kepada Yth. Tenaga Medis / Fasilitas Kesehatan Tujuan,</p><p>Dengan ini kami merujuk pasien berikut untuk mendapatkan pemeriksaan dan/atau penanganan lanjutan:</p><table><tr><td>Nama pasien</td><td>: <b>${escapeHtml(item.patientName)}</b></td></tr><tr><td>Kode pasien</td><td>: ${escapeHtml(item.patientCode)}</td></tr><tr><td>Dokter pemeriksa</td><td>: ${escapeHtml(item.doctorName)}</td></tr><tr><td>Diagnosis</td><td>: ${escapeHtml(item.diagnosis)}</td></tr><tr><td>Fasilitas tujuan</td><td>: ${escapeHtml(item.destination)}</td></tr><tr><td>Alasan rujukan</td><td>: ${escapeHtml(item.reason)}</td></tr><tr><td>Catatan</td><td>: ${escapeHtml(item.notes)}</td></tr><tr><td>Tanggal</td><td>: ${escapeHtml(dateText(item.createdAt))}</td></tr></table><p>Demikian surat rujukan ini dibuat untuk digunakan sebagaimana mestinya.</p><div class="signature">Dokter Pemeriksa,<br><br><br><br><b>${escapeHtml(item.doctorName)}</b><br>Nama dan tanda tangan / stempel</div><p class="note">Template surat rujukan dari sistem. Sebelum digunakan secara resmi, lengkapi nomor surat, alamat/identitas resmi klinik, tanda tangan dan stempel sesuai prosedur Klinik Fenida.</p><script>window.onload=()=>window.print();</script></body></html>`);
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

function Card({ children, className = "" }: { children: ReactNode; className?: string }) { return <section className={`rounded-2xl border border-slate-200 bg-white shadow-sm ${className}`}>{children}</section>; }
function Heading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-blue-700">{eyebrow}</p><h2 className="mt-1 text-2xl font-black tracking-tight text-slate-900">{title}</h2>{description && <p className="mt-1.5 text-sm text-slate-500">{description}</p>}</div>{action}</div>;
}
function Empty({ text }: { text: string }) { return <div className="px-5 py-12 text-center text-sm text-slate-400">{text}</div>; }

function DataTable({ columns, rows, empty = "Belum ada data.", renderActions }: { columns: { key: string; label: string; render?: (row: AnyRow) => ReactNode }[]; rows: AnyRow[]; empty?: string; renderActions?: (row: AnyRow) => ReactNode }) {
  if (!rows.length) return <Empty text={empty}/>;
  return <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left"><thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400"><tr>{columns.map((column) => <th key={column.key} className="px-4 py-3">{column.label}</th>)}{renderActions && <th className="px-4 py-3">Aksi</th>}</tr></thead><tbody className="divide-y divide-slate-100">{rows.map((row, index) => <tr key={row.id ?? row.patientCode ?? row.invoiceCode ?? index} className="text-xs text-slate-600 hover:bg-slate-50/70">{columns.map((column) => <td key={column.key} className="px-4 py-3.5 align-top">{column.render ? column.render(row) : String(row[column.key] ?? "—")}</td>)}{renderActions && <td className="px-4 py-3.5">{renderActions(row)}</td>}</tr>)}</tbody></table></div>;
}

function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return <div className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4"><div className="my-8 w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl"><div className="mb-5 flex items-center justify-between"><h3 className="text-lg font-black text-slate-900">{title}</h3><button onClick={onClose} className="rounded-full p-2 text-slate-400 hover:bg-slate-100"><X size={18}/></button></div>{children}</div></div>;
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
  const [reportType, setReportType] = useState("patients");
  const [reportRows, setReportRows] = useState<AnyRow[]>([]);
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

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => { const timer = window.setInterval(() => { void refresh(); }, 30000); return () => window.clearInterval(timer); }, [refresh]);

  async function act<T>(task: () => Promise<T>, successMessage: string) {
    setBusy(true); setError(""); setNotice("");
    try { await task(); setNotice(successMessage); await refresh(); }
    catch (err) { setError(err instanceof Error ? err.message : "Aksi gagal diproses."); }
    finally { setBusy(false); }
  }

  const loadReport = useCallback(async (type = reportType) => {
    setBusy(true); setError("");
    try { const data = await apiFetch<AnyRow[]>(`/reports/${type}`); setReportRows(data); setReportType(type); }
    catch (err) { setError(err instanceof Error ? err.message : "Laporan gagal dimuat."); }
    finally { setBusy(false); }
  }, [reportType]);

  async function exportExcel() {
    if (!reportRows.length) { setError("Tidak ada data untuk diekspor."); return; }
    const XLSX = await import("xlsx");
    const sheet = XLSX.utils.json_to_sheet(reportRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, "Laporan Klinik");
    XLSX.writeFile(workbook, `laporan-klinik-fenida-${reportType}-${new Date().toISOString().slice(0, 10)}.xlsx`);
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
  const pageDate = new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeZone: "Asia/Jakarta" }).format(new Date());

  return <div className="min-h-screen bg-[#f4f7fb] text-slate-800">
    <aside className={`no-print fixed inset-y-0 left-0 z-50 flex w-[270px] flex-col bg-[#123b5d] text-white transition-transform lg:translate-x-0 ${mobileMenu ? "translate-x-0" : "-translate-x-full"}`}>
      <div className="flex items-center gap-3 border-b border-white/10 px-6 py-5"><div className="grid h-11 w-11 place-items-center overflow-hidden rounded-xl bg-white p-1"><Image src="/images/logo-fenida.webp" alt="Logo Klinik Fenida" width={44} height={44} className="h-full w-full object-contain"/></div><div><p className="text-sm font-black tracking-wide">KLINIK FENIDA</p><p className="text-[10px] uppercase tracking-[0.18em] text-blue-200">Clinic information system</p></div><button onClick={() => setMobileMenu(false)} className="ml-auto rounded-lg p-1 text-blue-100 lg:hidden"><X size={19}/></button></div>
      <div className="px-5 pb-3 pt-6"><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-blue-200/70">Menu utama</p></div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3">
        {menu.map((item) => (
          <button
            key={item.id}
            onClick={() => {
              setView(item.id);
              setSearch("");
              setMobileMenu(false);
              if (item.id === "reports") void loadReport(reportType);
              if (role === "CLINIC_HEAD" && ["patients", "services", "payments"].includes(item.id)) {
                const reportForView: Record<string, string> = {
                  patients: "patients",
                  services: "services",
                  payments: "payments",
                };
                void loadReport(reportForView[item.id]);
              }
            }}
            className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold transition ${view === item.id ? "bg-white text-[#174b83] shadow-lg shadow-slate-950/10" : "text-blue-100 hover:bg-white/10 hover:text-white"}`}
          >
            {item.icon}{item.label}
          </button>
        ))}
      </nav>
      <div className="border-t border-white/10 p-4"><div className="rounded-2xl bg-white/10 p-3"><p className="text-xs font-bold">{user?.name ?? "Pengguna Klinik"}</p><p className="mt-1 text-[10px] text-blue-200">{roleMeta[role].title}</p><button onClick={logout} className="mt-3 inline-flex items-center gap-2 text-xs font-bold text-amber-200 hover:text-white"><LogOut size={14}/> Keluar</button></div></div>
    </aside>
    {mobileMenu && <button aria-label="Tutup menu" onClick={() => setMobileMenu(false)} className="no-print fixed inset-0 z-40 bg-slate-950/40 lg:hidden"/>}
    <div className="min-h-screen lg:pl-[270px]">
      <header className="no-print sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-7"><div className="flex items-center gap-3"><button onClick={() => setMobileMenu(true)} className="rounded-xl border border-slate-200 p-2 text-slate-600 lg:hidden"><Menu size={18}/></button><div><p className="text-sm font-extrabold text-slate-900">{title}</p><p className="mt-0.5 hidden text-[11px] text-slate-400 sm:block">{roleMeta[role].subtitle}</p></div></div><div className="flex items-center gap-3"><span className="hidden text-xs text-slate-400 md:block">{pageDate}</span><button onClick={refresh} className="rounded-xl border border-slate-200 p-2.5 text-slate-500 hover:bg-slate-50" title="Muat ulang"><RefreshCw size={16}/></button><div className="hidden h-9 w-9 place-items-center rounded-full bg-blue-50 text-xs font-black text-[#174b83] sm:grid">{(user?.name ?? "KF").split(" ").map((v) => v[0]).slice(0, 2).join("")}</div></div></header>
      <main className="mx-auto max-w-[1500px] px-4 py-7 sm:px-7 lg:px-9">
        {error && <div role="alert" className="no-print mb-5 flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"><span>{error}</span><button onClick={() => setError("")}><X size={16}/></button></div>}
        {notice && <div className="no-print mb-5 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"><span className="flex items-center gap-2"><CheckCircle2 size={16}/>{notice}</span><button onClick={() => setNotice("")}><X size={16}/></button></div>}

        {view === "overview" && <Overview role={role} summary={summary} patients={patients} queues={queues} registrations={registrations} payments={payments} examinations={examinations} prescriptions={prescriptions} referrals={referrals} onNavigate={setView}/>}

        {view === "patients" && role === "ADMIN" && <><Heading eyebrow="Patient management" title="Data Pasien" description="Daftar pasien yang masuk melalui formulir pendaftaran online atau petugas." action={<button className={buttonSecondary} onClick={() => window.print()}><Printer size={15}/> Cetak tabel</button>}/><SearchBox value={search} onChange={setSearch} placeholder="Cari nama, kode pasien, atau telepon..."/><Card className="mt-4"><DataTable rows={filteredPatients} columns={[{key:"patientCode",label:"Kode pasien"},{key:"name",label:"Nama pasien",render:(r)=><span className="font-bold text-slate-800">{r.name}</span>},{key:"gender",label:"Jenis kelamin",render:(r)=>r.gender === "LAKI_LAKI" ? "Laki-laki" : "Perempuan"},{key:"age",label:"Umur"},{key:"phone",label:"Telepon"},{key:"address",label:"Alamat"},{key:"createdAt",label:"Terdaftar",render:(r)=>dateText(r.createdAt)}]} renderActions={(r)=><button className={buttonSecondary} onClick={()=>{setPatientEdit(r);setPatientForm({name:r.name,gender:r.gender,age:String(r.age),phone:r.phone,address:r.address});}}>Edit</button>}/></Card></>}

        {view === "registrations" && role === "ADMIN" && <><Heading eyebrow="Registration management" title="Pendaftaran Pasien" description="Periksa pendaftaran, dokter tujuan, keluhan, dan status pembiayaan."/><SearchBox value={search} onChange={setSearch} placeholder="Cari pasien, kode pendaftaran, atau dokter..."/><Card className="mt-4"><DataTable rows={filteredRegistrations} columns={[{key:"registrationCode",label:"Kode daftar"},{key:"patientName",label:"Pasien",render:(r)=><span className="font-bold text-slate-800">{r.patientName}</span>},{key:"registrationDate",label:"Tanggal",render:(r)=>dateText(r.registrationDate)},{key:"doctorName",label:"Dokter"},{key:"complaint",label:"Keluhan"},{key:"payerType",label:"Pembiayaan"},{key:"queueNumber",label:"Antrean"},{key:"status",label:"Status",render:(r)=><StatusBadge value={r.status}/>}]} renderActions={(r)=><select className="rounded-lg border border-slate-200 px-2 py-1.5 text-[11px]" value={r.status} onChange={(e)=>act(()=>apiPatch(`/registrations/${r.id}/status`,{status:e.target.value}),"Status pendaftaran diperbarui.")}><option value="MENUNGGU">Menunggu</option><option value="DIKONFIRMASI">Dikonfirmasi</option><option value="DIBATALKAN">Dibatalkan</option></select>}/></Card></>}

        {view === "queues" && role === "ADMIN" && <><Heading eyebrow="Queue management" title="Antrean Pasien" description="Panggil, lewati, atau selesaikan antrean pasien." action={<button className={buttonSecondary} onClick={() => window.print()}><Printer size={15}/> Cetak antrean</button>}/><SearchBox value={search} onChange={setSearch} placeholder="Cari nomor antrean atau pasien..."/><Card className="mt-4"><DataTable rows={filteredQueues} columns={[{key:"queueNumber",label:"Nomor antrean",render:(r)=><span className="font-black text-[#174b83]">{r.queueNumber}</span>},{key:"queueDate",label:"Tanggal kunjungan",render:(r)=>dateText(r.queueDate)},{key:"patientName",label:"Nama pasien",render:(r)=><span className="font-bold text-slate-800">{r.patientName}</span>},{key:"doctorName",label:"Dokter"},{key:"age",label:"Umur"},{key:"complaint",label:"Keluhan"},{key:"status",label:"Status",render:(r)=><StatusBadge value={r.status}/>}]} renderActions={(r)=><div className="flex gap-1"><button disabled={busy || r.status === "SELESAI"} onClick={()=>act(()=>apiPatch(`/queues/${r.id}`,{status:"DIPANGGIL"}),"Pasien dipanggil.")} className="rounded-lg bg-blue-50 px-2 py-1.5 text-[10px] font-bold text-blue-700 disabled:opacity-40">Panggil</button><button disabled={busy || r.status === "SELESAI"} onClick={()=>act(()=>apiPatch(`/queues/${r.id}`,{status:"DILEWATI"}),"Antrean dilewati.")} className="rounded-lg bg-amber-50 px-2 py-1.5 text-[10px] font-bold text-amber-700 disabled:opacity-40">Lewati</button></div>}/></Card></>}

        {view === "payments" && role === "ADMIN" && <><Heading eyebrow="Billing management" title="Pembayaran" description="Kelola nominal, metode, dan status pembayaran pasien." action={<button className={buttonSecondary} onClick={() => window.print()}><Printer size={15}/> Cetak</button>}/><Card><DataTable rows={payments} columns={[{key:"invoiceCode",label:"Invoice"},{key:"patientName",label:"Pasien",render:(r)=><span className="font-bold text-slate-800">{r.patientName}</span>},{key:"payerType",label:"Penjamin"},{key:"amount",label:"Nominal",render:(r)=>currency(r.amount)},{key:"method",label:"Metode"},{key:"status",label:"Status",render:(r)=><StatusBadge value={r.status}/>}]} renderActions={(r)=><div className="flex items-center gap-1"><input aria-label="Nominal pembayaran" className="w-24 rounded-lg border border-slate-200 px-2 py-1.5 text-[11px]" type="number" min="0" value={paymentDrafts[r.id]?.amount ?? String(r.amount ?? 0)} onChange={(e)=>setPaymentDrafts((old)=>({...old,[r.id]:{amount:e.target.value,method:old[r.id]?.method ?? r.method ?? "TUNAI"}}))}/><select aria-label="Metode pembayaran" className="max-w-24 rounded-lg border border-slate-200 px-1 py-1.5 text-[10px]" value={paymentDrafts[r.id]?.method ?? r.method ?? "TUNAI"} onChange={(e)=>setPaymentDrafts((old)=>({...old,[r.id]:{amount:old[r.id]?.amount ?? String(r.amount ?? 0),method:e.target.value}}))}><option value="TUNAI">Tunai</option><option value="TRANSFER">Transfer</option><option value="KARTU">Kartu</option><option value="BPJS">BPJS</option><option value="LAINNYA">Lainnya</option></select><button disabled={busy} className="rounded-lg bg-emerald-50 px-2 py-1.5 text-[10px] font-bold text-emerald-700" onClick={()=>{const draft=paymentDrafts[r.id]??{amount:String(r.amount??0),method:r.method??"TUNAI"};act(()=>apiPatch(`/payments/${r.id}`,{amount:Number(draft.amount),method:draft.method,status:"LUNAS"}),"Pembayaran ditandai lunas.");}}>Lunas</button><button disabled={busy} className="rounded-lg bg-blue-50 px-2 py-1.5 text-[10px] font-bold text-blue-700" onClick={()=>{const draft=paymentDrafts[r.id]??{amount:String(r.amount??0),method:r.method??"TUNAI"};act(()=>apiPatch("/payments/" + r.id,{amount:Number(draft.amount),method:draft.method,status:"DITANGGUNG_ASURANSI"}),"Pembayaran dicatat ditanggung asuransi.");}}>Asuransi</button></div>}/></Card></>}

        {view === "doctors" && role === "ADMIN" && <><Heading eyebrow="Medical staff" title="Data Dokter" description="Informasi dokter dan jadwal praktik yang terdaftar di sistem."/><Card><DataTable rows={doctors} columns={[{key:"name",label:"Nama dokter",render:(r)=><span className="font-bold text-slate-800">{r.name}</span>},{key:"specialty",label:"Spesialisasi"},{key:"consultationFee",label:"Tarif tercatat",render:(r)=>currency(r.consultationFee)},{key:"schedules",label:"Jadwal",render:(r)=>(r.schedules??[]).map((s:AnyRow)=>`${["","Sen","Sel","Rab","Kam","Jum","Sab","Min"][s.weekday]} ${s.startTime}-${s.endTime}`).join(" · ") || "Belum diatur"},{key:"isActive",label:"Status",render:(r)=><StatusBadge value={r.isActive ? "AKTIF" : "NONAKTIF"}/>} ]}/></Card></>}

        {view === "reports" && role === "ADMIN" && <ReportPanel reportType={reportType} setReportType={setReportType} reportRows={reportRows} loadReport={loadReport} exportExcel={exportExcel}/>}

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
                    <button disabled={busy || alreadyFinished} onClick={() => setExamTarget(row)} className={buttonPrimary}>
                      {alreadyFinished ? "Selesai" : "Periksa"}
                    </button>
                  );
                }}
              />
            </Card>
          </>
        )}

        {view === "examinations" && role === "DOCTOR" && <><Heading eyebrow="Clinical workflow" title="Pemeriksaan" description="Catatan pemeriksaan yang sudah disimpan." action={<button className={buttonSecondary} onClick={()=>window.print()}><Printer size={15}/> Cetak</button>}/><Card><DataTable rows={examinations} columns={[{key:"patientCode",label:"Kode pasien"},{key:"patientName",label:"Pasien",render:(r)=><span className="font-bold text-slate-800">{r.patientName}</span>},{key:"examinationDate",label:"Tanggal",render:(r)=>dateText(r.examinationDate)},{key:"diagnosis",label:"Diagnosis"},{key:"action",label:"Tindakan"},{key:"therapy",label:"Terapi"}]}/></Card></>}

        {view === "prescriptions" && (role === "DOCTOR" || role === "MEDICAL_RECORDS") && <><Heading eyebrow="Prescription" title="Resep Obat" description="Resep yang dicatat melalui pemeriksaan pasien."/><div className="space-y-4">{prescriptions.length ? prescriptions.map((item)=><Card key={item.id} className="p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-extrabold text-slate-900">{item.patientName}</p><p className="mt-1 text-xs text-slate-400">{item.patientCode} · {dateText(item.createdAt)}</p><p className="mt-2 text-xs text-slate-600">Diagnosis: {item.diagnosis}</p></div><button className={buttonSecondary} onClick={()=>window.print()}><Printer size={14}/> Cetak resep</button></div><div className="mt-4 overflow-x-auto"><table className="w-full min-w-[500px] text-left text-xs"><thead className="bg-slate-50 text-[10px] uppercase text-slate-400"><tr>{["Obat","Dosis","Frekuensi","Durasi","Jumlah","Aturan"].map((v)=><th key={v} className="px-3 py-2">{v}</th>)}</tr></thead><tbody>{(item.items??[]).map((drug:AnyRow,index:number)=><tr key={index} className="border-t border-slate-100"><td className="px-3 py-3 font-bold">{drug.drugName}</td><td className="px-3 py-3">{drug.dose}</td><td className="px-3 py-3">{drug.frequency}</td><td className="px-3 py-3">{drug.duration}</td><td className="px-3 py-3">{drug.quantity}</td><td className="px-3 py-3">{drug.instructions||"—"}</td></tr>)}</tbody></table></div>{item.notes&&<p className="mt-3 text-xs text-slate-500">Catatan: {item.notes}</p>}</Card>) : <Card><Empty text="Belum ada resep obat."/></Card>}</div></>}

        {view === "referrals" && (role === "DOCTOR" || role === "MEDICAL_RECORDS") && <><Heading eyebrow="Referral" title="Surat Rujukan" description="Surat rujukan yang telah diterbitkan."/><Card><DataTable rows={referrals} columns={[{key:"patientName",label:"Pasien",render:(r)=><span className="font-bold text-slate-800">{r.patientName}</span>},{key:"patientCode",label:"Kode pasien"},{key:"destination",label:"Fasilitas tujuan"},{key:"reason",label:"Alasan"},{key:"diagnosis",label:"Diagnosis"},{key:"status",label:"Status",render:(r)=><StatusBadge value={r.status}/>}]} renderActions={(r)=> <button className={buttonSecondary} onClick={()=>printReferralLetter(r)}><Printer size={14}/> Cetak surat</button>}/></Card></>}

        {view === "history" && role === "DOCTOR" && <><Heading eyebrow="Medical history" title="Riwayat Pemeriksaan" description="Riwayat diagnosis, hasil pemeriksaan, tindakan, dan terapi."/><Card><DataTable rows={examinations} columns={[{key:"patientName",label:"Pasien"},{key:"patientCode",label:"Kode pasien"},{key:"examinationDate",label:"Tanggal",render:(r)=>dateText(r.examinationDate)},{key:"result",label:"Hasil pemeriksaan"},{key:"diagnosis",label:"Diagnosis"},{key:"action",label:"Tindakan"},{key:"therapy",label:"Terapi"}]}/></Card></>}

        {view === "records" && role === "MEDICAL_RECORDS" && <RecordsPanel records={medicalRecords} busy={busy} act={act}/>}
        {view === "patients" && role === "MEDICAL_RECORDS" && <><Heading eyebrow="Patient registry" title="Data Pasien" description="Data identitas pasien yang telah mendaftar."/><SearchBox value={search} onChange={setSearch} placeholder="Cari nama atau kode pasien..."/><Card className="mt-4"><DataTable rows={filteredPatients} columns={[{key:"patientCode",label:"Kode pasien"},{key:"name",label:"Nama pasien"},{key:"gender",label:"Jenis kelamin",render:(r)=>r.gender === "LAKI_LAKI" ? "Laki-laki" : "Perempuan"},{key:"age",label:"Umur"},{key:"phone",label:"Telepon"},{key:"address",label:"Alamat"}]}/></Card></>}
        {view === "services" && role === "MEDICAL_RECORDS" && <><Heading eyebrow="Service records" title="Data Pelayanan" description="Hasil pemeriksaan dan tindakan yang menjadi bagian dari catatan pelayanan."/><Card><DataTable rows={examinations} columns={[{key:"patientCode",label:"Kode pasien"},{key:"patientName",label:"Pasien"},{key:"examinationDate",label:"Tanggal",render:(r)=>dateText(r.examinationDate)},{key:"doctorName",label:"Dokter"},{key:"diagnosis",label:"Diagnosis"},{key:"action",label:"Tindakan"},{key:"therapy",label:"Terapi"}]}/></Card></>}

        {view === "patients" && role === "CLINIC_HEAD" && <ReportPanel reportType="patients" setReportType={setReportType} reportRows={reportRows} loadReport={loadReport} exportExcel={exportExcel} hideSelector/>}
        {view === "services" && role === "CLINIC_HEAD" && <ReportPanel reportType="services" setReportType={setReportType} reportRows={reportRows} loadReport={loadReport} exportExcel={exportExcel} hideSelector/>}
        {view === "payments" && role === "CLINIC_HEAD" && <ReportPanel reportType="payments" setReportType={setReportType} reportRows={reportRows} loadReport={loadReport} exportExcel={exportExcel} hideSelector/>}
        {view === "records" && role === "CLINIC_HEAD" && <HeadMedicalActivitiesPanel prescriptions={prescriptions} referrals={referrals}/>}
        {view === "evaluation" && role === "CLINIC_HEAD" && <EvaluationPanel summary={summary} patients={patients} examinations={examinations} payments={payments} medicalRecords={medicalRecords}/>}
      </main>
    </div>

    {patientEdit && role === "ADMIN" && <Modal title={`Edit data pasien · ${patientEdit.patientCode}`} onClose={()=>setPatientEdit(null)}><form onSubmit={(event)=>{event.preventDefault();act(()=>apiPatch(`/patients/${patientEdit.id}`,{...patientForm,age:Number(patientForm.age)}),"Data pasien berhasil diperbarui.").then(()=>setPatientEdit(null));}} className="space-y-4"><Field label="Nama lengkap"><input required className={field} value={patientForm.name} onChange={(e)=>setPatientForm((s)=>({...s,name:e.target.value}))}/></Field><div className="grid gap-3 sm:grid-cols-2"><Field label="Jenis kelamin"><select className={field} value={patientForm.gender} onChange={(e)=>setPatientForm((s)=>({...s,gender:e.target.value}))}><option value="PEREMPUAN">Perempuan</option><option value="LAKI_LAKI">Laki-laki</option></select></Field><Field label="Umur"><input required type="number" min="0" max="120" className={field} value={patientForm.age} onChange={(e)=>setPatientForm((s)=>({...s,age:e.target.value}))}/></Field></div><Field label="Nomor telepon"><input required className={field} value={patientForm.phone} onChange={(e)=>setPatientForm((s)=>({...s,phone:e.target.value}))}/></Field><Field label="Alamat"><textarea required className={`${field} min-h-20`} value={patientForm.address} onChange={(e)=>setPatientForm((s)=>({...s,address:e.target.value}))}/></Field><div className="flex justify-end gap-2"><button type="button" className={buttonSecondary} onClick={()=>setPatientEdit(null)}>Batal</button><button className={buttonPrimary} disabled={busy}>Simpan perubahan</button></div></form></Modal>}
    {examTarget && role === "DOCTOR" && <Modal title={`Pemeriksaan · ${examTarget.patientName}`} onClose={()=>setExamTarget(null)}><form onSubmit={submitExamination} className="max-h-[75vh] space-y-4 overflow-y-auto pr-1"><div className="rounded-xl bg-blue-50 p-3 text-xs leading-6 text-blue-900"><strong>{examTarget.queueNumber}</strong> · {examTarget.patientName} · {examTarget.age} tahun<br/>Keluhan: {examTarget.complaint}</div><Field label="Hasil pemeriksaan *"><textarea required className={`${field} min-h-20`} value={examForm.result} onChange={(e)=>setExamForm((s)=>({...s,result:e.target.value}))}/></Field><Field label="Diagnosis *"><textarea required className={`${field} min-h-16`} value={examForm.diagnosis} onChange={(e)=>setExamForm((s)=>({...s,diagnosis:e.target.value}))}/></Field><Field label="Tindakan medis *"><textarea required className={`${field} min-h-16`} value={examForm.action} onChange={(e)=>setExamForm((s)=>({...s,action:e.target.value}))}/></Field><Field label="Terapi / rencana tindak lanjut"><textarea className={`${field} min-h-16`} value={examForm.therapy} onChange={(e)=>setExamForm((s)=>({...s,therapy:e.target.value}))}/></Field><div className="rounded-2xl border border-slate-200 p-4"><h4 className="font-extrabold text-slate-900">Resep obat (opsional)</h4><p className="mt-1 text-xs text-slate-500">Isi bila dokter memutuskan memberikan resep.</p><div className="mt-3 grid gap-3 sm:grid-cols-2"><Field label="Nama obat"><input className={field} value={examForm.drugName} onChange={(e)=>setExamForm((s)=>({...s,drugName:e.target.value}))}/></Field><Field label="Dosis"><input className={field} value={examForm.dose} onChange={(e)=>setExamForm((s)=>({...s,dose:e.target.value}))}/></Field><Field label="Frekuensi"><input className={field} placeholder="Contoh: sesuai instruksi dokter" value={examForm.frequency} onChange={(e)=>setExamForm((s)=>({...s,frequency:e.target.value}))}/></Field><Field label="Durasi"><input className={field} value={examForm.duration} onChange={(e)=>setExamForm((s)=>({...s,duration:e.target.value}))}/></Field><Field label="Jumlah"><input className={field} value={examForm.quantity} onChange={(e)=>setExamForm((s)=>({...s,quantity:e.target.value}))}/></Field><Field label="Aturan tambahan"><input className={field} value={examForm.instructions} onChange={(e)=>setExamForm((s)=>({...s,instructions:e.target.value}))}/></Field></div><Field label="Catatan resep"><textarea className={`${field} mt-2 min-h-16`} value={examForm.prescriptionNotes} onChange={(e)=>setExamForm((s)=>({...s,prescriptionNotes:e.target.value}))}/></Field></div><div className="rounded-2xl border border-slate-200 p-4"><h4 className="font-extrabold text-slate-900">Surat rujukan (opsional)</h4><div className="mt-3 grid gap-3"><Field label="Fasilitas tujuan"><input className={field} value={examForm.referralDestination} onChange={(e)=>setExamForm((s)=>({...s,referralDestination:e.target.value}))}/></Field><Field label="Alasan rujukan"><textarea className={`${field} min-h-16`} value={examForm.referralReason} onChange={(e)=>setExamForm((s)=>({...s,referralReason:e.target.value}))}/></Field><Field label="Catatan rujukan"><textarea className={`${field} min-h-16`} value={examForm.referralNotes} onChange={(e)=>setExamForm((s)=>({...s,referralNotes:e.target.value}))}/></Field></div></div><div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={()=>setExamTarget(null)} className={buttonSecondary}>Batal</button><button disabled={busy} className={buttonPrimary}>{busy ? "Menyimpan..." : "Simpan pemeriksaan"}</button></div></form></Modal>}
  </div>;
}

function Field({ label, children }: { label: string; children: ReactNode }) { return <label className="block text-xs font-bold text-slate-600">{label}<div className="mt-2">{children}</div></label>; }
function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) { return <div className="relative max-w-md"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16}/><input className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100" value={value} onChange={(e)=>onChange(e.target.value)} placeholder={placeholder}/></div>; }

function Overview({ role, summary, patients, queues, registrations, payments, examinations, prescriptions, referrals, onNavigate }: {
  role: Role;
  summary: AnyRow;
  patients: AnyRow[];
  queues: AnyRow[];
  registrations: AnyRow[];
  payments: AnyRow[];
  examinations: AnyRow[];
  prescriptions: AnyRow[];
  referrals: AnyRow[];
  onNavigate: (view: string) => void;
}) {
  // Dokter dan petugas rekam medis tidak menampilkan kartu ringkasan.
  const cards = role === "DOCTOR" || role === "MEDICAL_RECORDS"
    ? []
    : role === "CLINIC_HEAD"
      ? [
          { label: "Total pasien", value: summary.patients ?? patients.length, icon: Users, color: "text-blue-700 bg-blue-50" },
          { label: "Pembayaran hari ini", value: currency(summary.paidToday), icon: Wallet, color: "text-violet-700 bg-violet-50" },
        ]
      : [
          { label: "Total pasien", value: summary.patients ?? patients.length, icon: Users, color: "text-blue-700 bg-blue-50" },
          { label: "Pendaftaran hari ini", value: summary.registrationsToday ?? 0, icon: CalendarDays, color: "text-amber-700 bg-amber-50" },
          { label: "Antrean aktif", value: summary.activeQueues ?? 0, icon: Clock3, color: "text-emerald-700 bg-emerald-50" },
          { label: "Pembayaran hari ini", value: currency(summary.paidToday), icon: Wallet, color: "text-violet-700 bg-violet-50" },
        ];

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
    <>
      <div className="mb-7">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-blue-700">Clinic overview</p>
        <h2 className="mt-1 text-2xl font-black text-slate-900">Selamat datang di {roleMeta[role].title}</h2>
        <p className="mt-2 text-sm text-slate-500">Pantau aktivitas pelayanan Klinik Fenida dari satu tempat.</p>
      </div>

      {cards.length > 0 && (
        <div className={`grid gap-4 sm:grid-cols-2 ${role === "CLINIC_HEAD" ? "xl:grid-cols-2" : "xl:grid-cols-4"}`}>
          {cards.map((card) => (
            <Card key={card.label} className="p-5">
              <div className="flex items-center justify-between">
                <div className={`grid h-11 w-11 place-items-center rounded-xl ${card.color}`}>
                  <card.icon size={21}/>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Hari ini</span>
              </div>
              <p className="mt-5 text-2xl font-black text-slate-900">{card.value}</p>
              <p className="mt-1 text-xs font-semibold text-slate-500">{card.label}</p>
            </Card>
          ))}
        </div>
      )}

      <div className="mt-7 grid gap-5 xl:grid-cols-[1.35fr_.65fr]">
        <Card>
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h3 className="font-extrabold text-slate-900">Aktivitas terbaru</h3>
              <p className="mt-1 text-xs text-slate-400">
                {role === "MEDICAL_RECORDS"
                  ? "Gabungan resep obat dan surat rujukan yang dibuat dokter"
                  : "Data operasional yang tersedia"}
              </p>
            </div>
            <Activity size={19} className="text-blue-700"/>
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
                <button className={buttonSecondary} onClick={() => onNavigate(item.targetView)}>
                  Lihat detail
                </button>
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

        <Card className="p-5">
          <h3 className="font-extrabold text-slate-900">Akses cepat</h3>
          <p className="mt-1 text-xs text-slate-400">Pilih modul untuk melanjutkan pekerjaan.</p>
          <div className="mt-4 grid gap-2">
            {nav[role].filter((item) => item.id !== "overview").slice(0, 6).map((item) => (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-3 text-left text-xs font-bold text-slate-600 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-800"
              >
                <span className="flex items-center gap-2">{item.icon}{item.label}</span>
                <ChevronDown size={14} className="-rotate-90"/>
              </button>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}
function ReportPanel({ reportType, setReportType, reportRows, loadReport, exportExcel, hideSelector = false }: { reportType: string; setReportType: (type:string)=>void; reportRows: AnyRow[]; loadReport: (type?:string)=>Promise<void>; exportExcel: ()=>Promise<void>; hideSelector?: boolean }) {
  const titles: Record<string,string> = { patients:"Laporan Pasien", services:"Laporan Pelayanan", payments:"Laporan Pembayaran", "medical-records":"Laporan Rekam Medis" };
  const columns = reportRows.length ? Object.keys(reportRows[0]).map((key)=>({key,label:key.replace(/([A-Z])/g," $1").replace(/_/g," ").replace(/^./,(s)=>s.toUpperCase())})) : [];
  useEffect(() => { void loadReport(reportType); }, [reportType, loadReport]);
  return <><Heading eyebrow="Clinic reporting" title={titles[reportType] ?? "Laporan Klinik"} description="Data laporan diambil dari database dan dapat diekspor ke Excel." action={<div className="flex gap-2"><button className={buttonSecondary} onClick={()=>window.print()}><Printer size={15}/> Cetak</button><button className={buttonPrimary} onClick={exportExcel}><Download size={15}/> Export Excel</button></div>}/>{!hideSelector&&<div className="mb-4 flex flex-wrap gap-2"><select className={`${field} max-w-xs`} value={reportType} onChange={(e)=>{setReportType(e.target.value);void loadReport(e.target.value);}}><option value="patients">Laporan Pasien</option><option value="services">Laporan Pelayanan</option><option value="payments">Laporan Pembayaran</option><option value="medical-records">Laporan Rekam Medis</option></select><button className={buttonSecondary} onClick={()=>loadReport()}><RefreshCw size={14}/> Muat laporan</button></div>}<Card className="print-area"><div className="border-b border-slate-100 px-5 py-4"><h3 className="font-extrabold text-slate-900">{titles[reportType]}</h3><p className="mt-1 text-xs text-slate-400">{reportRows.length} baris data</p></div><DataTable rows={reportRows} columns={columns} empty="Belum ada data laporan untuk ditampilkan."/></Card></>;
}

function RecordsPanel({ records, busy, act }: { records: AnyRow[]; busy: boolean; act: <T>(task:()=>Promise<T>, message:string)=>Promise<void> }) {
  return <><Heading eyebrow="Medical records" title="Pengelolaan Rekam Medis" description="Tinjau catatan pemeriksaan, perbarui ringkasan pelayanan, dan verifikasi rekam medis." action={<button className={buttonSecondary} onClick={()=>window.print()}><Printer size={15}/> Cetak</button>}/><Card><DataTable rows={records} columns={[{key:"patientCode",label:"Kode pasien"},{key:"patientName",label:"Nama pasien",render:(r)=><span className="font-bold text-slate-800">{r.patientName}</span>},{key:"examinationDate",label:"Tanggal",render:(r)=>dateText(r.examinationDate)},{key:"doctorName",label:"Dokter"},{key:"diagnosis",label:"Diagnosis"},{key:"action",label:"Tindakan"},{key:"verificationStatus",label:"Verifikasi",render:(r)=><StatusBadge value={r.verificationStatus}/>}]} renderActions={(r)=><div className="flex gap-1"><button onClick={()=>{const summary=window.prompt("Perbarui ringkasan rekam medis:",r.summary??"");if(summary!==null)void act(()=>apiPatch("/medical-records/" + r.id,{summary,verified:r.verificationStatus === "TERVERIFIKASI"}),"Ringkasan rekam medis diperbarui.");}} className="rounded-lg border border-slate-200 px-2.5 py-2 text-[10px] font-bold text-slate-600">Edit catatan</button><button disabled={busy || r.verificationStatus === "TERVERIFIKASI"} onClick={()=>act(()=>apiPatch("/medical-records/" + r.id,{summary:r.summary??"Catatan rekam medis telah ditinjau.",verified:true}),"Rekam medis berhasil diverifikasi.")} className="rounded-lg bg-emerald-50 px-3 py-2 text-[10px] font-bold text-emerald-700 disabled:opacity-40">{r.verificationStatus === "TERVERIFIKASI" ? "Terverifikasi" : "Verifikasi"}</button></div>}/></Card></>;
}

function HeadMedicalActivitiesPanel({ prescriptions, referrals }: { prescriptions: AnyRow[]; referrals: AnyRow[] }) {
  return (
    <>
      <Heading
        eyebrow="Medical records"
        title="Rekam Medis"
        description="Daftar resep obat dan surat rujukan pasien yang telah diinput oleh dokter."
        action={<button className={buttonSecondary} onClick={() => window.print()}><Printer size={15}/> Cetak halaman</button>}
      />

      <section className="mb-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">Resep Obat Pasien</h3>
            <p className="mt-1 text-xs text-slate-500">Satu baris untuk setiap resep agar banyak data dapat dilihat sekaligus.</p>
          </div>
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">{prescriptions.length} resep</span>
        </div>

        <Card>
          <DataTable
            rows={prescriptions}
            empty="Belum ada resep obat pasien yang diinput oleh dokter."
            columns={[
              { key: "createdAt", label: "Tanggal", render: (item) => dateText(item.createdAt) },
              { key: "patientName", label: "Nama pasien", render: (item) => <span className="font-bold text-slate-800">{item.patientName}</span> },
              { key: "patientCode", label: "Kode pasien" },
              { key: "doctorName", label: "Dokter" },
              { key: "diagnosis", label: "Diagnosis" },
              {
                key: "items",
                label: "Obat, dosis & aturan pakai",
                render: (item) => (
                  <div className="min-w-[220px] space-y-2">
                    {(item.items ?? []).length ? (item.items ?? []).map((drug: AnyRow, index: number) => (
                      <div key={`${item.id}-${index}`} className="border-b border-slate-100 pb-2 last:border-0 last:pb-0">
                        <p className="font-bold text-slate-800">{drug.drugName || "—"}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">Dosis: {drug.dose || "—"} · Frekuensi: {drug.frequency || "—"}</p>
                        <p className="text-[11px] text-slate-500">Durasi: {drug.duration || "—"} · Jumlah: {drug.quantity || "—"}</p>
                        <p className="text-[11px] text-slate-500">Aturan: {drug.instructions || "—"}</p>
                      </div>
                    )) : <span className="text-slate-400">Detail obat belum tersedia.</span>}
                  </div>
                ),
              },
              { key: "notes", label: "Catatan", render: (item) => item.notes || "—" },
            ]}
            renderActions={(item) => (
              <button className={buttonSecondary} onClick={() => printPrescription(item)}>
                <Printer size={14}/> Cetak resep
              </button>
            )}
          />
        </Card>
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
              <button className={buttonSecondary} onClick={() => printReferralLetter(item)}>
                <Printer size={14}/> Cetak surat
              </button>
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
  return <><Heading eyebrow="Management evaluation" title="Evaluasi Klinik" description="Ringkasan indikator operasional berdasarkan data yang tersedia pada sistem." action={<button className={buttonSecondary} onClick={()=>window.print()}><Printer size={15}/> Cetak evaluasi</button>}/><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{metrics.map((item)=><Card key={item.label} className="p-5"><p className="text-xs font-semibold text-slate-500">{item.label}</p><p className="mt-3 text-3xl font-black text-slate-900">{item.value}</p></Card>)}</div><Card className="mt-6 p-6"><h3 className="font-extrabold text-slate-900">Catatan evaluasi</h3><ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-7 text-slate-600"><li>Evaluasi jumlah pasien dan pendaftaran berdasarkan periode laporan.</li><li>Pantau antrean yang masih menunggu atau belum diproses.</li><li>Periksa pembayaran yang belum diselesaikan atau belum dicatat.</li><li>Pastikan rekam medis setelah pemeriksaan telah diverifikasi oleh petugas yang berwenang.</li><li>Data yang belum tersedia akan ditampilkan sebagai nol atau daftar kosong, bukan dianggap sebagai capaian klinik.</li></ul></Card></>;
}
