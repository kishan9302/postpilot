"use client";
import { useRef, useState } from "react";
import { Settings, X } from "lucide-react";
import { toast } from "sonner";
import { useDashboardStore } from "@/store/useDashboardStore";
export default function SettingsModal() {
  const dialog = useRef<HTMLDialogElement>(null);
  const { settings, saveSettings } = useDashboardStore();
  const [form, setForm] = useState(settings);
  const inputClass =
    "mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500";
  function save() {
    if (!form.name.trim() || !form.time) {
      toast.error("Enter a name and posting time.");
      return;
    }
    saveSettings({
      ...form,
      name: form.name.trim(),
    });
    dialog.current?.close();
    toast.success("Preferences saved locally");
  }
  return (
    <>
      <button
        aria-label="Open settings"
        onClick={() => {
          setForm(settings);
          dialog.current?.showModal();
        }}
        className="cursor-pointer rounded-xl p-2 text-slate-600 hover:bg-slate-100"
      >
        <Settings size={22} />
      </button>
      <dialog
        ref={dialog}
        aria-label="Automation settings"
        className="fixed inset-0 m-auto max-h-[90vh] w-[92%] max-w-lg overflow-y-auto rounded-2xl bg-white p-6 text-slate-900 shadow-2xl backdrop:bg-slate-900/40"
      >
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xl font-bold">Settings</h2>
          <button
            aria-label="Close settings"
            onClick={() => dialog.current?.close()}
          >
            <X size={22} />
          </button>
        </div>
        <div className="space-y-5">
          <label className="block text-sm font-medium">
            Display Name
            <input
              className={inputClass}
              value={form.name}
              onChange={(e) =>
                setForm({ ...form, name: e.target.value })
              }
            />
          </label>
          <label className="block text-sm font-medium">
            Posting Time (IST)
            <input
              type="time"
              className={inputClass}
              value={form.time}
              onChange={(e) =>
                setForm({ ...form, time: e.target.value })
              }
            />
          </label>
          <label className="block text-sm font-medium">
            Posting Frequency
            <select
              className={inputClass}
              value={form.frequency}
              onChange={(e) =>
                setForm({ ...form, frequency: e.target.value })
              }
            >
              <option>Daily</option>
              <option>Weekdays</option>
              <option>Weekly</option>
            </select>
          </label>
          <label className="block text-sm font-medium">
            Language
            <select
              className={inputClass}
              value={form.language}
              onChange={(e) =>
                setForm({ ...form, language: e.target.value })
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
              value={form.tone}
              onChange={(e) =>
                setForm({ ...form, tone: e.target.value })
              }
            >
              <option>Professional</option>
              <option>Friendly</option>
              <option>Educational</option>
              <option>Storytelling</option>
            </select>
          </label>
          <label className="flex items-center justify-between text-sm font-medium">
            Dashboard notifications
            <input
              type="checkbox"
              checked={form.notifications}
              className="h-5 w-5 accent-blue-600"
              onChange={(e) =>
                setForm({
                  ...form,
                  notifications: e.target.checked,
                })
              }
            />
          </label>
          <p className="text-xs leading-5 text-slate-500">
            These preferences are stored on this device.
            Scheduling and AI preferences will take effect
            after connecting n8n.
          </p>
          <button
            onClick={save}
            className="w-full cursor-pointer rounded-xl bg-blue-600 py-3 font-medium text-white hover:bg-blue-700"
          >
            Save Changes
          </button>
        </div>
      </dialog>
    </>
  );
}