let dismiss,serial=0
export function select(parent,items,value,change,title,decorate){
 const trigger=document.createElement('button'),id='choices-'+ ++serial
 trigger.type='button'
 trigger.dataset.picker=''
 trigger.setAttribute('role','combobox')
 trigger.setAttribute('aria-expanded','false')
 trigger.disabled=!items.length
 parent.append(trigger)
 let selected=items.findIndex(([v])=>String(v)===String(value??''))
 function paint(){
  const [key,text]=items[selected]||['','None']
  trigger.value=String(key)
  trigger.title=title+': '+text
  trigger.setAttribute('aria-label',trigger.title)
  const label=document.createElement('span')
  label.textContent=text
  trigger.replaceChildren(label)
  decorate?.(trigger,key)
 }
 paint()
 function open(){
  dismiss?.()
  const dialog=trigger.closest('dialog'),list=document.createElement('div'),controller=new AbortController()
  const listen=(node,type,fn)=>node.addEventListener(type,fn,{signal:controller.signal,capture:true})
  list.className='choices'
  list.id=id
  list.setAttribute('role','listbox')
  list.setAttribute('aria-label',title)
  ;(dialog||document.body).append(list)
  trigger.setAttribute('aria-controls',id)
  trigger.setAttribute('aria-expanded','true')
  trigger.focus({preventScroll:true})
  let active=Math.max(0,selected),prefix='',stamp=0
  const stop=()=>{
   controller.abort();list.remove();dismiss=null
   trigger.setAttribute('aria-expanded','false')
   trigger.removeAttribute('aria-controls');trigger.removeAttribute('aria-activedescendant')
  }
  dismiss=stop
  function commit(i){
   stop();trigger.focus({preventScroll:true})
   if(selected===i)return
   selected=i;paint();change(trigger.value)
  }
  const inner=document.createElement('div')
  inner.style.height=items.length*32+'px'
  list.append(inner)
  const rect=trigger.getBoundingClientRect(),above=rect.top>innerHeight-260&&rect.top>innerHeight-rect.bottom
  const width=Math.min(innerWidth-16,Math.max(rect.width,decorate?156:240))
  Object.assign(list.style,{width:width+'px',left:Math.max(8,Math.min(rect.left,innerWidth-width-8))+'px',maxHeight:Math.min(294,(above?rect.top:innerHeight-rect.bottom)-12)+'px',[above?'bottom':'top']:(above?innerHeight-rect.top:rect.bottom)+4+'px'})
  function render(){
   const start=Math.max(0,Math.floor(list.scrollTop/32)-2)
   inner.replaceChildren()
   for(let i=start;i<Math.min(start+15,items.length);i++){
    const item=document.createElement('div'),text=items[i][1]
    item.id=id+'-'+i;item.textContent=text;item.title=text;item.style.top=i*32+'px'
    item.setAttribute('role','option');item.setAttribute('aria-selected',String(i===selected))
    item.setAttribute('aria-posinset',i+1);item.setAttribute('aria-setsize',items.length)
    item.classList.toggle('cursor',i===active)
    item.onclick=()=>commit(i)
    inner.append(item)
   }
  }
  function move(i){
   active=Math.min(items.length-1,Math.max(0,i))
   const top=active*32
   if(top<list.scrollTop)list.scrollTop=top
   if(top+32>list.scrollTop+list.clientHeight-6)list.scrollTop=top+38-list.clientHeight
   render();trigger.setAttribute('aria-activedescendant',id+'-'+active)
  }
  move(active)
  list.onscroll=render
  list.onmousedown=e=>e.preventDefault()
  listen(document,'pointerdown',e=>{if(!list.contains(e.target)&&!trigger.contains(e.target))stop()})
  listen(document,'focusin',e=>{if(e.target!==trigger&&!list.contains(e.target))stop()})
  listen(window,'resize',stop)
  listen(document,'scroll',e=>{if(e.target!==list)stop()})
  if(dialog)listen(dialog,'close',stop)
  listen(window,'keydown',e=>{
   const k=e.key
   if(k==='Tab')return stop()
   if(e.ctrlKey||e.metaKey||e.altKey)return
   e.preventDefault();e.stopImmediatePropagation()
   if(k==='Escape')return stop()
   if(k==='Enter'||k===' ')return commit(active)
   const next={ArrowDown:active+1,ArrowUp:active-1,Home:0,End:items.length-1,PageDown:active+8,PageUp:active-8}[k]
   if(next!=null)return move(next)
   if(k.length===1){
    prefix=(Date.now()-stamp>700?'':prefix)+k.toLowerCase();stamp=Date.now()
    const i=items.findIndex(([,text])=>String(text).toLowerCase().startsWith(prefix))
    if(i>=0)move(i)
   }
  })
 }
 trigger.onclick=()=>trigger.getAttribute('aria-expanded')==='true'?dismiss():open()
 trigger.onkeydown=e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();open()}}
 return trigger
}
