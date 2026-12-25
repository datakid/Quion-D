import {bind} from './model.js'
import {run} from './run.js'
export const version='quion-d-fixture:1'
export function build(spec){
 const tables=spec.tables.map((t,i)=>bind(t.name,{columns:t.columns,rows:t.rows},'t'+i))
 const field=name=>{const hit=tables.flatMap(t=>t.cols.map(c=>[`${t.name}[${c.name}]`,c.id])).find(x=>x[0]===name);if(!hit)throw Error('Unknown fixture column: '+name);return hit[1]}
 return {name:spec.name||'Fixture',tables,rels:(spec.relationships||[]).map(([from,to,active],i)=>({id:'r'+i,from:field(from),to:field(to),active})),measures:(spec.measures||[]).map(([table,name,expr],i)=>({id:'m'+i,table,name,expr})),...spec.date&&{date:field(spec.date)}}
}
export function compare(actual,expected,tolerance=0){
 const differences=[]
 if(actual.length!==expected.length)return [`${actual.length} rows, expected ${expected.length}`]
 expected.forEach((want,i)=>{const got=Object.fromEntries(Object.entries(actual[i]).map(([k,v])=>[k.toUpperCase(),v])),names=Object.keys(want)
  if(names.length!==Object.keys(got).length)differences.push(`row ${i+1}: columns ${Object.keys(actual[i])}, expected ${names}`)
  for(const name of names){const a=got[name.toUpperCase()],b=want[name],close=typeof a==='number'&&typeof b==='number'&&Math.abs(a-b)<=tolerance*Math.max(1,Math.abs(b));if(a!==b&&!close)differences.push(`row ${i+1} ${name}: ${JSON.stringify(a)}, expected ${JSON.stringify(b)}`)}
 })
 return differences
}
export function verify(fixture){
 const p=fixture.provenance||{},missing=['source',...p.kind==='native'?['build','compatibility','locale','timeZone']:[]].filter(k=>!p[k])
 if(fixture.version!==version||!['native','documented','internal'].includes(p.kind)||missing.length)throw Error(`Invalid fixture ${fixture.name}: ${missing.join(', ')||'version or provenance kind'}`)
 const model=build(fixture.model)
 return fixture.cases.map(c=>{let differences
  try{const {results}=run(model,{query:c.query})
   if(c.refuse)differences=['expected a refusal']
   else differences=results.length!==c.expect.length?[`${results.length} result sets, expected ${c.expect.length}`]:results.flatMap((r,i)=>compare(r.rows,c.expect[i],c.tolerance??fixture.tolerance??0))
  }catch(e){differences=c.refuse&&e.message.includes(c.refuse)?[]:[e.message]}
  return {name:c.name,differences}
 })
}
