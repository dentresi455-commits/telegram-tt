import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const source = resolve('public/sendogram-icon.webp');
const res = resolve('android-shell/android/app/src/main/res');
const densities = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
for (const [density, size] of Object.entries(densities)) {
  const dir = resolve(res, 'mipmap-' + density);
  await mkdir(dir, { recursive: true });
  const logo = await sharp(source).resize(Math.round(size * 0.83), Math.round(size * 0.83), { fit: 'inside' }).png().toBuffer();
  const icon = await sharp({ create: { width: size, height: size, channels: 4, background: '#064bda' } })
    .composite([{ input: logo, gravity: 'centre' }]).png().toBuffer();
  await Promise.all(['ic_launcher.png','ic_launcher_round.png'].map(name => writeFile(resolve(dir,name),icon)));
  const adaptive = Math.round(size * 2.25);
  const fg = await sharp(source).resize(Math.round(adaptive * 0.55), Math.round(adaptive * 0.55), { fit: 'inside' }).png().toBuffer();
  await sharp({ create: { width: adaptive, height: adaptive, channels: 4, background: '#00000000' } })
    .composite([{ input: fg, gravity: 'centre' }]).png().toFile(resolve(dir,'ic_launcher_foreground.png'));
}
await writeFile(resolve(res,'values','ic_launcher_background.xml'),
  '<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="ic_launcher_background">#064BDA</color></resources>\n');
console.log('SendoGram Android launcher icons generated');
