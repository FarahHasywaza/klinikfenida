"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { CalendarDays, Clock3, Stethoscope } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { doctorDirectory } from "@/constants/clinic";

type Doctor = { id: number; name: string; specialty: string; photo?: string; schedules?: { weekday: number; start_time?: string; end_time?: string; startTime?: string; endTime?: string }[] };
const days: Record<number, string> = { 1: "Senin", 2: "Selasa", 3: "Rabu", 4: "Kamis", 5: "Jumat", 6: "Sabtu", 7: "Minggu" };

export function DoctorScheduleList() {
  const [doctors, setDoctors] = useState<Doctor[]>(doctorDirectory.map((doctor) => ({ ...doctor, schedules: [] })));
  useEffect(() => { apiFetch<Doctor[]>("/public/doctors").then((items) => setDoctors(items.map((item) => ({ ...item, photo: doctorDirectory.find((local) => local.name === item.name)?.photo })))).catch(() => undefined); }, []);
  return <div className="grid gap-4 md:grid-cols-3">
    {doctors.map((doctor) => {
      const schedule = doctor.schedules ?? [];
      const start = schedule[0]?.start_time ?? schedule[0]?.startTime ?? (doctor.id === 1 ? "08:00" : "16:00");
      const end = schedule[0]?.end_time ?? schedule[0]?.endTime ?? (doctor.id === 1 ? "12:00" : "20:00");
      const dayLabel = schedule.length ? [...new Set(schedule.map((item) => days[item.weekday]))].join(", ") : "Senin–Sabtu";
      return <article key={doctor.id} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
        <div className="flex items-center gap-4"><div className="h-20 w-20 overflow-hidden rounded-2xl bg-blue-50">{doctor.photo ? <Image src={doctor.photo} alt={doctor.name} width={160} height={180} className="h-full w-full object-cover object-top"/> : <div className="grid h-full w-full place-items-center text-[#174b83]"><Stethoscope size={26}/></div>}</div><div><p className="text-xs font-bold uppercase tracking-[0.15em] text-blue-700">{doctor.specialty}</p><h3 className="mt-1 text-base font-extrabold text-slate-900">{doctor.name}</h3></div></div>
        <div className="mt-4 space-y-2 text-sm text-slate-600"><p className="flex items-center gap-2"><CalendarDays size={16} className="text-blue-700"/>{dayLabel}</p><p className="flex items-center gap-2"><Clock3 size={16} className="text-blue-700"/>{start}–{end} WIB</p></div>
      </article>;
    })}
  </div>;
}
