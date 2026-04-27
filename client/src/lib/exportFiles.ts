import JSZip from 'jszip';
import type { RoomFile } from '../store/useRoomStore';

export function downloadCurrentFile(file: RoomFile): void {
  const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  URL.revokeObjectURL(url);
}

export async function downloadAllAsZip(files: RoomFile[]): Promise<void> {
  const zip = new JSZip();
  for (const f of files) {
    zip.file(f.name, f.content);
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `room-files-${Date.now()}.zip`;
  a.click();
  URL.revokeObjectURL(url);
}
