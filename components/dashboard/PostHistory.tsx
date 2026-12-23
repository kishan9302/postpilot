import { History, CheckCircle2 } from "lucide-react";
import { postHistory } from "@/lib/mock-data";
export default function PostHistory() {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="flex items-center gap-2 border-b border-slate-100 p-6">
        <History size={20} className="text-blue-600" />
        <h2 className="text-lg font-semibold text-slate-900">
          Recent Activity
        </h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-slate-50">
            <tr className="text-xs uppercase tracking-wider text-slate-500">
              <th className="px-6 py-4 font-medium">Day</th>
              <th className="px-6 py-4 font-medium">Topic</th>
              <th className="px-6 py-4 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {postHistory.map((post) => (
              <tr
                key={post.id}
                className="transition hover:bg-slate-50"
              >
                <td className="whitespace-nowrap px-6 py-5 text-sm text-slate-500">
                  Day {post.day}
                </td>
                <td className="px-6 py-5 text-sm font-medium text-slate-900">
                  {post.topic}
                </td>
                <td className="px-6 py-5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700">
                    <CheckCircle2 size={14} />
                    {post.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}