import {tokens} from './parser.js'
import {upper} from './model.js'
export function references(model){
 const measures=new Map(model.measures.map(x=>[upper(x.name),x]))
 const fields=new Set(model.tables.flatMap(t=>t.cols.map(c=>upper(t.name)+'\0'+upper(c.name))))
 const graph=new Map
 for(const x of model.measures){
  const words=tokens(x.expr,x.name),uses=new Set,unknown=new Set
  for(const [i,t] of words.entries()){
   if(!t.raw.startsWith('['))continue
   const name=t.raw.slice(1,-1).replaceAll(']]',']'),prev=words[i-1]
   const table=prev&&!['RETURN','VAR'].includes(prev.u)&&/^['\p{L}_]/u.test(prev.raw)?prev.u.replace(/^'|'$/g,'').replaceAll("''","'"):null
   const y=measures.get(upper(name))
   if(table&&fields.has(table+'\0'+upper(name)))continue
   if(y&&(!table||upper(y.table)===table))uses.add(y.id)
   else unknown.add((table||'')+t.raw)
  }
  graph.set(x.id,{uses:[...uses],unknown:[...unknown],division:words.some(t=>t.raw==='/'),usedBy:[]})
 }
 const remaining=new Map,ready=[]
 for(const [id,node] of graph){
  remaining.set(id,node.uses.length)
  if(!node.uses.length)ready.push(id)
  for(const dep of node.uses)graph.get(dep).usedBy.push(id)
 }
 for(const id of ready)for(const next of graph.get(id).usedBy){
  remaining.set(next,remaining.get(next)-1)
  if(!remaining.get(next))ready.push(next)
 }
 for(const [id,node] of graph)node.cycle=remaining.get(id)>0
 return Object.fromEntries(graph)
}
