// Generate delivery sizes from the unmodified photographs.
const fs = require('node:fs');
const sharp = require('sharp');
const dir = 'public/media/legacy/';
const out = 'public/media/photos/';
fs.mkdirSync(out, {recursive:true});
(async () => {
  const sizes = {};
  for (const file of fs.readdirSync(dir)) {
    if (!/^(img-(img|gallery|events)-|home-|contact-).*\.(png|jpg|webp)$/i.test(file)) continue;
    const source = sharp(dir+file);
    const {width,height} = await source.metadata();
    const name = file.replaceAll('.', '-');
    const widths = [...new Set([480, 880, 1600].map(n=>Math.min(width,n)))];
    sizes['/media/legacy/'+file] = {name, widths, width, height};
    for (const w of widths) {
      const dest = out + name + '-' + w + '.webp';
      if (!fs.existsSync(dest) || fs.statSync(dest).mtimeMs < fs.statSync(dir+file).mtimeMs)
        await source.clone().resize({width:w}).webp({quality:83}).toFile(dest);
    }
  }
  fs.writeFileSync('data/photo-sizes.json',JSON.stringify(sizes,null,2));
})();
