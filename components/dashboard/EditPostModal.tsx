"use client";
import { useRef, useState } from "react";
import { Pencil, X } from "lucide-react";
import { toast } from "sonner";
import { useDashboardStore } from "@/store/useDashboardStore";
export default function EditPostModal() {
  const dialog = useRef<HTMLDialogElement>(null);
  const { content, editPost, settings } = useDashboardStore();
  const [draft, setDraft] = useState(content);
  function save() {
    if (!draft.trim()) {
      toast.error("Post cannot be empty");
      return;
    }
    editPost(draft.trim());
    dialog.current?.close();
    if (settings.notifications) {
      toast.success("Post updated");
    }
  }
  return (
    <>
      <button
        onClick={() => {
          setDraft(content);
          dialog.current?.showModal();
        }}
        className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm hover:bg-slate-50"
      >
        <Pencil size={16} />
        Edit
      </button>
      <dialog
        ref={dialog}
        aria-label="Edit post"
        className="fixed inset-0 m-auto max-h-[90vh] w-[92%] max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 text-slate-900 shadow-2xl backdrop:bg-slate-900/40"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-bold">Edit Post</h2>
          <button
            aria-label="Close editor"
            onClick={() => dialog.current?.close()}
          >
            <X size={22} />
          </button>
        </div>
        <textarea
          value={draft}
          maxLength={2800}
          onChange={(e) => setDraft(e.target.value)}
          className="h-80 w-full resize-y rounded-xl border border-slate-200 p-4 text-sm leading-7 outline-none focus:border-blue-500"
        />
        <div className="mt-3 flex justify-between text-xs text-slate-500">
          <span>
            {draft.trim() ? draft.trim().split(/\s+/).length : 0} words
          </span>
          <span>{draft.length} / 2800 characters</span>
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button
            onClick={() => dialog.current?.close()}
            className="rounded-xl border border-slate-200 px-5 py-3 text-sm"
          >
            Cancel
          </button>
          <button
            onClick={save}
            className="rounded-xl bg-blue-600 px-5 py-3 text-sm text-white hover:bg-blue-700"
          >
            Save Changes
          </button>
        </div>
      </dialog>
    </>
  );
}