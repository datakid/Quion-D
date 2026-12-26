import {traverse} from '../../vendor/packages/kit-io/container.js'
import {readSource,download} from '../../vendor/packages/kit-io/index.js'
import {Runtime} from '../../vendor/packages/kit-runtime/index.js'
export const workbook=new Runtime(new URL('./xlsx-worker.js',import.meta.url))
export const id=()=>crypto.randomUUID(),empty=()=>({name:'Untitled',tables:[],rels:[],measures:[]})
export const starterQuery=`EVALUATE
    SUMMARIZECOLUMNS(
        Customer[Region],
        "Sales", [Net Sales],
        "Margin", [Margin %]
    )
ORDER BY [Sales] DESC

EVALUATE ROW("Total", [Net Sales])`
export function sample(){
 const model={...empty(),name:'Retail Sales',date:'dc0',measures:[['Net Sales','VAR Gross = SUM(Sales[Revenue])\nVAR Discounts = SUM(Sales[Discount])\nRETURN\n    Gross - Discounts'],['Gross Sales','SUM(Sales[Revenue])'],['Total Cost','SUM(Sales[Cost])'],['Profit','[Net Sales] - [Total Cost]'],['Margin %','DIVIDE([Profit], [Net Sales])'],['Units Sold','SUM(Sales[Quantity])'],['Shipped Sales',`CALCULATE(\n    [Net Sales],\n    USERELATIONSHIP(Sales[Ship Date], 'Date'[Date])\n)`]].map(([name,expr],i)=>({name,expr,id:'m'+i,table:'Sales'})),rels:[['sc1','cc0'],['sc2','pc0'],['sc3','dc0'],['sc4','dc0']].map(([from,to],i)=>({id:'r'+i,from,to,active:i!==3}))}
 const range=n=>Array.from({length:n},(_,i)=>i),dates=range(365).map(i=>new Date(Date.UTC(2025,0,i+1)).toISOString().slice(0,10)),regions=['Central','East','North','South','West'],products=['Desk','Lamp','Shelf','Chair','Stool','Table'],sheet=(id,name,columns,rows)=>({id,name,table:{columns,rows}})
 const sales=range(240).map(i=>{const j=i%5,q=Math.floor(i/60),day=q*91+5+i%55,p=(i*7+q+j)%6,qty=6+(i*17%29),price=[420,85,210,325,150,560][p];return [1001+i,j+1,i===99?99:p+1,dates[day],dates[day+5+i%14],qty,price,qty*price,qty*(i%9)*3,Math.round(qty*price*(0.4+i%5/20))]})
 return {model,sheets:[sheet('s','Sales',['Order ID','Customer ID','Product ID','Order Date','Ship Date','Quantity','Unit Price','Revenue','Discount','Cost'],sales),sheet('c','Customer',['Customer ID','Region','Segment'],regions.map((r,i)=>[i+1,r,i%2?'Business':'Consumer'])),sheet('p','Product',['Product ID','Product','Category'],products.map((r,i)=>[i+1,r,i%2?'Home':'Office'])),sheet('d','Date',['Date','Quarter','Year'],dates.map(x=>[x,'Q'+Math.ceil(+x.slice(5,7)/3),2025]))]}
}
const clean=s=>s.trim().replace(/^'(.*)'$/,'$1').replaceAll("''","'")
const declaration=/^\s*(table|column|measure|relationship)\s+('(?:[^']|'')*'|[^=]+?)(?:\s*=\s*(.*))?\s*$/i
const property=/^\s*(sourceColumn|joinOnDateBehavior|dataType|formatString|isHidden|isActive|fromColumn|toColumn|crossFilteringBehavior|toCardinality|fromCardinality)\s*(?::\s*(.*))?$/
const nested=/^\s*(partition|hierarchy|annotation|extendedProperty|formatStringDefinition|detailRowsDefinition|kpi|variation|role|perspective|expression|calculationGroup|cultureInfo|linguisticMetadata|queryGroup|dataSource)\b\s*(.*)$/i
const named=s=>clean(s.replace(/\s*=.*$/,''))
const tally=(counts,name)=>counts[name]=(counts[name]||0)+1
const hierarchy=(name,body)=>{const levels=[];for(const line of body){const column=line.match(/^\s*column:\s*(.+)$/);if(column)levels.push(clean(column[1]))}return {name,levels}}
const depth=x=>x.match(/^[ \t]*/)[0].length
const dedent=lines=>{const cut=Math.min(...lines.filter(x=>x.trim()).map(depth));return lines.map(x=>x.slice(cut)).join('\n').trimEnd()}
export function tmdl(files){const tables=[],relationships=[],inventory={variant:'TMDL',skipped:[],properties:{}};let culture,compatibility
 for(const {name:file,text} of files){let t,obj,kind
  const lines=text.split(/\r?\n/),indents=lines.filter(x=>x.trim()).map(depth).filter(Boolean),unit=indents.length?Math.min(...indents):1
  let i=0;const deeper=limit=>{const body=[];while(i+1<lines.length&&(!lines[i+1].trim()||depth(lines[i+1])>limit))body.push(lines[++i]);return body}
  for(;i<lines.length;i++){
   const line=lines[i],match=line.match(declaration)
   if(match){kind=match[1].toLowerCase();obj={name:clean(match[2]),source:file+':'+(i+1)};if(kind==='table'){t=Object.assign(obj,{columns:[],measures:[]});tables.push(t)}else if(kind==='relationship')relationships.push(obj);else {if(!t)throw Error('Expected TMDL table before '+obj.name);t[kind+'s'].push(obj)}
    if(match[3]!=null){let first=match[3].trim(),body
     if(first.startsWith('```')){first='';body=[];while(++i<lines.length&&lines[i].trim()!=='```')body.push(lines[i])}else body=deeper(depth(line)+unit)
     obj.expression=[first,body.some(x=>x.trim())?dedent(body).replace(/^\n+/,''):''].filter(Boolean).join('\n')}
    continue}
   const meta=line.match(/^\s*(culture|compatibilityLevel):\s*(\S+)/)
   if(meta){if(meta[1]==='culture')culture=meta[2];else compatibility=+meta[2];continue}
   const block=line.match(nested),partition=block&&t&&block[1].toLowerCase()==='partition'&&block[2].match(/=\s*calculated\s*$/i)
   if(partition){const inner=deeper(depth(line)),at=inner.findIndex(x=>/^\s*source\s*=/.test(x));if(at>=0){const head=inner[at].replace(/^\s*source\s*=\s*/,''),rest=[];for(let k=at+1;k<inner.length&&(!inner[k].trim()||depth(inner[k])>depth(inner[at]));k++)rest.push(inner[k]);const fenced=head.startsWith('```'),body=rest.filter(x=>x.trim()!=='```');(t.partitions||=[]).push({source:{type:'calculated',expression:[fenced?'':head,body.some(x=>x.trim())?dedent(body).replace(/^\n+/,''):''].filter(Boolean).join('\n')}})}obj=null;continue}
   if(block){const at=i,body=deeper(depth(line)),name=named(block[2]);if(block[1]==='hierarchy'&&t)(t.hierarchies||=[]).push(hierarchy(name,body));else inventory.skipped.push({kind:block[1],name,where:file+':'+(at+1)});if(/^(partition|hierarchy|role|perspective|expression)$/i.test(block[1]))obj=null;continue}
   const prop=obj&&line.match(property)
   if(!prop){const unread=obj&&line.match(/^\s*([A-Za-z]\w*)\s*(?::|$)/);if(unread)tally(inventory.properties,unread[1]);continue}
   const [,k,v]=prop;if(['fromColumn','toColumn'].includes(k)){const path=v.trim().match(/^('(?:[^']|'')*'|[^.']+)\.(.+)$/);if(path){obj[k.replace('Column','Table')]=clean(path[1]);obj[k]=clean(path[2])}}else obj[k]=v==='false'?false:v??true
  }
 }return {model:{tables,relationships,culture},compatibilityLevel:compatibility,inventory}
}
const known={table:['name','columns','measures','isHidden','hierarchies','partitions','calculationGroup'],column:['name','dataType','type','isHidden','formatString','expression'],measure:['name','expression','isHidden','formatString','kpi','detailRowsDefinition','formatStringDefinition'],relationship:['name','fromTable','fromColumn','toTable','toColumn','isActive','joinOnDateBehavior','crossFilteringBehavior','toCardinality','fromCardinality'],model:['tables','relationships','culture','roles','perspectives','expressions','dataSources','cultures','queryGroups']}
function survey(raw,variant){const skipped=[],properties={}
 const unread=(kind,object)=>{for(const k of Object.keys(object))if(!known[kind].includes(k))tally(properties,k)}
 const skip=(kind,items,where)=>[items||[]].flat().forEach((x,i)=>skipped.push({kind,name:x.name||kind,where:`${where}/${kind}[${i}]`}))
 unread('model',raw);for(const [key,kind] of [['roles','role'],['perspectives','perspective'],['expressions','expression'],['dataSources','dataSource'],['cultures','cultureInfo'],['queryGroups','queryGroup']])skip(kind,raw[key],'model')
 for(const t of raw.tables){const at='model/tables/'+t.name;unread('table',t);skip('partition',(t.partitions||[]).filter(x=>x.source?.type!=='calculated'),at);skip('calculationGroup',t.calculationGroup,at);for(const c of t.columns||[])unread('column',c);for(const x of t.measures||[]){unread('measure',x);for(const k of ['kpi','detailRowsDefinition','formatStringDefinition'])skip(k,x[k],at+'/measures/'+x.name)}}
 for(const r of raw.relationships||[])unread('relationship',r)
 return {variant,skipped,properties}
}
const calculated=t=>{const source=(t.partitions||[]).find(x=>x.source?.type==='calculated')?.source;return source?{expr:Array.isArray(source.expression)?source.expression.join('\n'):source.expression}:{}}
function normalize(doc,originals,variant='BIM'){const raw=doc.model||doc;if(!raw.tables?.length)throw Error('No supported model tables');const m={...empty(),name:doc.name&&!/^[0-9a-f-]{36}$/i.test(doc.name)?doc.name:originals[0].name.split('/')[0].replace(/\.[^.]+$/,''),originals,culture:raw.culture,compatibility:doc.compatibilityLevel,inventory:doc.inventory||survey(raw,variant)}
 const expr=x=>Array.isArray(x.expression)?x.expression.join('\n'):x.expression
 for(const t of raw.tables){const cols=(t.columns||[]).filter(x=>x.type!=='rowNumber').map(x=>({name:x.name,id:id(),type:({int64:'integer',double:'number',decimal:'decimal',boolean:'boolean',string:'text',dateTime:'datetime'})[x.dataType]||x.dataType||(x.expression!=null||calculated(t).expr?undefined:'text'),hidden:x.isHidden,format:x.formatString,expr:expr(x),from:x.sourceColumn,source:x.source||`model/tables/${t.name}/columns/${x.name}`}));m.tables.push({id:id(),name:t.name,hidden:t.isHidden,n:null,cols,...calculated(t),hierarchies:(t.hierarchies||[]).map(h=>({name:h.name,levels:(h.levels||[]).slice().sort((a,b)=>(a.ordinal??0)-(b.ordinal??0)).map(l=>l.column||l)}))});for(const x of t.measures||[])m.measures.push({id:id(),name:x.name,expr:expr(x)||'',table:t.name,hidden:x.isHidden,format:x.formatString,source:x.source||`model/tables/${t.name}/measures/${x.name}`})}
 const field=(t,c)=>m.tables.find(x=>x.name===t)?.cols.find(x=>x.name===c)?.id
 for(const r of raw.relationships||[])m.rels.push({id:id(),from:field(r.fromTable,r.fromColumn),to:field(r.toTable,r.toColumn),active:r.isActive!==false,oneToOne:r.fromCardinality==='one'&&r.toCardinality!=='many',datePartOnly:r.joinOnDateBehavior==='datePartOnly',blocked:!!(r.crossFilteringBehavior&&r.crossFilteringBehavior!=='oneDirection'||r.toCardinality&&r.toCardinality!=='one'||r.fromCardinality&&r.fromCardinality!=='many')})
 return {model:m}
}
export async function load(files,model){const f=files[0],ext=f.name.split('.').pop().toLowerCase();if(files.reduce((n,x)=>n+x.size,0)>8388608)throw Error('8 MiB import limit')
 if(ext==='xlsx'){await traverse(f);const {sheets}=await workbook.request('d',1,{file:f},{operation:'workbook',engine:'d',budget:{ms:15000}});return {model,sheets:sheets.map(s=>({...s,id:id()}))}}
 if(ext==='csv'||ext==='tsv'){const sheets=[];for(const file of files)sheets.push({name:file.name.replace(/\.[^.]+$/,''),id:id(),table:(await readSource(file)).data});return {model,sheets}}
 if(ext==='pbit'){const entries=await traverse(f),bytes=entries.get('DataModelSchema');if(!bytes)throw Error('Unsupported PBIT: missing DataModelSchema');const text=new TextDecoder(bytes[0]===255||bytes[1]===0?'utf-16le':'utf-8').decode(bytes).replace(/\0+$/,'');return normalize(JSON.parse(text),[{name:f.name+'/DataModelSchema',text}],'PBIT')}
 const originals=await Promise.all(files.map(async file=>({name:file.webkitRelativePath||file.name,text:await file.text()})))
 if(ext==='dax')return {query:originals[0].text}
 if(ext==='qd'){const p=JSON.parse(originals[0].text);if(p.version!=='quion-d:1')throw Error('Not a Quion D snapshot');return {model:p.model,query:p.query}}
 return normalize(ext==='tmdl'?tmdl(originals):JSON.parse(originals[0].text),originals)
}
export const loss='Measure expressions only. Omits data, columns, relationships, formats, stable IDs, roles, partitions and unsupported metadata. Review snippets, not a model round trip.'
const layout=x=>{const lines=x.split(/\r?\n/);return lines.some(v=>v.trim())?dedent(lines).replace(/^\n+/,''):''}
export function render(m,query,type){const q=s=>"'"+s.replaceAll("'","''")+"'",ref=x=>q(x.table)+'['+x.name.replaceAll(']',']]')+']';let text
 if(type==='qd')text=JSON.stringify({version:'quion-d:1',model:m,query})
 if(type==='query')text=query
 if(type==='dax')text='// '+loss+'\nDEFINE\n'+m.measures.map(x=>'MEASURE '+ref(x)+' = '+x.expr).join('\n')+'\nEVALUATE ROW("Measures", '+m.measures.length+')'
 if(type==='md')text='# Measure review\n\n'+loss+'\n'+m.measures.map(x=>'\n## '+ref(x)+'\n\n```dax\n'+x.expr+'\n```\n').join('')
 if(type==='tmdl')text=m.tables.map(t=>'table '+q(t.name)+'\n'+m.measures.filter(x=>x.table===t.name).map(x=>'\tmeasure '+q(x.name)+' = ```\n\t\t'+x.expr.replaceAll('\n','\n\t\t')+'\n\t\t```').join('\n')).join('\n\n')
 if(type==='tmdl'){const back=new Set(tmdl([{name:'export.tmdl',text}]).model.tables.flatMap(t=>t.measures.map(x=>JSON.stringify([t.name,x.name,layout(x.expression||'')])))),lost=m.measures.filter(x=>!back.has(JSON.stringify([x.table,x.name,layout(x.expr)])));if(lost.length)throw Error('TMDL export refused, would not reparse: '+lost.map(x=>x.name).join(', '))}
 return text
}
export function save(m,query,type){download('Quion-D.'+(type==='query'?'dax':type),render(m,query,type))}
