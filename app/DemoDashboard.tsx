"use client";
import { counts } from "@/lib/counts";
import RunAutomation from "@/components/dashboard/RunAutomation";
import CampaignManager from "@/components/dashboard/CampaignManager";
import { useEffect, useRef, useState } from "react";
import {
  Send,
  Settings,
  FileText,
  CheckCircle2,
  Clock3,
  CircleAlert,
  History,
  Eye,
  X,
  RefreshCw,
  CalendarDays,
  LoaderCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { toast, Toaster } from "sonner";
type Profile = {
  full_name: string;
  email: string;
  avatar_url: string | null;
  linkedin_connected: boolean;
  telegram_connected: boolean;
};
type Preferences = {
  pp_zone: string;
  posting_time: string;
  frequency: string;
  language: string;
  writing_tone: string;
  notifications_enabled: boolean;
};
type Campaign = {
  id: string;
  name: string;
  status: string;
  total_posts: number;
};
type Stats = {
  total_posts: number;
  published_posts: number;
  remaining_posts: number;
  failed_posts: number;
  progress_percentage: number;
};
type Post = {
  pp_version: string;
  pp_until: string | null;
  pp_urn: string | null;
  pp_error: string | null;
  id: string;
  day_number: number;
  topic: string;
  content: string | null;
  status: string;
  scheduled_at: string | null;
  published_at: string | null;
};
const emptyStats: Stats = {
  total_posts: 0,
  published_posts: 0,
  remaining_posts: 0,
  failed_posts: 0,
  progress_percentage: 0,
};
const card = "rounded-2xl border border-slate-200 bg-white p-6";
const inputClass =
  "mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500";
export default function Dashboard() {
  const [supabase] = useState(() => createClient());
  const [profile, setProfile] = useState<Profile | null>(null);
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [draft, setDraft] = useState<Preferences | null>(null);
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [stats, setStats] = useState<Stats>(emptyStats);
  const [posts, setPosts] = useState<Post[]>([]);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [logs, setLogs] = useState<{ event: string; created_at: string }[]>([]);
  const [originalCampaigns, setOriginalCampaigns] = useState(false);
  const [legacy, setLegacy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(0);
  const [editing, setEditing] = useState("");
  const [copy, setCopy] = useState("");
  const settingsDialog = useRef<HTMLDialogElement>(null);
  const previewDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    let cancelled = false;
    async function loadDashboard() {
      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();
        if (authError || !user) {
          window.location.replace("/login");
          return;
        }
        const [profileResult, preferencesResult, campaignResult] =
          await Promise.all([
            supabase
              .from("profiles")
              .select(
                "full_name,email,avatar_url,linkedin_connected,telegram_connected",
              )
              .eq("id", user.id)
              .single(),
            supabase
              .from("automation_settings")
              .select("*")
              .eq("user_id", user.id)
              .single(),
            supabase
              .from("campaigns")
              .select("id,name,status,total_posts")
              .eq("user_id", user.id)
              .order("created_at", { ascending: false })
              .limit(1)
              .maybeSingle(),
          ]);
        if (profileResult.error) throw profileResult.error;
        if (preferencesResult.error) throw preferencesResult.error;
        if (campaignResult.error) throw campaignResult.error;
        if (cancelled) return;
        const connectionsResult = await supabase.rpc("pp_connections");
        const old = !!connectionsResult.error;
        setOriginalCampaigns(!("pp_zone" in preferencesResult.data));
        setLegacy(old);
        const [connections, logs] = old
          ? [{ data: null }, { data: [] }]
          : await Promise.all([
              connectionsResult,
              supabase
                .from("pp_events")
                .select("event,created_at")
                .eq("user_id", user.id)
                .order("created_at", { ascending: false })
                .limit(8),
            ]);
        if (cancelled) return;
        setLogs(logs.data || []);
        setError("");
        setProfile({
          ...profileResult.data,
          telegram_connected: false,
          linkedin_connected: false,
          ...connections.data,
        });
        setPreferences({
          pp_zone: preferencesResult.data.timezone ?? "Asia/Kolkata",
          ...preferencesResult.data,
        } as Preferences);
        setCampaign(campaignResult.data);
        if (campaignResult.data) {
          const campaignId = campaignResult.data.id;
          const postsResult = await supabase
            .from("posts")
            .select("*")
            .eq("campaign_id", campaignId)
            .eq("user_id", user.id)
            .order("day_number", { ascending: false });
          if (postsResult.error) throw postsResult.error;
          if (cancelled) return;
          setStats(counts(postsResult.data));
          setNow(Date.now());
          setPosts(postsResult.data as Post[]);
        } else {
          setStats(emptyStats);
          setPosts([]);
        }
      } catch {
        if (!cancelled) {
          setError(
            "Unable to load your dashboard. Please check your database configuration.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadDashboard();
    return () => {
      cancelled = true;
    };
  }, [refresh, supabase]);
  const fast = posts.some(
    (p) =>
      ["generating", "publishing", "approved", "pending_approval"].includes(
        p.status,
      ) && p.pp_until,
  );
  useEffect(() => {
    const update = () => {
      if (!document.hidden) setRefresh((x) => x + 1);
    };
    const timer = setInterval(
      update,
      fast ? 6000 : campaign?.status === "active" ? 25000 : 60000,
    );
    window.addEventListener("pp-refresh", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pp-refresh", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [fast, campaign?.status]);
  useEffect(() => {
    const status = new URLSearchParams(location.search).get("connection");
    if (status) {
      if (status === "failed") toast.error("LinkedIn connection failed");

      window.history.replaceState(null, "", "/");
    }
  }, []);
  async function act(op: string, post?: Post) {
    setBusy(true);
    try {
      const r = await fetch("/api/automation/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          op,
          c: campaign?.id,
          p: post?.id,
          v: post?.pp_version,
          content: copy,
        }),
      });
      const data = await r.json();
      if (!r.ok) {
        toast.error(data.message);
        return;
      }
      if (data.url) {
        window.location.assign(data.url);
        return;
      }
      setEditing("");
      toast.success(op === "approve" ? "Published" : "Post updated");
    } catch {
      toast.error("Check your connection and refresh");
    } finally {
      setBusy(false);
      setRefresh((x) => x + 1);
    }
  }
  function reload() {
    setLoading(true);
    setError("");
    setRefresh((value) => value + 1);
  }
  async function saveSettings() {
    if (!draft || !draft.posting_time) return;
    setSaving(true);
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError || !user) {
        throw new Error("Authentication required");
      }
      const { data, error } = await supabase
        .from("automation_settings")
        .update({
          ...(originalCampaigns ? { timezone: draft.pp_zone } : { pp_zone: draft.pp_zone }),
          posting_time: draft.posting_time,
          frequency: draft.frequency,
          language: draft.language,
          writing_tone: draft.writing_tone,
          notifications_enabled: draft.notifications_enabled,
        })
        .eq("user_id", user.id)
        .select("*")
        .single();
      if (error) throw error;
      setPreferences({ pp_zone: data.timezone ?? "Asia/Kolkata", ...data } as Preferences);
      settingsDialog.current?.close();
      toast.success("Settings saved successfully");
    } catch {
      toast.error("Unable to save settings");
    } finally {
      setSaving(false);
    }
  }
  function openPreview(post: Post) {
    setSelectedPost(post);
    previewDialog.current?.showModal();
  }
  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50">
        <LoaderCircle size={35} className="animate-spin text-blue-600" />
        <p className="text-sm text-slate-500">Loading your dashboard...</p>
      </div>
    );
  }
  if (error || !profile || !preferences) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 p-6">
        <CircleAlert className="text-red-500" size={40} />
        <p className="text-center text-slate-700">
          {error || "Customer profile not found."}
        </p>
        <button
          onClick={reload}
          className="rounded-xl bg-blue-600 px-6 py-3 text-white"
        >
          Try Again
        </button>
      </div>
    );
  }
  const cards = [
    {
      title: "Total Posts",
      value: stats.total_posts,
      icon: FileText,
      color: "bg-blue-50 text-blue-600",
    },
    {
      title: "Published",
      value: stats.published_posts,
      icon: CheckCircle2,
      color: "bg-emerald-50 text-emerald-600",
    },
    {
      title: "Remaining",
      value: stats.remaining_posts,
      icon: Clock3,
      color: "bg-orange-50 text-orange-600",
    },
    {
      title: "Failed",
      value: stats.failed_posts,
      icon: CircleAlert,
      color: "bg-red-50 text-red-600",
    },
  ];
  const pendingPost = [...posts]
    .reverse()
    .find((p) => !["published", "scheduled"].includes(p.status));
  const expired =
    !pendingPost?.pp_until || Date.parse(pendingPost.pp_until) <= now;
  const nextPost = [...posts]
    .reverse()
    .find((post) => post.status === "scheduled");
  const history = posts.filter(
    (post) =>
      post.status === "published" ||
      post.status === "failed" ||
      post.status === "rejected",
  );
  return (
    <div
      className="min-h-screen bg-[#f8fafc] text-slate-900"
      style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
    >
      <Toaster richColors position="top-right" />
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-600 p-2.5">
              <Send size={20} className="text-white" />
            </div>
            <h1 className="text-xl font-bold">
              Post<span className="text-blue-600">Pilot</span>
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <span
              className={`rounded-full px-3 py-1.5 text-xs font-medium capitalize ${
                campaign?.status === "active"
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {campaign?.status || "No campaign"}
            </span>
            <button
              aria-label="Settings"
              onClick={() => {
                setDraft(preferences);
                settingsDialog.current?.showModal();
              }}
              className="cursor-pointer rounded-xl p-2 hover:bg-slate-100"
            >
              <Settings size={21} />
            </button>
            <div
              className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 bg-cover bg-center font-semibold text-blue-700"
              style={
                profile.avatar_url?.startsWith(
                  "https://lh3.googleusercontent.com/",
                )
                  ? {
                      backgroundImage: `url("${profile.avatar_url}")`,
                    }
                  : {}
              }
            >
              {!profile.avatar_url?.startsWith(
                "https://lh3.googleusercontent.com/",
              ) && profile.full_name.charAt(0).toUpperCase()}
            </div>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-8">
        <CampaignManager campaign={campaign} legacy={originalCampaigns} />
        {legacy && (
          <p className="text-amber-800">
            Draft mode. Telegram and LinkedIn require account setup.
          </p>
        )}
        <RunAutomation
          campaign={campaign?.id}
          disabled={
            busy ||
            (!!pendingPost &&
              !(
                legacy && ["failed", "generating"].includes(pendingPost.status)
              )) ||
            campaign?.status !== "active"
          }
        />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold">
              Welcome back, {profile.full_name}
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Manage your LinkedIn content and automation.
            </p>
          </div>
          <button
            onClick={reload}
            className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-medium hover:bg-slate-100"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>
        {!campaign && (
          <div className="rounded-2xl border border-blue-100 bg-blue-50 p-5">
            <h3 className="font-semibold text-blue-800">
              Welcome to PostPilot
            </h3>
            <p className="mt-2 text-sm text-blue-700">
              Your account is ready. No campaign has been created yet.
            </p>
          </div>
        )}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {cards.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500">{item.title}</span>
                  <div className={`rounded-xl p-2 ${item.color}`}>
                    <Icon size={20} />
                  </div>
                </div>
                <p className="mt-4 text-3xl font-bold">{item.value}</p>
              </div>
            );
          })}
        </div>
        <section className={card}>
          <div className="flex justify-between">
            <h3 className="font-semibold">Campaign Progress</h3>
            <span className="font-semibold text-blue-600">
              {stats.progress_percentage}%
            </span>
          </div>
          <div className="mt-5 h-3 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-700"
              style={{
                width: `${stats.progress_percentage}%`,
              }}
            />
          </div>
          <p className="mt-3 text-sm text-slate-500">
            {stats.published_posts} of {stats.total_posts} posts published ·{" "}
            {posts.filter((p) => p.status === "pending_approval").length}{" "}
            pending approvals
          </p>
        </section>
        <div className="grid gap-6 lg:grid-cols-3">
          <section className={`${card} lg:col-span-2`}>
            <h3 className="text-lg font-semibold">Current Post</h3>
            {pendingPost ? (
              <div className="mt-5">
                <h4 className="font-semibold">
                  Day {pendingPost.day_number} · {pendingPost.topic}
                </h4>
                <p className="mt-2 text-sm font-medium text-blue-700">
                  {pendingPost.status.replaceAll("_", " ")}{" "}
                  {busy && " · Working…"}
                </p>
                {pendingPost.status === "approved" && (
                  <p>Approved on Telegram. Waiting for publishing.</p>
                )}
                {pendingPost.pp_error && (
                  <p className="text-sm text-amber-800">
                    {pendingPost.pp_error}
                  </p>
                )}
                {!legacy && campaign?.status === "active" && (
                  <fieldset
                    disabled={busy}
                    className="mt-4 flex flex-wrap gap-3 text-sm text-blue-700 disabled:opacity-50"
                  >
                    {["pending_approval"].includes(pendingPost.status) &&
                      (editing === pendingPost.pp_version ? (
                        <>
                          <textarea
                            aria-label="Edit post"
                            className={inputClass}
                            rows={10}
                            value={copy}
                            maxLength={2800}
                            onChange={(e) => setCopy(e.target.value)}
                          />
                          <button onClick={() => act("edit", pendingPost)}>
                            Save for review
                          </button>
                          <button onClick={() => setEditing("")}>Cancel</button>
                        </>
                      ) : (
                        <>
                          {expired ? (
                            <button
                              onClick={() => {
                                setEditing(pendingPost.pp_version);
                                setCopy(pendingPost.content || "");
                              }}
                            >
                              Review saved draft
                            </button>
                          ) : (
                            <>
                              <button
                                className="rounded-xl bg-blue-600 px-4 py-2 text-white"
                                onClick={() => act("approve", pendingPost)}
                              >
                                Approve &amp; publish
                              </button>
                              <button
                                onClick={() => act("reject", pendingPost)}
                              >
                                Reject
                              </button>
                              <button
                                onClick={() => {
                                  setEditing(pendingPost.pp_version);
                                  setCopy(pendingPost.content || "");
                                }}
                              >
                                Edit
                              </button>
                            </>
                          )}
                        </>
                      ))}
                    {["pending_approval", "failed", "rejected"].includes(
                      pendingPost.status,
                    ) &&
                      editing !== pendingPost.pp_version && (
                        <button onClick={() => act("retry", pendingPost)}>
                          {pendingPost.status === "failed"
                            ? "Retry"
                            : "Regenerate"}
                        </button>
                      )}
                    {expired &&
                      pendingPost.pp_until &&
                      ["generating", "publishing"].includes(
                        pendingPost.status,
                      ) && (
                        <button onClick={() => act("recover", pendingPost)}>
                          Check stalled execution
                        </button>
                      )}
                  </fieldset>
                )}
                <h4 className="sr-only">Draft</h4>
                <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-600">
                  {pendingPost.content}
                </p>
                <button
                  onClick={() => openPreview(pendingPost)}
                  className="mt-5 flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm text-white"
                >
                  <Eye size={17} />
                  View Full Post
                </button>
              </div>
            ) : (
              <div className="flex min-h-56 flex-col items-center justify-center text-center">
                <div className="rounded-2xl bg-slate-100 p-5">
                  <FileText size={35} className="text-slate-400" />
                </div>
                <h4 className="mt-5 font-semibold">No pending posts</h4>
                <p className="mt-2 text-sm text-slate-500">
                  Generated posts awaiting approval will appear here.
                </p>
              </div>
            )}
          </section>
          <div className="space-y-5">
            <section className={card}>
              <div className="flex items-center gap-2">
                <CalendarDays size={20} className="text-blue-600" />
                <h3 className="font-semibold">Up Next</h3>
              </div>
              <p className="mt-5 text-sm text-slate-600">
                {nextPost?.topic || "No upcoming posts"}
              </p>
            </section>
            <section className={card}>
              <div className="mb-4 flex flex-wrap gap-4 text-sm text-blue-700">
                <a href="/api/linkedin?start=1">Connect LinkedIn</a>
                <button disabled={busy} onClick={() => act("pair")}>
                  Link Telegram
                </button>
              </div>
              <h3 className="font-semibold">Automation Details</h3>
              <div className="mt-5 space-y-4 text-sm">
                {[
                  ["Frequency", preferences.frequency],
                  [
                    "Time",
                    preferences.posting_time.slice(0, 5) +
                      " " +
                      preferences.pp_zone,
                  ],
                  ["Language", preferences.language],
                  ["Tone", preferences.writing_tone],
                  [
                    "LinkedIn",
                    profile.linkedin_connected ? "Connected" : "Not connected",
                  ],
                  [
                    "Telegram",
                    profile.telegram_connected ? "Connected" : "Not connected",
                  ],
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-3">
                    <span className="text-slate-500">{label}</span>
                    <span className="font-medium capitalize">{value}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
        <section className={card}>
          <div className="flex items-center gap-2">
            <History size={20} className="text-blue-600" />
            <h3 className="text-lg font-semibold">Post History</h3>
          </div>
          {history.length === 0 ? (
            <p className="py-14 text-center text-sm text-slate-500">
              Your post history will appear here.
            </p>
          ) : (
            <div className="mt-5 divide-y divide-slate-100">
              {history.map((post) => (
                <div
                  key={post.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-4"
                >
                  <div>
                    <p className="font-medium">{post.topic}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Day {post.day_number}
                    </p>
                  </div>
                  <span className="text-sm capitalize">{post.status}</span>
                  <button
                    onClick={() => openPreview(post)}
                    className="cursor-pointer text-sm font-medium text-blue-600"
                  >
                    View
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
        <details className={card}>
          <summary>Recent activity</summary>
          {logs.map((l) => (
            <p key={l.created_at + l.event} className="mt-2 text-sm capitalize">
              {l.event.replaceAll("_", " ")} ·{" "}
              {new Date(l.created_at).toLocaleString()}
            </p>
          ))}
        </details>
        <footer className="pb-5 text-center text-xs text-slate-400">
          PostPilot Â· LinkedIn Automation Dashboard
        </footer>
      </main>
      <dialog
        ref={settingsDialog}
        aria-label="Settings"
        className="fixed inset-0 m-auto max-h-[90vh] w-[92%] max-w-lg overflow-y-auto rounded-2xl bg-white p-6 text-slate-900 shadow-2xl backdrop:bg-slate-900/40"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">Automation Settings</h2>
          <button
            aria-label="Close settings"
            onClick={() => settingsDialog.current?.close()}
          >
            <X size={22} />
          </button>
        </div>
        {draft && (
          <div className="mt-6 space-y-5">
            <label className="block text-sm font-medium">
              Timezone
              <select
                className={inputClass}
                value={draft.pp_zone}
                onChange={(e) =>
                  setDraft({ ...draft, pp_zone: e.target.value })
                }
              >
                {Array.from(
                  new Set([
                    draft.pp_zone,
                    "UTC",
                    "Asia/Kolkata",
                    ...Intl.supportedValuesOf("timeZone"),
                  ]),
                ).map((z) => (
                  <option key={z}>{z}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium">
              Posting Time
              <input
                type="time"
                className={inputClass}
                value={draft.posting_time.slice(0, 5)}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    posting_time: e.target.value,
                  })
                }
              />
            </label>
            <label className="block text-sm font-medium">
              Frequency
              <select
                className={inputClass}
                value={draft.frequency}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    frequency: e.target.value,
                  })
                }
              >
                <option value="daily">Daily</option>
                <option value="weekdays">Weekdays</option>
                <option value="weekly">Weekly</option>
              </select>
            </label>
            <label className="block text-sm font-medium">
              Language
              <select
                className={inputClass}
                value={draft.language}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    language: e.target.value,
                  })
                }
              >
                <option>English</option>
                <option>Hindi</option>
                <option>Hinglish</option>
              </select>
            </label>
            <label className="block text-sm font-medium">
              Writing Tone
              <select
                className={inputClass}
                value={draft.writing_tone}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    writing_tone: e.target.value,
                  })
                }
              >
                <option>Professional</option>
                <option>Friendly</option>
                <option>Educational</option>
                <option>Storytelling</option>
              </select>
            </label>
            <label className="flex justify-between text-sm font-medium">
              Notifications
              <input
                type="checkbox"
                className="h-5 w-5 accent-blue-600"
                checked={draft.notifications_enabled}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    notifications_enabled: e.target.checked,
                  })
                }
              />
            </label>
            <p className="text-xs leading-5 text-slate-500">
              Preferences are saved to your account. Weekly runs wait seven
              local calendar days.
            </p>
            <button
              onClick={saveSettings}
              disabled={saving || !draft.posting_time}
              className="w-full cursor-pointer rounded-xl bg-blue-600 py-3 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        )}
      </dialog>
      <dialog
        ref={previewDialog}
        aria-label="Post preview"
        className="fixed inset-0 m-auto max-h-[85vh] w-[92%] max-w-xl overflow-y-auto rounded-2xl bg-white p-6 text-slate-900 shadow-2xl backdrop:bg-slate-900/40"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold">{selectedPost?.topic}</h2>
          <button
            aria-label="Close preview"
            onClick={() => previewDialog.current?.close()}
          >
            <X size={20} />
          </button>
        </div>
        <p className="mt-6 whitespace-pre-wrap text-sm leading-7">
          {selectedPost?.content || "No content available."}
          {selectedPost?.pp_urn && (
            <a
              className="mt-4 block text-blue-600"
              target="_blank"
              rel="noreferrer"
              href={
                "https://www.linkedin.com/feed/update/" +
                selectedPost.pp_urn +
                "/"
              }
            >
              View on LinkedIn
            </a>
          )}
        </p>
      </dialog>
    </div>
  );
}
