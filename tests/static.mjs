import {readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
const walk=d=>readdirSync(d,{withFileTypes:true}).flatMap(x=>x.isDirectory()?walk(join(d,x.name)):[join(d,x.name)])
const files=[...walk('apps'),...walk('engines'),...walk('tests'),...walk('native').filter(f=>f.endsWith('.mjs')),'tests.js'].filter(f=>/\.(js|mjs|css)$/.test(f))
const bad=[]
for(const f of files){const text=readFileSync(f,'utf8')
 text.split('\n').forEach((line,i)=>{if(/^\s*(\/\/|\/\*)/.test(line))bad.push(`${f}:${i+1} code comment`)})
 if(f.startsWith('engines')&&/\b(document|window|localStorage|sessionStorage)\b|from\s+'[^']*apps\//.test(text))bad.push(f+' engine must not reach the DOM, storage or app code')
 if(f.startsWith('apps')&&/from\s+'[^']*engines\//.test(text))bad.push(f+' app must not import engine internals')
}
if(/(src|href)="https?:/.test(readFileSync('index.html','utf8')))bad.push('index.html loads a remote asset')
for(const x of bad)console.log('::error::'+x)
console.log(`${files.length} files · ${bad.length} findings`)
process.exit(bad.length?1:0)
