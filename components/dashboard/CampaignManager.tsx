"use client";
import { useState, useRef } from "react";
import { Plus, Play, Pause, X } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
const defaultTopics = [
  "Introduction to Artificial Intelligence",
  "AI vs Machine Learning vs Deep Learning",
  "How Machine Learning Works",
  "Types of Machine Learning",
  "Understanding Neural Networks",
  "Introduction to Generative AI",
  "How Large Language Models Work",
  "Tokens and Context Windows",
  "Transformer Architecture",
  "Prompt Engineering",
  "Understanding Embeddings",
  "Vector Databases",
  "Introduction to RAG",
  "RAG vs Fine Tuning",
  "AI Hallucinations",
  "Introduction to AI Agents",
  "AI Agents vs Chatbots",
  "Agentic AI",
  "Multi Agent Systems",
  "Model Context Protocol",
  "AI Automation",
  "Introduction to n8n",
  "How APIs Work",
  "Webhooks Explained",
  "LinkedIn Content Automation",
  "AI Engineering Skills",
  "Building Personal AI Assistants",
  "Running LLMs Locally",
  "AI Project Ideas",
  "AI Engineering Roadmap",
];
type Props = {
  legacy?: boolean;
  campaign: {
    id: string;
    name: string;
    status: string;
  } | null;
};
export default function CampaignManager({ campaign, legacy }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState("30 Days of AI Engineering");
  const [topics, setTopics] = useState(defaultTopics.join("\n"));
  const [loading, setLoading] = useState(false);
  const topicList = topics
    .split("\n")
    .map((t) => t.trim())
    .filter(Boolean);
  async function createCampaign() {
    if (!name.trim() || !topicList.length) {
      toast.error("Enter campaign name and topics");
      return;
    }
    if (topicList.length > 100) {
      toast.error("Maximum 100 topics allowed");
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc(
        legacy ? "create_campaign" : "pp_create",
        {
          campaign_name: name,
          topics: topicList,
        },
      );
      if (error) {
        toast.error(error.message);
        return;
      }
      window.location.reload();
    } catch {
      toast.error("Unable to create campaign");
    } finally {
      setLoading(false);
    }
  }
  async function toggleCampaign() {
    if (!campaign || loading) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc(
        legacy ? "toggle_campaign" : "pp_toggle",
        {
          target_campaign: campaign.id,
          ...(legacy ? {} : { expected: campaign.status }),
        },
      );
      if (error) {
        toast.error(error.message);
        return;
      }
      window.location.reload();
    } catch {
      toast.error("Unable to update campaign");
    } finally {
      setLoading(false);
    }
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-100 bg-white p-5">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-blue-600">
            Campaign
          </p>
          <h2 className="mt-1 text-lg font-semibold">
            {campaign?.name || "Create your first campaign"}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {campaign
              ? "Campaign status saved in Supabase"
              : "Plan your LinkedIn content in advance"}
          </p>
        </div>
        {!campaign || campaign.status === "completed" ? (
          <button
            onClick={() => dialog.current?.showModal()}
            className="flex cursor-pointer items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Plus size={18} />
            Create Campaign
          </button>
        ) : (
          <button
            onClick={toggleCampaign}
            disabled={loading}
            className="flex cursor-pointer items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-medium text-white disabled:opacity-50"
          >
            {campaign.status === "active" ? (
              <Pause size={17} />
            ) : (
              <Play size={17} />
            )}
            {loading
              ? "Updating..."
              : campaign.status === "active"
                ? "Pause Campaign"
                : "Start Campaign"}
          </button>
        )}
      </div>
      <dialog
        ref={dialog}
        aria-label="Create campaign"
        className="fixed inset-0 m-auto max-h-[90vh] w-[94%] max-w-xl overflow-y-auto rounded-2xl bg-white p-6 text-slate-900 shadow-2xl backdrop:bg-slate-900/40"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">Create Campaign</h2>
          <button aria-label="Close" onClick={() => dialog.current?.close()}>
            <X size={22} />
          </button>
        </div>
        <label className="mt-6 block text-sm font-medium">
          Campaign Name
          <input
            value={name}
            maxLength={120}
            onChange={(e) => setName(e.target.value)}
            className="mt-2 w-full rounded-xl border border-slate-200 p-3 outline-none focus:border-blue-500"
          />
        </label>
        <div className="mt-5 flex justify-between">
          <p className="text-sm font-medium">Content Topics</p>
          <span className="text-sm font-medium text-blue-600">
            {topicList.length} Posts
          </span>
        </div>
        <textarea
          value={topics}
          onChange={(e) => setTopics(e.target.value)}
          className="mt-3 h-72 w-full resize-y rounded-xl border border-slate-200 p-4 text-sm leading-7 outline-none focus:border-blue-500"
          placeholder="Enter one topic per line"
        />
        <p className="mt-2 text-xs text-slate-500">
          One topic per line. You can edit or replace all topics.
        </p>
        <button
          disabled={loading}
          onClick={createCampaign}
          className="mt-6 w-full cursor-pointer rounded-xl bg-blue-600 py-3 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? "Creating..." : "Create Campaign"}
        </button>
      </dialog>
    </>
  );
}
