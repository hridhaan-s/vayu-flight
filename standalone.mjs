import fs from 'node:fs'
const read=p=>fs.readFileSync(p,'utf8')
const css=read('style.css').replace(/url\((.+?\.woff2)\)/g,(_,file)=>'url(data:font/woff2;base64,'+fs.readFileSync(file).toString('base64')+')')
const html=read('index.html').replace('<link rel="stylesheet" href="leaflet.css">',()=>'<style>'+read('leaflet.css')+'</style>').replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>').replace('<script src="game.js"></script>',()=>'<script>'+read('game.js').replace(/<\/script/gi,'<\\/script')+'</script>')
fs.writeFileSync(process.argv[2]||'VAYU.html',html+'\n<!--\n'+['leaflet','three','@fontsource/barlow','@fontsource/barlow-condensed'].map(n=>read('node_modules/'+n+'/LICENSE')).join('\n')+'\n-->')
