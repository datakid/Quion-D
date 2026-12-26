import {key,fail} from './model.js'
export const scalar=(x,n)=>Array.isArray(x)?fail('Expected scalar',n):x
export const num=(x,n)=>{if(x===null)return 0;if(typeof x==='number')return x;if(typeof x==='string'&&x.trim()&&Number.isFinite(+x))return +x;try{fail('Expected number',n)}catch(e){e.data=true;throw e}}
const months=['January','February','March','April','May','June','July','August','September','October','November','December'],weekdays=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']
const dated=(value,n)=>{const found=typeof value==='string'&&value.match(/^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d):(\d\d))?$/);if(!found)fail('Expected ISO date',n);const [,year,month,day,hour=0,minute=0,second=0]=found;return {year:+year,month:+month,day:+day,hour:+hour,minute:+minute,second:+second}}
const shift=(date,months,end,n)=>{const first=new Date(Date.UTC(date.year,date.month-1+months,1)),last=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();first.setUTCDate(end?last:Math.min(date.day,last));if(!(first.getUTCFullYear()>=1900&&first.getUTCFullYear()<=9999))fail('Date is out of range',n);return first.toISOString().slice(0,10)}
function format(value,pattern,n){if(value===null)return ''
 const refuse=()=>fail('Unsupported FORMAT pattern: '+pattern,n)
 if(typeof value==='number'){const found=pattern.match(/^(#,##0|0)(?:\.(0*)(#*))?(%)?$/)||refuse(),least=found[2]?.length||0,most=least+(found[3]?.length||0),shown=found[4]?value*100:value,text=most>10?refuse():Math.abs(shown).toLocaleString('en-US',{useGrouping:found[1]==='#,##0',minimumFractionDigits:least,maximumFractionDigits:most});return (shown<0&&/[1-9]/.test(text)?'-':'')+text+(found[4]||'')}
 const date=String(value).match(/^(\d{4})-(\d\d)-(\d\d)(?:T\d\d:\d\d:\d\d)?$/);if(!date||pattern.length<2||!/^(?:yyyy|yy|MMMM|MMM|MM|M|dddd|ddd|dd|d|[ \-\/,.])+$/.test(pattern))refuse()
 const [,year,month,day]=date,weekday=weekdays[new Date(value.slice(0,10)).getUTCDay()],parts={yyyy:year,yy:year.slice(2),MMMM:months[month-1],MMM:months[month-1].slice(0,3),MM:month,M:String(+month),dddd:weekday,ddd:weekday.slice(0,3),dd:day,d:String(+day)}
 return pattern.replace(/yyyy|yy|MMMM|MMM|MM|M|dddd|ddd|dd|d/g,part=>parts[part])
}
export const bool=(x,n)=>typeof x==='string'||Array.isArray(x)?fail('Expected logical value',n):!!x
export const str=x=>x==null?'':typeof x==='boolean'?String(x).toUpperCase():String(x)
export function cmp(a,b,n){if(a===null&&b===null)return 0;const zero=typeof (a??b)==='string'?'':typeof (a??b)==='boolean'?false:0;a=key(a??zero);b=key(b??zero);if(typeof a!==typeof b)fail('Mixed comparison not supported',n);return a===b?0:a>b?1:-1}
export function op(n,a,b){const s=n.op
 if(s==='==')return key(a)===key(b)
 if(['=','<>','>','<','>=','<='].includes(s)){const d=cmp(a,b,n);return {'=':!d,'<>':!!d,'>':d>0,'<':d<0,'>=':d>=0,'<=':d<=0}[s]}
 if(s==='&')return str(a)+str(b)
 if((s==='&&'||s==='||')&&a===null&&b===null)return null
 if(s==='&&'||s==='||')return s==='&&'?bool(a,n)&&bool(b,n):bool(a,n)||bool(b,n)
 if(a===null&&b===null||s==='*'&&(a===null||b===null)||s==='/'&&a===null)return null
 const x=num(a,n),y=num(b,n);return ({'+':()=>x+y,'-':()=>x-y,'*':()=>x*y,'/':()=>x/y,'^':()=>x**y})[s]()
}
export function simple(n,v){const [a,b,c,d]=v,f=n.name,x=()=>num(a,n),y=()=>num(b,n),s=str(a)
 switch(f){
 case 'ISNONTEXT':return typeof a!=='string'
 case 'ISEVEN':case 'ISODD':return Math.abs(Math.trunc(x()))%2===(f==='ISEVEN'?0:1)
 case 'QUOTIENT':return Math.trunc(x()/y())
 case 'FACT':{if(x()<0||x()>18)fail('FACT outside safe range',n);let v=1;for(let i=2;i<=x();i++)v*=i;return v}
 case 'ACOS':case 'ASIN':case 'ATAN':case 'SINH':case 'COSH':case 'TANH':return Math[f.toLowerCase()](x())
 case 'UNICODE':return s.codePointAt(0)
 case 'UNICHAR':if(!Number.isInteger(a)||a<1||a>1114111||a>=55296&&a<=57343)fail('Invalid UNICHAR',n);return String.fromCodePoint(a)
 case 'CONCATENATE':return s+str(b)
 case 'FORMAT':return format(a,str(b),n)
 case 'HOUR':return dated(a,n).hour
 case 'MINUTE':return dated(a,n).minute
 case 'SECOND':return dated(a,n).second
 case 'WEEKDAY':{const at=dated(a,n),type=v.length>1?num(b,n):1,day=new Date(Date.UTC(at.year,at.month-1,at.day)).getUTCDay();if(![1,2,3].includes(type))fail('WEEKDAY type must be 1, 2 or 3',n);return type===1?day+1:type===2?(day+6)%7+1:(day+6)%7}
 case 'EOMONTH':case 'EDATE':return shift(dated(a,n),Math.trunc(num(b,n)),f==='EOMONTH',n)
 case 'TIME':{const parts=[a,b,c].map(x=>Math.trunc(num(x,n)));if(parts.some(x=>x<0||x>32767))fail('TIME needs values from 0 to 32767',n);const at=new Date(((parts[0]*3600+parts[1]*60+parts[2])%86400)*1000).toISOString().slice(11,19);return at==='00:00:00'?'1899-12-30':'1899-12-30T'+at}
 case 'VALUE':if(typeof a==='number')return a;if(typeof a==='string'&&/^\s*[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?\s*$/i.test(a))return +a;if(typeof a==='string'&&/\d/.test(a))fail('VALUE supports plain numbers only',n);try{fail('VALUE cannot convert this text',n)}catch(e){e.data=true;throw e}
 case 'REPLACE':if(!Number.isInteger(b)||b<1||b>s.length+1||!Number.isInteger(c)||c<0)fail('Unsupported REPLACE range',n);return s.slice(0,b-1)+str(d)+s.slice(b-1+c)
 case 'CONTAINSSTRING':case 'CONTAINSSTRINGEXACT':case 'FIND':case 'SEARCH':{
  const contains=f.startsWith('CONTAINS'),fold=f==='SEARCH'||f==='CONTAINSSTRING',convert=x=>fold?str(x).toUpperCase():str(x),needle=convert(contains?b:a),hay=convert(contains?a:b),start=c===undefined?1:c
  if(!needle||fold&&/[?*~]/.test(needle)||!Number.isInteger(start)||start<1)fail('Unsupported wildcard or range: '+f,n)
  const pos=hay.indexOf(needle,start-1);if(contains)return pos>=0;if(pos>=0)return pos+1;if(d!==undefined)return d;fail(f+': text not found',n)
 }
 case 'TRUE':return true;case 'FALSE':return false;case 'BLANK':return null;case 'PI':return Math.PI
 case 'ISBLANK':return a===null;case 'ISNUMBER':return typeof a==='number';case 'ISTEXT':return typeof a==='string';case 'ISLOGICAL':return typeof a==='boolean'
 case 'NOT':return !bool(a,n);case 'AND':case 'OR':return op({...n,op:f==='AND'?'&&':'||'},a,b)
 case 'LEN':return s.length;case 'UPPER':return s.toUpperCase();case 'LOWER':return s.toLowerCase();case 'TRIM':return s.trim().replace(/ +/g,' ');case 'EXACT':return s===str(b)
 case 'LEFT':case 'RIGHT':case 'MID':case 'REPT':{let count=b===undefined?1:y();if(!Number.isInteger(count)||count<0||count>32767)fail('Unsupported length',n);if(f==='REPT'){if(count*s.length>32767)fail('Text too long',n);return s.repeat(count)}if(f==='MID'){if(count<1||!Number.isInteger(c)||c<0)fail('Invalid MID',n);return s.slice(count-1,count-1+c)}return f==='LEFT'?s.slice(0,count):s.slice(Math.max(0,s.length-count))}
 case 'SUBSTITUTE':{if(!str(b)||d!==undefined&&(!Number.isInteger(d)||d<1))fail('Invalid SUBSTITUTE',n);let i=0;return s.replaceAll(str(b),m=>d===undefined||++i===d?str(c):m)}
 case 'DATE':{if(!v.every(Number.isInteger)||a<1900||a>9999||b<1||b>12||c<1||c>31)fail('Unsupported DATE range',n);return new Date(Date.UTC(a,b-1,c)).toISOString().slice(0,10)}
 case 'YEAR':case 'MONTH':case 'DAY':if(!/^\d{4}-\d\d-\d\d(T\d\d:\d\d:\d\d)?$/.test(s)||!Number.isFinite(Date.parse(s)))fail('Expected ISO date',n);return +s.slice(0,10).split('-')[['YEAR','MONTH','DAY'].indexOf(f)]
 case 'DIVIDE':return y()===0?c??null:a===null?null:x()/y()
 case 'POWER':return x()**y();case 'MOD':return x()-y()*Math.floor(x()/y());case 'LOG':return Math.log(x())/Math.log(b===undefined?10:y());case 'INT':return Math.floor(x());case 'LN':return Math.log(x());case 'DEGREES':return x()*180/Math.PI;case 'RADIANS':return x()*Math.PI/180
 case 'TRUNC':case 'ROUND':case 'ROUNDUP':case 'ROUNDDOWN':{const digits=b===undefined?0:y();if(!Number.isInteger(digits)||Math.abs(digits)>14)fail('Unsupported precision',n);const p=10**digits;return Math.sign(x())*(f==='ROUND'?Math.round:f==='ROUNDUP'?Math.ceil:Math.floor)(Math.abs(x())*p)/p}
 case 'ABS':case 'SIGN':case 'SQRT':case 'EXP':case 'LOG10':case 'SIN':case 'COS':case 'TAN':return Math[f.toLowerCase()](x())
 default:fail('Unsupported here: '+f,n)
 }
}
