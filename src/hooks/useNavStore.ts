import { create } from 'zustand';

export type AppPage =
  | 'home'
  | 'discover'
  | 'reels'
  | 'library'
  | 'search'
  | 'profile'
  | 'liked'
  | 'settings'
  | 'artist'
  | 'public'
  | 'rooms';

interface NavState {
  page: AppPage;
  artistFocus: string | null;
  shareFocus: string | null;
  // Accepts plain strings so it stays assignable to existing
  // `(p: string) => void` nav props; unknown values fall back to home.
  go: (page: AppPage | string) => void;
  openArtist: (name: string) => void;
  openShare: (id: string) => void;
}

const VALID_PAGES: AppPage[] = ['home', 'discover', 'reels', 'library', 'search', 'profile', 'liked', 'settings', 'artist', 'public', 'rooms'];

export const useNavStore = create<NavState>((set) => ({
  page: 'home',
  artistFocus: null,
  shareFocus: null,

  go: (page) =>
    set((s) => ({
      page: (VALID_PAGES.includes(page as AppPage) ? page : 'home') as AppPage,
      artistFocus: page === 'artist' ? s.artistFocus : null,
      shareFocus: page === 'public' ? s.shareFocus : null,
    })),

  openArtist: (name) => {
    const cleaned = (name || '').trim();
    if (!cleaned) return;
    set({ artistFocus: cleaned, shareFocus: null, page: 'artist' });
  },

  openShare: (id) => {
    const cleaned = (id || '').trim();
    if (!cleaned) return;
    set({ shareFocus: cleaned, artistFocus: null, page: 'public' });
  },
}));
