export const nanoid = () => crypto.randomUUID?.() ?? Math.random().toString(36).slice(2, 10);

export const languages = [
  { id: 'html', label: 'HTML' },
  { id: 'css', label: 'CSS' },
  { id: 'javascript', label: 'JavaScript' },
  { id: 'typescript', label: 'TypeScript' },
];

export const randomColor = () => {
  const palette = ['#22d3ee', '#a855f7', '#f97316', '#84cc16', '#38bdf8', '#f43f5e'];
  return palette[Math.floor(Math.random() * palette.length)];
};
