import { create } from "zustand";

type UIState = {
  railCollapsed: boolean;
  toggleRail: () => void;
  setRailCollapsed: (collapsed: boolean) => void;
};

export const useUIStore = create<UIState>((set) => ({
  railCollapsed: false,
  toggleRail: () => set((s) => ({ railCollapsed: !s.railCollapsed })),
  setRailCollapsed: (collapsed) => set({ railCollapsed: collapsed }),
}));
