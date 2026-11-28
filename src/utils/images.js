import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'images');
const SAFE = /^[a-z0-9-]+$/;
const found = new Map();

// Returns "/images/<folder>/<slug>.<ext>" for the first file that exists, or null.
export function findPublicImage(folder, slug) {
  if (!SAFE.test(folder) || !SAFE.test(slug)) return null;
  const key = `${folder}/${slug}`;
  if (found.has(key)) return found.get(key);

  const ext = ['webp', 'jpg', 'jpeg', 'png'].find((e) => fs.existsSync(path.join(ROOT, folder, `${slug}.${e}`)));
  if (!ext) return null; // not cached, so a file added later is picked up
  const url = `/images/${folder}/${slug}.${ext}`;
  found.set(key, url);
  return url;
}
