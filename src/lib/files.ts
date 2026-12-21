import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { BUCKET, friendly, supabase } from './supabase';

export type Upload = { name: string; path: string; mime: string; size: number };
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

/** Shrink large photos in the browser, so uploads are quick on mobile data. */
async function shrink(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.size < 600_000) return file;
  try {
    const img = await createImageBitmap(file);
    const k = Math.min(1, 1800 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k);
    c.height = Math.round(img.height * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    const out = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.85));
    return out && out.size < file.size ? out : file;
  } catch {
    return file;
  }
}

/** Upload to the private bucket. `folder` is the branch id, or avatars/<user id>. */
export async function uploadFile(file: File, folder: string): Promise<Upload | null> {
  if (!TYPES.includes(file.type)) {
    toast.error(`${file.name}: use a JPG, PNG, WebP or PDF file.`);
    return null;
  }
  const body = await shrink(file);
  if (body.size > 10 * 1024 * 1024) {
    toast.error(`${file.name} is larger than 10 MB.`);
    return null;
  }
  const mime = body.type || file.type;
  const ext = mime === 'application/pdf' ? 'pdf' : mime.split('/')[1].replace('jpeg', 'jpg');
  const path = `${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, new File([body], `upload.${ext}`, { type: mime }), { contentType: mime });
  if (error) {
    toast.error(`${file.name}: ${friendly(error)}`);
    return null;
  }
  return { name: file.name, path, mime, size: body.size };
}

// Links to private files are signed for an hour. Requests made together go out as one.
let waiting: { path: string; done: (u: string | null) => void }[] = [];
const sign = (path: string) =>
  new Promise<string | null>((done) => {
    waiting.push({ path, done });
    if (waiting.length > 1) return;
    setTimeout(async () => {
      const batch = waiting;
      waiting = [];
      const paths = [...new Set(batch.map((b) => b.path))];
      const { data } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600);
      const map = new Map((data || []).map((d) => [d.path, d.signedUrl]));
      batch.forEach((b) => b.done(map.get(b.path) || null));
    }, 15);
  });

export const useFileUrl = (path: string | null | undefined) =>
  useQuery({ queryKey: ['file', path], queryFn: () => sign(path!), enabled: Boolean(path), staleTime: 50 * 60_000, gcTime: 55 * 60_000 }).data ?? null;

export async function openFile(path: string) {
  const tab = window.open('', '_blank'); // opened before the request, so pop-up blockers allow it
  const url = await sign(path);
  if (url && tab) tab.location.href = url;
  else {
    tab?.close();
    toast.error('This file could not be opened.');
  }
}

/** Open the file picker and upload what is chosen. */
export const pickFiles = (accept: string, multiple: boolean) =>
  new Promise<File[]>((resolve) => {
    const i = Object.assign(document.createElement('input'), { type: 'file', accept, multiple, hidden: true });
    const done = (files: File[]) => { i.remove(); resolve(files); };
    i.onchange = () => done([...(i.files || [])]);
    i.oncancel = () => done([]);
    document.body.append(i); // some phones ignore a picker that is not on the page
    i.click();
  });
export const IMAGES = 'image/jpeg,image/png,image/webp';
export const IMAGES_PDF = `${IMAGES},application/pdf`;
