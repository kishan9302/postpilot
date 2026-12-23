import { CheckCircle2, LoaderCircle, Circle } from "lucide-react";
export default function ExecutionStatus({
  step,
}: {
  step: number;
}) {
  const steps = [
    "Selecting topic",
    "Generating sample content",
    "Formatting post",
    "Preparing approval preview",
  ];
  if (step < 0) return null;
  return (
    <section className="rounded-2xl border border-blue-100 bg-white p-6">
      <h2 className="mb-5 font-semibold text-slate-900">
        Execution Progress
      </h2>
      <div className="space-y-4">
        {steps.map((label, index) => (
          <div
            key={label}
            className="flex items-center gap-3 text-sm"
          >
            {index < step ? (
              <CheckCircle2 size={19} className="text-emerald-500" />
            ) : index === step ? (
              <LoaderCircle
                size={19}
                className="animate-spin text-blue-600"
              />
            ) : (
              <Circle size={19} className="text-slate-300" />
            )}
            <span
              className={
                index <= step
                  ? "text-slate-900"
                  : "text-slate-400"
              }
            >
              {label}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}