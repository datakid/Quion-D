import './apps/d/theme.js'
import {select} from './apps/d/picker.js'
import {Runtime} from './vendor/packages/kit-runtime/index.js'
import {render,load,empty,sample,starterQuery} from './apps/d/files.js'
import {zipFiles} from './vendor/packages/kit-io/index.js'
import {run} from './engines/dax/run.js'
import {schema,bind} from './engines/dax/model.js'
import {verify,compare} from './engines/dax/compare.js'
import {functions} from './engines/dax/parser.js'
const out=document.getElementById('log');let count=0,failed=0
function log(s){out.textContent+=s+'\n';console.log(s)}
function eq(desc,a,b){count++;if(JSON.stringify(a)!==JSON.stringify(b)){failed++;log(`FAIL ${desc}: ${JSON.stringify(a)} expected ${JSON.stringify(b)}`)}else out.textContent+='OK '+desc+'\n'}
const runtime=new Runtime(new URL('./engines/dax/worker.js',import.meta.url)),request=(payload,operation='run')=>runtime.request('tests',1,payload,{engine:'d',operation,budget:{ms:30000}})
try{
const m=empty();m.tables=[bind('F',{columns:['k','alt','v'],rows:[[1,2,4],[1,2,6],[2,1,6],[9,1,null]]},'f'),bind('D',{columns:['k','name'],rows:[[1,'Red'],[2,'Blue']]},'d')];m.rels=[{id:'r1',from:'fc0',to:'dc0',active:true},{id:'r2',from:'fc1',to:'dc0',active:false}];m.measures=[{table:'F',name:'S',expr:'SUM(F[v])',id:'s'},{table:'F',name:'A',expr:'AVERAGE(F[v])',id:'a'}]
const issues=schema(m).issues;eq('unmatched',issues[0].message.includes('1 unmatched'),true)
const altered=structuredClone(m);altered.tables[1].cols[0].values=[1,1];eq('duplicate',schema(altered).issues[0].warning,false);altered.rels[1].active=true;eq('path conflict',schema(altered).issues.some(x=>/ambiguous/.test(x.message)),true)
const check=(query,expected)=>{try{eq(query,run(m,{query}).results[0].rows[0]?.Value,expected)}catch(e){eq(query,e.message,expected)}}
const cases={
 'PRODUCT(F[v])':144,'MEDIAN(F[v])':6,'MEDIANX(D,D[k])':1.5,'VAR.P(D[k])':0.25,'VAR.S(D[k])':0.5,'STDEV.P(D[k])':0.5,'STDEV.S(D[k])':Math.sqrt(0.5),'PERCENTILE.INC(D[k],0.5)':1.5,'PERCENTILE.EXC(D[k],0.5)':1.5,'PERCENTILEX.INC(D,D[k],0.5)':1.5,'PERCENTILEX.EXC(D,D[k],0.5)':1.5,
 'ISEMPTY(FILTER(D,D[k]=99))':true,'ISNONTEXT(1)':true,'ISEVEN(4)':true,'ISODD(3)':true,'UNICODE("A")':65,'UNICHAR(66)':'B','FACT(5)':120,'ACOS(1)':0,'ASIN(0)':0,'ATAN(0)':0,'COSH(0)':1,'SINH(0)':0,'TANH(0)':0,'CONCATENATE("A","B")':'AB','CONTAINSSTRING("Abc","a")':true,'CONTAINSSTRINGEXACT("Abc","a")':false,'QUOTIENT(7,2)':3,'REPLACE("Abc",1,1,"D")':'Dbc','FIND("A","abc",1,0)':0,'SEARCH("A","abc")':1,'COUNTROWS(CROSSJOIN(D,F))':8,
 'SUM(F[v])':16,'MIN(F[v])':4,'MAX(F[v])':6,'COUNT(F[v])':3,'COUNTA(D[name])':2,'COUNTBLANK(F[v])':1,'DISTINCTCOUNT(F[v])':3,'DISTINCTCOUNTNOBLANK(F[v])':2,'COUNTROWS(F)':4,'AVERAGE(F[k])':3.25,
 'SUMX(D,[S])':16,'SUMX(D,SUM(F[v]))':32,'SUMX(D,CALCULATE(SUM(F[v])))':16,'COUNTX(F,F[v])':3,'COUNTAX(F,RELATED(D[name]))':3,'MINX(F,F[v])':4,'MAXX(F,F[v])':6,'AVERAGEX(F,F[k])':3.25,'PRODUCTX(F,F[v])':144,
 'COUNTROWS(VALUES(D[name]))':3,'COUNTROWS(DISTINCT(D[name]))':2,'COUNTROWS(TOPN(1,F,F[v],DESC))':2,'COUNTROWS(FILTER(F,F[k]=1))':2,'COUNTROWS(CALCULATETABLE(F,D[k]=1))':2,'COUNTROWS(GENERATESERIES(1,5,2))':3,
 'CALCULATE([S],D[k]=1)':10,'CALCULATE(CALCULATE([S],D[k]=1),D[k]=2)':10,'CALCULATE(CALCULATE([S],KEEPFILTERS(D[k]=1)),D[k]=2)':null,'CALCULATE(CALCULATE([S],ALL(F)),D[k]=2)':16,'CALCULATE(CALCULATE([S],REMOVEFILTERS(D)),D[k]=2)':16,'CALCULATE([S],D[k]=1,USERELATIONSHIP(F[alt],D[k]))':6,
 'CALCULATE(SELECTEDVALUE(D[name]),D[k]=1)':'Red','CALCULATE(HASONEVALUE(D[name]),D[k]=1)':true,'CALCULATE(HASONEFILTER(D[name]),D[k]=1)':false,'CALCULATE(ISFILTERED(D[k]),D[k]=1)':true,'CALCULATE(ISCROSSFILTERED(F[k]),D[k]=1)':true,'CALCULATE(COUNTROWS(FILTERS(D[k])),D[k]=1)':1,
 'VAR a=2 RETURN VAR b=a+3 RETURN b*a':10,'BLANK()=0':true,'BLANK()==0':false,'BLANK()=""':true,'BLANK()*3':null,'BLANK()+3':3,'"42"+1':43,'1+2*3':7,'DIVIDE(7,0,99)':99,'IF(TRUE(),2,0)':2,'AND(TRUE(),FALSE())':false,'OR(FALSE(),TRUE())':true,'NOT(TRUE())':false,'SWITCH(2,1,"one",2,"two")':'two','COALESCE(BLANK(),2)':2,'ISNUMBER(1)':true,'ISBLANK(BLANK())':true,'ISTEXT("a")':true,'ISLOGICAL(TRUE())':true,
 'LEN("abc")':3,'TRIM(" a  b ")':'a b','UPPER("a")':'A','LOWER("A")':'a','MID("abc",2,1)':'b','LEFT("abc",2)':'ab','RIGHT("abc")':'c','REPT("a",3)':'aaa','EXACT("a","A")':false,'SUBSTITUTE("aba","a","x",2)':'abx',
 'ABS(-2)':2,'INT(-2.5)':-3,'SIGN(-5)':-1,'SQRT(4)':2,'EXP(0)':1,'LN(1)':0,'LOG10(100)':2,'LOG(4,2)':2,'POWER(2,4)':16,'MOD(-5,2)':1,'ROUND(-1.5,0)':-2,'ROUNDUP(1.1,0)':2,'ROUNDDOWN(1.9,0)':1,'TRUNC(-1.2)':-1,'SIN(0)':0,'COS(0)':1,'TAN(0)':0,'DEGREES(PI())':180,'RADIANS(180)':Math.PI,'DAY(DATE(2024,2,29))':29,'YEAR(DATE(2024,2,29))':2024,'MONTH(DATE(2024,2,29))':2,
 'COUNTROWS(ADDCOLUMNS(F,"x",F[v]+2))':4,'COUNTROWS(SELECTCOLUMNS(F,"x",F[v]))':4,'COUNTROWS(SUMMARIZECOLUMNS(D[name],"S",[S]))':2
}
for(const [s,v] of Object.entries(cases))check(s,v)
const q=`DEFINE MEASURE 'F'[S]=SUM(F[twice]) VAR n=2 TABLE T=TOPN(1,F,F[v]) COLUMN F[twice]=F[v]*2 EVALUATE ROW("x",[S]+n,"rows",COUNTROWS(T)) EVALUATE D ORDER BY D[k] DESC START AT 1`
const r=await request({model:m,job:{query:q}});eq('scope/definitions',r.results[0].rows,[{x:34,rows:2}]);eq('second set/order/start',r.results[1].rows,[{'D[k]':1,'D[name]':'Red'}]);check('[S]',16)
const matrix=await request({model:m,job:{measure:'A',rows:['dc1'],columns:[]}});eq('independent total',matrix.cells.at(-1)[0].value,16/3);eq('all cell roots',matrix.cells.flat().every(x=>matrix.trace[x.first].value===x.value&&matrix.trace[x.first].context===x.context),true)
const trace=run(m,{query:'SUMX(D,[S])'}).trace;eq('transition count',trace.filter(n=>n.name==='Context transition').length,2);eq('trace parents',trace.every(n=>n.parent===null||n.parent<n.id),true)
for(const query of ['IF(TRUE(),1,FAKE(1))','TOTALYTD([S],D[k])']){try{run(m,{query});eq('refusal '+query,false,true)}catch(e){eq('span '+query,!!e.span,true)}}
const starter=await request(sample(),'model');const calls=[...Object.keys(cases),q,starterQuery].join(' ');log('Recognized names: '+starter.functions.length+'; no direct call fixture: '+starter.functions.filter(x=>!calls.includes(x+'(')).join(', '));eq('valid star',starter.issues.every(x=>x.warning),true);const s=await request({model:starter.model,job:{query:starterQuery}});eq('starter sets',s.results.map(x=>x.rows.length),[5,1]);const abort=request({model:m,job:{query:'1'}});runtime.cancel();eq('cancel',await abort.catch(e=>e.message),'Cancelled')
const model=starter.model;const cells=run(model,{measure:'Net Sales',rows:['cc1','cc2'],columns:['dc1'],filters:[['dc2',2025]]});eq('subtotal and grand total traces',cells.cells.flat().every(x=>cells.trace[x.first].value===x.value),true);eq('hierarchy count',cells.rows.length,11);eq('grand total agrees with query',cells.cells.at(-1).at(-1).value,s.results[1].rows[0].Total);const changed=structuredClone(model);changed.tables[3].cols[0].values[1]='2025-02-01';eq('broken date',schema(changed).issues.some(x=>x.message.includes('Date key')),true)
const csv=await load([new File(['k,v\n1,2\n2,4'],'F.csv')],empty());eq('Kit CSV',(await request(csv,'model')).model.tables[0].cols[1].values,[2,4]);const metadata=JSON.stringify({model:{tables:[{name:'T',columns:[{name:'x',dataType:'int64'}],measures:[{name:'Value',expression:'SUM(T[x])'}]}]}});const bim=await load([new File([metadata],'model.bim')]);eq('unbound BIM warns',schema(bim.model).issues[0].warning,true);let refused='';try{run(bim.model,{query:'EVALUATE ROW("v",[Value])'})}catch(e){refused=e.message}eq('a query on unbound data is refused',refused,'T: data not bound');const tmdl=await load([new File(['table T\n  measure Total = SUM(T[x])\n  column x\n    dataType: int64'],'T.tmdl')]);eq('TMDL',tmdl.model.measures[0].expr,'SUM(T[x])');
const file=new File([zipFiles(new Map([['DataModelSchema',metadata]]))],'model.pbit');eq('synthetic PBIT',(await load([file])).model.measures.length,1)
const many=JSON.parse(metadata);many.model.tables[0].measures=Array.from({length:105},(_,i)=>({name:'M'+i,expression:i?'[M'+(i-1)+'] + 1':'SUM(T[x])'}))
const large=new File([zipFiles(new Map([['DataModelSchema',JSON.stringify(many)]]))],'review.pbit')
const unbound=await request(await load([large]),'model');eq('synthetic PBIT inventory',unbound.model.measures.length,105)
const ids=unbound.model.measures.map(x=>x.id)
eq('upstream',unbound.graph[ids[104]].uses,[ids[103]]);eq('downstream',unbound.graph[ids[0]].usedBy,[ids[1]])
eq('unbound execution refused',await request({model:unbound.model,job:{query:'EVALUATE ROW("v",COUNTROWS('+JSON.stringify(unbound.model.tables[0].name).replaceAll('"',"'")+'))'}}).then(()=>false,e=>e.message.includes('not bound')),true)
const reviewModel=structuredClone(m);reviewModel.measures[0].expr='[A]';reviewModel.measures[1].expr='[S] & "[Phantom]/"'
const review=await request({model:reviewModel},'model');eq('cycle',review.graph.s.cycle,true);eq('ignore quoted refs',review.graph.a.unknown,[]);eq('ignore quoted division',review.graph.a.division,false)
eq('profile previews',cells.profile.previewRows,cells.trace.reduce((n,t)=>n+(t.preview?.length||0),0));eq('profile scans',cells.profile.scans>0,true)
eq('duplicate variable',await request({model:m,job:{query:'VAR x = 1 VAR X = 2 RETURN X'}}).then(()=>false,e=>e.message.includes('Duplicate variable')),true)
const restored=await load([new File([JSON.stringify({version:'quion-d:1',model,query:starterQuery})],'sample.qd')]);eq('snapshot identities and states',restored.model.rels,model.rels);eq('restored query',restored.query,starterQuery)
const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([['code','amount'],['A',5]]),'Items');const xl=new File([XLSX.write(book,{type:'array',bookType:'xlsx'})],'demo.xlsx');eq('workbook worker',(await load([xl],empty())).sheets[0].table.rows,[['A',5]])
check('CALCULATE(CALCULATE([S],D[k]=2,REMOVEFILTERS(D[name])),D[name]="Red")',6)
for(const [q,v] of [['ISBLANK(-BLANK())',true],['ISBLANK(BLANK()||BLANK())',true],['ISBLANK(BLANK()&&BLANK())',true],['ISBLANK(OR(BLANK(),BLANK()))',true],['FALSE()||BLANK()',false],['TRUE()&&BLANK()',false]])check(q,v)
const types=async text=>(await request(await load([new File([text],'G.csv')],empty()),'model').catch(e=>({model:{tables:[{cols:[{type:e.message}]}]}}))).model.tables[0].cols.map(x=>x.type)
eq('long ids and impossible dates stay text',await types('id,d\n12345678901234567890,2025-02-30'),['text','text'])
const dec=await load([new File([JSON.stringify({model:{tables:[{name:'T',columns:[{name:'RowNumber-1',type:'rowNumber',dataType:'int64'},{name:'x',dataType:'decimal'}]}]}})],'d.bim')])
eq('BIM decimal and row number',dec.model.tables[0].cols.map(x=>[x.name,x.type]),[['x','decimal']])
const source=['table Sales','\tmeasure Net =','\t\t\tVAR x = 1','\t\t\tRETURN x','\t\tformatString: 0','\t\tdataCategory: Uncategorized','','\t/// Second measure','\tmeasure Gross = SUM(Sales[a])','\t\tannotation Note = x','\t\tisHidden','','\tmeasure Shape = VAR y = 2','\t\t\tRETURN y','','\tmeasure Fenced = ```','\t\t\t1 +','\t\t\t    2','\t\t\t```','','\tcolumn a','\t\tdataType: decimal','\t\tisKey','\t\tsortByColumn: a','','\tcolumn b = Sales[a] * 2','\t\tdataType: double','\t\tdataCategory: X','','\tpartition p = m','\t\tmode: import','\t\tsource =','\t\t\t\tlet','\t\t\t\tin 1'].join('\n')
const deep=(await load([new File([source],'Sales.tmdl')])).model
eq('TMDL expressions stop at properties',deep.measures.map(x=>x.expr),['VAR x = 1\nRETURN x','SUM(Sales[a])','VAR y = 2\nRETURN y','1 +\n    2'])
eq('TMDL property after annotation',deep.measures[1].hidden,true)
eq('TMDL columns',deep.tables[0].cols.map(x=>[x.name,x.type,x.expr??null]),[['a','decimal',null],['b','number','Sales[a] * 2']])
const pick=(node,col)=>Array.from(node.at||[],i=>col.values[i]),money=model.tables[0].cols.find(x=>x.name==='Revenue')
const source2=run(model,{measure:'Gross Sales',rows:[],columns:[]}),read=source2.trace.find(n=>n.preview)
eq('source rows are addressable past the preview',[read.count,read.preview.length,read.at?.length],[240,100,240])
eq('addressed rows reproduce the value',pick(read,money).reduce((a,b)=>a+b,0),source2.cells[0][0].value)
eq('preview and addresses agree',read.preview.map(r=>r['Sales[Revenue]']),pick(read,money).slice(0,100))
const dup=structuredClone(m);dup.tables[1].cols[0].values=[1,1]
eq('every duplicate lookup row is listed',schema(dup).issues.find(x=>/duplicate ·/.test(x.message))?.at,[0,1])
eq('unmatched rows are listed',schema(m).issues.find(x=>x.warning)?.at,[3])
const defined=run(model,{query:'DEFINE COLUMN Sales[Twice]=Sales[Quantity]*2 EVALUATE FILTER(Sales,Sales[Twice]>0)'})
eq('query columns travel with addressed rows',[defined.extra?.[0]?.name,defined.extra?.[0]?.values.length],['Sales[Twice]',240])
eq('comparator separates blank, zero and type',compare([{a:0,b:'1'}],[{a:null,b:1}]).length,2)
eq('comparator tolerance is relative',compare([{a:1000.001}],[{a:1000}],1e-5),[])
try{verify({version:'quion-d-fixture:1',name:'x',provenance:{kind:'native',source:'y'},model:{tables:[]},cases:[]});eq('native needs its environment',true,false)}catch(e){eq('native needs its environment',e.message.includes('build, compatibility, locale, timeZone'),true)}
for(const file of await (await fetch('./fixtures/index.json')).json()){const fixture=await (await fetch('./fixtures/'+file)).json();for(const x of verify(fixture))eq(`${fixture.provenance.kind} · ${x.name}`,x.differences,[])}
const held=run(model,{measure:'Margin %',rows:['cc1'],columns:['dc1']})
eq('every cell trace is self contained',held.cells.flat().every(x=>held.trace.slice(x.first,x.end).every((n,i)=>n.id===x.first+i&&(i?n.parent>=x.first&&n.parent<n.id:n.parent===null))),true)
eq('cell traces tile the run',held.cells.flat().every((x,i,all)=>x.first===(i?all[i-1].end:0))&&held.cells.at(-1).at(-1).end===held.trace.length,true)
const stale=request({model:m,job:{query:'[S]'}}).catch(e=>e.message),edited=structuredClone(m);edited.measures[0].expr='COUNTROWS(F)'
const fresh=await request({model:edited,job:{query:'[S]'}})
eq('an edit cancels the running job and only its result arrives',[await stale,fresh.results[0].rows[0].Value],['Cancelled',4])
const moved=run(model,{query:'EVALUATE ROW("v", CALCULATE(CALCULATE([Net Sales],Customer[Region]="West",USERELATIONSHIP(Sales[Ship Date],\'Date\'[Date])),Customer[Region]="East"))'}).trace.filter(n=>n.delta)
eq('each step explains its filter change',moved.flatMap(n=>n.delta.map(d=>d.kind+' '+d.target)),['added Customer[Region]','deactivated Date[Date] → Sales[Order Date]','activated Date[Date] → Sales[Ship Date]','replaced Customer[Region]'])
const iterated=run(model,{query:'EVALUATE ROW("v", SUMX(VALUES(Customer[Region]),[Net Sales]))'}).trace.find(n=>n.name==='Context transition')
eq('a transition shows the consumed row',iterated.delta.map(d=>d.kind).sort(),['added','consumed'])
const rich=['table Date','\tcolumn Year','\t\tdataType: int64','\t\tlineageTag: a','','\thierarchy Calendar','\t\tlevel Year','\t\t\tcolumn: Year','','\tmeasure N =','\t\t\tCOUNTROWS(\'Date\')','\t\tlineageTag: b','\t\tkpi','\t\t\ttargetExpression = 1','','role Reader','\tmodelPermission: read'].join('\n')
const held3=(await load([new File(['database x\n\tcompatibilityLevel: 1567'],'database.tmdl'),new File([rich],'Date.tmdl')],empty())).model
eq('TMDL compatibility',held3.compatibility,1567)
eq('TMDL hierarchy is preserved',held3.tables[0].hierarchies,[{name:'Calendar',levels:['Year']}])
eq('TMDL skipped objects are named with their line',held3.inventory.skipped.map(x=>x.kind+' '+x.where),['kpi Date.tmdl:13','role Date.tmdl:16'])
eq('TMDL unread properties are counted',held3.inventory.properties.lineageTag,2)
eq('TMDL source locations',held3.measures[0].source,'Date.tmdl:10')
const reported=(await load([new File([JSON.stringify({model:{roles:[{name:'R'}],tables:[{name:'T',lineageTag:'z',calculationGroup:{},columns:[{name:'y',dataType:'int64'}],hierarchies:[{name:'H',levels:[{ordinal:1,column:'b'},{ordinal:0,column:'a'}]}],measures:[{name:'M',expression:'1'}]}]}})],'m.bim')],empty())).model
eq('BIM loss report',[reported.inventory.skipped.map(x=>x.kind),reported.inventory.properties,reported.tables[0].hierarchies[0].levels,reported.measures[0].source],[['role','calculationGroup'],{lineageTag:1},['a','b'],'model/tables/T/measures/M'])
eq('calculation groups are flagged',schema(reported).issues.some(x=>/Calculation group/.test(x.message)&&x.warning),true)
const awkward=structuredClone(model);awkward.measures=[{id:'z',table:'Sales',name:"It's ] odd",expr:'\n  VAR a = 1\n  RETURN\n\n      a'}]
const again=(await load([new File([render(awkward,'','tmdl')],'x.tmdl')],empty())).model
eq('TMDL export reparses to the same expression',[again.measures[0].name,again.measures[0].expr],["It's ] odd",'VAR a = 1\nRETURN\n\n    a'])
awkward.measures[0].expr='1\n```\n2'
try{render(awkward,'','tmdl');eq('lossy TMDL export is refused',true,false)}catch(e){eq('lossy TMDL export is refused',/refused/.test(e.message),true)}
for(const [name,query,part] of [['time intelligence','EVALUATE ROW("v",TOTALYTD([S],D[k]))','TOTALYTD'],['unsupported modifier','EVALUATE ROW("v",CALCULATE([S],CROSSFILTER(F[k],D[k],BOTH)))','CROSSFILTER'],['wrong argument count','EVALUATE ROW("v",DIVIDE(1))','DIVIDE'],['duplicate definition','DEFINE MEASURE F[A]=1 MEASURE F[A]=2 EVALUATE ROW("v",[A])','A'],['unknown column','EVALUATE ROW("v",SUM(F[nope]))','nope'],['mixed comparison','EVALUATE ROW("v","a">1)','>']]){
 let failed;try{run(m,{query})}catch(e){failed=e}
 eq('refusal points at its source · '+name,[!!failed,!!failed?.span,failed?.span?query.slice(...failed.span).includes(part):false],[true,true,true])
}
const people=bind('C',{columns:['id','region'],rows:Array.from({length:1000},(_,i)=>[i,'ABCDE'[i%5]])},'wc'),facts=Array.from({length:50000},(_,i)=>[i%1001,i%97])
const wide={name:'w',tables:[bind('S',{columns:['id','v'],rows:facts},'ws'),people],rels:[{id:'wr',from:'wsc0',to:'wcc0',active:true}],measures:[{id:'wt',table:'S',name:'Total',expr:'SUM(S[v])'},{id:'wa',table:'S',name:'Average',expr:'AVERAGEX(VALUES(C[id]),[Total])'}]}
const per=new Map;for(const [k,v] of facts)per.set(k,(per.get(k)||0)+v)
const expected=[0,1,2,3,4].map(r=>Array.from({length:200},(_,i)=>per.get(i*5+r)).reduce((a,b)=>a+b,0)/200)
let scaled;try{scaled=run(wide,{measure:'Average',rows:['wcc1'],columns:[]})}catch(e){scaled={error:e.message}}
eq('a measure iterated over 50,000 facts completes exactly',[scaled.error??null,scaled.cells?.slice(1,6).map(x=>x[0].value)],[null,expected])
const dotted=['table Sales',"\tcolumn 'Unit.Id'",'\t\tdataType: int64','',"table 'My.Dim'","\tcolumn 'Unit.Id'",'\t\tdataType: int64','','relationship r',"\tfromColumn: Sales.'Unit.Id'","\ttoColumn: 'My.Dim'.'Unit.Id'"].join('\n')
const linked=(await load([new File([dotted],'m.tmdl')],empty())).model
eq('quoted names with dots keep their relationship',[linked.rels[0].from,linked.rels[0].to],linked.tables.map(t=>t.cols[0].id))
const odd=['1','"a"','BLANK()','F','F[v]','D[name]','[S]'],shapes=[[],...odd.map(a=>[a]),...odd.flatMap(a=>odd.map(b=>[a,b]))],unclean=[]
for(const name of Array.isArray(functions)?functions:Object.keys(functions))for(const given of shapes){const query=`EVALUATE ROW("v", ${name}(${given}))`;try{run(m,{query})}catch(e){if(e instanceof TypeError||e instanceof RangeError||!e.span)unclean.push(query+' · '+e.message)}}
eq('every recognized name answers or refuses with a location',unclean.slice(0,5),[])
const cents=(type,text)=>{const t=bind('P',{columns:['v'],rows:text.map(v=>[v]),types:[type]},'p'+type);return run({name:'p',tables:[t],rels:[],measures:[]},{query:'EVALUATE ROW("s",SUM(P[v]),"x",SUMX(P,P[v]),"a",AVERAGE(P[v]))'}).results[0].rows[0]}
eq('binary numbers drift',cents('number',['0.1','0.2']).s===0.3,false)
eq('fixed decimals add exactly',cents('decimal',['0.1','0.2']),{s:0.3,x:0.3,a:0.15})
eq('float noise still binds',cents('decimal',['19.990000000000002','0']).s,19.99)
for(const bad of ['0.00001','1e12']){let message='';try{cents('decimal',[bad])}catch(e){message=e.message}eq('fixed decimal refuses '+bad,/fixed decimal/.test(message),true)}
const dated=XLSX.utils.book_new(),grid2=XLSX.utils.aoa_to_sheet([['day','stamp'],[45658,45658.5625],[45838,45838.0000578704]]);for(const cell of ['A2','A3','B2','B3'])grid2[cell].z='yyyy-mm-dd hh:mm:ss';XLSX.utils.book_append_sheet(dated,grid2,'Dates')
const moments=(await load([new File([XLSX.write(dated,{type:'array',bookType:'xlsx'})],'dates.xlsx')],empty())).sheets[0].table
eq('XLSX dates keep their wall clock in any time zone',moments.rows,[['2025-01-01','2025-01-01T13:30:00'],['2025-06-30','2025-06-30T00:00:05']])
const local=(type,text)=>{try{return bind('R',{columns:['v'],rows:text.map(v=>[v]),types:[type]},'r').cols[0].values}catch(e){return e.message.split(' as ')[0]}}
eq('day first dates are explicit',local('date|dmy',['31/12/2025','1.2.2025','2025-03-04']),['2025-12-31','2025-02-01','2025-03-04'])
eq('month first dates are explicit',local('date|mdy',['12/31/2025']),['2025-12-31'])
eq('impossible day is refused',local('date|dmy',['31/02/2025']),'Cannot bind 31/02/2025')
eq('comma decimals',local('number|comma',['1.234,5','-7',8.25]),[1234.5,-7,8.25])
eq('ambiguous dot is refused under comma decimals',local('number|comma',['1.5']),'Cannot bind 1.5')
eq('times are inferred, not dropped',bind('R',{columns:['v'],rows:[['2025-01-01 13:30'],['2025-01-02T00:00:00']]},'r').cols[0].values,['2025-01-01T13:30:00','2025-01-02'])
eq('a time cannot bind as a date',local('date',['2025-01-01T13:30:00']),'Cannot bind 2025-01-01T13:30:00')
const clock=bind('E',{columns:['at'],rows:[['2025-01-01 00:00'],['2025-01-01 13:30']]},'e'),days=bind('Day',{columns:['d'],rows:[['2025-01-01']]},'dd')
const timed=run({name:'t',tables:[clock,days],rels:[{id:'tr',from:'ec0',to:'ddc0',active:true}],measures:[]},{query:'EVALUATE ROW("n",CALCULATE(COUNTROWS(E),Day[d]=DATE(2025,1,1)),"y",MAXX(E,YEAR(E[at])),"after",COUNTROWS(FILTER(E,E[at]>DATE(2025,1,1))))'}).results[0].rows[0]
eq('only exact midnight joins a date key',timed,{n:1,y:2025,after:1})
const sent=await load([new File(['when;amount'.replace(';',',')+'\n31/12/2025,"1.234,5"'],'Local.csv')],empty());sent.sheets[0].table.types=['date|dmy','number|comma']
const got=(await request(sent,'model')).model;const [when,amount]=got.tables[0].cols
eq('chosen formats survive the worker',[when.type,when.parse,when.values,amount.values,when.raw],['date','dmy',['2025-12-31'],[1234.5],['31/12/2025']])
const rebound=(await request({model:got,column:when.id,type:'datetime'},'model')).model.tables[0].cols[0]
eq('rebinding keeps the chosen format',[rebound.type,rebound.values],['datetime',['2025-12-31']])
const read1=async(cells,date1904)=>{const sheet=XLSX.utils.aoa_to_sheet([['at'],...cells.map(([v])=>[v])]);cells.forEach(([,z],i)=>sheet['A'+(i+2)].z=z);const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,sheet,'D');if(date1904)book.Workbook={WBProps:{date1904:true}};return (await load([new File([XLSX.write(book,{type:'array',bookType:'xlsx'})],'d.xlsx')],empty())).sheets[0].table.rows.map(r=>r[0])}
const clockFormat='yyyy-mm-dd hh:mm'
eq('hours around daylight saving changes survive',await read1([[40629.0416666667,clockFormat],[41775,clockFormat],[41775.0416666667,clockFormat]]),['2011-03-27T01:00:00','2014-05-16','2014-05-16T01:00:00'])
eq('time-only cells sit on the DAX zero date',await read1([[0.5625,'hh:mm']]),['1899-12-30T13:30:00'])
eq('1904 workbooks keep their dates',await read1([[1,'yyyy-mm-dd']],true),['1904-01-02'])
eq('elapsed durations and plain numbers stay numbers',await read1([[1.5,'[h]:mm'],[45658,'0.00']]),[1.5,45658])
const ask=(model,q)=>{try{return run(model,{query:q}).results[0].rows}catch(e){return e.message}}
const part=()=>{const sales=bind('Sales',{columns:['pid','at','v'],rows:[[1,'2025-01-01 13:30',10],[2,'2025-01-02',20]]},'ps'),days=bind('Day',{columns:['d'],rows:[['2025-01-01'],['2025-01-02']]},'pd'),target=bind('Target',{columns:['pid','goal'],rows:[[1,100],[2,200]]},'pt')
 return {name:'p',tables:[sales,days,target,{id:'pu',name:'Later',n:null,cols:[{id:'puc',name:'x',type:'integer'}]}],rels:[{id:'pr1',from:'psc1',to:'pdc0',active:true,datePartOnly:true},{id:'pr2',from:'ptc0',to:'psc0',active:true,blocked:true},{id:'pr3',from:'psc0',to:'puc',active:true}],measures:[]}}
eq('unbound tables do not block others',ask(part(),'EVALUATE ROW("v",SUM(Sales[v]))'),[{v:30}])
eq('a date-only join matches the day',ask(part(),'EVALUATE ROW("v",CALCULATE(SUM(Sales[v]),Day[d]=DATE(2025,1,1)),"r",MAXX(Sales,DAY(RELATED(Day[d]))))'),[{v:10,r:2}])
eq('unsupported relationship does not block unrelated queries',ask(part(),'EVALUATE ROW("v",SUM(Target[goal]))'),[{v:300}])
eq('a filter that needs it is refused',ask(part(),'EVALUATE ROW("v",CALCULATE(SUM(Target[goal]),Sales[pid]=1))'),'Unsupported relationship path: Sales → Target')
eq('the other direction is refused too',ask(part(),'EVALUATE ROW("v",CALCULATE(SUM(Sales[v]),Target[pid]=1))'),'Unsupported relationship path: Target → Sales')
const broken=()=>{const x=part();x.tables[0].cols.push({id:'psx',name:'bad',expr:'NOSUCH([v])'},{id:'psy',name:'double',expr:'[v]*2'});return x}
eq('a broken calculated column leaves others usable',ask(broken(),'EVALUATE ROW("v",SUMX(Sales,Sales[double]))'),[{v:60}])
eq('using it names it',ask(broken(),'EVALUATE ROW("v",SUMX(Sales,Sales[bad]))').startsWith('Calculated column Sales[bad]:'),true)
eq('a table result never drops it silently',ask(broken(),'EVALUATE Sales').startsWith('Calculated column Sales[bad]:'),true)
const one=q=>{try{return run(m,{query:'EVALUATE ROW("v",'+q+')'}).results[0].rows[0].v}catch(e){return e.message}}
const spans=unit=>one('DATEDIFF(DATE(2019,7,1),DATE(2021,12,31),'+unit+')')
eq('DATEDIFF matches the documented example',['YEAR','QUARTER','MONTH','DAY'].map(spans),[2,9,29,914])
eq('DATEDIFF is signed',one('DATEDIFF(DATE(2021,1,2),DATE(2021,1,1),DAY)'),-1)
eq('DATEDIFF refuses blank dates and weeks',[one('DATEDIFF(BLANK(),DATE(2021,1,1),DAY)'),spans('WEEK')],['DATEDIFF needs two nonblank dates','Unsupported DATEDIFF interval: WEEK'])
eq('IFERROR catches conversion errors only',[one('IFERROR("a"+1,7)'),one('IFERROR(2+1,7)'),one('IFERROR(TOTALYTD(1,D[k]),7)').startsWith('Unsupported function'),one('IFERROR(DATEDIFF(BLANK(),DATE(2021,1,1),DAY),0)')],[7,3,true,'DATEDIFF needs two nonblank dates'])
eq('FORMAT dates',['MMMM','MMM','yyyy-MM-dd','d/M/yy','dddd'].map(p=>one('FORMAT(DATE(2025,3,9),"'+p+'")')),['March','Mar','2025-03-09','9/3/25','Sunday'])
eq('FORMAT numbers',[one('FORMAT(1234.5,"#,##0.00")'),one('FORMAT(0.256,"0%")'),one('FORMAT(-0.001,"0.0")'),one('FORMAT(BLANK(),"0")')],['1,234.50','26%','0.0',''])
eq('ambiguous FORMAT patterns are refused',[one('FORMAT(DATE(2025,3,9),"d")'),one('FORMAT(DATE(2025,3,9),"mm/yyyy")'),one('FORMAT(1,"General Number")')].every(x=>x.startsWith('Unsupported FORMAT pattern')),true)
eq('CALENDAR covers every day',run(m,{query:'EVALUATE CALENDAR(DATE(2024,2,27),DATE(2024,3,1))'}).results[0].rows.map(r=>r.Date),['2024-02-27','2024-02-28','2024-02-29','2024-03-01'])
eq('CALENDAR refuses a reversed range',one('COUNTROWS(CALENDAR(DATE(2025,1,2),DATE(2025,1,1)))').startsWith('CALENDAR needs'),true)
const lazy=()=>{const t=bind('L',{columns:['v'],rows:[[1],[2],[3],[4]]},'lz');t.cols.push({id:'lzp',name:'parity',expr:'IF(MOD([v],2)=0,"even","odd")'},{id:'lzd',name:'double',expr:'[v]*2'});return {name:'l',tables:[t],rels:[],measures:[{id:'lm',table:'L',name:'Sum',expr:'SUM(L[v])'}]}}
const uses=q=>run(lazy(),{query:q}).results[0].rows
eq('a lazy column can group',uses('EVALUATE SUMMARIZECOLUMNS(L[parity],"s",[Sum]) ORDER BY L[parity]'),[{'L[parity]':'even',s:6},{'L[parity]':'odd',s:4}])
eq('a lazy column can filter, list and sort',[uses('EVALUATE ROW("s",CALCULATE([Sum],L[double]>4))')[0].s,uses('EVALUATE VALUES(L[parity])').length,uses('EVALUATE ROW("n",DISTINCTCOUNT(L[parity]))')[0].n,uses('EVALUATE SELECTCOLUMNS(L,"d",L[double]) ORDER BY [d] DESC')[0].d],[7,2,2,8])
eq('a lazy column appears in whole tables',Object.keys(uses('EVALUATE FILTER(L,L[v]=1)')[0]),['L[v]','L[parity]','L[double]'])
const grouped=run(lazy(),{measure:'Sum',rows:['lzp'],columns:[],filters:[['lzd',4]]})
eq('a lazy column works as a matrix axis and slicer',[grouped.rows,grouped.cells.at(-1)[0].value],[[['even'],[]],2])
const col=(name,dataType,extra={})=>({name,dataType,...extra})
const shaped={name:'0f0e0d0c-1111-2222-3333-444455556666',model:{culture:'en-US',tables:[
 {name:'Projects',columns:[col('Id','string'),col('Start','dateTime'),col('State','string',{type:'calculated',expression:'IF(RELATED(Base[Days])>10,"late","ok")'})],measures:[{name:'Count',expression:'COUNTROWS(Projects)'}]},
 {name:'Base',columns:[col('Id','string'),col('Days','int64')]},
 {name:'AutoDates',isHidden:true,partitions:[{source:{type:'calculated',expression:'Calendar(Date(Year(MIN(Projects[Start])),1,1),Date(Year(MAX(Projects[Start])),12,31))'}}],columns:[col('Date','dateTime',{type:'calculatedTableColumn',sourceColumn:'[Date]'}),col('Month','string',{type:'calculated',expression:'FORMAT([Date],"MMMM")'})]}],
 relationships:[{fromTable:'Base',fromColumn:'Id',toTable:'Projects',toColumn:'Id',fromCardinality:'one',crossFilteringBehavior:'bothDirections'},{fromTable:'Projects',fromColumn:'Start',toTable:'AutoDates',toColumn:'Date',joinOnDateBehavior:'datePartOnly'}]}}
const opened=await load([new File([zipFiles(new Map([['DataModelSchema',JSON.stringify(shaped)]]))],'My Projects.pbit')])
eq('a generated model id falls back to the file name',opened.model.name,'My Projects')
eq('auto date metadata is kept',[opened.model.tables[2].hidden,!!opened.model.tables[2].expr,opened.model.rels.map(r=>[r.oneToOne,r.datePartOnly]),opened.model.inventory.skipped.length],[true,true,[[true,false],[false,true]],0])
const waiting=(await request(opened,'model'))
eq('a calculated table waits for its source',[waiting.model.tables[2].n,waiting.issues.some(x=>/waits for its source/.test(x.message)&&x.warning)],[null,true])
const fed=await request({model:waiting.model,sheets:[{id:'s1',name:'Projects',table:{columns:['Id','Start'],rows:[['a','2024-03-05 10:00'],['b','2025-07-09']]}},{id:'s2',name:'Base',table:{columns:['Id','Days'],rows:[['a',30],['b',2]]}}]},'model')
eq('the calculated table fills from bound data',[fed.model.tables[2].n,fed.issues.filter(x=>!x.warning).length],[731,0])
const asked=run(fed.model,{query:'EVALUATE SUMMARIZECOLUMNS(AutoDates[Month],"n",[Count]) ORDER BY AutoDates[Month]'}).results[0].rows
eq('a timestamp joins its calendar day',asked,[{'AutoDates[Month]':'July',n:1},{'AutoDates[Month]':'March',n:1}])
eq('a one-to-one lookup works',run(fed.model,{query:'EVALUATE SELECTCOLUMNS(Projects,"s",Projects[State])'}).results[0].rows.map(r=>r.s),['late','ok'])
eq('but its filter does not propagate',(()=>{try{run(fed.model,{query:'EVALUATE ROW("n",CALCULATE([Count],Base[Days]>10))'})}catch(e){return e.message}})(),'Unsupported relationship path: Base → Projects')
const given=q=>{try{return run(m,{query:'EVALUATE ROW("v",'+q+')'}).results[0].rows[0].v}catch(e){return e.message}}
eq('FILTER works as a CALCULATE filter',given('CALCULATE([S],FILTER(ALL(D[name]),D[name]="Red"))'),given('CALCULATE([S],D[name]="Red")'))
eq('an empty filter table gives BLANK',given('ISBLANK(CALCULATE([S],FILTER(ALL(D[name]),FALSE())))'),true)
eq('a filter table replaces the outer filter',given('CALCULATE(CALCULATE([S],FILTER(ALL(D[name]),D[name]="Blue")),D[name]="Red")'),given('CALCULATE([S],D[name]="Blue")'))
eq('KEEPFILTERS intersects a filter table',given('ISBLANK(CALCULATE(CALCULATE([S],KEEPFILTERS(FILTER(ALL(D[name]),D[name]="Blue"))),D[name]="Red"))'),true)
eq('a whole table filter excludes unmatched facts',[given('CALCULATE(COUNTROWS(F),FILTER(D,TRUE()))'),given('COUNTROWS(F)')],[3,4])
eq('a filter table mixing tables is refused',given('CALCULATE([S],CROSSJOIN(F,D))'),'A filter table needs one model column or every column of one table')
const two=()=>{const sales=bind('Sales',{columns:['pid','rep','v'],rows:[[1,'a',10],[1,'b',20],[2,'a',20],[3,'c',5],[9,'c',1]]},'fs'),items=bind('Item',{columns:['id','name','group'],rows:[[1,'Pen','Office'],[2,'Desk','Home'],[3,'Lamp','Home'],[4,'Mug','Home']]},'fi');return {name:'f',tables:[sales,items],rels:[{id:'fr',from:'fsc0',to:'fic0',active:true}],measures:[{id:'fm',table:'Sales',name:'Total',expr:'SUM(Sales[v])'}]}}
const rows=q=>{try{return run(two(),{query:q}).results[0].rows}catch(e){return e.message}},single=q=>{const out=rows('EVALUATE ROW("v",'+q+')');return typeof out==='string'?out:out[0].v}
const ranked=extra=>rows('EVALUATE ADDCOLUMNS(VALUES(Item[name]),"r",RANKX(ALL(Item[name]),[Total]'+extra+')) ORDER BY Item[name]').map(r=>r.r)
eq('RANKX ranks high to low, blank member included',ranked(''),[4,2,3,5,1])
eq('RANKX ascending and dense',[ranked(',,ASC'),ranked(',,,Dense'),ranked(',,DESC,"Skip"')],[[2,4,3,1,5],[4,2,3,5,1],[4,2,3,5,1]])
eq('RANKX places a value that is not in the list',[single('RANKX(ALL(Item[name]),[Total],25)'),single('RANKX(ALL(Item[name]),[Total],25,ASC)')],[2,5])
eq('CONCATENATEX joins in the requested order',[single('CONCATENATEX(Item,Item[name],", ",Item[name])'),single('CONCATENATEX(Item,Item[name],"|",Item[group],ASC,Item[name],DESC)'),single('ISBLANK(CONCATENATEX(FILTER(Item,FALSE()),Item[name]))')],['Desk, Lamp, Mug, Pen','Mug|Lamp|Desk|Pen',true])
eq('LOOKUPVALUE ignores filters on its own table',single('CALCULATE(LOOKUPVALUE(Item[name],Item[id],2),Item[name]="Pen")'),'Desk')
eq('LOOKUPVALUE missing and ambiguous',[single('LOOKUPVALUE(Item[name],Item[id],99,"none")'),single('ISBLANK(LOOKUPVALUE(Item[name],Item[id],99))'),single('LOOKUPVALUE(Item[name],Item[group],"Home")'),single('LOOKUPVALUE(Item[name],Item[group],"Home","many")'),single('LOOKUPVALUE(Item[group],Item[group],"Home")')],['none',true,'LOOKUPVALUE found more than one value','many','Home'])
eq('LOOKUPVALUE works row by row',rows('EVALUATE ADDCOLUMNS(Sales,"n",LOOKUPVALUE(Item[name],Item[id],Sales[pid])) ORDER BY Sales[v], Sales[pid]').map(r=>r.n),[null,'Lamp','Pen','Pen','Desk'])
eq('UNION keeps duplicates and first names',rows('EVALUATE UNION(ROW("x",1),ROW("y",1),ROW("z",2))'),[{x:1},{x:1},{x:2}])
eq('UNION keeps lineage when every side shares it',[single('CALCULATE([Total],FILTER(UNION(VALUES(Item[id]),VALUES(Item[id])),Item[id]=1))'),single('COUNTROWS(UNION(VALUES(Item[name]),VALUES(Item[name])))')],[30,10])
eq('UNION needs equal widths',single('COUNTROWS(UNION(Item,VALUES(Item[id])))'),'UNION tables need the same number of columns')
eq('TREATAS applies values as a filter',[single('CALCULATE([Total],TREATAS(ROW("k",1),Item[id]))'),single('CALCULATE([Total],TREATAS(UNION(ROW("k",2),ROW("k",3),ROW("k",77)),Item[id]))'),single('ISBLANK(CALCULATE([Total],TREATAS(ROW("k",77),Item[id])))')],[30,25,true])
eq('SUMMARIZE groups across a relationship',rows('EVALUATE SUMMARIZE(Sales,Item[group]) ORDER BY Item[group]'),[{'Item[group]':null},{'Item[group]':'Home'},{'Item[group]':'Office'}])
eq('SUMMARIZE refuses extension columns',rows('EVALUATE SUMMARIZE(Sales,Item[group],"t",[Total])'),'SUMMARIZE supports group columns only; add values with ADDCOLUMNS')
const tf=q=>single(q),big='FILTER(Sales,Sales[v]>5)',inside=q=>tf('CALCULATE('+q+','+big+')')
eq('table filter restricts its table and its lookups',[inside('[Total]'),inside('COUNTROWS(Item)'),tf('CALCULATE([Total],FILTER(Item,Item[group]="Home"))'),inside('ISFILTERED(Item[name])')],[50,2,25,true])
eq('ALL on a lookup keeps the rows, ALL on the table releases them',[inside('CALCULATE(COUNTROWS(Item),ALL(Item))'),inside('CALCULATE([Total],ALL(Item))'),inside('CALCULATE([Total],ALL(Sales))')],[4,50,56])
eq('replacing one column of a table filter is refused',[inside('CALCULATE([Total],Sales[rep]="a")'),inside('CALCULATE([Total],KEEPFILTERS(Sales[rep]="a"))'),inside('CALCULATE([Total],Item[group]="Home")'),tf('CALCULATE([Total],'+big+',Sales[rep]="a")')],['Cannot replace one column of a table filter; use KEEPFILTERS',30,20,30])
eq('a table filter replaces outer column filters',tf('CALCULATE(CALCULATE([Total],FILTER(ALL(Sales),Sales[v]<=5)),Sales[rep]="a")'),6)
eq('context transition under a table filter',[inside('SUMX(VALUES(Item[name]),[Total])'),inside('SUMX(Sales,[Total])'),inside('SUMX(ALL(Sales),[Total])'),inside('SUMX(VALUES(Sales[rep]),[Total])')],[50,50,56,'Iterating some columns of a table that has a table filter is not supported'])
eq('an empty table filter is BLANK',tf('ISBLANK(CALCULATE([Total],FILTER(Sales,FALSE())))'),true)
eq('IN and lists',[tf('SUMX({1,2,3},[Value])'),tf('5 IN {1,5}'),tf('BLANK() IN {0}'),tf('NOT 1=2 && TRUE()'),tf('NOT 3 IN {1,2}')],[6,true,false,true,true])
eq('boolean filters over one column',[tf('CALCULATE([Total],Sales[rep]="a"||Sales[rep]="b")'),tf('CALCULATE([Total],Item[name] IN {"Pen","Lamp"})'),tf('CALCULATE([Total],NOT Item[name] IN {"Pen"})'),tf('CALCULATE([Total],Sales[v]<=MAX(Sales[v]))')],[50,35,26,56])
eq('boolean filters over two columns or a measure are refused',[tf('CALCULATE([Total],Sales[v]>Sales[pid])'),tf('CALCULATE([Total],Sales[v]=[Total])')],['A filter expression must use exactly one column; use FILTER','A filter expression cannot use a measure; use FILTER'])
eq('RELATEDTABLE, ALLEXCEPT and EARLIER',[tf('SUMX(Item,COUNTROWS(RELATEDTABLE(Sales)))'),tf('CALCULATE(CALCULATE([Total],ALLEXCEPT(Sales,Sales[rep])),Sales[rep]="a",Sales[v]=10)'),tf('SUMX(Sales,COUNTROWS(FILTER(Sales,Sales[v]>EARLIER(Sales[v]))))')],[4,30,9])
eq('EXCEPT and INTERSECT',[tf('COUNTROWS(EXCEPT(VALUES(Item[id]),{1,2}))'),tf('COUNTROWS(INTERSECT(VALUES(Item[id]),{1,9}))')],[3,1])
eq('time parts',[tf('HOUR(TIME(13,30,5))'),tf('MINUTE(TIME(13,30,5))'),tf('SECOND(TIME(13,30,5))')],[13,30,5])
eq('WEEKDAY types',[1,2,3].map(x=>tf('WEEKDAY(DATE(2026,12,27),'+x+')')),[1,7,6])
eq('month arithmetic clamps to the month end',[tf('EOMONTH(DATE(2024,1,15),1)'),tf('EDATE(DATE(2024,1,31),1)'),tf('EDATE(DATE(2024,3,31),-1)')],['2024-02-29','2024-02-29','2024-02-29'])
eq('VALUE and ISERROR',[tf('VALUE("12.5")'),tf('VALUE("1,234")'),tf('ISERROR(VALUE("abc"))'),tf('ISERROR(1)')],[12.5,'VALUE supports plain numbers only',true,false])
let rs=99;const rnd=n=>(rs=(rs*48271)%2147483647)%n,disagree=[]
for(let trial=0;trial<60;trial++){
 const items=1+rnd(6),count=1+rnd(30),sales=bind('Sales',{columns:['pid','rep','v'],rows:Array.from({length:count},()=>[rnd(8)?1+rnd(items):99,'abc'[rnd(3)],rnd(9)?rnd(50):null])},'rs'),item=bind('Item',{columns:['id','group'],rows:Array.from({length:items},(_,i)=>[i+1,['x','y'][rnd(2)]])},'ri')
 const model={name:'r',tables:[sales,item],rels:[{id:'rr',from:'rsc0',to:'ric0',active:true}],measures:[{id:'rm',table:'Sales',name:'Total',expr:'SUM(Sales[v])'}]},cut=rnd(50),rep='abc'[rnd(3)],group=['x','y'][rnd(2)],where=`Sales[v]>${cut}`,keep=`FILTER(Sales,${where})`
 const pairs=[[`CALCULATE([Total],${keep})`,`SUMX(${keep},Sales[v])`],
  [`CALCULATE(CALCULATE([Total],${keep}),Item[group]="${group}")`,`SUMX(FILTER(Sales,${where}&&RELATED(Item[group])="${group}"),Sales[v])`],
  [`CALCULATE([Total],${keep},Sales[rep]="${rep}")`,`SUMX(FILTER(Sales,${where}&&Sales[rep]="${rep}"),Sales[v])`],
  [`CALCULATE(COUNTROWS(Item),${keep})`,`COUNTROWS(FILTER(Item,COUNTROWS(FILTER(RELATEDTABLE(Sales),${where}))>0))`],
  [`CALCULATE(SUMX(VALUES(Item[group]),[Total]),${keep})`,`SUMX(${keep},Sales[v])`],
  [`CALCULATE([Total],Sales[rep]="${rep}"||Sales[rep]="c")`,`CALCULATE([Total],FILTER(ALL(Sales[rep]),Sales[rep] IN {"${rep}","c"}))`]]
 for(const [left,right] of pairs){const value=q=>{try{return run(model,{query:`EVALUATE ROW("v",${q})`}).results[0].rows[0].v??0}catch(e){return e.message}};const a=value(left),b=value(right);if(a!==b)disagree.push(`${trial} ${left} = ${a} but ${b}`)}
}
eq('table and column filters agree with row by row forms',disagree.slice(0,3),[])
const calc=['table Sales','\tcolumn At','\t\tdataType: dateTime','','table Days','\tpartition Days = calculated','\t\tmode: import','\t\tsource =','\t\t\t\tCALENDAR(DATE(2025,1,1),','\t\t\t\t    DATE(2025,1,3))','','\tcolumn Date','\t\tdataType: dateTime','\t\tsourceColumn: [Date]','','table Two','\tpartition Two = calculated','\t\tsource = {1,2}','','\tcolumn Value','\t\tdataType: int64','\t\tsourceColumn: [Value]','','relationship r','\tjoinOnDateBehavior: datePartOnly','\tfromColumn: Sales.At','\ttoColumn: Days.Date'].join('\n')
const tm=(await load([new File([calc],'calc.tmdl')],empty())).model
eq('TMDL calculated tables and date joins are read',[tm.tables[1].expr,tm.tables[2].expr,tm.rels[0].datePartOnly,tm.inventory.skipped.length],['CALENDAR(DATE(2025,1,1),\n    DATE(2025,1,3))','{1,2}',true,0])
const made=(await request({model:tm},'model')).model
eq('TMDL calculated tables build',[made.tables[1].n,made.tables[2].n],[3,2])
const written=['table Auto','\tisHidden','\tisPrivate','','\tcolumn Date','\t\tisNameInferred','\t\tsourceColumn: [Date]','','\tcolumn Year = YEAR([Date])','\t\tsummarizeBy: none','','\tpartition Auto = calculated','\t\tmode: import','\t\tsource = CALENDAR(DATE(2025,12,31),DATE(2026,1,1))'].join('\n')
const auto=(await load([new File([written],'Auto.tmdl')],empty())).model
eq('serializer TMDL keeps hidden tables and leaves types to inference',[auto.tables[0].hidden,auto.tables[0].cols.map(c=>c.type??null)],[true,[null,null]])
const typed=(await request({model:auto},'model')).model
eq('inferred types follow the values',run(typed,{query:'EVALUATE Auto ORDER BY Auto[Date]'}).results[0].rows,[{'Auto[Date]':'2025-12-31','Auto[Year]':2025},{'Auto[Date]':'2026-01-01','Auto[Year]':2026}])
const table=q=>{try{return run(m,{query:'EVALUATE '+q}).results[0].rows}catch(e){return e.message}}
eq('DATATABLE builds typed constant rows',table('DATATABLE("id",INTEGER,"day",DATETIME,"price",CURRENCY,"ok",BOOLEAN,"t",STRING,{{1,"2025-01-05",1.1,TRUE(),"a"},{-2,DATE(2025,1,6),BLANK(),FALSE(),BLANK()}})'),[{id:1,day:'2025-01-05',price:1.1,ok:true,t:'a'},{id:-2,day:'2025-01-06',price:null,ok:false,t:null}])
eq('DATATABLE refuses a short row and a bad value',[table('DATATABLE("a",INTEGER,"b",INTEGER,{{1}})'),table('DATATABLE("a",INTEGER,{{"x"}})').startsWith('Cannot bind')],['DATATABLE rows need one value for each column',true])
eq('FORMAT optional decimals and locale',table('ROW("a",FORMAT(2,"0.######"),"b",FORMAT(31664.700000000004,"0.######","en-US"),"c",FORMAT(-0.0000001,"0.######"),"d",FORMAT(1,"0","de-DE"))'),'FORMAT supports only the en-US locale')
eq('FORMAT optional decimals',table('ROW("a",FORMAT(2,"0.######"),"b",FORMAT(31664.700000000004,"0.######","en-US"),"c",FORMAT(-0.0000001,"0.######"))'),[{a:'2',b:'31664.7',c:'0'}])
eq('VAR inside a row value',table('ROW("v",VAR x=2 RETURN x*3)'),[{v:6}])
const blankRow=q=>run(two(),{query:'EVALUATE ROW("v",COUNTROWS('+q+'))'}).results[0].rows[0].v
eq('which table forms show the blank member',['Item','ALL(Item)','VALUES(Item)','DISTINCT(Item[name])','VALUES(Item[name])','ALL(Item[name])'].map(blankRow),[4,5,5,4,5,5])
const root=document.documentElement,original=root.dataset.theme
const panel=document.createElement('dialog');document.body.append(panel);panel.showModal()
const theme=select(panel,[['system','System'],['ink','Ink'],['paper','Paper']],original,value=>document.dispatchEvent(new CustomEvent('appearance',{detail:{value}})), 'Theme')
const press=key=>theme.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}))
try{
 theme.click();eq('dialog picker',!!panel.querySelector('[role=listbox]'),true);press('End');press('Enter');eq('paper',root.classList.contains('ink'),false)
 theme.click();press('i');press('Enter');eq('ink by typeahead',root.classList.contains('ink'),true)
 theme.click();press('Home');press('Escape');eq('escape preserves selection',theme.value,'ink');eq('picker closed',theme.getAttribute('aria-expanded'),'false')
 theme.click();panel.querySelector('[role=option]').click();eq('system appearance',root.classList.contains('ink'),matchMedia('(prefers-color-scheme: dark)').matches)
}finally{document.dispatchEvent(new CustomEvent('appearance',{detail:{value:original}}));panel.close();panel.remove()}
}catch(e){failed++;log('STOP '+e.message+' '+e.stack)}log(`${count} assertions · ${failed} failures`);out.className='done'
