"use client";
import { useState } from "react";
import { Play, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
export default function RunAutomation({
  campaign,
  disabled,
}: {
  campaign?: string;
  disabled: boolean;
}) {
  const [loading, setLoading] = useState(false);
  async function run() {
    if (loading) return;
    setLoading(true);
    try {
      const response = await fetch("/api/automation/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "generate", c: campaign }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message);
      }
      toast.success("AI post generated successfully");
      window.location.reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Generation failed");
      setLoading(false);
      window.dispatchEvent(new Event("pp-refresh"));
    }
  }
  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-100 bg-white p-6">
      <div>
        <h2 className="text-lg font-semibold">AI Content Generator</h2>
        <p className="mt-1 text-sm text-slate-500">
          Generate your next LinkedIn post for review.
        </p>
      </div>
      <button
        onClick={run}
        disabled={loading || disabled}
        className="flex cursor-pointer items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
      >
        {loading ? (
          <LoaderCircle size={18} className="animate-spin" />
        ) : (
          <Play size={18} />
        )}
        {loading ? "Generating..." : "Generate Post"}
      </button>
    </section>
  );
}
