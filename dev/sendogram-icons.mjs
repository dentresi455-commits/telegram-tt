// Single canonical SendoGram logo for web, PWA, and desktop.
import sharp from 'sharp';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const dir = fileURLToPath(new URL('../public/', import.meta.url));
const source = join(dir, 'sendogram-icon.webp');
const meta = await sharp(source).metadata();
if (!meta.hasAlpha) throw new Error('SendoGram canonical logo must have transparency');
const write = (name, bytes) => writeFile(join(dir, name), bytes);
const image = async (size) => {
  const inner = Math.max(1, Math.round(size * 0.92));
  const logo = await sharp(source).resize(inner, inner, { fit: 'inside' }).png().toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: '#00000000' } })
    .composite([{ input: logo, gravity: 'centre' }]).png().toBuffer();
};
const checkTransparent = async (bytes, size) => {
  const { data, info } = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const alpha = (x, y) => data[(y * info.width + x) * 4 + 3];
  if (info.width !== size || info.height !== size ||
    [[0,0],[size-1,0],[0,size-1],[size-1,size-1]].some(([x,y]) => alpha(x,y) !== 0)) {
    throw new Error('Invalid transparent icon: ' + size);
  }
};

for (const size of [192, 512]) {
  const bytes = await image(size);
  await checkTransparent(bytes, size);
  for (const stem of ['icon', 'icon-square', 'icon-dev', 'icon-square-dev']) {
    await write(stem + '-' + size + 'x' + size + '.png', bytes);
  }
}
// iOS applies its own corner mask; use an intentional blue backing, not white.
const appleLogo = await sharp(source).resize(166, 166, { fit: 'inside' }).png().toBuffer();
const touch = await sharp({ create: { width: 180, height: 180, channels: 3, background: '#064bda' } })
  .composite([{ input: appleLogo, gravity: 'centre' }]).png().toBuffer();
for (const name of ['apple-touch-icon.png', 'apple-touch-icon-dev.png']) await write(name, touch);
// Maskable PWA artwork requires an opaque canvas and a protected central safe area.
const safe = await sharp(source).resize(280, 280, { fit: 'inside' }).png().toBuffer();
const masked = await sharp({ create: { width: 512, height: 512, channels: 3, background: '#064bda' } })
  .composite([{ input: safe, gravity: 'centre' }]).png().toBuffer();
for (const name of ['icon-maskable-512x512.png', 'icon-maskable-dev-512x512.png']) await write(name, masked);
const small = await image(32);
await checkTransparent(small, 32);
const ico = Buffer.alloc(22);
ico.writeUInt16LE(1, 2); ico.writeUInt16LE(1, 4); ico[6] = 32; ico[7] = 32; ico.writeUInt16LE(1, 10); ico.writeUInt16LE(32, 12); ico.writeUInt32LE(small.length, 14); ico.writeUInt32LE(22, 18);
await write('favicon.ico', Buffer.concat([ico, small]));
const png = (await image(128)).toString('base64');
const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><image width="128" height="128" href="data:image/png;base64,' + png + '"/>';
await write('favicon.svg', svg + '</svg>');
await write('favicon-unread.svg', svg + '<circle cx="105" cy="23" r="17" fill="#f44336" stroke="#fff" stroke-width="4"/></svg>');
console.log('SendoGram: transparent web icons and platform-specific masks verified');
