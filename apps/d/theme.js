{
 const root=document.documentElement, media=matchMedia('(prefers-color-scheme: dark)')
 let pref='system'
 try{pref=localStorage.getItem('quion.d.theme')||pref}catch{}
 root.dataset.theme=['paper','ink'].includes(pref)?pref:'system'
 const paint=()=>root.classList.toggle('ink',root.dataset.theme==='system'?media.matches:root.dataset.theme==='ink')
 paint()
 media.addEventListener('change',paint)
 document.addEventListener('appearance',event=>{
  root.dataset.theme=event.detail.value
  paint()
  if(!event.detail.persist)return
  try{localStorage.setItem('quion.d.theme',event.detail)}catch{}
 })
}
