import {cast,infer} from './model.js'
import {run} from './run.js'
export function materialize(m){
 const waiting=m.tables.filter(t=>t.expr)
 for(const t of waiting){t.n=null;delete t.pending;for(const c of t.cols)if(!c.expr){delete c.values;delete c.raw}}
 for(let progress=true;progress;){progress=false
  for(const t of waiting){if(t.n!=null)continue
   const tables=m.tables.filter(x=>x.n!=null),held=new Set(tables.flatMap(x=>x.cols.map(c=>c.id)))
   try{const {results:[result]}=run({...m,tables,rels:m.rels.filter(r=>held.has(r.from)&&held.has(r.to))},{query:'EVALUATE '+t.expr})
    if(result.rows.length>50000)throw Error('More than 50,000 rows')
    const columns=t.cols.filter(c=>!c.expr).map(c=>{const name=String(c.from||c.name).replace(/^.*\[|\]$/g,'');if(result.rows.length&&!Object.hasOwn(result.rows[0],name))throw Error('Result has no column '+name);const raw=result.rows.map(r=>r[name]),type=c.type||infer(raw);return {c,type,raw,values:raw.map(x=>cast(x,type))}})
    for(const {c,type,raw,values} of columns)Object.assign(c,{type,raw,values});t.n=result.rows.length;delete t.pending;progress=true
   }catch(e){t.pending=e.message}
  }
 }
 return waiting.filter(t=>t.n==null).map(t=>({table:t.name,message:t.pending}))
}
