/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        surface: '#f8fafc',
        panel: '#ffffff',
        accent: '#38bdf8',
        accentMuted: '#0ea5e9',
        border: '#e5e7eb',
        text: '#111827',
      },
    },
  },
  plugins: [],
};
