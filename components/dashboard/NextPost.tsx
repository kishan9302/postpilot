import { CalendarDays, Clock3, Send } from "lucide-react";
import { dashboardData } from "@/lib/mock-data";
export default function NextPost() {
  const next = dashboardData.nextPost;
  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2">
          <CalendarDays size={20} className="text-blue-600" />
          <h2 className="text-lg font-semibold text-slate-900">
            Up Next
          </h2>
        </div>
        <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50/60 p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
            Day {next.day}
          </p>
          <h3 className="mt-2 font-semibold leading-6 text-slate-900">
            {next.title}
          </h3>
          <div className="mt-4 flex items-center gap-2 text-sm text-slate-500">
            <Clock3 size={16} />
            {next.time}
          </div>
        </div>
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold text-slate-900">
          Automation Details
        </h2>
        <div className="mt-5 space-y-4 text-sm">
          <div className="flex justify-between gap-3">
            <span className="text-slate-500">
              Platform
            </span>
            <span className="font-medium text-blue-600">
              LinkedIn
            </span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-slate-500">
              Frequency
            </span>
            <span className="font-medium text-slate-800">
              Daily
            </span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-slate-500">
              Posting Time
            </span>
            <span className="font-medium text-slate-800">
              09:00 AM IST
            </span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-slate-500">
              Approval
            </span>
            <span className="flex items-center gap-1.5 font-medium text-sky-600">
              <Send size={15} />
              Telegram
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}