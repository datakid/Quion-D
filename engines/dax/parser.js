import {fail,upper} from './model.js'
const specs=new Map
for(const [range,names] of Object.entries({
 '0':'TRUE FALSE BLANK PI',
 '1':'RELATEDTABLE HOUR MINUTE SECOND VALUE ISERROR EARLIEST PRODUCT MEDIAN VAR.P VAR.S STDEV.P STDEV.S ISEMPTY ISNONTEXT ISEVEN ISODD UNICODE UNICHAR FACT ACOS ASIN ATAN COSH SINH TANH SUM AVERAGE COUNT COUNTA COUNTBLANK DISTINCTCOUNT DISTINCTCOUNTNOBLANK COUNTROWS VALUES DISTINCT RELATED HASONEVALUE HASONEFILTER ISFILTERED ISCROSSFILTERED FILTERS KEEPFILTERS NOT ISBLANK ISNUMBER ISTEXT ISLOGICAL ABS INT SIGN SQRT EXP LN LOG10 SIN COS TAN DEGREES RADIANS LEN TRIM UPPER LOWER YEAR MONTH DAY',
 '1:2':'EARLIER WEEKDAY MIN MAX SELECTEDVALUE LEFT RIGHT LOG TRUNC',
 '2':'EOMONTH EDATE EXCEPT INTERSECT CALENDAR IFERROR MEDIANX PERCENTILE.INC PERCENTILE.EXC CONCATENATE CONTAINSSTRING CONTAINSSTRINGEXACT QUOTIENT SUMX MINX MAXX AVERAGEX COUNTX COUNTAX PRODUCTX FILTER USERELATIONSHIP AND OR EXACT POWER MOD ROUND ROUNDUP ROUNDDOWN REPT',
 '2:3':'FORMAT IF DIVIDE GENERATESERIES','3':'TIME DATEDIFF DATE MID PERCENTILEX.INC PERCENTILEX.EXC','4':'REPLACE','2:4':'FIND SEARCH','3:4':'SUBSTITUTE TOPN','2:5':'RANKX','1:999':'CALCULATE CALCULATETABLE ALL SUMMARIZECOLUMNS','0:999':'REMOVEFILTERS','2:999':'ALLEXCEPT CONCATENATEX UNION TREATAS SUMMARIZE ROW COALESCE SWITCH CROSSJOIN','3:999':'DATATABLE LOOKUPVALUE ADDCOLUMNS SELECTCOLUMNS'
}))for(const name of names.split(' '))specs.set(name,range.split(':').map(Number))
export const functions=[...specs.keys()].sort()
const prec={'||':1,'&&':2,'=':3,'==':3,'<>':3,'>':3,'<':3,'<=':3,'>=':3,'IN':3,'&':4,'+':5,'-':5,'*':6,'/':6,'^':7}
export function tokens(text,src){
 const rx=/\s+|(?:--|\/\/)[^\n]*|\/\*[\s\S]*?\*\/|"(?:[^"]|"")*"|'(?:[^']|'')*'|\[(?:[^\]]|\]\])*\]|(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|[\p{L}_][\p{L}\p{N}_.]*|&&|\|\||==|<>|<=|>=|./giu

 return Array.from(text.matchAll(rx)).filter(m=>! /^(\s|--|\/\/|\/\*)/.test(m[0])).map(m=>({raw:m[0],u:upper(m[0]),span:[m.index,m.index+m[0].length],src}))
}
export function parse(text,query=false,src='Query'){
 const ts=tokens(text,src)
 ts.push({raw:'',u:'',span:[text.length,text.length],src})
 let i=0;const peek=()=>ts[i],take=()=>{if(!peek().raw)fail('Unexpected end',peek());return ts[i++]},eat=s=>peek().u===s&&take(),need=s=>eat(s)||fail(`Expected ${s}, got ${peek().raw||'end'}`,peek()),node=(t,k,p)=>({k,...p,span:[t.span[0],ts[i-1].span[1]],src})
 function name(){const t=take();if(/^'.*'$/s.test(t.raw))return t.raw.slice(1,-1).replaceAll("''","'");if(!/^[\p{L}_]/u.test(t.raw))fail('Expected identifier: '+t.raw,t);return t.raw}
 function field(){const t=take();if(!/^\[.+\]$/s.test(t.raw))fail('Expected [field]',t);return t.raw.slice(1,-1).replaceAll(']]',']')}
 function list(fn){const a=[fn()];while(eat(','))a.push(fn());return a}
 function variable(){const n=name();need('=');return [n,expr()]}
 function expr(min=0){const t=peek();let n
  if(eat('(')){n=expr();need(')')}
  else if(eat('{')){const args=list(()=>expr());need('}');n=node(t,'call',{name:'{}',args})}
  else if(eat('NOT')){const x=expr(3);n=node(t,'call',{name:'NOT',args:[x]})}
  else if(eat('VAR')){const defs=[variable()];while(eat('VAR')){const token=peek(),v=variable();if(defs.some(([name])=>upper(name)===upper(v[0])))fail('Duplicate variable: '+v[0],token);defs.push(v)}need('RETURN');n=node(t,'let',{defs,body:expr()})}
  else if(eat('-')||eat('+'))n=node(t,'unary',{op:t.u,x:expr(7)})
  else if(/^".*"$/s.test(t.raw))n=node(t,'lit',{value:take().raw.slice(1,-1).replaceAll('""','"')})
  else if(/^[.\d]/.test(t.raw)&&Number.isFinite(+t.raw))n=node(t,'lit',{value:+take().raw})
  else {const table=t.raw.startsWith('[')?null:name()
   if(peek().raw.startsWith('['))n=node(t,'ref',{table,name:field()})
   else if(eat('(')){let at=0;const args=eat(')')?[]:list(()=>at++>=2&&t.u==='RANKX'&&(peek().u===','||peek().u===')')?node(t,'skip',{}):expr());if(args.length)need(')');n=node(t,'call',{name:t.u,args});const s=specs.get(t.u);if(!s||args.length<s[0]||args.length>(s[1]??s[0]))fail('Unsupported function or signature: '+t.raw,n)}
   else n=node(t,'name',{name:table})
  }
  while(prec[peek().u]>=min){const op=take().u;n=node(t,'op',{op,x:n,y:expr(prec[op]+1)})}return n
 }
 const defs=[],sets=[];let result
 if(query&&eat('DEFINE')){const seen=new Set;do{const t=take(),kind=t.u;if(!['MEASURE','TABLE','VAR','COLUMN'].includes(kind))fail('Unsupported definition '+t.raw,t);const table=['MEASURE','COLUMN'].includes(kind)?name():null,n=table?field():name(),id=kind+upper(n)+(kind==='COLUMN'?upper(table):'');if(seen.has(id))fail('Duplicate definition '+n,t);seen.add(id);need('=');defs.push({kind,table,name:n,ast:expr()})}while(peek().u!=='EVALUATE')}
 if(query&&peek().u==='EVALUATE'){
  while(eat('EVALUATE')){const ast=expr();let order=[],start=[];if(eat('ORDER')){need('BY');order=list(()=>{const x=expr(),dir=eat('DESC')?-1:1;if(dir===1)eat('ASC');return {x,dir}});if(eat('START')){need('AT');start=list(()=>expr());if(start.length>order.length)fail('Too many START AT keys',ast)}}sets.push({ast,order,start})}result={defs,sets}
 }else {const ast=expr();result=query?{defs,sets:[{ast,scalar:true,order:[],start:[]}]}:ast}
 if(peek().raw)fail('Unexpected or unsupported '+peek().raw,peek());return result
}
