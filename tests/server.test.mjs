import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');

test('local server serves app assets and reports AI as unconfigured without credentials',async t=>{
  const port=4179;
  const child=spawn(process.execPath,['server/server.mjs'],{cwd:root,env:{...process.env,PORT:String(port),ANTHROPIC_API_KEY:'',ANTHROPIC_MODEL:'',CHEFBOOK_DISABLE_DOTENV:'1'},stdio:'ignore'});
  t.after(()=>child.kill('SIGTERM'));
  let ready=false;
  for(let i=0;i<40;i++){
    try{const r=await fetch(`http://localhost:${port}/`);if(r.ok){ready=true;break}}catch{}
    await delay(100);
  }
  assert.equal(ready,true,'server did not start');
  const index=await fetch(`http://localhost:${port}/`);
  assert.equal(index.status,200);
  assert.match(index.headers.get('content-security-policy')||'',/script-src 'self'/);
  assert.match(index.headers.get('content-security-policy')||'',/https:\/\/r\.jina\.ai/);
  assert.match(await index.text(),/ChefBook/);
  const module=await fetch(`http://localhost:${port}/core.js`);
  assert.equal(module.status,200);
  assert.match(module.headers.get('content-type'),/javascript/);
  const ai=await fetch(`http://localhost:${port}/api/ai/parse`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({text:'2 eggs'})});
  assert.equal(ai.status,501);
  assert.equal((await ai.json()).error,'AI_NOT_CONFIGURED');
});
