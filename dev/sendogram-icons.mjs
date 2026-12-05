// Generate only branded public icons; no authentication or storage changes.
import sharp from 'sharp';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const dir = fileURLToPath(new URL('../public/', import.meta.url));
const source = join(dir, 'sendogram-icon.webp');
const image = size => sharp(source).resize(size, size, { fit: 'fill' }).png().toBuffer();
const write = (name, bytes) => writeFile(join(dir, name), bytes);
for (const size of [192, 512]) {
  const bytes = await image(size);
  for (const stem of ['icon', 'icon-square', 'icon-dev', 'icon-square-dev']) {
    await write(stem + '-' + size + 'x' + size + '.png', bytes);
  }
}
const touch = await image(180);
await write('apple-touch-icon.png', touch);
await write('apple-touch-icon-dev.png', touch);
const safe = await image(320);
const masked = await sharp({ create: { width: 512, height: 512, channels: 3, background: '#064bda' } }).composite([{ input: safe, gravity: 'centre' }]).png().toBuffer();
for (const name of ['icon-maskable-512x512.png', 'icon-maskable-dev-512x512.png']) await write(name, masked);
const small = await image(32);
const ico = Buffer.alloc(22);
ico.writeUInt16LE(1, 2); ico.writeUInt16LE(1, 4); ico[6] = 32; ico[7] = 32; ico.writeUInt16LE(1, 10); ico.writeUInt16LE(32, 12); ico.writeUInt32LE(small.length, 14); ico.writeUInt32LE(22, 18);
await write('favicon.ico', Buffer.concat([ico, small]));
const png = (await image(128)).toString('base64');
const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><image width="128" height="128" href="data:image/png;base64,' + png + '"/>';
await write('favicon.svg', svg + '</svg>');
await write('favicon-unread.svg', svg + '<circle cx="105" cy="23" r="17" fill="#f44336" stroke="#fff" stroke-width="4"/></svg>');
console.log('SendoGram: branded public icons generated');
