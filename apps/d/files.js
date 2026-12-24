import {traverse} from '../../vendor/packages/kit-io/container.js'
import {readSource,download} from '../../vendor/packages/kit-io/index.js'
import {Runtime} from '../../vendor/packages/kit-runtime/index.js'
export const workbook=new Runtime(new URL('../../vendor/packages/kit-io/workbook.js',import.meta.url))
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
const property=/^\s*(dataType|formatString|isHidden|isActive|fromColumn|toColumn|crossFilteringBehavior|toCardinality|fromCardinality)\s*(?::\s*(.*))?$/
const nested=/^\s*(partition|hierarchy|annotation|extendedProperty|formatStringDefinition|detailRowsDefinition|kpi|variation|role|perspective|expression)\b/i
const depth=x=>x.match(/^[ \t]*/)[0].length
const dedent=lines=>{const cut=Math.min(...lines.filter(x=>x.trim()).map(depth));return lines.map(x=>x.slice(cut)).join('\n').trimEnd()}
function tmdl(files){const tables=[],relationships=[]
 for(const {text} of files){let t,obj,kind
  const lines=text.split(/\r?\n/),indents=lines.filter(x=>x.trim()).map(depth).filter(Boolean),unit=indents.length?Math.min(...indents):1
  let i=0;const deeper=limit=>{const body=[];while(i+1<lines.length&&(!lines[i+1].trim()||depth(lines[i+1])>limit))body.push(lines[++i]);return body}
  for(;i<lines.length;i++){
   const line=lines[i],match=line.match(declaration)
   if(match){kind=match[1].toLowerCase();obj={name:clean(match[2])};if(kind==='table'){t={...obj,columns:[],measures:[]};tables.push(t)}else if(kind==='relationship')relationships.push(obj);else {if(!t)throw Error('Expected TMDL table before '+obj.name);t[kind+'s'].push(obj)}
    if(match[3]!=null){let first=match[3].trim(),body
     if(first.startsWith('```')){first='';body=[];while(++i<lines.length&&lines[i].trim()!=='```')body.push(lines[i])}else body=deeper(depth(line)+unit)
     obj.expression=[first,body.some(x=>x.trim())?dedent(body).replace(/^\n+/,''):''].filter(Boolean).join('\n')}
    continue}
   const block=line.match(nested)
   if(block){deeper(depth(line));if(/^(partition|hierarchy|role|perspective|expression)$/i.test(block[1]))obj=null;continue}
   const prop=obj&&line.match(property)
   if(!prop)continue
   const [,k,v]=prop;if(['fromColumn','toColumn'].includes(k)){const dot=v.lastIndexOf('.');obj[k.replace('Column','Table')]=clean(v.slice(0,dot));obj[k]=clean(v.slice(dot+1))}else obj[k]=v==='false'?false:v??true
  }
 }return {model:{tables,relationships}}
}
function normalize(doc,originals){const raw=doc.model||doc;if(!raw.tables?.length)throw Error('No supported model tables');const m={...empty(),name:doc.name||originals[0].name,originals,culture:raw.culture,compatibility:doc.compatibilityLevel}
 const expr=x=>Array.isArray(x.expression)?x.expression.join('\n'):x.expression
 for(const t of raw.tables){const cols=(t.columns||[]).filter(x=>x.type!=='rowNumber').map(x=>({name:x.name,id:id(),type:({int64:'integer',double:'number',decimal:'number',boolean:'boolean',string:'text',dateTime:'date'})[x.dataType]||x.dataType||'text',hidden:x.isHidden,format:x.formatString,expr:expr(x)}));m.tables.push({id:id(),name:t.name,hidden:t.isHidden,n:null,cols});for(const x of t.measures||[])m.measures.push({id:id(),name:x.name,expr:expr(x)||'',table:t.name,hidden:x.isHidden,format:x.formatString})}
 const field=(t,c)=>m.tables.find(x=>x.name===t)?.cols.find(x=>x.name===c)?.id
 for(const r of raw.relationships||[])m.rels.push({id:id(),from:field(r.fromTable,r.fromColumn),to:field(r.toTable,r.toColumn),active:r.isActive!==false,blocked:!!(r.crossFilteringBehavior&&r.crossFilteringBehavior!=='oneDirection'||r.toCardinality&&r.toCardinality!=='one'||r.fromCardinality&&r.fromCardinality!=='many')})
 return {model:m}
}
export async function load(files,model){const f=files[0],ext=f.name.split('.').pop().toLowerCase();if(files.reduce((n,x)=>n+x.size,0)>8388608)throw Error('8 MiB import limit')
 if(ext==='xlsx'){await traverse(f);const {sheets}=await workbook.request('d',1,{file:f},{operation:'workbook',engine:'d',budget:{ms:15000}});return {model,sheets:sheets.map(s=>({...s,id:id()}))}}
 if(ext==='csv'||ext==='tsv'){const sheets=[];for(const file of files)sheets.push({name:file.name.replace(/\.[^.]+$/,''),id:id(),table:(await readSource(file)).data});return {model,sheets}}
 if(ext==='pbit'){const entries=await traverse(f),bytes=entries.get('DataModelSchema');if(!bytes)throw Error('Unsupported PBIT: missing DataModelSchema');const text=new TextDecoder(bytes[0]===255||bytes[1]===0?'utf-16le':'utf-8').decode(bytes).replace(/\0+$/,'');return normalize(JSON.parse(text),[{name:f.name+'/DataModelSchema',text}])}
 const originals=await Promise.all(files.map(async file=>({name:file.webkitRelativePath||file.name,text:await file.text()})))
 if(ext==='dax')return {query:originals[0].text}
 if(ext==='qd'){const p=JSON.parse(originals[0].text);if(p.version!=='quion-d:1')throw Error('Not a Quion D snapshot');return {model:p.model,query:p.query}}
 return normalize(ext==='tmdl'?tmdl(originals):JSON.parse(originals[0].text),originals)
}
export const loss='Measure expressions only. Omits data, columns, relationships, formats, stable IDs, roles, partitions and unsupported metadata. Review snippets, not a model round trip.'
export function save(m,query,type){const q=s=>"'"+s.replaceAll("'","''")+"'",ref=x=>q(x.table)+'['+x.name.replaceAll(']',']]')+']';let text
 if(type==='qd')text=JSON.stringify({version:'quion-d:1',model:m,query})
 if(type==='query')text=query
 if(type==='dax')text='// '+loss+'\nDEFINE\n'+m.measures.map(x=>'MEASURE '+ref(x)+' = '+x.expr).join('\n')+'\nEVALUATE ROW("Measures", '+m.measures.length+')'
 if(type==='md')text='# Measure review\n\n'+loss+'\n'+m.measures.map(x=>'\n## '+ref(x)+'\n\n```dax\n'+x.expr+'\n```\n').join('')
 if(type==='tmdl')text='// '+loss+'\n'+m.tables.map(t=>'table '+q(t.name)+'\n'+m.measures.filter(x=>x.table===t.name).map(x=>'\tmeasure '+q(x.name)+' = ```\n\t\t'+x.expr.replaceAll('\n','\n\t\t')+'\n\t\t```').join('\n')).join('\n\n')
 download('Quion-D.'+(type==='query'?'dax':type),text)
}
