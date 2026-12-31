import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
if (process.env.CHEFBOOK_DISABLE_DOTENV !== '1') try { const envText = await readFile(path.join(ROOT, '.env'), 'utf8'); for (const line of envText.split(/\r?\n/)) { const m=line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/); if (m && !process.env[m[1]]) process.env[m[1]]=m[2].replace(/^(['"])(.*)\1$/, '$2'); } } catch {}
const PORT = Number(process.env.PORT || 4173);
const MAX_BODY = 38 * 1024 * 1024;
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.svg':'image/svg+xml', '.webmanifest':'application/manifest+json', '.json':'application/json; charset=utf-8' };
const send=(res,status,data,type='application/json; charset=utf-8')=>{res.writeHead(status,{'Content-Type':type,'X-Content-Type-Options':'nosniff','Cache-Control':'no-store'});res.end(typeof data==='string'?data:JSON.stringify(data));};
function readBody(req){return new Promise((resolve,reject)=>{let size=0,chunks=[];req.on('data',c=>{size+=c.length;if(size>MAX_BODY){reject(new Error('BODY_TOO_LARGE'));req.destroy();return}chunks.push(c)});req.on('end',()=>{try{resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))}catch{reject(new Error('INVALID_JSON'))}});req.on('error',reject)})}
function extractJSON(text){const clean=text.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');return JSON.parse(clean)}
const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(req.method==='POST'&&url.pathname==='/api/ai/parse'){
    try{
      const body=await readBody(req);
      if(!process.env.ANTHROPIC_API_KEY||!process.env.ANTHROPIC_MODEL){send(res,501,{error:'AI_NOT_CONFIGURED',message:'Set ANTHROPIC_API_KEY and ANTHROPIC_MODEL on the server.'});return}
      if((!body.text||!body.text.trim())&&!body.fileBase64){send(res,400,{error:'SOURCE_REQUIRED'});return}
      const system=`You extract cooking recipes from user-provided documents. Return ONLY valid JSON, no markdown. Never invent missing ingredients, quantities, temperatures, timings or steps. Preserve source language. Use empty strings or empty arrays for missing fields. Mark uncertainties in uncertaintyNotes. Schema: {"recipe":{"name":"","category":"","cuisine":"","yield":"","prepTime":"","cookTime":"","restTime":"","description":"","ingredients":[{"name":"","quantity":"","unit":""}],"steps":"one step per line","tags":[],"allergens":[],"storage":"","source":""},"uncertaintyNotes":[],"missingFields":[]}. Do not infer allergen absence. Only include allergens explicitly stated or unambiguously present in the source; still require human verification. Keep quantities exactly as written, including fractions and ranges.`;
      const content=[];
      if(body.fileBase64){
        if(typeof body.fileBase64!=='string'||body.fileBase64.length>36_000_000) {send(res,413,{error:'FILE_TOO_LARGE'});return}
        const allowed=['image/jpeg','image/png','image/webp','application/pdf'];
        if(!allowed.includes(body.mimeType)){send(res,415,{error:'UNSUPPORTED_FILE_TYPE'});return}
        const source={type:'base64',media_type:body.mimeType,data:body.fileBase64};
        content.push(body.mimeType==='application/pdf'?{type:'document',source}:{type:'image',source});
      }
      if(body.text&&body.text.trim())content.push({type:'text',text:`Recipe source text:\n${body.text.slice(0,100000)}`});
      content.push({type:'text',text:'Extract the recipe now. Return the required JSON schema.'});
      const response=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':process.env.ANTHROPIC_API_KEY,'anthropic-version':'2023-06-01'},body:JSON.stringify({model:process.env.ANTHROPIC_MODEL,max_tokens:5000,system,messages:[{role:'user',content}]})});
      const payload=await response.json();
      if(!response.ok){send(res,502,{error:'AI_PROVIDER_ERROR',providerStatus:response.status,message:payload.error?.message||'AI provider request failed'});return}
      const text=(payload.content||[]).filter(x=>x.type==='text').map(x=>x.text).join('\n');
      let parsed;try{parsed=extractJSON(text)}catch{send(res,502,{error:'AI_INVALID_JSON'});return}
      if(!parsed?.recipe||typeof parsed.recipe.name!=='string'){send(res,502,{error:'AI_INVALID_SCHEMA'});return}
      send(res,200,{recipe:parsed.recipe,uncertaintyNotes:Array.isArray(parsed.uncertaintyNotes)?parsed.uncertaintyNotes:[],missingFields:Array.isArray(parsed.missingFields)?parsed.missingFields:[]});
    }catch(error){send(res,error.message==='BODY_TOO_LARGE'?413:400,{error:error.message||'REQUEST_FAILED'});}return;
  }
  if(req.method!=='GET'&&req.method!=='HEAD'){send(res,405,{error:'METHOD_NOT_ALLOWED'});return}
  let pathname=decodeURIComponent(url.pathname);if(pathname==='/')pathname='/index.html';const file=path.resolve(ROOT,'.'+pathname);if(!file.startsWith(ROOT+path.sep)&&file!==ROOT){send(res,403,{error:'FORBIDDEN'});return}
  try{const data=await readFile(file);res.writeHead(200,{'Content-Type':MIME[path.extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','Content-Security-Policy':"default-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://cdn.jsdelivr.net; worker-src 'self' blob: https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' https://*.supabase.co https://cdn.jsdelivr.net https://tessdata.projectnaptha.com https://r.jina.ai https://images.weserv.nl; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",'Cache-Control':path.extname(file)==='.html'?'no-cache':'public, max-age=3600'});res.end(req.method==='HEAD'?undefined:data)}catch{send(res,404,{error:'NOT_FOUND'})}
});
server.listen(PORT,()=>console.log(`ChefBook running at http://localhost:${PORT}`));
