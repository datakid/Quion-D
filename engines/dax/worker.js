import {references} from './review.js'
import {run} from './run.js'
import {bind,cast,find,infer,schema} from './model.js'
import {parse,functions} from './parser.js'
import {materialize} from './tables.js'
self.onmessage=({data})=>{
 const {payload:p,protocol,projectId,revision,requestId,operation,engine}=data,reply={protocol,projectId,revision,requestId,operation,engine},start=performance.now()
 try{
  let result,m=p.model
  if(operation==='types')result={types:p.sheets.map(s=>s.table.columns.map((_,i)=>infer(s.table.rows.map(r=>r[i]??null))))}
  else if(operation==='model'){
   const names=new Set
   for(const s of p.sheets||[]){const name=s.name.trim().toUpperCase();if(!name||names.has(name))throw Error('Empty or duplicate table binding: '+s.name);names.add(name);const old=find(m.tables,s.name);if(old?.expr)throw Error(old.name+' is a calculated table and takes no file');const t=bind(old?.name||s.name,s.table,old?.id||s.id,old);if(old)m.tables[m.tables.indexOf(old)]=t;else m.tables.push(t)}
   if(p.type)for(const t of m.tables)for(const c of t.cols)if(c.id===p.column){c.type=p.type;if(c.raw)c.values=c.raw.map(v=>cast(v,c.type,c.parse))}
   materialize(m)
   const {issues}=schema(m),lint={}
   for(const x of m.measures)try{parse(x.expr,false,x.name)}catch(e){lint[x.id]=e.message+' @ '+e.span}
   result={model:m,issues,functions,lint,graph:references(m)}
   if(!issues.some(x=>!x.warning)&&m.tables.some(t=>t.cols.some(c=>c.expr))){try{const seen=run(m,{inspect:true});result.preview=seen.tables;issues.push(...seen.failed.map(message=>({message,warning:true})))}catch(e){issues.push({message:e.message+' @ '+e.span})}}
  }else result=run(m,p.job)
  postMessage({...reply,type:'done',result:{...result,ms:performance.now()-start}})
 }catch(e){postMessage({...reply,type:'error',error:{message:e.message,span:e.span,source:e.source}})}
}
