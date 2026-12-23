import { dashboardData } from "@/lib/mock-data";

export default function ProgressSection() {

  const { publishedPosts, totalPosts } = dashboardData;

  const progress = totalPosts
    ? Math.round((publishedPosts / totalPosts) * 100)
    : 0;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6">

      <div className="flex items-center justify-between">

        <h2 className="font-semibold text-slate-900">
          Campaign Progress
        </h2>

        <span className="font-semibold text-blue-600">
          {progress}%
        </span>

      </div>

      <div
        role="progressbar"
        aria-label="Campaign progress"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-5 h-3 overflow-hidden rounded-full bg-slate-100"
      >
        <div
          className="h-full rounded-full bg-blue-600 transition-all duration-700"
          style={{ width: `${progress}%` }}
        />
      </div>

      <p className="mt-3 text-sm text-slate-500">
        {publishedPosts} of {totalPosts} posts published
      </p>

    </section>
  );
}