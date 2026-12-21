importScripts('../../xlsx.js')
self.onmessage=async({data})=>{
 const {protocol,requestId,projectId,revision,engine,operation,payload}=data,reply={protocol,requestId,projectId,revision,engine,operation}
 try{
  if(operation!=='workbook'||protocol!==1||payload.file.size>8388608)throw Error('Unsupported workbook request')
  postMessage({...reply,type:'progress',message:'Reading worksheet values…'})
  const book=XLSX.read(await payload.file.arrayBuffer(),{type:'array',dense:true,cellFormula:false,cellHTML:false,cellStyles:false,bookVBA:false,cellDates:true,sheetRows:50002})
  const sheets=[];let cells=0
  for(const name of book.SheetNames){
   const ws=book.Sheets[name];if(!ws?.['!ref'])continue
   const bounds=XLSX.utils.decode_range(ws['!fullref']||ws['!ref']),width=bounds.e.c-bounds.s.c+1,height=bounds.e.r-bounds.s.r+1
   if(bounds.e.r>50000||width>500||(cells+=width*height)>2000000)throw Error('Worksheet exceeds import budget')
   const rows=XLSX.utils.sheet_to_json(ws,{header:1,defval:null,blankrows:true,raw:true})
   if(!rows.length)continue
   const seen=new Set,columns=Array.from({length:width},(_,i)=>{let base=String(rows[0][i]??'').trim()||'Column'+(i+1),s=base,n=2;while(seen.has(s))s=base+' '+n++;seen.add(s);return s})
   sheets.push({name,table:{columns,rows:rows.slice(1).map(r=>r.map(v=>v instanceof Date?v.toISOString():v))}})
  }
  if(!sheets.length)throw Error('No readable worksheet values')
  postMessage({...reply,type:'done',result:{sheets}})
 }catch(e){postMessage({...reply,type:'error',error:{message:e.message}})}
}
