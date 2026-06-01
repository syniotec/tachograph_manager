import { create } from "zustand";
import { persist } from "zustand/middleware";

type UIState = {
  railCollapsed: boolean;
  toggleRail: () => void;
  setRailCollapsed: (collapsed: boolean) => void;
};

// Persisted so the rail keeps its width across reloads. Only railCollapsed is
// stored; the actions are recreated on load. Components gate reads behind a
// mount flag so SSR (which can't see localStorage) and the first client render
// agree before the persisted value is applied.
export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      railCollapsed: false,
      toggleRail: () => set((s) => ({ railCollapsed: !s.railCollapsed })),
      setRailCollapsed: (collapsed) => set({ railCollapsed: collapsed }),
    }),
    {
      name: "sam-ui",
      partialize: (s) => ({ railCollapsed: s.railCollapsed }),
      // Stay at the default on first client render (matching SSR) and rehydrate
      // explicitly after mount, so the persisted value never causes a mismatch.
      skipHydration: true,
    },
  ),
);
