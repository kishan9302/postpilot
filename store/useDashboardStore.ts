import { create } from "zustand";
import { persist } from "zustand/middleware";
import { dashboardData, postHistory } from "@/lib/mock-data";
type Post = {
  day: number;
  topic: string;
  content: string;
  status: "Published" | "Rejected";
};
type Settings = {
  name: string;
  time: string;
  frequency: string;
  language: string;
  tone: string;
  notifications: boolean;
};
type DashboardStore = {
  active: boolean;
  total: number;
  published: number;
  failed: number;
  topic: string;
  content: string;
  history: Post[];
  status: "Pending Approval" | "Published" | "Rejected";
  settings: Settings;
  toggleAutomation: () => void;
  saveSettings: (settings: Settings) => void;
  editPost: (content: string) => void;
  generatePost: (topic: string, content: string) => void;
  approvePost: () => void;
  rejectPost: () => void;
};
export const useDashboardStore = create<DashboardStore>()(
  persist(
    (set) => ({
      active: true,
      total: dashboardData.totalPosts,
      published: dashboardData.publishedPosts,
      failed: dashboardData.failedPosts,
      topic: dashboardData.currentPost.title,
      content: dashboardData.currentPost.content,
      status: "Pending Approval",
      settings: {
        name: dashboardData.userName,
        time: "09:00",
        frequency: "Daily",
        language: "English",
        tone: "Professional",
        notifications: true,
      },
      history: postHistory.map((post) => ({
        day: post.day,
        topic: post.topic,
        content: "Full content is unavailable for this sample entry.",
        status: "Published" as const,
      })),
      toggleAutomation: () =>
        set((state) => ({
          active: !state.active,
        })),
      saveSettings: (settings) => set({ settings }),
      editPost: (content) =>
        set((state) =>
          state.status === "Pending Approval"
            ? { content }
            : {}
        ),
      generatePost: (topic, content) =>
        set((state) => {
          if (!state.active || state.published >= state.total) {
            return {};
          }
          return {
            topic,
            content,
            status: "Pending Approval",
          };
        }),
      approvePost: () =>
        set((state) => {
          if (
            !state.active ||
            state.status !== "Pending Approval" ||
            state.published >= state.total ||
            !state.content.trim()
          ) {
            return {};
          }
          const post: Post = {
            day: state.published + 1,
            topic: state.topic,
            content: state.content,
            status: "Published",
          };
          return {
            published: state.published + 1,
            status: "Published",
            history: [post, ...state.history],
          };
        }),
      rejectPost: () =>
        set((state) => {
          if (state.status !== "Pending Approval") {
            return {};
          }
          const post: Post = {
            day: state.published + 1,
            topic: state.topic,
            content: state.content,
            status: "Rejected",
          };
          return {
            status: "Rejected",
            history: [post, ...state.history],
          };
        }),
    }),
    {
      name: "postpilot-dashboard-v1",
    }
  )
);