import { create } from 'zustand';
import type { User } from './api';

export interface Draft {
  lat: number;
  lng: number;
}

interface AppState {
  user: User | null;
  setUser: (user: User | null) => void;
  authOpen: boolean;
  setAuthOpen: (open: boolean) => void;
  adminOpen: boolean;
  setAdminOpen: (open: boolean) => void;
  draft: Draft | null;
  setDraft: (draft: Draft | null) => void;
  reportMode: boolean;
  setReportMode: (on: boolean) => void;
  selectedPinId: string | null;
  setSelectedPinId: (id: string | null) => void;
  refreshKey: number;
  bumpRefresh: () => void;
}

export const useStore = create<AppState>((set) => ({
  user: null,
  setUser: (user) => set({ user }),
  authOpen: false,
  setAuthOpen: (authOpen) => set({ authOpen }),
  adminOpen: false,
  setAdminOpen: (adminOpen) => set({ adminOpen }),
  draft: null,
  setDraft: (draft) => set({ draft }),
  reportMode: false,
  setReportMode: (reportMode) => set({ reportMode }),
  selectedPinId: null,
  setSelectedPinId: (selectedPinId) => set({ selectedPinId }),
  refreshKey: 0,
  bumpRefresh: () => set((s) => ({ refreshKey: s.refreshKey + 1 })),
}));
