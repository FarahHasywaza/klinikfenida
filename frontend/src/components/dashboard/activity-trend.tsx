import { useId } from "react";

const jakartaDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" });
const dateLabel = new Intl.DateTimeFormat("id-ID", { timeZone: "UTC", day: "numeric", month: "short" });

function dayKey(value: unknown) {
  if (typeof value !== "string") return "";
  // A scheduled date is already a calendar day; only timestamps need conversion.
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  return Number.isNaN(+date) ? "" : jakartaDay.format(date);
}

export function ActivityTrend({ title, labels, dates, today }: {
  title: string;
  labels: [string, string];
  dates: [unknown[], unknown[]];
  today: string;
}) {
  const gradient = useId();
  const end = new Date(`${today}T00:00:00Z`);
  const days = Array.from({ length: 7 }, (_, index) => new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate() - 6 + index)));
  const keys = days.map((day) => day.toISOString().slice(0, 10));
  const [primary, secondary] = dates.map((series) => {
    const counts = new Map<string, number>();
    for (const date of series) {
      const key = dayKey(date);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return keys.map((key) => counts.get(key) ?? 0);
  });
  const peak = Math.max(...primary, ...secondary);
  const step = Math.ceil(Math.max(peak, 1) / 4);
  const baseline = 108;
  const points = (series: number[]) => series.map((count, index) => `${index * 70},${baseline - count / (step * 4) * 100}`).join(" ");

  return (
    <figure className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <figcaption>
        <h3 className="font-semibold text-slate-950">{title}</h3>
        <p className="mt-1 text-sm text-slate-600">7 hari terakhir, termasuk hari ini (WIB), dari data yang dimuat.</p>
      </figcaption>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-700">
        {labels.map((label, index) => <li key={label} className="flex items-center gap-2"><span aria-hidden="true" className={index === 0 ? "w-5 border-t-2 border-primary" : "w-5 border-t-2 border-dashed border-slate-600"}/>{label}</li>)}
      </ul>
      {peak === 0 ? (
        <p className="py-12 text-center text-sm text-slate-600">Tidak ada data tercatat pada periode ini.</p>
      ) : (
        <div aria-hidden="true" className="mt-4 grid grid-cols-[auto_1fr] gap-x-2 text-xs tabular-nums text-slate-600">
          <div className="flex h-36 flex-col justify-between py-1 text-right sm:h-52">{[4, 3, 2, 1, 0].map((tick) => <span key={tick}>{tick * step}</span>)}</div>
          <svg viewBox="-3 0 426 116" preserveAspectRatio="none" className="h-36 w-full overflow-visible sm:h-52">
            <defs><linearGradient id={gradient} x2="0" y2="1"><stop offset="0%" className="text-primary" stopColor="currentColor" stopOpacity=".24"/><stop offset="100%" className="text-primary" stopColor="currentColor" stopOpacity=".03"/></linearGradient></defs>
            {[8, 33, 58, 83, 108].map((y) => <line key={y} x1="0" x2="420" y1={y} y2={y} className="stroke-slate-200" strokeDasharray="3 3" vectorEffect="non-scaling-stroke"/>)}
            <polygon points={`0,${baseline} ${points(primary)} 420,${baseline}`} fill={`url(#${gradient})`}/>
            <polyline points={points(primary)} fill="none" className="stroke-primary" strokeWidth="2" vectorEffect="non-scaling-stroke"/>
            <polyline points={points(secondary)} fill="none" className="stroke-slate-600" strokeWidth="2" strokeDasharray="4 4" vectorEffect="non-scaling-stroke"/>
          </svg>
          <div className="col-start-2 flex justify-between gap-1">{[0, 3, 6].map((index) => <span key={keys[index]}>{dateLabel.format(days[index])}</span>)}</div>
        </div>
      )}
      <details className="mt-4 text-sm text-slate-700">
        <summary className="w-fit cursor-pointer rounded text-primary focus-visible:ring-2 focus-visible:ring-ring">Lihat angka harian</summary>
        <table className="mt-2 w-full text-left text-xs tabular-nums">
          <thead><tr><th scope="col" className="py-1 pr-2">Tanggal</th>{labels.map((label) => <th key={label} scope="col" className="py-1 pr-2">{label}</th>)}</tr></thead>
          <tbody>{days.map((day, index) => <tr key={keys[index]} className="border-t border-slate-100"><th scope="row" className="py-1 pr-2 font-normal">{dateLabel.format(day)}</th><td>{primary[index]}</td><td>{secondary[index]}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}
