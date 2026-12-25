const head=values=>values?.slice(0,12)
export function changes(before,after){
 const out=[],old=new Map(before.filters),next=new Map(after.filters)
 for(const target of new Set([...old.keys(),...next.keys()])){
  const from=old.get(target),to=next.get(target),a=new Set(from),b=new Set(to)
  const inside=from&&to&&to.every(v=>a.has(v)),covers=from&&to&&from.every(v=>b.has(v))
  if(inside&&covers)continue
  out.push({target,kind:!from?'added':!to?'removed':inside?'narrowed':covers?'widened':'replaced',from:head(from),to:head(to),fromCount:from?.length,toCount:to?.length})
 }
 if(before.rows.length&&!after.rows.length)out.push({target:'Row context',kind:'consumed',fromCount:before.rows.length})
 for(const target of before.paths)if(!after.paths.includes(target))out.push({target,kind:'deactivated'})
 for(const target of after.paths)if(!before.paths.includes(target))out.push({target,kind:'activated'})
 return out
}
