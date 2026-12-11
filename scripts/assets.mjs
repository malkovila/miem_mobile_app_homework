import sharp from 'sharp';
import { mkdir, copyFile, readdir, access } from 'node:fs/promises';
await mkdir('public/icons', { recursive: true });
for (const size of [192, 512, 1024])
  await sharp('public/icon.svg').resize(size, size).png().toFile(`public/icons/icon-${size}.png`);
try {
  await access('android/app/src/main/res');
  for (const [density, size] of [
    ['mdpi', 48],
    ['hdpi', 72],
    ['xhdpi', 96],
    ['xxhdpi', 144],
    ['xxxhdpi', 192],
  ]) {
    for (const name of ['ic_launcher', 'ic_launcher_round', 'ic_launcher_foreground']) {
      await sharp('public/icon.svg')
        .resize(size, size)
        .png()
        .toFile(`android/app/src/main/res/mipmap-${density}/${name}.png`);
    }
  }
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
try {
  await access('ios/App/App/Assets.xcassets');
  await copyFile(
    'public/icons/icon-1024.png',
    'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png',
  );
  const mark = await sharp('public/icon.svg').resize(360, 360).png().toBuffer();
  const splash = await sharp({
    create: { width: 2732, height: 2732, channels: 3, background: '#0c0c0f' },
  })
    .composite([{ input: mark }])
    .png()
    .toBuffer();
  const { writeFile } = await import('node:fs/promises');
  for (const file of await readdir('ios/App/App/Assets.xcassets/Splash.imageset'))
    if (file.endsWith('.png'))
      await writeFile('ios/App/App/Assets.xcassets/Splash.imageset/' + file, splash);
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
console.log('Orbit icons generated from the existing orbit mark.');
