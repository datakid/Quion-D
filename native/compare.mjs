import {readFileSync} from 'node:fs'
import {cases,questions} from './spec.mjs'
const read=path=>new Map(readFileSync(path,'utf8').replace(/^\uFEFF/,'').split(/\r?\n/).map(line=>line.split('\t')).filter(x=>x.length>1&&/^[A-Z]\d\d$/.test(x[0].trim())).map(([id,value])=>[id.trim(),value.trim().replace(/^"(.*)"$/,'$1')]))
if(!process.argv[2]){console.log('usage: node native/compare.mjs results.tsv [more.tsv]');process.exit(2)}
const ours=read(new URL('./kit/quion.tsv',import.meta.url)),theirs=new Map(process.argv.slice(2).flatMap(x=>[...read(x)]))
let same=0,differ=0,missing=0
for(const [id,,expr] of [...cases,...questions]){
 if(!theirs.has(id)){missing++;continue}
 if(theirs.get(id)===ours.get(id))same++
 else{differ++;console.log(`${id}\n  query     ${expr}\n  Quion D   ${ours.get(id)}\n  Power BI  ${theirs.get(id)}`)}
}
console.log(`${same} match · ${differ} differ · ${missing} not provided`)
