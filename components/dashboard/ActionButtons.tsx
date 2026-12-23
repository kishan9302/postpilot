"use client";
import { Pause, Play } from "lucide-react";
import { toast } from "sonner";
import { useDashboardStore } from "@/store/useDashboardStore";
export default function ActionButtons({
  run,
  running,
}: {
  run: () => void;
  running: boolean;
}) {
  const {
    active,
    toggleAutomation,
    published,
    total,
    status,
    settings,
  } = useDashboardStore();
  return (
    <div className="flex flex-wrap gap-3">
      <button
        disabled={running}
        onClick={() => {
          toggleAutomation();
          if (settings.notifications) {
            toast.success(
              active ? "Demo paused" : "Demo resumed"
            );
          }
        }}
        className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
      >
        {active ? <Pause size={17} /> : <Play size={17} />}
        {active ? "Pause" : "Resume"}
      </button>
      <button
        disabled={
          running ||
          !active ||
          published >= total ||
          status === "Pending Approval"
        }
        onClick={run}
        className="flex cursor-pointer items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Play size={17} />
        {running
          ? "Running..."
          : published >= total
            ? "Completed"
            : status === "Pending Approval"
              ? "Awaiting Review"
              : "Run Now"}
      </button>
    </div>
  );
}