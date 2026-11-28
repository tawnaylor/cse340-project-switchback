import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

// Converts PNG/JPG files in public/images/* to WebP and removes the originals.
const ROOT = path.join(process.cwd(), 'public', 'images');
const FOLDERS = { products: 1024, races: 1200, terrain: 700, site: 1200 };

// Pads a tall photo to a square by repeating its own edge pixels, so the padding blends in.
async function padToSquare(input, size) {
  const fitted = await sharp(input).resize(size, size, { fit: 'inside' }).toBuffer({ resolveWithObject: true });
  const { width, height } = fitted.info;
  const left = Math.floor((size - width) / 2);
  const top = Math.floor((size - height) / 2);
  return sharp(fitted.data).extend({ left, right: size - width - left, top, bottom: size - height - top, extendWith: 'copy' });
}

for (const [folder, size] of Object.entries(FOLDERS)) {
  const dir = path.join(ROOT, folder);
  let files = [];
  try {
    files = await fs.readdir(dir);
  } catch {
    continue;
  }

  for (const file of files.filter((f) => /\.(png|jpe?g)$/i.test(f))) {
    const name = path.parse(file).name;
    const input = path.join(dir, file);
    let image = sharp(input);

    if (folder === 'products') {
      // Product cards are square. Apparel kits are tall, so pad them instead of cropping.
      image = name.startsWith('switchback-')
        ? await padToSquare(input, size)
        : image.resize(size, size, { fit: 'cover' });
    } else {
      image = image.resize({ width: size, withoutEnlargement: true });
    }

    await image.webp({ quality: 80 }).toFile(path.join(dir, `${name}.webp`));
    await fs.unlink(input);
    console.log(`optimized ${folder}/${name}.webp`);
  }
}
