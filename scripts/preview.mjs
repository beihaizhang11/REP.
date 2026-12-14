import {readFileSync,writeFileSync} from 'node:fs'
const dir='dist/build/h5'
const read=name=>readFileSync(dir+name,'utf8')
let html=read('/index.html').replace(/<link [^>]*href="(\/assets\/[^"]+\.css)"[^>]*>/g,
  (_,path)=>'<style>'+read(path)+'</style>')
html=html.replace(/<script [^>]*src="(\/assets\/[^"]+\.js)"[^>]*><\/script>/,
  (_,path)=>'<script type="module">'+read(path).replace(/<\/script/gi,'<\\/script')+'</script>')
writeFileSync('dist/REP-preview.html',html)
