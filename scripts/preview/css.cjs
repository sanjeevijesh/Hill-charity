const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
fs.writeFileSync('css/styles.css',read('public/fonts/fonts.css').replaceAll('/fonts/','../public/fonts/')+'\n'+read('app/hill.css').replaceAll('/art/','../public/art/'));
