import test from 'node:test';
import assert from 'node:assert/strict';
import {crc32,readZip,writeZip,encode,decode} from '../src/zip.js';
import {validateRules,defaults} from '../src/templates.js';
test('CRC standard vector',()=>assert.equal(crc32(encode('123456789')),0xcbf43926));
test('ZIP round trip including Unicode and directories',async()=>{const entries=new Map([['word/',new Uint8Array()],['word/document.xml',encode('<x>Привет</x>')],['word/media/фото.png',new Uint8Array([0,1,2,255])]]);const out=await readZip(writeZip(entries));assert.deepEqual(out,entries)});
test('bad ZIP and CRC rejected',async()=>{await assert.rejects(readZip(new Blob(['bad'])));const b=new Uint8Array(await writeZip(new Map([['test',encode('abc')]])).arrayBuffer());b[34]^=1;await assert.rejects(readZip(new Blob([b])),/CRC/)});
test('unsafe name rejected',()=>assert.throws(()=>writeZip(new Map([['../x',encode('bad')]]))));
test('template validation',()=>{assert.equal(validateRules({size:15}).size,15);assert.equal(validateRules({}).font,defaults.font);assert.throws(()=>validateRules({size:999}));assert.throws(()=>validateRules({cleanSpaces:'yes'}));assert.throws(()=>validateRules({color:'bad'}))});
