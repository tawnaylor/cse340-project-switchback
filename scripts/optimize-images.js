import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

// Converts PNG/JPG files in public/images/* to WebP and removes the originals.
const ROOT = path.join(process.cwd(), 'public', 'images');
const FOLDERS = { products: 1024, races: 1200, terrain: 700, site: 1200 };

// Background color of the photo itself (top-left corner), so padding blends in.
async function edgeColor(input) {
  const { dominant } = await sharp(input).extract({ left: 0, top: 0, width: 16, height: 16 }).stats();
  return dominant;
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
        ? image.resize(size, size, { fit: 'contain', background: await edgeColor(input) })
        : image.resize(size, size, { fit: 'cover' });
    } else {
      image = image.resize({ width: size, withoutEnlargement: true });
    }

    await image.webp({ quality: 80 }).toFile(path.join(dir, `${name}.webp`));
    await fs.unlink(input);
    console.log(`optimized ${folder}/${name}.webp`);
  }
}
