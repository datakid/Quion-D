import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {tables,relationships,measures,cases,questions,encode} from './spec.mjs'
import {load,empty} from '../apps/d/files.js'
import {schema} from '../engines/dax/model.js'
import {materialize} from '../engines/dax/tables.js'
import {run} from '../engines/dax/run.js'
const tmdlType={INTEGER:'int64',STRING:'string',DATETIME:'dateTime',CURRENCY:'decimal',DOUBLE:'double'}
const literal=(v,type)=>v===null?'BLANK()':type==='STRING'||type==='DATETIME'?`"${v}"`:String(v)
const script=['createOrReplace','']
for(const t of tables){
 script.push(`\ttable ${t.name}`)
 for(const [name,type] of t.columns)script.push(`\t\tcolumn ${name}`,`\t\t\tdataType: ${tmdlType[type]}`,'\t\t\tsummarizeBy: none',`\t\t\tsourceColumn: [${name}]`,'')
 for(const [home,name,expr] of measures)if(home===t.name)script.push(`\t\tmeasure '${name}' = ${expr}`,'')
 script.push(`\t\tpartition ${t.name} = calculated`,'\t\t\tmode: import','\t\t\tsource =',`\t\t\t\t\tDATATABLE(`,...t.columns.map(([name,type])=>`\t\t\t\t\t    "${name}", ${type},`),'\t\t\t\t\t    {',t.rows.map(r=>`\t\t\t\t\t        {${r.map((v,i)=>literal(v,t.columns[i][1])).join(', ')}}`).join(',\n'),'\t\t\t\t\t    }','\t\t\t\t\t)','')
}
relationships.forEach(([from,to,extra={}],i)=>script.push(`\trelationship r${i+1}`,...Object.entries(extra).map(([k,v])=>`\t\t${k}: ${v}`),`\t\tfromColumn: ${from}`,`\t\ttoColumn: ${to}`,''))
const model=script.join('\n')
const row=([id,kind,expr])=>`    ROW("case", "${id}", "value", ${encode(kind,expr)})`
const queries=`EVALUATE\nUNION(\n${cases.map(row).join(',\n')}\n)\nORDER BY [case]\n`
const open=questions.map(x=>`EVALUATE\n${row(x).trim()}\n`).join('\n')
const {model:loaded}=await load([new File([model],'model.tmdl')],empty())
const pending=materialize(loaded),blocking=schema(loaded).issues.filter(x=>!x.warning)
if(pending.length||blocking.length)throw Error(JSON.stringify([pending,blocking]))
const answer=([id,kind,expr])=>{try{return `${id}\t${run(loaded,{query:`EVALUATE ${row([id,kind,expr]).trim()}`}).results[0].rows[0].value}`}catch(e){return `${id}\tREFUSED: ${e.message}`}}
const expected=['case\tvalue',...cases.map(answer),...questions.map(answer)].join('\n')+'\n'
const refused=expected.split('\n').filter(x=>/^[A-PR-Z]\d+\tREFUSED/.test(x));if(refused.length)throw Error('Main cases must all answer:\n'+refused.join('\n'))
const files={'model.tmdl':model+'\n','queries.dax':queries,'questions.dax':open,'quion.tsv':expected}
const here=new URL('./kit/',import.meta.url);mkdirSync(here,{recursive:true})
const stale=[]
for(const [name,text] of Object.entries(files)){const path=new URL(name,here);if(process.argv.includes('--check')){let held='';try{held=readFileSync(path,'utf8')}catch{}if(held!==text)stale.push(name)}else writeFileSync(path,text)}
if(stale.length){console.log('::error::native/kit is out of date: '+stale.join(', '));process.exit(1)}
console.log(`${cases.length} cases · ${questions.length} open questions`)
