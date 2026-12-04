import {readZip,writeZip,decode,encode} from './zip.js';
import {validateRules} from './templates.js';
export const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const XML='http://www.w3.org/XML/1998/namespace';
const all=(n,k)=>Array.from(n.getElementsByTagNameNS(W,k));
const child=(n,k)=>Array.from(n?.children??[]).find(x=>x.namespaceURI===W&&x.localName===k);
const val=(n,k='val')=>n?.getAttributeNS(W,k)??null;
const text=p=>all(p,'t').map(t=>t.textContent).join('');
const cm=n=>String(Math.round(n*1440/2.54)),pt=n=>String(Math.round(n*20));
const pOrder='pStyle keepNext keepLines pageBreakBefore framePr widowControl numPr suppressLineNumbers pBdr shd tabs suppressAutoHyphens kinsoku wordWrap overflowPunct topLinePunct autoSpaceDE autoSpaceDN bidi adjustRightInd snapToGrid spacing ind contextualSpacing mirrorIndents suppressOverlap jc textDirection textAlignment textboxTightWrap outlineLvl divId cnfStyle rPr sectPr pPrChange'.split(' ');
const rOrder='rStyle rFonts b bCs i iCs caps smallCaps strike dstrike outline shadow emboss imprint noProof snapToGrid vanish webHidden color spacing w kern position sz szCs highlight u effect bdr shd fitText vertAlign rtl cs em lang eastAsianLayout specVanish oMath rPrChange'.split(' ');
const sOrder='headerReference footerReference footnotePr endnotePr type pgSz pgMar paperSrc pgBorders lnNumType pgNumType cols formProt vAlign noEndnote titlePg textDirection bidi rtlGutter docGrid printerSettings sectPrChange'.split(' ');
function ensure(n,k,order=[]){let a=child(n,k);if(a)return a;a=n.ownerDocument.createElementNS(W,'w:'+k);const rank=order.indexOf(k);const before=rank<0?n.firstElementChild:Array.from(n.children).find(x=>x.namespaceURI===W&&order.indexOf(x.localName)>rank);n.insertBefore(a,before??null);return a}
function set(n,k,v,report){const old=val(n,k);if(old!==String(v)){n.setAttributeNS(W,'w:'+k,String(v));report.changes++;}}
function prop(n,k,v,report,order){set(ensure(n,k,order),'val',v,report)}
function parse(bytes){const xml=decode(bytes);if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('DTD / entity declarations are not allowed');const doc=new DOMParser().parseFromString(xml,'application/xml');if(doc.getElementsByTagName('parsererror').length||!doc.documentElement)throw Error('Invalid XML');return doc}
function stylesFrom(entries){const m=new Map();if(!entries.has('word/styles.xml'))return m;for(const s of all(parse(entries.get('word/styles.xml')),'style'))m.set(val(s,'styleId'),s);return m}
function inherited(n,k,styles){const direct=child(child(n,n.localName==='p'?'pPr':'rPr'),k);if(direct)return direct;const pr=child(n,n.localName==='p'?'pPr':'rPr');let id=val(child(pr,n.localName==='p'?'pStyle':'rStyle'));const seen=new Set();while(id&&!seen.has(id)){seen.add(id);const s=styles.get(id);const a=child(child(s,n.localName==='p'?'pPr':'rPr'),k);if(a)return a;id=val(child(s,'basedOn'))}return null}
function type(p,styles){const t=text(p).trim(),pr=child(p,'pPr'),id=val(child(pr,'pStyle'))||'',style=styles.get(id),name=val(child(style,'name'))||'',outline=val(inherited(p,'outlineLvl',styles));
 if(/^(рисунок|рис\.|figure|таблица|table)\s*\d+/i.test(t)||/caption|название объекта|подпись/i.test(id+' '+name))return {kind:'caption',level:0};
 if(outline!==null&&Number(outline)>=0&&Number(outline)<9)return {kind:'heading',level:Number(outline)+1};
 const match=(id+' '+name).match(/(?:heading|заголовок)\s*([1-9])/i);if(match)return {kind:'heading',level:Number(match[1])};
 if(inherited(p,'numPr',styles))return {kind:'list',level:0};
 if(p.parentElement?.closest?.('w\\:tc'))return {kind:'table',level:0};
 for(let a=p.parentElement;a;a=a.parentElement)if(a.namespaceURI===W&&a.localName==='tc')return {kind:'table',level:0};
 return {kind:'body',level:0}
}
function reportIssue(report,kind,p){report.issues[kind]=(report.issues[kind]||0)+1;if(report.examples.length<100)report.examples.push({kind,text:text(p).slice(0,180)})}
function eligibleRun(run){return Array.from(run.children).some(x=>x.namespaceURI===W&&x.localName==='t')&&!Array.from(run.children).some(x=>x.namespaceURI===W&&['drawing','object','pict','instrText','fldChar'].includes(x.localName))}
function plainEmpty(p){return !text(p).trim()&&!p.attributes.length&&Array.from(p.children).every(x=>x.namespaceURI===W&&x.localName==='r'&&Array.from(x.children).every(y=>y.namespaceURI===W&&y.localName==='t'))&&p.parentElement?.localName==='body'}
function formatDoc(doc,r,styles,report,apply,main){
 const paras=all(doc,'p');if(paras.length>100000)throw Error('Too many paragraphs');
 for(let i=0;i<paras.length;i++){
  const p=paras[i],t=text(p),{kind,level}=type(p,styles);
  if(all(p,'p').length)continue; // textbox paragraphs are processed separately
  if(main){report.paragraphs++;if(kind==='heading')report.headings++;if(kind==='caption')report.captions++;if(kind==='table')report.tableParagraphs++;if(report.preview.length<30&&t.trim())report.preview.push({kind,level,text:t.slice(0,500)})}
  if(!t.trim())reportIssue(report,'empty',p);
  if(/[ \u00a0]{2,}/.test(t))reportIssue(report,'spaces',p);
  if(kind==='table'&&!r.tables||kind==='list'&&!r.lists)continue;
  if(kind==='heading'&&!r.headings)continue;
  if(apply&&r.removePageBreaks){for(const b of all(p,'br'))if(val(b,'type')==='page'){b.remove();report.changes++}if(child(child(p,'pPr'),'pageBreakBefore'))prop(child(p,'pPr'),'pageBreakBefore','0',report,pOrder)}
  if(!t.trim()){if(apply&&r.cleanEmpty&&plainEmpty(p)&&paras.some(q=>q!==p&&q.parentNode===p.parentNode&&text(q).trim())){p.remove();report.changes++;report.removedEmpty++}continue}
  const size=kind==='caption'?r.captionSize:kind==='heading'?([r.headingSize,r.heading2Size,r.heading3Size][Math.min(level,3)-1]):kind==='table'?r.tableSize:r.size,font=kind==='caption'?r.captionFont:r.font;
  const pr=child(p,'pPr'),sp=inherited(p,'spacing',styles);
  if(val(sp,'line')!==String(Math.round(r.line*240))||val(sp,'lineRule')!=='auto')reportIssue(report,'spacing',p);
  if(apply){
   const pp=pr||ensure(p,'pPr'),spacing=ensure(pp,'spacing',pOrder);
   set(spacing,'before',pt(r.before),report);let after=r.after;
   const next=paras[i+1];if(main&&next&&next.parentNode===p.parentNode&&type(next,styles).kind==='heading'&&type(next,styles).level>1)after=Math.max(after,r.subpointGap);
   set(spacing,'after',pt(after),report);set(spacing,'line',Math.round(r.line*240),report);set(spacing,'lineRule','auto',report);
   for(const k of ['beforeLines','afterLines','beforeAutospacing','afterAutospacing'])if(spacing.hasAttributeNS(W,k)){spacing.removeAttributeNS(W,k);report.changes++}
   if(kind==='body'||kind==='heading'||kind==='caption'){
    const ind=ensure(pp,'ind',pOrder);set(ind,'firstLine',kind==='body'?cm(r.indent):0,report);for(const k of ['hanging','hangingChars','firstLineChars'])if(ind.hasAttributeNS(W,k)){ind.removeAttributeNS(W,k);report.changes++}
    prop(pp,'jc',kind==='caption'?'center':kind==='heading'?'left':r.align,report,pOrder)
   }
   prop(pp,'widowControl',r.widow?'1':'0',report,pOrder);
   if(kind==='heading'){prop(pp,'keepNext',r.keepHeadings?'1':'0',report,pOrder);prop(pp,'keepLines','1',report,pOrder);if(r.pointBreak&&level===1&&i>0)prop(pp,'pageBreakBefore','1',report,pOrder)}
   if(r.keepSubpoints&&kind==='body'&&i>0&&paras[i-1].parentNode===p.parentNode&&type(paras[i-1],styles).kind==='heading'&&type(paras[i-1],styles).level>1)prop(pp,'keepLines','1',report,pOrder);
  }
  for(const run of all(p,'r').filter(eligibleRun)){
   const fonts=inherited(run,'rFonts',styles),sz=inherited(run,'sz',styles);if(val(fonts,'ascii')!==font||val(fonts,'hAnsi')!==font)reportIssue(report,'font',p);
   if(val(sz)!==String(Math.round(size*2)))reportIssue(report,'size',p);
   if(!apply)continue;
   const rp=ensure(run,'rPr'),f=ensure(rp,'rFonts',rOrder);for(const k of ['ascii','hAnsi','eastAsia','cs'])set(f,k,font,report);
   for(const k of ['asciiTheme','hAnsiTheme','eastAsiaTheme','cstheme','csTheme'])if(f.hasAttributeNS(W,k)){f.removeAttributeNS(W,k);report.changes++}
   prop(rp,'sz',Math.round(size*2),report,rOrder);prop(rp,'szCs',Math.round(size*2),report,rOrder);const color=ensure(rp,'color',rOrder);set(color,'val',r.color,report);for(const k of ['themeColor','themeTint','themeShade'])if(color.hasAttributeNS(W,k)){color.removeAttributeNS(W,k);report.changes++}
   if(kind==='heading'&&r.headingBold)prop(rp,'b','1',report,rOrder);else if(r.bold!=='preserve')prop(rp,'b',r.bold==='on'?'1':'0',report,rOrder);
   if(r.italic!=='preserve')prop(rp,'i',r.italic==='on'?'1':'0',report,rOrder);
   if(r.cleanSpaces&&!all(p,'fldChar').length&&!all(p,'instrText').length)for(const tx of all(run,'t')){const old=tx.textContent,n=old.replace(/ {2,}/g,' ');if(n!==old){tx.textContent=n;tx.setAttributeNS(XML,'xml:space','preserve');report.changes++;report.textEdits++}}
  }
  if(apply&&kind==='caption'&&r.captionFormat&&!all(p,'fldChar').length&&!all(p,'instrText').length){const ts=all(p,'t');if(ts.length===1){const old=ts[0].textContent,n=old.replace(/^(?:Рис\.?|Рисунок)\s*(\d+)\s*[-–—.:]\s*/i,'Рисунок $1 — ');if(n!==old){ts[0].textContent=n;report.changes++;report.textEdits++}}}

 }
 if(main&&apply){
  const body=all(doc,'body')[0];if(!body)throw Error('Missing document body');
  if(!child(body,'sectPr'))body.appendChild(doc.createElementNS(W,'w:sectPr'));
  const dimensions={A4:[11906,16838],A5:[8391,11906],A3:[16838,23811],Letter:[12240,15840]};let [width,height]=dimensions[r.paper];if(r.orientation==='landscape')[width,height]=[height,width];
  if(Number(cm(r.left))+Number(cm(r.right))>=width||Number(cm(r.top))+Number(cm(r.bottom))>=height)throw Error('Margins exceed paper size');
  for(const s of all(doc,'sectPr')){
   if(s.parentElement?.localName==='sectPrChange')continue;
   const pg=ensure(s,'pgSz',sOrder),mar=ensure(s,'pgMar',sOrder);set(pg,'w',width,report);set(pg,'h',height,report);set(pg,'orient',r.orientation,report);
   for(const k of ['top','bottom','left','right','header','footer'])set(mar,k,cm(r[k]),report);
   if(!mar.hasAttributeNS(W,'gutter'))set(mar,'gutter','0',report);
   if(r.pageStart>0)set(ensure(s,'pgNumType',sOrder),'start',r.pageStart,report)
  }
 }
}
export async function processDocument(file,rules,{apply=true}={}){
 if(!/\.docx$/i.test(file.name))throw Error('Only DOCX files are supported');
 const r=validateRules(rules),entries=await readZip(file),required=['[Content_Types].xml','_rels/.rels','word/document.xml'];
 for(const n of required)if(!entries.has(n))throw Error('Missing DOCX component: '+n);
 if([...entries.keys()].some(n=>/^(?:_xmlsignatures\/|word\/vbaProject|word\/activeX\/)/i.test(n)))throw Error('Signed or active-content documents are not supported');
 const contentTypes=parse(entries.get(required[0]));if(!Array.from(contentTypes.documentElement.children).some(e=>e.getAttribute('PartName')==='/word/document.xml'&&e.getAttribute('ContentType')==='application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml'))throw Error('Unsupported document type');
 const rel=parse(entries.get(required[1]));if(!Array.from(rel.documentElement.children).some(e=>e.getAttribute('Type')?.endsWith('/officeDocument')&&['word/document.xml','/word/document.xml'].includes(e.getAttribute('Target'))&&e.getAttribute('TargetMode')!=='External'))throw Error('Invalid main relationship');
 const main=parse(entries.get('word/document.xml'));if(main.documentElement.namespaceURI!==W||main.documentElement.localName!=='document')throw Error('Unsupported Word XML namespace');
 const styles=stylesFrom(entries),report={paragraphs:0,headings:0,captions:0,tableParagraphs:0,images:all(main,'drawing').length+all(main,'pict').length,tables:all(main,'tbl').length,links:all(main,'hyperlink').length,changes:0,textEdits:0,removedEmpty:0,issues:{},examples:[],preview:[],warnings:[]};
 if(all(main,'ins').length||all(main,'del').length||all(main,'moveFrom').length||all(main,'moveTo').length)throw Error('Tracked revisions must be accepted or rejected before formatting');
 if(all(main,'altChunk').length)throw Error('Embedded alternate content is not supported');
 if(all(main,'fldChar').length)report.warnings.push('Fields are preserved; update field values in Word.');
 const parts=[['word/document.xml',main]];
 for(const [n,b] of entries)if(r.includeHeaders&&/^word\/(?:header|footer)\d+\.xml$/.test(n)||r.includeNotes&&/^word\/(?:footnotes|endnotes)\.xml$/.test(n))parts.push([n,parse(b)]);
 for(const [name,doc] of parts){
  if(all(doc,'ins').length||all(doc,'del').length)throw Error('Tracked revisions are not supported');
  const before=all(doc,'t').map(x=>x.textContent).join('\u0000');
  formatDoc(doc,r,styles,report,apply,name==='word/document.xml');
  if(apply){const after=all(doc,'t').map(x=>x.textContent).join('\u0000');if(!r.cleanSpaces&&!r.captionFormat&&!r.cleanEmpty&&before!==after)throw Error('Text integrity check failed');const xml=new XMLSerializer().serializeToString(doc);parse(encode(xml));entries.set(name,encode(xml))}
 }
 if(!apply)return {report};
 const blob=writeZip(entries),verified=await readZip(blob,{generated:true});if(verified.size!==entries.size)throw Error('Output integrity check failed');for(const [n,b] of entries){const v=verified.get(n);if(!v||v.length!==b.length||v.some((x,i)=>x!==b[i]))throw Error('Output data mismatch: '+n)}
 return {report,blob:new Blob([blob],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})}
}
