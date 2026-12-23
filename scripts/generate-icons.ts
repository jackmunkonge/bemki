// Generates the PWA icons and Apple touch icon from the one source file, assets/logo.svg.
// Run with: npm run icons
import { mkdir, readFile } from 'node:fs/promises';
import sharp from 'sharp';

const PAPER = '#FAF7F2';
const svg = await readFile('assets/logo.svg');
await mkdir('public/icons', { recursive: true });

async function icon(size: number, logoScale: number, out: string, background: string | null) {
  const logoSize = Math.round(size * logoScale);
  const logo = await sharp(svg, { density: 1200 }).resize(logoSize, logoSize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  await sharp({
    create: { width: size, height: size, channels: 4, background: background ?? { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([{ input: logo, gravity: 'center' }])
    .png()
    .toFile(out);
  console.log('wrote', out);
}

await icon(192, 0.8, 'public/icons/icon-192.png', PAPER);
await icon(512, 0.8, 'public/icons/icon-512.png', PAPER);
// Maskable: the logo sits inside the 80% safe zone with padding around it.
await icon(512, 0.6, 'public/icons/icon-maskable-512.png', PAPER);
// Apple touch icon: opaque background, picked up automatically by Next from app/apple-icon.png.
await icon(180, 0.72, 'src/app/apple-icon.png', PAPER);
