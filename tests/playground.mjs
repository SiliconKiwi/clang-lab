import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const content = await readFile(new URL('../playground/examples.js', import.meta.url));
const { examples } = await import('data:text/javascript;base64,' + content.toString('base64'));
const origin = 'http://127.0.0.1:' + (process.env.CLANG_LAB_PORT || '8765');
const {key, compiler, toolset} = await (await fetch(origin + '/api/compiler')).json();
assert.match(compiler, /[\\/]out[\\/](native|build)[\\/]bin[\\/]clang\+\+(\.exe)?$/i);
console.log('Compiler:', compiler, '\nMSVC:', toolset || 'automatic discovery');
const post = (options, site = origin) => fetch(origin + '/api/compile', {
  method:'POST', headers:{'Content-Type':'application/json', 'X-Lab-Key':key, origin:site},
  body: JSON.stringify({standard:'c++23', opt:'O2', extensions:true, input:'', action:'run', ...options})
});
async function test(options) {
  const response = await post(options);
  const data = await response.json();
  assert.equal(response.status, 200, data.error);
  return data;
}
assert.equal((await post({},'https://example.org')).status,403);
assert.equal((await post({source:'', opt:'invalid'})).status,400);
assert.equal((await fetch(origin + '/server.mjs')).status,404);
const expected = ['Opening track\nPlaying audio\nStopping audio\nClosing track\n---\nOpening track\nTrack muted\nClosing track',
  'Level: 42', 'Dynamic: forte', '-0.50\n0.00\n0.25','4 ->   0\n 24 ->  48\n 64 -> 127\n100 -> 127',
  'Note 24\nNote 67\nNote 18\nNote 42'];
for (const [i, example] of examples.entries()) {
  const r = await test(example);
  assert.equal(r.build.code, 0, r.build.text);
  assert.equal(r.run.code, 0, r.run.text);
  assert.equal(r.run.text.trim(), expected[i]);
  console.log('PASS', example.id);
}
assert.match((await test({...examples[5], input:''})).run.text,/No notes/);
const off = await test({source:examples[0].source,extensions:false,action:'check'});
assert.match(off.build.text,/snippet.cpp:\d+:\d+: error:/);
const source='int add(int x) { return x + 3; }';
assert.match((await test({source,action:'asm'})).listing, /add/);
assert.match((await test({source,action:'ir'})).listing, /define .*add/);
assert.equal((await test({source,action:'check'})).build.code,0);
assert.equal((await test({source:'int main(){return 7;}'})).run.code, 7);
assert.match((await test({source:'int main(){volatile int i=1;while(i){}}'})).run.problem,/Time limit/);
console.log('PASS access checks, empty stdin, diagnostics, assembly, LLVM IR, syntax check, exit code and timeout');
