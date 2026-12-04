// Classic ZIP only: validate directory, local headers, CRC, and bounded inflation.
export const limits = Object.freeze({file:40*1024**2,total:120*1024**2,entry:32*1024**2,entries:2500,ratio:250});
const fail=m=>{throw Error('ZIP: '+m)};
const td=new TextDecoder('utf-8',{fatal:true}), te=new TextEncoder();
export const decode=b=>td.decode(b), encode=s=>te.encode(s);
const table=Uint32Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=(i>>>1)^((i&1)?0xedb88320:0);return i});
export function crc32(b){let c=0xffffffff;for(const x of b)c=(c>>>8)^table[(c^x)&255];return(c^0xffffffff)>>>0}
function safe(n){return n&&!n.startsWith('/')&&!n.includes('\\')&&!n.includes(':')&&!n.includes('\0')&&!n.split('/').some(s=>s==='..'||s==='.'||s==='')}
export async function readZip(file,{generated=false}={}){
 if(file.size>(generated?limits.total+1024**2:limits.file)||file.size<22)fail('invalid file size');
 const b=new Uint8Array(await file.arrayBuffer()),v=new DataView(b.buffer),u16=p=>v.getUint16(p,true),u32=p=>v.getUint32(p,true);
 let e=-1;for(let i=b.length-22;i>=Math.max(0,b.length-65557);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===b.length){e=i;break}
 if(e<0||u16(e+4)||u16(e+6)||u16(e+8)!==u16(e+10))fail('invalid or multi-disk archive');
 const count=u16(e+10),cd=u32(e+16),end=cd+u32(e+12);let p=cd,total=0;
 if(count>limits.entries||end!==e||p>e)fail('invalid central directory');
 const entries=[],names=new Set(),ranges=[];
 for(let i=0;i<count;i++){
  if(p+46>end||u32(p)!==0x02014b50)fail('invalid central header');
  const flags=u16(p+8),method=u16(p+10),crc=u32(p+16),compressed=u32(p+20),size=u32(p+24),nl=u16(p+28),xl=u16(p+30),cl=u16(p+32),off=u32(p+42);
  if(p+46+nl+xl+cl>end||u16(p+34)||(flags&~0x080e)||![0,8].includes(method))fail('unsupported flags or compression');
  const name=decode(b.subarray(p+46,p+46+nl)),dir=name.endsWith('/');
  if(!safe(dir?name.slice(0,-1):name)||names.has(name.toLowerCase()))fail('unsafe or duplicate entry');
  names.add(name.toLowerCase());total+=size;
  if(size>limits.entry||total>limits.total||(size>1024**2&&size>compressed*limits.ratio)||(!compressed&&size)||(dir&&size))fail('expansion limit exceeded');
  if(off+30>cd||u32(off)!==0x04034b50||u16(off+6)!==flags||u16(off+8)!==method)fail('mismatched local header');
  const ln=u16(off+26),start=off+30+ln+u16(off+28);
  if(start+compressed>cd||decode(b.subarray(off+30,off+30+ln))!==name)fail('invalid local entry');
  if(!(flags&8)&&(u32(off+14)!==crc||u32(off+18)!==compressed||u32(off+22)!==size))fail('inconsistent sizes');
  ranges.push([off,start+compressed]);entries.push({name,method,crc,size,compressed,start});p+=46+nl+xl+cl;
 }
 if(p!==end)fail('trailing directory data');
 ranges.sort((a,b)=>a[0]-b[0]);for(let i=1;i<ranges.length;i++)if(ranges[i][0]<ranges[i-1][1])fail('overlapping entries');
 const out=new Map();
 for(const a of entries){
  const input=b.subarray(a.start,a.start+a.compressed);let data;
  if(a.method===0){if(input.length!==a.size)fail('stored size mismatch');data=input.slice()}
  else{if(typeof DecompressionStream==='undefined')fail('browser does not support decompression');const rd=new Blob([input]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();data=new Uint8Array(a.size);let n=0;try{for(;;){const {done,value}=await rd.read();if(done)break;if(n+value.length>a.size)fail('unexpected expansion');data.set(value,n);n+=value.length}if(n!==a.size)fail('expanded size mismatch')}finally{await rd.cancel().catch(()=>{});rd.releaseLock()}}
  if(crc32(data)!==a.crc)fail('CRC mismatch');out.set(a.name,data)
 }
 return out
}
export function writeZip(entries,{batch=false}={}){
 if(entries.size>limits.entries)fail('too many entries');let offset=0,cdSize=0;const local=[],central=[],names=new Set();
 for(const [name,data] of entries){
  if(!(data instanceof Uint8Array)||!safe(name.endsWith('/')?name.slice(0,-1):name)||names.has(name.toLowerCase()))fail('invalid output entry');names.add(name.toLowerCase());
  if(data.length>(batch?limits.total:limits.entry))fail('output entry too large');
  const n=encode(name),crc=crc32(data),l=new Uint8Array(30+n.length),c=new Uint8Array(46+n.length),lv=new DataView(l.buffer),cv=new DataView(c.buffer);
  if(n.length>65535)fail('long filename');lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint16(6,0x800,true);lv.setUint16(12,33,true);lv.setUint32(14,crc,true);lv.setUint32(18,data.length,true);lv.setUint32(22,data.length,true);lv.setUint16(26,n.length,true);l.set(n,30);
  cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x800,true);cv.setUint16(14,33,true);cv.setUint32(16,crc,true);cv.setUint32(20,data.length,true);cv.setUint32(24,data.length,true);cv.setUint16(28,n.length,true);cv.setUint32(42,offset,true);c.set(n,46);
  local.push(l,data);central.push(c);offset+=l.length+data.length;cdSize+=c.length;if(offset>(batch?160:120)*1024**2)fail('output size limit');
 }
 const e=new Uint8Array(22),ev=new DataView(e.buffer);ev.setUint32(0,0x06054b50,true);ev.setUint16(8,entries.size,true);ev.setUint16(10,entries.size,true);ev.setUint32(12,cdSize,true);ev.setUint32(16,offset,true);
 return new Blob([...local,...central,e],{type:'application/zip'})
}
