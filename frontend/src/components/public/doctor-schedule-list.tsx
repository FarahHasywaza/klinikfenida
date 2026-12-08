"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Stethoscope } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { doctorDirectory } from "@/constants/clinic";

type Doctor = { id: number; name: string; specialty: string; photo?: string; schedules?: { weekday: number; start_time?: string; end_time?: string; startTime?: string; endTime?: string }[] };
const days: Record<number, string> = { 1: "Senin", 2: "Selasa", 3: "Rabu", 4: "Kamis", 5: "Jumat", 6: "Sabtu", 7: "Minggu" };

export function DoctorScheduleList() {
  const [doctors, setDoctors] = useState<Doctor[]>(doctorDirectory.map((doctor) => ({ ...doctor, schedules: [] })));
  useEffect(() => { apiFetch<Doctor[]>("/public/doctors").then((items) => setDoctors(items.map((item) => ({ ...item, photo: doctorDirectory.find((local) => local.name === item.name)?.photo })))).catch(() => undefined); }, []);
  return <div className="divide-y divide-slate-200 border-y border-slate-200">
    {doctors.map((doctor) => {
      const schedule = doctor.schedules ?? [];
      const start = schedule[0]?.start_time ?? schedule[0]?.startTime ?? (doctor.id === 1 ? "08:00" : "16:00");
      const end = schedule[0]?.end_time ?? schedule[0]?.endTime ?? (doctor.id === 1 ? "12:00" : "20:00");
      const dayLabel = schedule.length ? [...new Set(schedule.map((item) => days[item.weekday]))].join(", ") : "Senin–Sabtu";
      return <article key={doctor.id} className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(11rem,0.55fr)] sm:items-center sm:gap-6">
        <div className="flex items-center gap-4">
          <div className="h-16 w-14 shrink-0 overflow-hidden rounded-sm bg-fenida-tint">
            {doctor.photo ? <Image src={doctor.photo} alt="" width={160} height={180} className="h-full w-full object-cover object-top" /> : <div className="grid h-full w-full place-items-center text-fenida"><Stethoscope size={26} aria-hidden="true" /></div>}
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900">{doctor.name}</h3>
            <p className="mt-1 text-sm text-slate-600">{doctor.specialty}</p>
          </div>
        </div>
        <div className="space-y-0.5 pl-[4.5rem] sm:pl-0">
          <p className="text-xl font-bold tabular-nums text-fenida-deep">{start}–{end} <span className="text-sm font-semibold">WIB</span></p>
          <p className="text-sm text-slate-600">{dayLabel}</p>
        </div>
      </article>;
    })}
  </div>;
}
