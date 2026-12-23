import {
  FileText,
  CheckCircle2,
  Clock3,
  CircleAlert,
} from "lucide-react";

import { dashboardData } from "@/lib/mock-data";

export default function StatsCards() {

  const stats = [
    {
      title: "Total Posts",
      value: dashboardData.totalPosts,
      icon: FileText,
      color: "bg-blue-50 text-blue-600",
    },
    {
      title: "Published",
      value: dashboardData.publishedPosts,
      icon: CheckCircle2,
      color: "bg-emerald-50 text-emerald-600",
    },
    {
      title: "Remaining",
      value: dashboardData.remainingPosts,
      icon: Clock3,
      color: "bg-orange-50 text-orange-600",
    },
    {
      title: "Failed",
      value: dashboardData.failedPosts,
      icon: CircleAlert,
      color: "bg-red-50 text-red-600",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">

      {stats.map((stat) => {
        const Icon = stat.icon;

        return (
          <div
            key={stat.title}
            className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:shadow-md"
          >
            <div className="flex items-center justify-between">

              <span className="text-sm font-medium text-slate-500">
                {stat.title}
              </span>

              <div className={`rounded-xl p-2 ${stat.color}`}>
                <Icon size={20} />
              </div>

            </div>

            <p className="mt-4 text-3xl font-bold text-slate-900">
              {stat.value}
            </p>
          </div>
        );
      })}

    </div>
  );
}