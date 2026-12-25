importScripts('../../vendor/xlsx.js')
const read=XLSX.read,load=self.importScripts.bind(self)
function wall(serial,from1904){const base=from1904?Date.UTC(1904,0,1):Date.UTC(1899,11,serial>=1&&serial<60?31:30),text=new Date(base+Math.round(serial*86400)*1000).toISOString();return text.slice(11,19)==='00:00:00'?text.slice(0,10):text.slice(0,19)}
XLSX.read=(data,options)=>{const book=read(data,{...options,cellDates:false,cellNF:true}),from1904=!!book.Workbook?.WBProps?.date1904
 for(const name of book.SheetNames)for(const row of book.Sheets[name]?.['!data']||[])for(const cell of row||[]){if(cell?.t!=='n'||typeof cell.z!=='string'||!XLSX.SSF.is_date(cell.z))continue
  if(!/\[[hms]+\]/i.test(cell.z)&&cell.v>=0&&cell.v<2958466){cell.t='s';cell.v=wall(cell.v,from1904)}
  delete cell.w;delete cell.z}
 return book
}
self.importScripts=()=>{}
load('../../vendor/packages/kit-io/workbook.js')
