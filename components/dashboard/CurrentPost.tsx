"use client";
import { useRef } from "react";
import { Eye, FileText, X, Clock3 } from "lucide-react";
import { dashboardData } from "@/lib/mock-data";
export default function CurrentPost() {
  const dialog = useRef<HTMLDialogElement>(null);
  const post = dashboardData.currentPost;
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <FileText size={20} className="text-blue-600" />
          <h2 className="text-lg font-semibold text-slate-900">
            Today&apos;s Post
          </h2>
        </div>
        <span className="flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-700">
          <Clock3 size={14} />
          {post.status}
        </span>
      </div>
      <p className="mt-6 text-xs font-semibold uppercase tracking-wider text-blue-600">
        Day {post.day} of {dashboardData.totalPosts}
      </p>
      <h3 className="mt-2 text-xl font-semibold text-slate-900">
        {post.title}
      </h3>
      <div className="mt-4 rounded-xl bg-slate-50 p-5">
        <p className="line-clamp-5 whitespace-pre-line text-sm leading-7 text-slate-600">
          {post.content}
        </p>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-slate-500">
          {post.content.trim().split(/\s+/).length} words
          {" · "}
          {post.content.length} characters
        </span>
        <button
          onClick={() => dialog.current?.showModal()}
          className="flex cursor-pointer items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700"
        >
          <Eye size={16} />
          View Full Post
        </button>
      </div>
      <dialog
        ref={dialog}
        aria-labelledby="post-title"
        className="fixed inset-0 m-auto max-h-[85vh] w-[92%] max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl backdrop:bg-slate-900/40"
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <h2
            id="post-title"
            className="text-lg font-semibold text-slate-900"
          >
            Post Preview
          </h2>
          <button
            aria-label="Close preview"
            onClick={() => dialog.current?.close()}
            className="cursor-pointer rounded-lg p-2 hover:bg-slate-100"
          >
            <X size={20} />
          </button>
        </div>
        <div className="my-5 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-600">
            {dashboardData.userName.charAt(0)}
          </div>
          <div>
            <p className="font-semibold text-slate-900">
              {dashboardData.userName}
            </p>
            <p className="text-xs text-slate-500">
              LinkedIn post preview
            </p>
          </div>
        </div>
        <p className="whitespace-pre-wrap text-[15px] leading-7 text-slate-800">
          {post.content}
        </p>
        <div className="mt-6 border-t border-slate-100 pt-4">
          <button
            onClick={() => dialog.current?.close()}
            className="w-full cursor-pointer rounded-xl bg-blue-600 py-3 font-medium text-white hover:bg-blue-700"
          >
            Close Preview
          </button>
        </div>
      </dialog>
    </section>
  );
}
