// Optional offline copy for desktop testing without a local web server.
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
const read = path => readFileSync(join('dist',path),'utf8')
const html = read('index.html')
  .replace(/<link rel="manifest"[^>]*>/,'')
  .replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/,(_,path)=>'<style>'+read(path)+'</style>')
  .replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/,(_,path)=>{
    const code=read(path).replaceAll('</script>','<\\/script>')
    // Auch nach der Minifizierung und dem Einbetten als ES-Modul prüfen.
    execFileSync(process.execPath,['--input-type=module','--check'],{input:code})
    return '<script type="module">'+code+'</script>'
  })
if (html.includes('./assets/')) throw Error('Unresolved assets in standalone file')
writeFileSync('dist/Kreuzlingen.html',html)
