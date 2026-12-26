import {createServer} from 'node:http'
import {readFile,mkdir} from 'node:fs/promises'
import {createRequire} from 'node:module'
import {extname,resolve,sep} from 'node:path'
const require=createRequire(resolve(process.env.PW_DIR||'.','package.json')),engine=process.argv[2]||'chromium'
const playwright=require(process.env.CHROME_PATH?'playwright-core':'playwright'),root=process.cwd(),{source:axe}=require('axe-core')
const types={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2'}
const server=createServer(async(req,res)=>{try{let path=decodeURIComponent(new URL(req.url,'http://x').pathname);if(path==='/')path='/index.html';const file=resolve(root,'.'+path);if(!file.startsWith(root+sep))throw Error('outside root');const body=await readFile(file);res.writeHead(200,{'content-type':types[extname(file)]||'application/octet-stream'});res.end(body)}catch{res.writeHead(404);res.end()}})
await new Promise(done=>server.listen(0,'127.0.0.1',done))
const url=`http://127.0.0.1:${server.address().port}/`,failures=[]
const escape=s=>String(s).replaceAll('%','%25').replaceAll('\n','%0A')
const fail=s=>{failures.push(s);console.log(`::error title=${engine}::${escape(s)}`)}
const expect=(name,ok)=>{if(!ok)fail(name)}
const audit=async(page,name)=>{await page.evaluate(axe);for(const v of await page.evaluate(async()=>(await window.axe.run()).violations.filter(v=>['serious','critical'].includes(v.impact)).map(v=>`${v.id} (${v.nodes.length}): ${v.nodes.slice(0,3).map(n=>n.target.join(' ')).join(' | ')}`)))fail(name+' accessibility · '+v)}
await mkdir('shots',{recursive:true})
const browser=await playwright[engine].launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']}:{})
try{
 const page=await browser.newPage({timezoneId:'Africa/Cairo'})
 page.on('pageerror',e=>fail('page error: '+e.message))
 await page.goto(url+'tests.html')
 await page.waitForSelector('#log.done',{state:'attached',timeout:120000})
 const lines=(await page.textContent('#log')).split('\n')
 for(const line of lines)if(/^(FAIL|STOP)/.test(line))fail(line)
 const summary=lines.filter(Boolean).at(-1);console.log(`::notice title=${engine} summary::${summary}`)
 await page.setViewportSize({width:1280,height:800});await page.goto(url);await page.waitForSelector('.matrix td.selected',{timeout:60000})
 await page.click('.matrix td.selected');await page.keyboard.press('ArrowRight');await page.keyboard.press('Control+Enter')
 await page.waitForFunction(()=>document.activeElement?.matches('.matrix td.selected')&&document.activeElement.textContent!=='55,750',null,{timeout:30000}).catch(()=>fail('keyboard focus returns to the chosen cell after recompute'))
 await page.click('.matrix tbody tr:last-child td:last-child')
 await page.click('.source .pager button:has-text("Next")')
 expect('source paging reaches row 101',(await page.textContent('.source .pager small')).startsWith('Rows 101–200 of 240'))
 expect('paged rows carry source positions',(await page.textContent('.source .grid tbody tr td'))==='101')
 await page.screenshot({path:`shots/${engine}-paging.png`})
 await page.click('#issues');await audit(page,'validation dialog')
 await page.click('#content button:has-text("Show")')
 expect('unmatched rows open',await page.locator('#content .grid tbody tr').count()===1)
 await page.screenshot({path:`shots/${engine}-unmatched.png`})
 await page.goto(url);await page.waitForSelector('.matrix td.selected',{timeout:60000})
 await page.setInputFiles('#file',{name:'Customer.csv',mimeType:'text/csv',buffer:Buffer.from('Customer ID,Area,Segment\n1,Central,Consumer\n2,East,Business\n3,North,Consumer\n4,South,Business\n5,West,Consumer\n')})
 await page.click('#content button:has-text("Bind data")')
 expect('a missing header is asked for',(await page.textContent('#content [role=alert]')).includes('choose a header for Region'))
 await page.click('#content [data-picker]');await page.click('.choices >> text=Area')
 await page.click('#content summary');expect('types are previewed before binding',(await page.textContent('#content details')).includes('Keep · integer'))
 await audit(page,'binding dialog')
 await page.screenshot({path:`shots/${engine}-mapping.png`})
 await page.click('#content button:has-text("Bind data")');await page.waitForSelector('#dialog[open]',{state:'detached',timeout:10000}).catch(()=>{})
 await page.waitForSelector('#tabs button[aria-current="page"]:has-text("Model"), #tabs button.active:has-text("Model")',{timeout:5000}).catch(()=>{})
 await page.click('#tabs button:has-text("Matrix")');await page.waitForSelector('.matrix td.selected',{timeout:60000})
 expect('mapped headers rebind the same column',(await page.textContent('.matrix td.selected'))==='55,750')
 await page.goto(url);await page.waitForSelector('.matrix td.selected',{timeout:60000})
 const long='Ledger_'+'x'.repeat(60),shape={model:{tables:[{name:long,columns:[{name:'A very long column name that must not wrap the type beside it',dataType:'double'}]},{name:'AutoDates',isHidden:true,columns:[{name:'Date',dataType:'dateTime'}]},{name:'Other',columns:[{name:'x',dataType:'int64'}]}]}}
 page.once('dialog',d=>d.accept());await page.setInputFiles('#file',{name:'Shape.bim',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(shape))});await page.waitForTimeout(1200);await page.click('#tabs button:has-text("Model")')
 expect('hidden tables are folded away',(await page.locator('.card').count())===2&&(await page.textContent('#left')).includes('Hidden tables · 1'))
 expect('long names stay inside their card',await page.evaluate(()=>[...document.querySelectorAll('.card')].every(c=>c.scrollWidth<=c.clientWidth+1)))
 await audit(page,'long names');await page.screenshot({path:`shots/${engine}-shape.png`})
 await page.click('button:has-text("Show hidden")');expect('hidden tables can be shown',(await page.locator('.card').count())===3)
 expect('missing data is grouped',(await page.textContent('#right')).includes('3 tables have no data'))
 await page.goto(url);await page.waitForSelector('.matrix td.selected',{timeout:60000})
 page.once('dialog',d=>d.accept());await page.setInputFiles('#file','native/kit/model.tmdl');await page.waitForTimeout(1500)
 await page.setInputFiles('#file','native/kit/queries.dax');await page.waitForSelector('button:has-text("Run query")',{timeout:10000});await page.click('button:has-text("Run query")')
 await page.waitForSelector('.resultbar button:has-text("rows")',{timeout:60000}).catch(()=>fail('the check kit query returns rows in the app'))
 expect('the check kit runs in the app',(await page.textContent('.resultbar')).includes('71 rows'))
 await page.screenshot({path:`shots/${engine}-kit.png`})
 for(const [width,height,name,scheme] of [[1280,800,'desktop'],[390,844,'phone'],[1280,800,'dark','dark']]){
  await page.emulateMedia({colorScheme:scheme||'light'})
  await page.setViewportSize({width,height});await page.goto(url)
  await page.waitForSelector('.matrix td.selected',{timeout:60000})
  expect(name+' starting value',(await page.textContent('.matrix td.selected'))==='55,750')
  await page.screenshot({path:`shots/${engine}-${name}-matrix.png`})
  for(const tab of ['Query','Model','Review','Matrix']){
   await page.click(`#tabs button:has-text("${tab}")`)
   if(tab==='Query'){await page.click('button:has-text("Run query")');await page.waitForSelector('.resultbar button',{timeout:60000})}
   if(tab==='Matrix')await page.waitForSelector('.matrix td.selected',{timeout:60000})
   await audit(page,`${name} ${tab}`)
   expect(`${name} ${tab} has no page overflow`,await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   await page.screenshot({path:`shots/${engine}-${name}-${tab.toLowerCase()}.png`})
  }
 }
}catch(e){fail(e.message)}
await browser.close();server.close()
console.log(`${engine}: ${failures.length} failures`)
process.exit(failures.length?1:0)
