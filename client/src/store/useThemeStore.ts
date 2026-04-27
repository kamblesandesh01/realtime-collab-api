import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type EditorTheme = 'light' | 'vs-dark';

const THEME_KEY = 'rt-collab-editor-theme';

function getStoredTheme(): EditorTheme {
  try {
    const v = localStorage.getItem(THEME_KEY);
    if (v === 'vs-dark' || v === 'light') return v;
  } catch {}
  return 'light';
}

interface ThemeState {
  theme: EditorTheme;
  setTheme: (theme: EditorTheme) => void;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      theme: getStoredTheme(),
      setTheme: (theme) => {
        try {
          localStorage.setItem(THEME_KEY, theme);
        } catch {}
        set({ theme });
      },
    }),
    { name: THEME_KEY }
  )
);
