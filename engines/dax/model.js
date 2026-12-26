export const upper=x=>String(x).toUpperCase(), key=x=>typeof x==='string'?upper(x):x
export function fail(message,n){throw Object.assign(Error(message),{span:n?.span,source:n?.src})}
export const find=(list,name)=>list.find(x=>upper(x.name)===upper(name))
export const moment=x=>{const found=String(x).match(/^(\d{4}-\d\d-\d\d)(?:[T ]([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.0+)?)?Z?)?$/);if(!found)return null
 const [,day,hour='00',minute='00',second='00']=found,at=Date.parse(day);if(!Number.isFinite(at)||new Date(at).toISOString().slice(0,10)!==day)return null
 return hour+minute+second==='000000'?day:`${day}T${hour}:${minute}:${second}`
}
export const temporal=type=>type==='date'||type==='datetime'
function regional(x,parse){if(parse==='comma'){if(typeof x==='number')return x;const text=String(x).trim();return /^[+-]?(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/.test(text)?text.replaceAll('.','').replace(',','.'):null}
 if(moment(x))return x;const found=String(x).trim().match(/^(\d{1,2})([\/.-])(\d{1,2})\2(\d{4})(?: (\d{1,2}):(\d\d)(?::(\d\d))?)?$/);if(!found)return null
 const [,first,,second,year,hour,minute,seconds='00']=found,[day,month]=parse==='dmy'?[first,second]:[second,first],pad=v=>v.padStart(2,'0')
 return moment(`${year}-${pad(month)}-${pad(day)}`+(hour?` ${pad(hour)}:${minute}:${seconds}`:''))
}
export const infer=a=>{
 const v=a.filter(x=>x!=null&&x!=='');if(!v.length)return 'text'
 if(v.every(x=>/^(true|false)$/i.test(x)))return 'boolean'
 if(v.every(moment))return v.every(x=>moment(x).length===10)?'date':'datetime'
 if(v.every(x=>/^-?(0|[1-9]\d*)(\.\d+)?$/.test(x)))return v.some(x=>!String(x).includes('.')&&!Number.isSafeInteger(+x))?'text':v.every(x=>Number.isSafeInteger(+x))?'integer':'number'
 return 'text'
}
export function cast(x,type,parse){
 if(x==null||x==='')return null
 if(parse&&(parse==='comma'?['integer','number','decimal'].includes(type):temporal(type))){const value=regional(x,parse);if(value===null)fail(`Cannot bind ${x} as ${type}, ${parse==='comma'?'comma decimal':parse.toUpperCase()}`);x=value}
 if(type==='text')return String(x)
 if(type==='boolean'&&/^(true|false)$/i.test(x))return upper(x)==='TRUE'
 if(temporal(type)){const value=moment(x);if(value&&(type==='datetime'||value.length===10))return value}
 if(type==='decimal'){const v=cast(x,'number'),fixed=+v.toFixed(4);if(Math.abs(fixed-v)>Math.abs(v)*1e-15||Math.abs(fixed)>9e11)fail(`Cannot bind ${x} as fixed decimal: four places, up to 900 billion`);return fixed}
 if(['integer','number'].includes(type)&&/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(x)&&Number.isFinite(+x)&&(!Number.isInteger(+x)||Number.isSafeInteger(+x))&&(type==='number'||Number.isInteger(+x)))return +x
 fail(`Cannot bind ${x} as ${type}`)
}
export function bind(name,data,id,old){
 const {columns,rows}=data
 const cols=columns.map((name,i)=>{
  const raw=rows.map(r=>r[i]??null),prior=find(old?.cols||[],name),[picked,parsing]=(data.types?.[i]||'').split('|'),type=picked||prior?.type||infer(raw),parse=picked?parsing:prior?.parse
  if(prior?.expr)fail('Calculated field collision: '+name)
  return {...prior,id:prior?.id||(old?id+'new:'+encodeURIComponent(name):id+'c'+i),name,type,parse,raw,values:raw.map(x=>cast(x,type,parse))}
 })
 for(const c of old?.cols||[])if(c.expr)cols.push(c);else if(!find(cols,c.name))fail('Missing binding: '+c.name)
 return {...old,name,id,cols,n:rows.length}
}
export function schema(m){
 const cols=new Map,issues=[],ids=new Set, warn=(message,warning=false,table,at)=>issues.push({message,warning,...at&&{table,at}})
 for(const x of m.inventory?.skipped||[])if(x.kind==='calculationGroup')warn(`Calculation group at ${x.where} is not applied to results`,true)
 function check(a){const names=new Set;for(const x of a){if(!x.id||ids.has(x.id)||!x.name||names.has(upper(x.name)))fail('Duplicate or missing identity: '+x.name);ids.add(x.id);names.add(upper(x.name))}}
 check(m.tables);check(m.measures)
 for(const t of m.tables){check(t.cols);if(t.n!=null&&(!Number.isInteger(t.n)||t.n<0||t.n>50000))fail('Invalid row count: '+t.name);if(t.n==null)warn(t.expr?`${t.name}: calculated table waits for its source data${t.pending?' · '+t.pending:''}`:t.name+': data not bound',true);for(const c of t.cols){cols.set(c.id,{...c,t});if(t.n!=null&&!c.expr&&c.values?.length!==t.n)fail('Invalid vector '+c.name)}}
 const edges=[],blocked=[]
 for(const r of m.rels){if(!r.id||ids.has(r.id))warn('Duplicate or missing relationship identity: '+r.id);ids.add(r.id);const a=cols.get(r.from),b=cols.get(r.to);if(!a||!b||typeof r.active!=='boolean'){warn('Unresolved relationship '+r.id);continue}
  if(a.t.n==null||b.t.n==null)continue
  if(r.blocked||r.direction&&r.direction!=='oneDirection'||r.cardinality&&r.cardinality!=='manyToOne'){if(r.active){const unique=c=>{const held=new Map;return c.values?.every((x,i)=>x==null||!held.has(key(x))&&held.set(key(x),i))?held:null},left=r.oneToOne&&unique(a),right=r.oneToOne&&unique(b);blocked.push({a,b,lookup:left&&right?{a:left,b:right}:null});warn(`Unsupported relationship ${a.t.name}[${a.name}] ↔ ${b.t.name}[${b.name}]: queries that need it are refused`,true)}continue}
  const join=r.datePartOnly?v=>v==null?v:key(String(v).slice(0,10)):key
  if(a.type!==b.type&&!(temporal(a.type)&&temporal(b.type))||a.expr||b.expr)warn('Incompatible or calculated keys: '+a.name+' → '+b.name)
  const map=new Map,missing=[]
  const bad=new Set;b.values?.forEach((x,i)=>{const k=join(x);if(x==null)bad.add(i);else if(map.has(k))bad.add(map.get(k)).add(i);map.set(k,i)})
  if(bad.size){const at=[...bad].sort((x,y)=>x-y);warn(`${b.t.name}[${b.name}] blank or duplicate · rows ${at.slice(0,20).map(i=>i+1)}`,false,b.t.id,at)}
  if(b.values)a.values?.forEach((x,i)=>{if(!map.has(join(x)))missing.push(i)})
  if(missing.length)warn(`${a.t.name}[${a.name}] · ${missing.length} unmatched, retained · rows ${missing.slice(0,20).map(i=>i+1)}`,true,a.t.id,missing)
  edges.push({...r,a,b,map,missing,join})
 }
 function paths(active){for(const t of m.tables){const seen=new Set;function walk(t){if(seen.has(t))fail('Cycle or ambiguous path: '+t.name);seen.add(t);for(const e of active)if(e.a.t===t)walk(e.b.t)}walk(t)}}
 try{paths(edges.filter(e=>e.active))}catch(e){warn(e.message)}
 if(m.date){const c=cols.get(m.date),v=c?.values?.slice().sort();if(!temporal(c?.type)||!v?.length||v.some((x,i)=>x?.length!==10||i&&Date.parse(x)-Date.parse(v[i-1])!==86400000))warn('Date key must be unique, continuous, nonblank dates')}
 return {cols,edges,blocked,issues,paths}
}
