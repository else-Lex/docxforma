import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const server=spawn('python3',['-m','http.server','8765','--bind','127.0.0.1','--directory','dist'],{stdio:'ignore'});
const base='http://127.0.0.1:8765';
let browser,passed=0;
const test=async(name,fn)=>{await fn();passed++;console.log('PASS '+name)};
try{
 for(let i=0;i<50;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});
 const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('blob:'))external.push(r.url())});
 await page.goto(base);await page.locator('#rule-font').waitFor();
 const fixture=await page.evaluate(async()=>{
  const {writeZip,encode}=await import('/src/zip.js');
  const w='http://schemas.openxmlformats.org/wordprocessingml/2006/main',r='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const ns='xmlns:w="'+w+'" xmlns:r="'+r+'" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
  const p=t=>'<w:p><w:r><w:t>'+t+'</w:t></w:r></w:p>';
  const main='<w:document '+ns+'><w:body><w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Chapter</w:t></w:r></w:p><w:p><w:r><w:rPr><w:b/><w:i/><w:rFonts w:ascii="Calibri"/><w:sz w:val="22"/></w:rPr><w:t xml:space="preserve">Hello  мир</w:t></w:r><w:hyperlink r:id="rIdLink"><w:r><w:t>Link</w:t></w:r></w:hyperlink></w:p><w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr><w:r><w:t>Subheading</w:t></w:r></w:p>'+p('First paragraph')+'<w:p><w:r><w:br w:type="page"/></w:r></w:p><w:p><w:r><w:drawing><wp:inline><wp:extent cx="9525" cy="9525"/><wp:docPr id="1" name="Image"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="1" name="Image"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdImage"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="9525" cy="9525"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>'+p('Рис. 1 - Test')+'<w:tbl><w:tblPr/><w:tblGrid><w:gridCol w:w="2000"/></w:tblGrid><w:tr><w:tc><w:tcPr/>'+p('Cell')+'</w:tc></w:tr></w:tbl><w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>List item</w:t></w:r></w:p><w:p/><w:sectPr/></w:body></w:document>';
  const ct='<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/></Types>';
  const rels='http://schemas.openxmlformats.org/package/2006/relationships',relationship=(id,type,target,extra='')=>'<Relationship Id="'+id+'" Type="'+r+'/'+type+'" Target="'+target+'" '+extra+'/>';
  const wrap=x=>'<Relationships xmlns="'+rels+'">'+x+'</Relationships>';
  const styles='<w:styles '+ns+'><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:pPr><w:outlineLvl w:val="0"/></w:pPr></w:style><w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:pPr><w:outlineLvl w:val="1"/></w:pPr></w:style></w:styles>';
  const numbering='<w:numbering '+ns+'><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>';
  const entries=new Map(Object.entries({'[Content_Types].xml':ct,'_rels/.rels':wrap(relationship('rId1','officeDocument','word/document.xml')),'word/document.xml':main,'word/styles.xml':styles,'word/numbering.xml':numbering,'word/_rels/document.xml.rels':wrap(relationship('rIdLink','hyperlink','https://example.com','TargetMode="External"')+relationship('rIdImage','image','media/image.png')+relationship('rIdStyles','styles','styles.xml')+relationship('rIdNum','numbering','numbering.xml'))}).map(([k,v])=>[k,encode(v)]));
  entries.set('word/media/image.png',Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aCioAAAAASUVORK5CYII='),c=>c.charCodeAt(0)));
  return Array.from(new Uint8Array(await writeZip(entries).arrayBuffer()));
 });
 const result=await page.evaluate(async bytes=>{
  const {processDocument,W}=await import('/src/engine.js'),{readZip,decode,writeZip,encode}=await import('/src/zip.js');
  const file=new File([new Uint8Array(bytes)],'sample.docx'),before=await readZip(file),out=await processDocument(file,{}),after=await readZip(out.blob);
  const parse=x=>new DOMParser().parseFromString(decode(x),'application/xml'),old=parse(before.get('word/document.xml')),doc=parse(after.get('word/document.xml'));
  const all=(d,k)=>Array.from(d.getElementsByTagNameNS(W,k)),v=(n,k='val')=>n?.getAttributeNS(W,k),txt=d=>all(d,'t').map(t=>t.textContent);
  const unchanged=[...before.keys()].filter(k=>k!=='word/document.xml').every(k=>{const a=before.get(k),b=after.get(k);return b&&a.length===b.length&&a.every((x,i)=>x===b[i])});
  const edited=await processDocument(file,{cleanSpaces:true,captionFormat:true,cleanEmpty:true,removePageBreaks:true,pointBreak:true,tables:true,lists:true}),ed=parse((await readZip(edited.blob)).get('word/document.xml'));
  const invalid=async f=>{try{await processDocument(f,{});return false}catch{return true}};
  const broken=new Map(before);broken.delete('word/document.xml');
  const analyzed=await processDocument(file,{}, {apply:false});
  return {unchanged,text:JSON.stringify(txt(old))===JSON.stringify(txt(doc)),images:all(doc,'drawing').length,tables:all(doc,'tbl').length,links:all(doc,'hyperlink').length,lists:all(doc,'numPr').length,bold:all(doc,'b').length,italic:all(doc,'i').length,fonts:all(doc,'rFonts').map(n=>v(n,'ascii')),sizes:all(doc,'sz').map(n=>v(n)),spacing:all(doc,'spacing').map(n=>v(n,'line')),headingKeep:all(doc,'keepNext').length,pageWidth:v(all(doc,'pgSz')[0],'w'),cleanup:txt(ed).includes('Hello мир')&&txt(ed).includes('Рисунок 1 — Test')&&all(ed,'br').filter(n=>v(n,'type')==='page').length===0,removed:edited.report.removedEmpty,invalid:await invalid(new File(['broken'],'bad.docx'))&&await invalid(new File([writeZip(broken)],'bad.docx')),analysis:!analyzed.blob&&analyzed.report.changes===0&&analyzed.report.issues.size>0};
 },fixture);
 await test('All untouched package parts byte-identical',()=>assert.equal(result.unchanged,true));
 await test('Text, images, tables, links, lists and emphasis preserved',()=>{assert.equal(result.text,true);assert.equal(result.images,1);assert.equal(result.tables,1);assert.equal(result.links,1);assert.equal(result.lists,1);assert.ok(result.bold);assert.ok(result.italic)});
 await test('Formatting, spacing, heading and page settings',()=>{assert.ok(result.fonts.every(x=>x==='Times New Roman'));assert.ok(result.sizes.includes('28'));assert.ok(result.sizes.includes('24'));assert.ok(result.spacing.every(x=>x==='360'));assert.equal(result.headingKeep,2);assert.equal(result.pageWidth,'11906')});
 await test('Explicit cleanup and page break removal',()=>{assert.equal(result.cleanup,true);assert.equal(result.removed,1)});
 await test('Invalid DOCX rejected and analysis read-only',()=>{assert.equal(result.invalid,true);assert.equal(result.analysis,true)});
 await test('Mobile layout and language/theme controls',async()=>{assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.locator('#language').click();assert.equal(await page.locator('html').getAttribute('lang'),'en');await page.locator('#theme').click();assert.equal(await page.locator('html').getAttribute('data-theme'),'dark')});
 await test('Upload, analyze, format, download DOCX and ZIP',async()=>{await page.locator('#files').setInputFiles([{name:'sample.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:Buffer.from(fixture)},{name:'sample2.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:Buffer.from(fixture)}]);await page.locator('#analyze').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('2/2'));await page.locator('#format').click();await page.getByRole('button',{name:'Download DOCX',exact:true}).first().waitFor();await page.waitForFunction(()=>!document.querySelector('#format').disabled);const [d]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download DOCX',exact:true}).first().click()]);assert.match(d.suggestedFilename(),/formatted\.docx$/);const [z]=await Promise.all([page.waitForEvent('download'),page.locator('#batch').click()]);assert.equal(z.suggestedFilename(),'docxforma.zip');const f=await readFile(await d.path());assert.equal(f.readUInt32LE(0),0x04034b50)});
 await test('Template save and persistence',async()=>{await page.locator('#templateName').fill('Regression');await page.locator('#rule-size').fill('16');await page.locator('#rule-size').dispatchEvent('change');await page.locator('#save').click();await page.reload();await page.locator('#rule-size').waitFor();assert.equal(await page.locator('#rule-size').inputValue(),'16');assert.ok(await page.locator('#preset option').filter({hasText:'Regression'}).count())});
 await test('No uncaught errors or document network requests',()=>{assert.deepEqual(errors,[]);assert.deepEqual(external,[])});
 console.log('Browser checks passed: '+passed);
}finally{await browser?.close();server.kill()}
