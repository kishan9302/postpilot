import { Settings, Send } from "lucide-react";
import { dashboardData } from "@/lib/mock-data";

export default function Navbar() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-8">

        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-600 p-2.5">
            <Send className="h-5 w-5 text-white" />
          </div>

          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Post<span className="text-blue-600">Pilot</span>
          </h1>
        </div>

        <div className="flex items-center gap-4">

          <div
            className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium ${
              dashboardData.automationActive
                ? "bg-emerald-50 text-emerald-700"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                dashboardData.automationActive
                  ? "bg-emerald-500"
                  : "bg-slate-400"
              }`}
            />

            {dashboardData.automationActive
              ? "Active"
              : "Paused"}
          </div>

          <button
            aria-label="Settings"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100"
          >
            <Settings size={21} />
          </button>

          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 font-semibold text-blue-700">
            K
          </div>

        </div>
      </div>
    </header>
  );
}