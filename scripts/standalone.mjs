// Optional offline copy for desktop testing without a local web server.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const read = path => readFileSync(join('dist',path),'utf8')
const html = read('index.html')
  .replace(/<link rel="manifest"[^>]*>/,'')
  .replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/,(_,path)=>'<style>'+read(path)+'</style>')
  .replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/,(_,path)=>
    '<script type="module">'+read(path).replaceAll('</script>','<\\/script>')+'</script>')
if (html.includes('./assets/')) throw Error('Unresolved assets in standalone file')
writeFileSync('dist/Kreuzlingen.html',html)
