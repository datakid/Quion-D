import {changes} from './delta.js'
import {cast,schema,find,key,upper,fail,infer} from './model.js'
import {parse} from './parser.js'
import {simple,op,num,bool,scalar,cmp,str} from './scalars.js'
const distinct=a=>[...new Map(a.map(x=>[key(x),x])).values()]
const unique=rows=>[...new Map(rows.map(r=>[JSON.stringify(Object.values(r).map(key)),r])).values()]
const row=(c,r)=>({...c,rows:[...c.rows,r]})
const set=(c,id,values,keep=false)=>{const filters=new Map(c.filters),prev=filters.get(id),next=new Set(values.map(key));filters.set(id,keep&&prev?new Set([...prev].filter(x=>next.has(x))):next);return {...c,filters}}
export function run(model,job){
 const m=structuredClone(model),q=job.query!=null?parse(job.query,true):{defs:[]}
 const table=(name,n)=>{const t=find(m.tables,name)||fail('Unknown table: '+name,n);if(t.n==null)fail(t.name+': data not bound'+(t.pending?' · '+t.pending:''),n);return t}
 for(const d of q.defs){if(d.kind==='MEASURE'){table(d.table,d.ast);m.measures=m.measures.filter(x=>upper(x.name)!==upper(d.name));m.measures.push({...d,id:'query:'+d.name})}
 if(d.kind==='COLUMN')table(d.table,d.ast).cols.push({...d,id:'query:'+d.table+':'+d.name,expr:'query'})}
 const {cols,edges,blocked,issues,paths}=schema(m),bad=issues.find(i=>!i.warning);if(bad)fail(bad.message)
 const col=n=>{const x=n?.k==='ref'&&n.table&&find(table(n.table,n).cols,n.name)||fail(`Expected qualified column: ${n?.name||n?.k}`,n);ensure(x);return x}
 const label=id=>{const c=cols.get(id);return c?`${c.t.name}[${c.name}]`:id.slice(1)}
 const ordered=r=>{const owners=new Map;return Object.keys(r).map((id,i)=>{const c=cols.get(id);if(!c)return [id,1e9,i];if(!owners.has(c.t))owners.set(c.t,owners.size);return [id,owners.get(c.t),c.t.cols.findIndex(y=>y.id===id)]}).sort((a,b)=>a[1]-b[1]||a[2]-b[2]).map(x=>x[0])}
 const format=r=>Object.fromEntries(ordered(r).map(id=>[label(id),r[id]]))
 const root={rows:[],filters:new Map,active:edges.filter(x=>x.active),vars:new Map,stack:[]}
 for(const t of m.tables)for(const c of t.cols)if(c.expr){delete c.values;delete c.failed}
 const data=new Map,definitions=new Map,computing=new Set,origin=new WeakMap;let named
 for(const t of m.tables){const rows=Array.from({length:t.n},()=>({}));data.set(t,rows);rows.forEach((r,i)=>origin.set(r,[t.id,i]));for(const c of t.cols)if(!c.expr&&t.n!=null)c.values.forEach((v,i)=>rows[i][c.id]=v)}
 function expand(t,c,out=new Set){out.add(t);for(const e of c.active)if(e.a.t===t)expand(e.b.t,c,out);return out}
 function related(r,c){const obj={...r};for(const e of c.active)if(Object.hasOwn(r,e.a.id)){
  const i=e.map.get(e.join(r[e.a.id])),v=data.get(e.b.t)[i]||Object.fromEntries(e.b.t.cols.map(x=>[x.id,null]));Object.assign(obj,related(v,c))
 }return obj}
 const cache=new WeakMap,profile={scans:0,inputRows:0,cacheHits:0,previewRows:0}
 const indexes=new WeakMap,keysets=new WeakMap
 const memo=(map,outer,inner,make)=>{let held=map.get(outer);if(!held)map.set(outer,held=new Map);let value=held.get(inner);if(!value)held.set(inner,value=make());return value}
 function index(t,column){return memo(indexes,t,column,()=>{const out=new Map;data.get(t).forEach((r,i)=>{const k=key(r[column]),bucket=out.get(k);if(bucket)bucket.push(i);else out.set(k,[i])});return out})}
 function narrow(t,tests){const all=data.get(t);let best,size=all.length/4
  for(const {column,values} of tests){if(cols.get(column).expr)continue;const buckets=[],held=index(t,column);let n=0;for(const v of values){const bucket=held.get(v);if(bucket){n+=bucket.length;buckets.push(bucket)}if(n>=size)break}if(n<size){size=n;best=buckets}}
  if(!best)return all;return (best.length===1?best[0]:best.flat().sort((a,b)=>a-b)).map(i=>all[i])
 }
 function requirePath(t,c){for(const {a,b} of blocked)for(const [near,far] of [[a.t,b.t],[b.t,a.t]])if(near===t&&far!==t){const reach=expand(far,c);if([...c.filters.keys()].some(id=>reach.has(heldTable(id))))fail(`Unsupported relationship path: ${far.name} → ${t.name}`)}}
 function visible(t,c,unknown=false){
  if(blocked.length)requirePath(t,c)
  let mem=cache.get(c.filters);if(!mem)cache.set(c.filters,mem=new Map)
  const id=JSON.stringify([t.id,c.active.map(x=>x.id),unknown]);if(mem.has(id)){profile.cacheHits++;return mem.get(id)}
  const direct=[...c.filters].filter(([id])=>cols.get(id)?.t===t).map(([column,values])=>({column,values}))
  const links=c.active.filter(e=>e.a.t===t).map(e=>{const found=visible(e.b.t,c,true);return {edge:e,column:e.a.id,values:memo(keysets,found,e.b.id,()=>new Set(found.map(r=>key(r[e.b.id]))))}})
  let rows=narrow(t,[...direct,...links.filter(x=>!x.values.has(null)&&!x.edge.datePartOnly)])
  profile.scans++;profile.inputRows+=rows.length
  if(unknown&&c.active.some(e=>e.b.t===t&&e.missing.length))rows=[...rows,Object.fromEntries(t.cols.map(x=>[x.id,null]))]
  for(const {column,values} of direct)rows=rows.filter(r=>values.has(key(r[column])))
  for(const k of rowKeys(c,t)){const values=c.filters.get(k);rows=rows.filter(r=>values.has(identity(t,r)))}
  for(const {edge,column,values} of links)rows=rows.filter(r=>{const v=edge.join(r[column]);return values.has(edge.map.has(v)?v:null)})
  mem.set(id,rows);return rows
 }
 function columnRows(x,c,unknown=true){ensure(x);return visible(cols.get(x.id).t,c,unknown).map(r=>r[x.id])}
 let trace=[],contexts=[],contextMap=new WeakMap,parent=null,enabled=false,steps=0,samples=0
 function context(c){if(contextMap.has(c))return contextMap.get(c);const id=contexts.length;contextMap.set(c,id);contexts.push({filters:[...c.filters].map(([id,v])=>id[0]==='#'||id[0]==='~'?[heldTable(id).name+' rows',[v.size+' allowed']]:[label(id),[...v]]),rows:c.rows.map(format),paths:c.active.map(e=>label(e.b.id)+' → '+label(e.a.id))});return id}
 function log(name,c,n,extra={}){if(!enabled)return null;if(++steps>80000)fail('Trace budget exceeded; narrow selection',n);const a={id:trace.length,parent,name,context:context(c),span:n?.span,source:n?.src,...extra};if(a.output!=null)a.delta=changes(contexts[a.context],contexts[a.output]);trace.push(a);return a}
 const located=new WeakMap;let indexed=0
 function locate(rows){if(located.has(rows))return located.get(rows);const first=origin.get(rows[0]);if(!first||indexed+rows.length>2000000)return {};const at=new Uint32Array(rows.length);for(let i=0;i<rows.length;i++){const o=origin.get(rows[i]);if(o?.[0]!==first[0])return {};at[i]=o[1]}indexed+=rows.length;const out={table:first[0],at};located.set(rows,out);return out}
 function snapshot(rows){const size=Math.min(100,rows.length),kept=samples+size<=180000;if(kept)samples+=size;profile.previewRows=samples;return {count:rows.length,preview:kept?rows.slice(0,100).map(format):[],...locate(rows)}}
 function transition(c,n){if(!c.rows.length)return c
  let out={...c,rows:[]};for(const r of c.rows){const wide=related(r,c),entries=Object.entries(wide);for(const [id,v] of entries){if(!cols.has(id))fail('Transition without lineage: '+label(id),n);out=set(out,id,[v]);override(out.filters,id)}
   for(const k of [...out.filters.keys()])if(k[0]==='#'){const t=byId(k.slice(1)),data=t.cols.filter(x=>!x.expr),carried=data.filter(x=>Object.hasOwn(r,x.id)).length;if(!carried)continue;if(carried<data.length)fail('Iterating some columns of a table that has a table filter is not supported',n);out.filters.delete(k);for(const other of [...out.filters.keys()])if(other[0]==='~'&&other.slice(1).split('|')[0]===t.id)out.filters.delete(other)}
  }
  log('Context transition',c,n,{output:context(out)});return out
 }
 function partner(r,x,n){const home=cols.get(x.id).t,found=blocked.filter(e=>e.lookup).flatMap(({a,b,lookup})=>[[a,b,lookup.b],[b,a,lookup.a]]).filter(([near,far])=>far.t===home&&Object.hasOwn(r,near.id));if(found.length!==1)fail('RELATED needs active many-to-one path',n);const [near,,held]=found[0],at=held.get(key(r[near.id]));return at===undefined?null:data.get(home)[at][x.id]??null}
 function ensureAll(t){for(const x of t.cols)try{ensure(x)}catch(e){if(/budget/i.test(e.message))throw e}return t}
 function ensure(x){if(!x.expr||x.values)return;if(x.failed)fail(x.failed);if(computing.has(x.id))fail('Calculated column cycle: '+x.name);computing.add(x.id);const traced=enabled;enabled=false
  try{
  const t=cols.get(x.id).t,ast=x.ast||parse(x.expr,false,label(x.id));const values=data.get(t).map(r=>scalar(ev(ast,row(root,r)),ast));x.type=infer(values);x.values=values;values.forEach((v,i)=>data.get(t)[i][x.id]=v)
  }catch(e){const message=`Calculated column ${label(x.id)}: ${e.message.replace(/^Calculated column [^:]+: /,'')}`;if(!/budget/i.test(e.message))x.failed=message;e.message=message;throw e}finally{computing.delete(x.id);enabled=traced}
 }
 function ev(n,c){const old=parent,a=n.k==='lit'?null:log(n.k==='ref'?'['+n.name+']':n.name||n.op||'VAR',c,n);if(a)parent=a.id
  try{const v=evaluate(n,c);if(v===undefined||typeof v==='number'&&!Number.isFinite(v))fail('Unsupported non-finite or missing result: '+(n.name||n.op),n);if(a){a.type=Array.isArray(v)?'table':v===null?'blank':typeof v;if(Array.isArray(v))Object.assign(a,snapshot(v));else a.value=v}return v}
  catch(e){if(!e.span){e.span=n.span;e.source=n.src}throw e}finally{parent=old}
 }
 function tab(n,c){const v=ev(n,c);if(!Array.isArray(v))fail('Expected table',n);return v}
 const val=(n,c)=>scalar(ev(n,c),n)
 function remove(c,args,n){let ids=[],gone=null;if(!args.length)return {...c,filters:new Map}
  if(args[0].k==='name'&&args.length===1){gone=[...expand(table(args[0].name,n),c)];ids=gone.flatMap(t=>t.cols.map(x=>x.id))}else {ids=args.map(x=>col(x).id);if(new Set(ids.map(id=>cols.get(id).t)).size>1)fail('Expected columns from one table',n);if(c.filters.has('#'+cols.get(ids[0]).t.id))fail('Cannot remove one column from a table filter',n)}
  const filters=new Map(c.filters);ids.forEach(id=>filters.delete(id));if(gone){const names=gone.map(t=>t.id);for(const k of [...filters.keys()])if(k[0]==='#'&&names.includes(k.slice(1))||k[0]==='~'&&k.slice(1).split('|').some(id=>names.includes(id)))filters.delete(k)}return {...c,filters}
 }
 function except(c,a){const home=a.args[0].k==='name'?table(a.args[0].name,a):fail('ALLEXCEPT starts with a table',a),reach=[...expand(home,c)],kept=new Set(a.args.slice(1).map(x=>{const y=col(x);if(!reach.includes(cols.get(y.id).t))fail('ALLEXCEPT column is not related to its table',x);return y.id}))
  if(tableFiltered(c,reach))fail('ALLEXCEPT cannot be combined with a table filter',a);const filters=new Map(c.filters);for(const t of reach)for(const x of t.cols)if(!kept.has(x.id))filters.delete(x.id);return {...c,filters}
 }
 const identities=new WeakMap,aggregates=new Set('SUM AVERAGE COUNT COUNTA COUNTBLANK COUNTROWS DISTINCTCOUNT DISTINCTCOUNTNOBLANK MEDIAN PRODUCT VALUES DISTINCT ALL SELECTEDVALUE HASONEVALUE LOOKUPVALUE SUMX MINX MAXX AVERAGEX COUNTX COUNTAX PRODUCTX MEDIANX CONCATENATEX RANKX EARLIER EARLIEST'.split(' '))
 const tables=new Set('FILTER VALUES DISTINCT TREATAS SUMMARIZE UNION EXCEPT INTERSECT CALCULATETABLE TOPN SELECTCOLUMNS ADDCOLUMNS SUMMARIZECOLUMNS CROSSJOIN GENERATESERIES CALENDAR RELATEDTABLE ALLEXCEPT ROW {}'.split(' '))
 const byId=id=>m.tables.find(t=>t.id===id),heldTable=k=>k[0]==='#'?byId(k.slice(1)):k[0]==='~'?byId(k.split('|')[1]):cols.get(k)?.t
 const rowKeys=(c,t)=>[...c.filters.keys()].filter(k=>k==='#'+t.id||k[0]==='~'&&k.split('|')[1]===t.id)
 const tableFiltered=(c,list)=>[...c.filters.keys()].some(k=>(k[0]==='#'||k[0]==='~')&&list.includes(heldTable(k)))
 function identity(t,r){let held=identities.get(r);if(!held)identities.set(r,held=new Map);let value=held.get(t);if(value===undefined)held.set(t,value=JSON.stringify(t.cols.filter(x=>!x.expr).map(x=>key(r[x.id])??null)));return value}
 function override(filters,id){const t=cols.get(id).t;for(const k of [...filters.keys()])if(k[0]==='~'&&k.split('|')[1]===t.id)filters.delete(k);return t}
 function lineage(a){if(a.k!=='call')return null;if(['VALUES','DISTINCT','ALL'].includes(a.name))return a.args.length===1&&a.args[0].table?col(a.args[0]):null;if(a.name==='FILTER')return lineage(a.args[0]);if(['TREATAS','SUMMARIZE'].includes(a.name))return a.args.length===2?col(a.args[1]):null;return null}
 function source(a){if(a.k==='name')return find(m.tables,a.name);if(a.k==='call'&&a.name==='FILTER')return source(a.args[0]);if(a.k==='call'&&a.name==='ALL'&&a.args[0].k==='name')return find(m.tables,a.args[0].name);return null}
 function naked(x,out,n){if(!x)return out;if(x.k==='ref'){if(!x.table||!find(table(x.table,x).cols,x.name))fail('A filter expression cannot use a measure; use FILTER',x);out.add(col(x))}else if(x.k==='op'){naked(x.x,out,n);if(x.op!=='IN')naked(x.y,out,n)}else if(x.k==='unary')naked(x.x,out,n);else if(x.k==='call'){if(x.name==='CALCULATE')fail('Unsupported CALCULATE predicate',x);if(!aggregates.has(x.name)&&!(['MIN','MAX'].includes(x.name)&&x.args.length===1))for(const y of x.args)naked(y,out,n)}else if(x.k==='let')fail('Unsupported CALCULATE predicate',x);return out}
 const refers=x=>!!x&&typeof x==='object'&&(x.k==='ref'||Object.values(x).some(y=>Array.isArray(y)?y.some(refers):y&&typeof y==='object'&&y.k&&refers(y)))
 function predicate(a,c){const every=x=>distinct(columnRows(x,{...c,filters:root.filters}))
  if(a.k==='op'&&['=','==','<>','<','>','<=','>='].includes(a.op)&&a.x.k==='ref'&&a.x.table&&!refers(a.y)){const x=col(a.x),rhs=val(a.y,c);return {x,values:every(x).filter(v=>op(a,v,rhs))}}
  const used=[...naked(a,new Set,a)];if(used.length!==1)fail('A filter expression must use exactly one column; use FILTER',a);const [x]=used;return {x,values:every(x).filter(v=>bool(scalar(ev(a,row(c,{[x.id]:v})),a),a))}
 }
 function calculate(n,c){const mods=[],pred=[],whole=[]
  for(let a of n.args.slice(1)){
   if(a.k==='call'&&['ALL','REMOVEFILTERS','USERELATIONSHIP','ALLEXCEPT'].includes(a.name)){mods.push(a);continue}
   const keep=a.k==='call'&&a.name==='KEEPFILTERS';if(keep)a=a.args[0]
   if(a.k==='name'||a.k==='call'&&tables.has(a.name)){
    const rows=tab(a,c),ids=rows.length?Object.keys(rows[0]).filter(id=>cols.has(id)):[],one=rows.length?ids.length===1&&Object.keys(rows[0]).length===1&&cols.get(ids[0]):lineage(a)
    if(one){pred.push({x:one.t?one.t.cols.find(y=>y.id===one.id):one,values:rows.map(r=>r[one.id]),keep,a});continue}
    const home=rows.length?cols.get(ids[0])?.t:source(a),t=home&&byId(home.id)
    if(!t||rows.length&&!t.cols.filter(x=>!x.expr).every(x=>ids.includes(x.id))||ids.some(id=>cols.get(id).t!==home))fail('A filter table needs one model column or every column of one table',a)
    whole.push({t,rows,keep,a})
   }else pred.push({...predicate(a,c),keep,a})
  }
  let out=transition(c,n)
  for(const a of mods.filter(x=>x.name==='USERELATIONSHIP')){const ids=a.args.map(x=>col(x).id),e=edges.find(e=>ids.includes(e.a.id)&&ids.includes(e.b.id));if(!e)fail('Unknown USERELATIONSHIP pair',a);if([...out.filters.keys()].some(k=>k[0]==='#'))fail('USERELATIONSHIP cannot be combined with a table filter',a);out={...out,active:[...out.active.filter(r=>r.a.t!==e.a.t||r.b.t!==e.b.t),e]};paths(out.active);log(a.name,c,a,{output:context(out)})}
  for(const a of mods.filter(x=>x.name!=='USERELATIONSHIP')){const prev=out;out=a.name==='ALLEXCEPT'?except(out,a):remove(out,a.args,a);log(a.name,prev,a,{output:context(out)})}
  const mine=new Set
  if(whole.length){const filters=new Map(out.filters),reaches=whole.map(x=>[...expand(x.t,out)])
   for(const [i,{keep}] of whole.entries())if(!keep){for(const t of reaches[i])for(const x of t.cols)filters.delete(x.id);for(const k of [...filters.keys()])if(k[0]==='#'&&reaches[i].includes(heldTable(k))||k[0]==='~'&&(reaches[i].includes(heldTable(k))||reaches[i].includes(byId(k.slice(1).split('|')[0]))))filters.delete(k)}
   const put=(k,values)=>{const old=filters.get(k);filters.set(k,old?new Set([...old].filter(x=>values.has(x))):values)}
   for(const [i,{t,rows,a}] of whole.entries()){const prev=out,wide=rows.map(r=>related(r,out));put('#'+t.id,new Set(rows.map(r=>identity(t,r))));for(const d of reaches[i]){mine.add(d);if(d!==t)put(`~${t.id}|${d.id}`,new Set(wide.map(r=>identity(d,r))))}
    out={...out,filters:new Map(filters)};log('Filter table '+t.name,prev,a,{output:context(out)})}
  }
  const replaced=new Set
  for(const {x,values,keep,a} of pred){const prev=out,t=cols.get(x.id).t,adds=keep||mine.has(t)||replaced.has(x.id)
   if(!adds&&out.filters.has('#'+t.id))fail('Cannot replace one column of a table filter; use KEEPFILTERS',a)
   out=set(out,x.id,values,adds);if(!adds)override(out.filters,x.id);replaced.add(x.id);log((keep?'Keep ':'Filter ')+label(x.id),prev,a,{output:context(out),values})}
  return n.name==='CALCULATE'?val(n.args[0],out):tab(n.args[0],out)
 }
 function evaluate(n,c){const f=n.name,A=n.args||[],[a,b,d]=A,V=x=>val(x,c)
  switch(n.k){case 'lit':return n.value
   case 'op':{if(n.op==='IN'){const x=scalar(V(n.x),n.x),items=tab(n.y,c);if(items.length&&Object.keys(items[0]).length!==1)fail('IN needs a one-column table',n.y);return items.some(r=>key(Object.values(r)[0])===key(x))}return op(n,V(n.x),V(n.y))}case 'unary':{const v=V(n.x);return v===null?null:(n.op==='-'?-1:1)*num(v,n)}
   case 'let':{const vars=new Map(c.vars),local=new Set;for(const [name,v] of n.defs){if(local.has(upper(name)))fail('Duplicate VAR '+name,n);local.add(upper(name));vars.set(upper(name),ev(v,{...c,vars}))}return ev(n.body,{...c,vars})}
   case 'name':if(c.vars.has(upper(f)))return c.vars.get(upper(f));return visible(ensureAll(table(f,n)),c)
   case 'ref':{
    if(!n.table)for(const r of c.rows.toReversed()){const id=Object.keys(r).find(id=>id.startsWith('@')&&upper(id.slice(1))===upper(f));if(id)return r[id]}
    const measure=find(m.measures,f)
    if(measure&&(!n.table||upper(measure.table)===upper(n.table))){if(c.stack.includes(measure.id))fail('Measure cycle: '+f,n);if(!definitions.has(measure.id))definitions.set(measure.id,measure.ast||parse(measure.expr,false,'['+f+']'));const next=transition(c,n);return val(definitions.get(measure.id),{...next,vars:measure.ast?root.vars:new Map,stack:[...c.stack,measure.id]})}
    let x;if(n.table)x=col(n);else {if(!named){named=new Map;for(const x of cols.values()){const name=upper(x.name);if(named.has(name))named.get(name).push(x);else named.set(name,[x])}}const matches=(named.get(upper(f))||[]).filter(x=>c.rows.some(r=>x.t.cols.some(y=>Object.hasOwn(r,y.id))));if(matches.length!==1)fail('Unknown or ambiguous ['+f+']',n);x=matches[0]}
    ensure(x.t?x.t.cols.find(y=>y.id===x.id):x);for(const r of c.rows.toReversed())if(Object.hasOwn(r,x.id))return r[x.id];fail('No row context: '+label(x.id),n)
   }
  }
  if(['USERELATIONSHIP','REMOVEFILTERS','KEEPFILTERS'].includes(f))fail(f+' requires CALCULATE',n)
  if(f==='CALCULATE'||f==='CALCULATETABLE')return calculate(n,c)
  if(f==='ALL'){const next=remove(c,A,n);if(a.k==='name')return visible(ensureAll(table(a.name,a)),next,true);const xs=A.map(col);return unique(visible(cols.get(xs[0].id).t,next,true).map(r=>Object.fromEntries(xs.map(x=>[x.id,r[x.id]]))))}
  if(f==='RELATED'){const x=col(a);ensure(x);const r=c.rows.at(-1);if(!r||Object.hasOwn(r,x.id))fail('RELATED needs active many-to-one path',n);const wide=related(r,c);if(Object.hasOwn(wide,x.id))return wide[x.id];return partner(wide,x,n)}
  if(f==='IF')return bool(V(a),a)?V(b):d?V(d):null
  if(f==='DATATABLE'){const kinds={INTEGER:'integer',INT64:'integer',DOUBLE:'number',CURRENCY:'decimal',DECIMAL:'decimal',STRING:'text',TEXT:'text',BOOLEAN:'boolean',LOGICAL:'boolean',DATETIME:'datetime'},data=A.at(-1),shape=[];if(A.length%2===0||data.name!=='{}')fail('DATATABLE needs name and type pairs, then rows',n)
   for(let i=0;i<A.length-1;i+=2){const name=A[i].value,type=A[i+1].k==='name'&&kinds[upper(A[i+1].name)];if(typeof name!=='string'||!type)fail('DATATABLE needs a column name and a type',A[i]);if(shape.some(x=>upper(x.name)===upper(name)))fail('Duplicate DATATABLE column: '+name,A[i]);shape.push({name,type})}
   if(data.args.length>50000)fail('DATATABLE budget exceeded',n)
   return data.args.map(line=>{const cells=line.k==='call'&&line.name==='{}'?line.args:shape.length===1?[line]:null;if(cells?.length!==shape.length)fail('DATATABLE rows need one value for each column',line);return Object.fromEntries(shape.map((x,i)=>{const v=scalar(V(cells[i]),cells[i]);try{return ['@'+x.name,v===null?null:cast(v,x.type)]}catch(e){fail(e.message,cells[i])}}))})}
  if(f==='{}')return A.map(x=>({'@Value':scalar(V(x),x)}))
  if(f==='ISERROR'){const held=parent;try{V(a);return false}catch(e){if(!e.data)throw e;parent=held;return true}}
  if(f==='RELATEDTABLE')return visible(ensureAll(a.k==='name'?table(a.name,a):fail('RELATEDTABLE needs a table name',a)),transition(c,n))
  if(f==='ALLEXCEPT')return visible(ensureAll(a.k==='name'?table(a.name,a):fail('ALLEXCEPT starts with a table',a)),except(c,n))
  if(f==='EARLIER'||f==='EARLIEST'){const x=col(a),levels=c.rows.filter(r=>Object.hasOwn(r,x.id)),depth=f==='EARLIEST'?0:levels.length-1-(b?num(V(b),b):1);if(!levels[depth])fail(f+' needs an outer row context',n);return levels[depth][x.id]}
  if(f==='EXCEPT'||f==='INTERSECT'){const left=tab(a,c),right=tab(b,c);if(!left.length)return [];if(!right.length)return f==='EXCEPT'?left:[];const shape=ordered(left[0]),other=ordered(right[0]);if(shape.length!==other.length)fail(f+' tables need the same number of columns',n);const tuple=(r,ids)=>JSON.stringify(ids.map(id=>key(r[id]))),seen=new Set(right.map(r=>tuple(r,other)));return left.filter(r=>seen.has(tuple(r,shape))===(f==='INTERSECT'))}
  if(f==='IFERROR'){const held=parent;try{return V(a)}catch(e){if(!e.data)throw e;parent=held;return V(b)}}
  if(f==='DATEDIFF'){const unit=d.k==='name'?upper(d.name):'',at=x=>{const s=V(x);if(typeof s!=='string'||!/^\d{4}-\d\d-\d\d(T\d\d:\d\d:\d\d)?$/.test(s))fail('DATEDIFF needs two nonblank dates',x);return new Date(s.length===10?s+'T00:00:00Z':s+'Z')},from=at(a),to=at(b),size={DAY:864e5,HOUR:36e5,MINUTE:6e4,SECOND:1e3}[unit],index={YEAR:x=>x.getUTCFullYear(),QUARTER:x=>x.getUTCFullYear()*4+Math.floor(x.getUTCMonth()/3),MONTH:x=>x.getUTCFullYear()*12+x.getUTCMonth()}[unit]||size&&(x=>Math.floor(x.getTime()/size));if(!index)fail('Unsupported DATEDIFF interval: '+(d.name||d.k),d);return index(to)-index(from)}
  if(f==='CALENDAR'){const day=x=>{const s=V(x);if(typeof s!=='string'||!/^\d{4}-\d\d-\d\d/.test(s))fail('CALENDAR needs two nonblank dates',x);return Date.parse(s.slice(0,10))},from=day(a),to=day(b),count=(to-from)/864e5+1;if(!(count>0&&count<=50000))fail('CALENDAR needs a start on or before the end, within 50,000 days',n);return Array.from({length:count},(_,i)=>({'@Date':new Date(from+i*864e5).toISOString().slice(0,10)}))}
  if(f==='FORMAT'&&d&&!/^en-US$/i.test(String(V(d))))fail('FORMAT supports only the en-US locale',d)
  if(f==='FORMAT'&&/MMM|ddd/.test(String(b.value??''))&&m.culture&&!/^en\b/i.test(m.culture))fail('FORMAT month and day names are supported for English models only',n)
  if(f==='COALESCE'){for(const arg of A){const x=V(arg);if(x!==null)return x}return null}
  if(f==='SWITCH'){const x=V(a);for(let i=1;i<A.length-1;i+=2)if(key(x)===key(V(A[i])))return V(A[i+1]);return A.length%2===0?V(A.at(-1)):null}
  if(f==='ISEMPTY')return tab(a,c).length===0
  if(f==='RANKX'){const given=x=>x&&x.k!=='skip',list=tab(a,c).map(r=>scalar(val(b,row(c,r)),b)),value=given(d)?scalar(V(d),d):scalar(val(b,c),b),blank=[value,...list].some(x=>typeof x==='string')?'':0,fill=x=>x??blank,word=x=>x.k==='name'?upper(x.name):null
   const up=given(A[3])?word(A[3])==='ASC'?true:word(A[3])==='DESC'?false:bool(V(A[3]),A[3]):false,ties=given(A[4])?word(A[4])||upper(V(A[4])):'SKIP';if(ties!=='SKIP'&&ties!=='DENSE')fail('RANKX ties must be Skip or Dense',A[4])
   const pool=ties==='DENSE'?distinct(list.map(fill)):list.map(fill),own=fill(value);return 1+pool.filter(x=>(up?1:-1)*cmp(x,own,n)<0).length}
  if(f==='CONCATENATEX'){const by=[];for(let i=3;i<A.length;){const expr=A[i++];let dir=1;const next=A[i];if(next?.k==='name'&&['ASC','DESC'].includes(upper(next.name))){dir=upper(next.name)==='ASC'?1:-1;i++}else if(expr.k==='lit'||expr.k==='call'&&['TRUE','FALSE'].includes(expr.name))fail('CONCATENATEX order must be ASC or DESC',expr);by.push({expr,dir})}
   const items=tab(a,c).map(r=>({text:str(scalar(val(b,row(c,r)),b)),keys:by.map(x=>scalar(val(x.expr,row(c,r)),x.expr))})),joint=d?str(V(d)):'';items.sort((x,y)=>{for(let i=0;i<by.length;i++){const order=cmp(x.keys[i],y.keys[i],n)*by[i].dir;if(order)return order}return 0});return items.length?items.map(x=>x.text).join(joint):null}
  if(f==='LOOKUPVALUE'){const target=col(a),home=cols.get(target.id).t,other=(A.length-1)%2===1,pairs=[];for(let i=1;i+1<A.length;i+=2)pairs.push([col(A[i]),scalar(V(A[i+1]),A[i+1])]);const fallback=other?V(A.at(-1)):null
   const cleared=remove(transition(c,n),[{k:'name',name:home.name,src:n.src,span:n.span}],n),found=visible(ensureAll(table(home.name,n)),cleared).filter(r=>{const wide=related(r,cleared);return pairs.every(([x,v])=>{if(!Object.hasOwn(wide,x.id))fail('LOOKUPVALUE search column must be in the result table or one related to it',n);return key(wide[x.id])===key(v)})}),values=distinct(found.map(r=>r[target.id]??null))
   if(values.length>1&&!other)fail('LOOKUPVALUE found more than one value',n);return values.length===1?values[0]:fallback}
  if(f==='UNION'){const tables=A.map(x=>tab(x,c)).filter(x=>x.length);if(!tables.length)return [];const shape=tables.map(rows=>ordered(rows[0]));if(shape.some(x=>x.length!==shape[0].length))fail('UNION tables need the same number of columns',n)
   const ids=shape[0].map((id,i)=>shape.every(x=>x[i]===id)?id:'@'+(cols.get(id)?.name||id.slice(1)));if(new Set(ids).size<ids.length)fail('UNION cannot name its columns apart',n);if(tables.reduce((s,x)=>s+x.length,0)>50000)fail('UNION budget exceeded',n)
   return tables.flatMap((rows,t)=>rows.map(r=>Object.fromEntries(ids.map((id,i)=>[id,r[shape[t][i]]]))))}
  if(f==='TREATAS'){const rows=tab(a,c),targets=A.slice(1).map(col);if(!rows.length)return [];const source=ordered(rows[0]);if(source.length!==targets.length)fail('TREATAS needs one column for each column of its table',n)
   const known=targets.map(x=>new Set(columnRows(x,{...c,filters:root.filters}).map(key)));return unique(rows.map(r=>Object.fromEntries(targets.map((x,i)=>[x.id,r[source[i]]]))).filter(r=>targets.every((x,i)=>known[i].has(key(r[x.id])))))}
  if(f==='SUMMARIZE'){const groups=A.slice(1).map(x=>x.k==='ref'&&x.table?col(x):fail('SUMMARIZE supports group columns only; add values with ADDCOLUMNS',x))
   return unique(tab(a,c).map(r=>{const wide=related(r,c);return Object.fromEntries(groups.map(x=>{if(!Object.hasOwn(wide,x.id))fail('SUMMARIZE column is not related to the table: '+x.name,n);return [x.id,wide[x.id]]}))}))}
  if(f==='CROSSJOIN')return A.map(x=>tab(x,c)).reduce((l,r)=>{if(l.length*r.length>50000)fail('CROSSJOIN budget exceeded',n);if(l.length&&r.length&&Object.keys(l[0]).some(k=>Object.hasOwn(r[0],k)))fail('CROSSJOIN overlapping lineage',n);return l.flatMap(a=>r.map(b=>({...a,...b})))})
  if(f==='COUNTROWS')return tab(a,c).length||null
  if(f==='FILTER')return tab(a,c).filter(r=>bool(val(b,row(c,r)),b))
  if(f==='DISTINCT'&&a.k!=='ref')return unique(tab(a,c))
  if(f==='VALUES'&&a.k==='name')return visible(ensureAll(table(a.name,a)),c,true)
  if(['VALUES','DISTINCT','HASONEVALUE','SELECTEDVALUE','ISFILTERED','ISCROSSFILTERED','HASONEFILTER','FILTERS'].includes(f)){
   const x=col(a),t=cols.get(x.id).t,values=distinct(columnRows(x,c,f!=='DISTINCT')),filter=c.filters.get(x.id)
   if(f==='HASONEVALUE')return values.length===1;if(f==='SELECTEDVALUE')return values.length===1?values[0]:b?V(b):null
   const home=byId(t.id);if(f==='ISFILTERED')return !!filter||tableFiltered(c,[home]);if(f==='ISCROSSFILTERED')return tableFiltered(c,[...expand(home,c)])||[...expand(t,c)].some(t=>t.cols.some(v=>c.filters.has(v.id)))
   if((f==='HASONEFILTER'||f==='FILTERS')&&tableFiltered(c,[home]))fail(f+' is not supported under a table filter',n)
   if(f==='HASONEFILTER'||f==='FILTERS'){const direct=distinct(columnRows(x,root)).filter(v=>!filter||filter.has(key(v)));return f==='HASONEFILTER'?!!filter&&direct.length===1:direct.map(v=>({[x.id]:v}))}
   return values.map(v=>({[x.id]:v}))
  }
  if(['MIN','MAX'].includes(f)&&b){const x=V(a),y=V(b);return x===null&&y===null?null:(f==='MIN'?Math.min:Math.max)(num(x,n),num(y,n))}
  if(/^(SUM|MIN|MAX|COUNT|COUNTA|AVERAGE|PRODUCT|MEDIAN)X?$|^(COUNTBLANK|DISTINCTCOUNT|DISTINCTCOUNTNOBLANK|VAR\.[PS]|STDEV\.[PS]|PERCENTILEX?\.(INC|EXC))$/.test(f)){
   let values,fn=f;if(f.endsWith('X')&&f!=='MAX'||f.startsWith('PERCENTILEX.')){fn=f.replace(/X(?=\.|$)/,'');values=tab(a,c).map(r=>val(b,row(c,r)))}else {const x=col(a),t=cols.get(x.id).t;ensure(x);const rows=visible(t,c);values=rows.map(r=>r[x.id]);if(enabled){const keys=c.active.filter(e=>e.a.t===t).map(e=>[label(e.a.id),distinct(rows.map(r=>r[e.a.id]))]);log(label(x.id),c,a,{...snapshot(rows),keys})}}
   const clean=values.filter(x=>x!==null)
   if(fn==='DISTINCTCOUNT')return distinct(values).length||null;if(fn==='DISTINCTCOUNTNOBLANK')return distinct(clean).length||null
   if(fn==='COUNTBLANK')return values.length?values.length-clean.length:null
   if(!clean.length)return null;if(fn==='COUNTA')return clean.length;if(fn==='COUNT'){if(clean.some(x=>typeof x==='boolean'))fail('COUNT boolean unsupported',n);return clean.length}
   if(fn==='MIN'||fn==='MAX')return clean.reduce((a,b)=>cmp(a,b,n)*(fn==='MIN'?1:-1)<0?a:b)
   if(clean.some(x=>typeof x!=='number'))fail('Numeric input required: '+f,n)
   if(fn==='MEDIAN'||fn.startsWith('PERCENTILE')){
    if(clean.length!==values.length&&(f==='MEDIANX'||f.startsWith('PERCENTILE')))fail(f+': blank interpolation not supported',n)
    const p=fn==='MEDIAN'?0.5:V(d||b),k=fn.endsWith('EXC')?p*(clean.length+1)-1:p*(clean.length-1)
    if(typeof p!=='number'||p<0||p>1||k<0||k>clean.length-1)fail('Invalid percentile: '+f,n)
    clean.sort((x,y)=>x-y);const i=Math.floor(k);return clean[i]+(k-i)*(clean[Math.ceil(k)]-clean[i])
   }
   if(/^(VAR|STDEV)\./.test(fn)){
    if(clean.length<2)fail(f+' requires two nonblank values',n)
    const mean=clean.reduce((a,b)=>a+b,0)/clean.length,variance=clean.reduce((sum,x)=>sum+(x-mean)**2,0)/(clean.length-Number(fn.endsWith('S')))
    return fn.startsWith('VAR')?variance:Math.sqrt(variance)
   }
   if(fn==='PRODUCT')return clean.reduce((a,b)=>a*b,1)
   const source=f.endsWith('X')?b:a,fixed=source?.k==='ref'&&source.table&&find(find(m.tables,source.table)?.cols||[],source.name)?.type==='decimal'
   const total=clean.reduce((a,b)=>a+(fixed?Math.round(b*1e4):b),0);if(fixed&&!Number.isSafeInteger(total))fail('Fixed decimal total is too large: '+f,n)
   return total/(fixed?1e4:1)/(fn==='AVERAGE'?clean.length:1)
  }
  if(f==='TOPN'){const count=V(a),dir=A[3]?.k==='name'?({ASC:1,DESC:-1})[upper(A[3].name)]:A[3]?[ -1,1 ][Number(V(A[3]))]:-1;if(!dir||!Number.isInteger(count))fail('Unsupported TOPN order/count',n);if(count<=0)return [];const list=tab(b,c).map(r=>({r,v:val(d,row(c,r))})).sort((x,y)=>dir*cmp(x.v,y.v,n));return list.filter((x,i)=>i<count||!cmp(x.v,list[count-1].v,n)).map(x=>x.r)}
  if(f==='GENERATESERIES'){if(!b)fail('GENERATESERIES requires end',n);const start=V(a),end=V(b),step=d?V(d):1;if(![start,end,step].every(Number.isSafeInteger)||step<=0||(end-start)/step>50000)fail('Unsupported series',n);return Array.from({length:Math.max(0,Math.floor((end-start)/step)+1)},(_,i)=>({'@Value':start+i*step}))}
  if(['ROW','ADDCOLUMNS','SELECTCOLUMNS','SUMMARIZECOLUMNS'].includes(f)){
   let i=0,rows=[{}],group=f==='SUMMARIZECOLUMNS';if(group){const by=new Map;while(A[i]?.k==='ref'){const x=col(A[i++]),t=cols.get(x.id).t;if(!by.has(t))by.set(t,[]);by.get(t).push(x)}
    for(const [t,xs] of by){const groups=unique(visible(t,c,true).map(r=>Object.fromEntries(xs.map(x=>[x.id,r[x.id]]))));if(rows.length*groups.length>50000)fail('Group budget exceeded',n);rows=rows.flatMap(r=>groups.map(g=>({...r,...g})))}
   }else if(f!=='ROW'){rows=tab(a,c);i++}
   if((A.length-i)%2)fail('Expected name/expression pairs',n)
   for(let j=i;j<A.length;j+=2)if(A[j].k!=='lit'||typeof A[j].value!=='string')fail('Expected string alias',A[j])
   return rows.flatMap(r=>{let next=f==='ROW'?c:row(c,r);if(group){next=c;for(const [id,v] of Object.entries(r))next=set(next,id,[v],true)}const out=group||f==='ADDCOLUMNS'?{...r}:{};let nonblank=false
    for(let j=i;j<A.length;j+=2){const name='@'+A[j].value;if(Object.hasOwn(out,name))fail('Duplicate alias',A[j]);out[name]=val(A[j+1],next);if(out[name]!==null)nonblank=true}return group&&i<A.length&&!nonblank?[]:[out]})
  }
  return simple(n,A.map(V))
 }
 const checked=new Set,visiting=new Set
 function preflight(n,parent,index){
  if(!n)return
  if(n.k==='ref'){
   const measure=find(m.measures,n.name)
   if(measure&&(!n.table||upper(n.table)===upper(measure.table))){
    if(visiting.has(measure.id))fail('Measure cycle: '+n.name,n)
    if(checked.has(measure.id))return
    visiting.add(measure.id);const ast=measure.ast||parse(measure.expr,false,'['+measure.name+']');definitions.set(measure.id,ast);preflight(ast);checked.add(measure.id);visiting.delete(measure.id)
   }else if(n.table)col(n)
  }
  if(n.k==='call'){
   if(['KEEPFILTERS','REMOVEFILTERS','USERELATIONSHIP'].includes(n.name)&&(!index||!['CALCULATE','CALCULATETABLE'].includes(parent?.name)))fail('Unsupported position: '+n.name,n)
   n.args.forEach((x,i)=>preflight(x,n,i))
  }
  for(const [,v] of n.defs||[])preflight(v);preflight(n.body);preflight(n.x);preflight(n.y)
 }
 for(const d of q.defs)preflight(d.ast)
 for(const s of q.sets||[]){preflight(s.ast);for(const o of s.order)preflight(o.x);for(const a of s.start)preflight(a)}
 if(job.measure)preflight({k:'ref',name:job.measure})
 if(job.inspect)for(const t of m.tables)if(t.n!=null)ensureAll(t)
 for(const id of [...job.rows||[],...job.columns||[],...(job.filters||[]).map(x=>x[0])]){const c=cols.get(id);if(c?.t.n!=null)ensure(find(c.t.cols,c.name))}
 for(const d of q.defs)if(['VAR','TABLE'].includes(d.kind)){if(root.vars.has(upper(d.name))||find(m.tables,d.name))fail('Name collision: '+d.name,d.ast);root.vars.set(upper(d.name),d.kind==='TABLE'?tab(d.ast,root):ev(d.ast,root))}
 if(job.inspect)return {tables:m.tables,failed:m.tables.flatMap(t=>t.cols.filter(x=>x.failed).map(x=>x.failed))}
 enabled=true
 const extra=()=>m.tables.flatMap(t=>t.cols.filter(c=>String(c.id).startsWith('query:')&&c.values).map(c=>({table:t.id,name:`${t.name}[${c.name}]`,values:c.values})))
 if(q.sets){const results=q.sets.map(({ast,order,start,scalar})=>{
  const first=trace.length,value=ev(ast,root);if(!scalar&&!Array.isArray(value))fail('EVALUATE requires a table',ast);let rows=Array.isArray(value)?value:[{'@Value':value}]
  if(order.length){const compare=(x,y)=>{for(let i=0;i<y.length;i++){const delta=cmp(x[i],y[i],order[i].x)*order[i].dir;if(delta)return delta}return 0},at=start.map(x=>val(x,root));rows=rows.map(r=>({r,k:order.map(o=>val(o.x,row(root,r)))})).sort((x,y)=>compare(x.k,y.k)).filter(x=>compare(x.k,at)>=0).map(x=>x.r)}
  for(const id in rows[0]||{})for(const x of cols.get(id)?.t.cols||[])if(x.failed)fail(x.failed,ast)
  return {rows:rows.map(format),first,end:trace.length}
 });return {results,trace,contexts,profile,extra:extra()}}
 let base=root;for(const [id,v] of job.filters||[])if(id)base=set(base,id,[v],true)
 function groups(ids,c=base){if(!ids.length)return [[]];const [id,...tail]=ids,x=cols.get(id);if(!x)fail('Select valid matrix fields');if(x.t.n==null)fail(x.t.name+': data not bound');const values=distinct(columnRows(find(x.t.cols,x.name),c)).sort((a,b)=>cmp(a,b));if(values.length>200)fail('Axis exceeds 200 members');return values.flatMap(v=>[...(tail.length?groups(tail,set(c,id,[v],true)).map(g=>[v,...g]):[]),[v]])}
 const rows=groups(job.rows),columns=groups(job.columns);if(job.rows.length)rows.push([]);if(job.columns.length)columns.push([]);if(rows.length*columns.length>1000)fail('Matrix exceeds 1000 cells')
 const ast={k:'ref',name:job.measure,src:'Matrix',span:[0,job.measure.length+2]}
 const cells=rows.map(r=>columns.map(g=>{let c=base;r.forEach((v,i)=>c=set(c,job.rows[i],[v],true));g.forEach((v,i)=>c=set(c,job.columns[i],[v],true));const first=trace.length,value=val(ast,c);return {first,end:trace.length,value,context:context(c)}}))
 return {rows,columns,cells,trace,contexts,profile,extra:extra()}
}
