import test from 'node:test';
import assert from 'node:assert/strict';
import {crc32,readZip,writeZip,encode,decode} from '../src/zip.js';
import {validateRules,defaults} from '../src/templates.js';
test('CRC standard vector',()=>assert.equal(crc32(encode('123456789')),0xcbf43926));
test('ZIP round trip including Unicode and directories',async()=>{const entries=new Map([['word/',new Uint8Array()],['word/document.xml',encode('<x>Привет</x>')],['word/media/фото.png',new Uint8Array([0,1,2,255])]]);const out=await readZip(writeZip(entries));assert.deepEqual(out,entries)});
test('bad ZIP and CRC rejected',async()=>{await assert.rejects(readZip(new Blob(['bad'])));const b=new Uint8Array(await writeZip(new Map([['test',encode('abc')]])).arrayBuffer());b[34]^=1;await assert.rejects(readZip(new Blob([b])),/CRC/)});
test('unsafe name rejected',()=>assert.throws(()=>writeZip(new Map([['../x',encode('bad')]]))));
test('template validation',()=>{assert.equal(validateRules({size:15}).size,15);assert.equal(validateRules({}).font,defaults.font);assert.throws(()=>validateRules({size:999}));assert.throws(()=>validateRules({cleanSpaces:'yes'}));assert.throws(()=>validateRules({color:'bad'}))});

test('Deflate archive from independent Node compressor',async()=>{const {deflateRawSync}=await import('node:zlib');const bytes=encode('DOCX text '.repeat(400));const compressed=deflateRawSync(bytes);const b=new Uint8Array(await writeZip(new Map([['a',bytes]])).arrayBuffer());const oldCD=31+bytes.length,cd=31+compressed.length;const next=new Uint8Array(b.length-bytes.length+compressed.length);next.set(b.subarray(0,31));next.set(compressed,31);next.set(b.subarray(oldCD),cd);const v=new DataView(next.buffer);v.setUint16(8,8,true);v.setUint32(18,compressed.length,true);v.setUint16(cd+10,8,true);v.setUint32(cd+20,compressed.length,true);v.setUint32(next.length-22+16,cd,true);assert.deepEqual((await readZip(new Blob([next]))).get('a'),bytes)});
test('Truncated ZIP rejected',async()=>{const b=writeZip(new Map([['a',encode('abc')]]));await assert.rejects(readZip(b.slice(0,-1)))});
test('Duplicate names differing by case rejected',()=>assert.throws(()=>writeZip(new Map([['a',encode('x')],['A',encode('y')]]))));
test('Excessive expansion metadata rejected',async()=>{const b=new Uint8Array(await writeZip(new Map([['a',encode('abc')]])).arrayBuffer());new DataView(b.buffer).setUint32(34+24,0x7fffffff,true);await assert.rejects(readZip(new Blob([b])),/limit/)});
