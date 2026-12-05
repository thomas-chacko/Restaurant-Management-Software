import { create } from "zustand";

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface PwaState {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
  setDeferredPrompt: (prompt: BeforeInstallPromptEvent | null) => void;
  setIsInstalled: (installed: boolean) => void;
  promptInstall: () => Promise<"accepted" | "dismissed" | "unavailable">;
}

export const usePwaStore = create<PwaState>((set, get) => ({
  deferredPrompt: null,
  isInstalled: false,

  setDeferredPrompt: (prompt) => set({ deferredPrompt: prompt }),
  setIsInstalled: (installed) => set({ isInstalled: installed }),

  promptInstall: async () => {
    const { deferredPrompt } = get();
    if (!deferredPrompt) return "unavailable";

    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;

    if (outcome === "accepted") {
      set({ isInstalled: true, deferredPrompt: null });
    } else {
      set({ deferredPrompt: null });
    }

    return outcome;
  },
}));
