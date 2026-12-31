export function normalize(value){return String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase().trim()}
export function parseNumericQuantity(input){let s=String(input??'').trim();if(!s)return null;const unicode={'½':'1/2','⅓':'1/3','⅔':'2/3','¼':'1/4','¾':'3/4','⅛':'1/8','⅜':'3/8','⅝':'5/8','⅞':'7/8'};for(const [k,v] of Object.entries(unicode))s=s.replaceAll(k,v);s=s.replace(/\s+/g,' ').trim();const range=s.match(/^(.+?)\s*[-–—]\s*(.+)$/);if(range){const a=parseNumericQuantity(range[1]),b=parseNumericQuantity(range[2]);return a&&b?{kind:'range',a,b}:null}const mixed=s.match(/^(-?\d+)\s+(\d+)\/(\d+)$/);if(mixed){const den=Number(mixed[3]);if(!den)return null;const sign=Number(mixed[1])<0?-1:1;return {kind:'number',value:Number(mixed[1])+sign*Number(mixed[2])/den}}const frac=s.match(/^(-?\d+)\/(\d+)$/);if(frac){const den=Number(frac[2]);return den?{kind:'number',value:Number(frac[1])/den}:null}if(/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s))s=s.replace(/\./g,'').replace(',','.');else if(/^\d+,\d+$/.test(s))s=s.replace(',','.');else if(/^\d+\.\d{3}$/.test(s))s=s.replace('.','');if(!/^-?\d+(\.\d+)?$/.test(s))return null;return {kind:'number',value:Number(s)}}
function formatNumber(n){if(!Number.isFinite(n))return '';const rounded=Math.round(n*10000)/10000;return String(rounded).replace(/\.0+$/,'').replace(/(\.\d*?)0+$/,'$1').replace('.',',')}
export function scaleQuantity(q,multiplier){const raw=String(q??'').trim();if(!raw)return {value:raw,changed:false};const m=raw.match(/^(\s*)(.*?)(\s+)([a-zA-ZΑ-Ωα-ωάέήίόύώΆΈΉΊΌΎΏμΜ]+)\s*$/u);const numeric=m?m[2].trim():raw,unit=m?m[3]+m[4]:'';const parsed=parseNumericQuantity(numeric);if(!parsed)return {value:raw,changed:false};const fmt=p=>p.kind==='range'?`${formatNumber(p.a.value*multiplier)}–${formatNumber(p.b.value*multiplier)}`:formatNumber(p.value*multiplier);return {value:fmt(parsed)+unit,changed:true}}

export function extractRecipeImageUrl(source){
  const text=String(source??'');
  const candidates=[];
  const add=(raw,kind='content',alt='')=>{
    const value=String(raw??'').replace(/&amp;/gi,'&').replace(/&quot;/gi,'"').replace(/&#0?39;/gi,"'").trim();
    if(!value)return;
    try{
      const parsed=new URL(value);
      if(parsed.protocol!=='https:'||parsed.username||parsed.password)return;
      const description=(String(alt||'')+' '+parsed.pathname).toLowerCase();
      if(/logo|icon|avatar|sprite|pixel|tracking|advert|facebook|instagram|pinterest|youtube|favicon|placeholder/i.test(description))return;
      let score=kind==='og'?12:kind==='twitter'?10:kind==='jsonld'?8:kind==='markdown'?6:4;
      if(/recipe|food|dish|meal|krep|crepe|argiro|upload|media|image/i.test(description))score+=3;
      if(/\.(?:jpe?g|png|webp)(?:$|\?)/i.test(value))score+=2;
      candidates.push({url:parsed.href,score,index:candidates.length});
    }catch{}
  };
  // Jina Reader's standard Markdown image syntax.
  const markdown=/!\[([^\]]*)\]\(\s*(https?:\/\/[^\s)]+)(?:\s+[^)]*)?\)/gi;
  for(const match of text.matchAll(markdown))add(match[2],'markdown',match[1]);
  // Jina's generated-alt image notation: !(Image caption)[https://...]
  const generated=/!\(([^)]{1,500})\)\[(https?:\/\/[^\]]+)\]/gi;
  for(const match of text.matchAll(generated))add(match[2],'markdown',match[1]);
  // Open Graph / Twitter image metadata returned by Reader's HTML mode.
  for(const tag of text.matchAll(/<meta\b[^>]*>/gi)){
    const html=tag[0];
    const property=(html.match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i)||[])[1]||'';
    const content=(html.match(/\bcontent\s*=\s*["']([^"']+)["']/i)||[])[1]||'';
    const p=property.toLowerCase();
    if(p==='og:image'||p==='og:image:url')add(content,'og',p);
    else if(p==='twitter:image'||p==='twitter:image:src')add(content,'twitter',p);
  }
  // JSON-LD Recipe.image and normal HTML image elements.
  for(const match of text.matchAll(/"image"\s*:\s*(?:"(https?:\\?\/\\?\/[^"\\]+)"|\[\s*"(https?:\\?\/\\?\/[^"\\]+)"[\s\S]*?\])/gi)){
    const raw=match[1]||match[2];if(raw)add(raw.replace(/\\\//g,'/'),'jsonld','recipe image');
  }
  for(const tag of text.matchAll(/<img\b[^>]*>/gi)){
    const html=tag[0];
    const src=(html.match(/\b(?:src|data-src|data-lazy-src)\s*=\s*["']([^"']+)["']/i)||[])[1]||'';
    const alt=(html.match(/\balt\s*=\s*["']([^"']*)["']/i)||[])[1]||'';
    if(src)add(src,'html',alt);
    const srcset=(html.match(/\bsrcset\s*=\s*["']([^"']+)["']/i)||[])[1]||'';
    const best=srcset.split(',').map(x=>x.trim().split(/\s+/)[0]).filter(Boolean).pop();
    if(best)add(best,'html',alt);
  }
  candidates.sort((a,b)=>b.score-a.score||a.index-b.index);
  return candidates[0]?.url||'';
}

export function extractRecipeMetadataFromHtml(html){
  const source=String(html??'');
  const cleanText=value=>String(value??'').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,'\n').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/gi,'&').replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/\s+/g,' ').trim();
  const isoDuration=value=>{
    const v=String(value??'').trim();
    const m=v.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i);
    if(!m)return v;
    const parts=[];if(m[1])parts.push(`${m[1]} ημέρες`);if(m[2])parts.push(`${m[2]} ώρες`);if(m[3])parts.push(`${m[3]} λεπτά`);if(m[4])parts.push(`${m[4]} δευτερόλεπτα`);return parts.join(' ')||v;
  };
  const result={yield:'',prepTime:'',cookTime:''};
  const visit=value=>{
    if(!value||typeof value!=='object')return;
    if(Array.isArray(value)){value.forEach(visit);return;}
    const types=Array.isArray(value['@type'])?value['@type']:[value['@type']];
    if(types.some(type=>String(type).toLowerCase()==='recipe')){
      const y=value.recipeYield;
      result.yield=Array.isArray(y)?y.join(', '):String(y??'').trim();
      result.prepTime=isoDuration(value.prepTime);
      result.cookTime=isoDuration(value.cookTime);
    }
    Object.values(value).forEach(child=>{if(child&&typeof child==='object')visit(child)});
  };
  for(const match of source.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
    try{visit(JSON.parse(match[1].replace(/^\s*<!--|-->\s*$/g,'')))}catch{}
  }
  if(result.yield||result.prepTime||result.cookTime)return result;
  // Fallback for recipe pages that render the metadata visibly but omit Recipe JSON-LD.
  const text=cleanText(source).replace(/\s+/g,' ');
  const yieldMatch=text.match(/(\d+(?:[.,]\d+)?\s*(?:τεμάχια|τεμαχιο|μερίδες|μερίδα|servings?|pieces?))/i);
  if(yieldMatch)result.yield=yieldMatch[1];
  if(yieldMatch){
    const tail=text.slice(yieldMatch.index+yieldMatch[0].length, yieldMatch.index+yieldMatch[0].length+180);
    const durations=[...tail.matchAll(/(\d+(?:[.,]\d+)?\s*(?:λεπτά|λεπτό|minutes?|mins?|ώρες?|hours?|hrs?))/gi)].map(m=>m[1]);
    if(durations[0])result.prepTime=durations[0];
    if(durations[1])result.cookTime=durations[1];
  }
  return result;
}

export function normalizeRecipe(r,allergens=[],idFactory=()=>crypto.randomUUID()){const stamp=Number(r.updated)||Date.now();return {id:typeof r.id==='string'&&r.id.length<100?r.id:idFactory(),name:String(r.name||'').trim(),category:String(r.category||''),cuisine:String(r.cuisine||''),yield:String(r.yield||''),prepTime:String(r.prepTime||''),cookTime:String(r.cookTime||r.time||''),restTime:String(r.restTime||''),description:String(r.description||''),ingredients:Array.isArray(r.ingredients)?r.ingredients.filter(x=>x&&typeof x==='object').map(x=>({name:String(x.name||''),quantity:String(x.quantity??''),unit:String(x.unit||'')})):[],steps:String(r.steps||''),tags:Array.isArray(r.tags)?r.tags.map(String):[],allergens:Array.isArray(r.allergens)?r.allergens.filter(x=>allergens.some(a=>a[0]===x)):[],storage:String(r.storage||''),source:String(r.source||''),photo:typeof r.photo==='string'&&r.photo.length<7_000_000&&(/^https:\/\//i.test(r.photo)||/^data:image\/(png|jpeg|webp);base64,/.test(r.photo))?r.photo:'',favorite:Boolean(r.favorite),created:Number(r.created)||stamp,updated:stamp,revision:Number(r.revision)||1,deletedAt:r.deletedAt?Number(r.deletedAt):null,relatedRecipeIds:Array.isArray(r.relatedRecipeIds)?r.relatedRecipeIds.filter(x=>typeof x==='string'):[]}}

export function parseRecipeText(raw,sourceLabel='OCR / pasted text'){
  const original=String(raw??'');
  const normalizeLine=value=>String(value??'')
    .replace(/^\s{0,6}#{1,6}\s*/,'')
    .replace(/\[Input\s*:?\s*\]/gi,'')
    .replace(/\[([^\]]+)\]\((?:https?:\/\/)[^)]+\)/g,'$1')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g,'$1')
    .replace(/\*\*/g,'').replace(/__+/g,'')
    .replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&')
    .replace(/\u00a0/g,' ').replace(/\s+/g,' ').trim();
  const rawLines=original.split(/\r?\n/);
  const lines=rawLines.map((raw,index)=>({raw:String(raw??'').trim(),text:normalizeLine(raw),index}));
  const isHeadingLine=line=>/^\s{0,6}#{1,6}\s+/.test(line.raw)||/^(TAGS|ΕΤΙΚΕΤΕΣ)$/i.test(line.text);
  const kind=line=>{
    const n=normalize(line.text).replace(/[:：]+$/,'').trim();
    if(n==='υλικα'||n==='υλικα συνταγης'||n==='ingredients'||n.startsWith('ingredients '))return 'ingredients';
    if(n.startsWith('εκτελεση')||n.startsWith('μεθοδος')||n.startsWith('οδηγιες')||/^(method|instructions?)\b/i.test(n))return 'method';
    if(n.startsWith('για το ψησιμο'))return 'cooking';
    if(n.startsWith('για το σερβιρισμα')||n.startsWith('για το σερβισμα')||n==='σερβιρισμα'||n==='σερβισμα')return 'serving';
    if(n==='tips'||n.startsWith('tips ')||n.startsWith('συμβουλες'))return 'tips';
    if(n==='tags'||n==='ετικετες')return 'tags';
    if(n==='video'||n.startsWith('video '))return 'video';
    if(n.startsWith('εξοπλισμος'))return 'equipment';
    if(n.startsWith('σχετικο αρθρο'))return 'related';
    if(n.startsWith('αποθηκευση')||n.startsWith('διατηρηση'))return 'storage';
    return '';
  };
  const contentIndex=lines.findIndex(x=>/^Markdown Content\s*:?$/i.test(x.text));
  const titleMeta=lines.find(x=>/^Title\s*:/i.test(x.text));
  let title='';
  if(titleMeta)title=titleMeta.text.replace(/^Title\s*:/i,'').trim();
  else {
    const first=lines.find(x=>x.text&&!/^(URL Source:|Published Time:|Markdown Content:)/i.test(x.text));
    title=first?.text||'';
  }
  title=title.replace(/^#+\s*/,'').replace(/\s*[|–—-]\s*(?:Argiro|argiro\.gr).*$/i,'').slice(0,160);

  // Read only the first actual ingredients block. Stop before serving suggestions,
  // equipment, video, method, tips or page tags.
  const explicitIngredient=lines.findIndex((x,i)=>kind(x)==='ingredients'&&i>(contentIndex>=0?contentIndex:-1));

  // Keep description limited to an actual introductory line; never copy the page body into it.
  let description='';
  const titleIndex=titleMeta?titleMeta.index:lines.findIndex(x=>x.text===title);
  const descriptionEnd=[contentIndex,explicitIngredient>=0?explicitIngredient:-1].filter(x=>x>=0).reduce((a,b)=>Math.min(a,b),lines.length);
  for(let i=Math.max(0,titleIndex+1);i<Math.min(descriptionEnd,titleIndex+14);i++){
    const line=lines[i].text;
    if(!line||/^URL Source:|^Published Time:|^Markdown Content:/i.test(line))continue;
    const k=kind(lines[i]);
    if(k||/^(εύκολη|μεσαία|δύσκολη|easy|medium|hard)$/i.test(line)||/^\d{1,2}:\d{2}$/.test(line))continue;
    if(/^(\d+\s*(τεμαχια|μεριδες|servings?|pieces?))$/i.test(normalize(line)))continue;
    if(/^(\d+\s*(λεπτα|λεπτό|minutes?|mins?))$/i.test(normalize(line)))continue;
    if(/^\[?input\]?$/i.test(line))continue;
    description=line.slice(0,500);break;
  }

  let ingredientStart=explicitIngredient>=0?explicitIngredient+1:(contentIndex>=0?contentIndex+1:0);
  let ingredientEnd=lines.length;
  for(let i=ingredientStart;i<lines.length;i++){
    const k=kind(lines[i]);
    if(['method','serving','video','equipment','tips','tags','related','storage'].includes(k)){
      ingredientEnd=i;break;
    }
  }
  // For a plain OCR/text source, only trust explicit bullet ingredients before the method.
  const structuredSource=contentIndex>=0||explicitIngredient>=0;
  const ingredientLines=lines.slice(ingredientStart,ingredientEnd);
  const quantityPattern=/^((?:\d+\s*)?[½¼¾⅓⅔⅛⅜⅝⅞]|\d+\s*\/\s*\d+|\d+(?:[.,]\d+)?(?:\s*[-–—]\s*\d+(?:[.,]\d+)?)?|λίγο|λίγη|λίγα|λίγες|όσο χρειάζεται)\s*(.*)$/i;
  const unitPattern=/^(kg|g|gr|γρ\.?|κιλά|κιλο|ml|l|lt|λίτρα|λίτρο|τεμ\.?|τμχ|pcs?|φλ\.?|φλιτζάνια?|κ\.?\s*σ\.?|κ\.?\s*γ\.?|κουταλι(?:ά|ες)|πρέζα|πρέζες)\s*(.*)$/i;
  const ingredients=[];
  let cookingContext=false;
  const amountParts=line=>{
    const clean=normalizeLine(line).replace(/^[-•*▪]\s*/,'').trim();
    const m=clean.match(quantityPattern);if(!m)return null;
    const quantity=m[1].replace(/\s+/g,' ').trim();let rest=m[2].trim(),unit='';
    const u=rest.match(unitPattern);if(u){unit=u[1].replace(/\s+/g,' ').trim();rest=u[2].trim()}
    return {quantity,unit,name:rest};
  };
  for(let i=0;i<ingredientLines.length;i++){
    const item=ingredientLines[i],line=item.text;
    if(!line||/^\[?input\]?$/i.test(line))continue;
    if(kind(item)==='cooking'){cookingContext=true;continue;}
    if(/^#+\s*$/.test(item.raw))continue;
    const candidate=line.replace(/^[-•*▪]\s*/,'').trim();
    if(!structuredSource&&!/^[-•*▪]/.test(item.raw))continue;
    let parts=amountParts(candidate);
    if(!parts)continue;
    if(!parts.name){
      let next=i+1;
      while(next<ingredientLines.length&&(!ingredientLines[next].text||/^\[?input\]?$/i.test(ingredientLines[next].text)))next++;
      const nextItem=ingredientLines[next];
      if(nextItem&&nextItem.text&&!kind(nextItem)&&!amountParts(nextItem.text)&&!/^[-•*▪]?\s*(video|tips|tags?)\b/i.test(nextItem.text)){
        parts.name=nextItem.text.replace(/^[-•*▪]\s*/,'').trim();i=next;
      }
    }
    if(parts.name){
      let name=parts.name.replace(/\s+/g,' ').trim();
      if(cookingContext&&!/ψήσιμο/i.test(name))name+=' (για το ψήσιμο)';
      ingredients.push({quantity:parts.quantity,unit:parts.unit,name});
    }
  }

  // Parse numbered cooking steps only, ending before serving, tips, tags or related content.
  const methodHeadings=lines.map((x,i)=>({x,i})).filter(({x})=>kind(x)==='method');
  let steps='';
  for(const {i} of methodHeadings){
    let end=lines.length;
    for(let j=i+1;j<lines.length;j++)if(['serving','tips','tags','related','storage'].includes(kind(lines[j]))){end=j;break;}
    const candidate=lines.slice(i+1,end).map(x=>x.text).filter(Boolean).filter(x=>!/^\[?input\]?$/i.test(x));
    const numbered=candidate.map(x=>x.replace(/^\s*\d+[.)-]\s*/,'').trim()).filter(Boolean);
    const valid=candidate.filter(x=>/^\d+[.)-]\s*/.test(x));
    const selected=valid.length?numbered:candidate.filter(x=>!kind({text:x,raw:x}));
    const value=selected.join('\n').trim();
    if(value.length>steps.length)steps=value;
  }

  // Extract page tags from the last TAGS block (many recipe sites repeat ingredients before it).
  const tagHeadings=lines.map((x,i)=>({x,i})).filter(({x})=>kind(x)==='tags');
  let tags=[];
  if(tagHeadings.length){
    const start=tagHeadings[tagHeadings.length-1].i+1;
    for(let i=start;i<lines.length;i++){
      const line=lines[i].text;
      const raw=lines[i].raw;
      // Jina Reader appends a separate Images section after the recipe tags.
      // Never interpret image captions / !image N entries as recipe tags.
      const imageMarker=line.search(/\b(?:images|εικονες)\s*:/i);
      const beforeImages=imageMarker>=0?line.slice(0,imageMarker).trim():line;
      if(imageMarker>=0){
        const prefixMatch=beforeImages.match(/^[-•*▪]?\s*(?:\[([^\]]+)\](?:\([^)]*\))?|(.+?))\s*$/);
        const prefixValue=(prefixMatch?.[1]||prefixMatch?.[2]||'').trim();
        if(prefixValue&&!/^!?\s*image\s*\d*/i.test(prefixValue)&&!/^argiro\.gr\s*[-–—]/i.test(prefixValue))tags.push(prefixValue);
        break;
      }
      if(/^\s*(?:images|εικονες)\s*$/i.test(line)||
         /^\s*!?image\s*\d+\s*:?/i.test(raw)||
         /^\s*!\[[^\]]*\]\(/.test(raw))break;
      if(!line)continue;
      const match=line.match(/^[-•*▪]?\s*(?:\[([^\]]+)\](?:\([^)]*\))?|(.+?))\s*$/);
      const value=(match?.[1]||match?.[2]||'').trim();
      if(value&&!/^\[?input\]?$/i.test(value)&&!['tags','ετικετες'].includes(normalize(value))&&!/^!?\s*image\s*\d*/i.test(value)&&!/^images?\s*:/i.test(value)&&!/^argiro\.gr\s*[-–—]/i.test(value))tags.push(value);
    }
  }
  tags=tags.filter(tag=>!/(?:\bimages?\s*:|!?\s*image\s*\d+|argiro\.gr\s*[-–—])/i.test(tag));
  tags=[...new Map(tags.map(tag=>[normalize(tag),tag])).values()];
  const findTag=(...names)=>tags.find(tag=>names.includes(normalize(tag)));
  const labelMap={γλυκα:'Γλυκά',γλυκο:'Γλυκά',αλευρι:'Αλεύρι',brunch:'Brunch','low budget':'Low Budget',πρωινο:'Πρωινό','συνταγες για παιδια':'Συνταγές για παιδιά',γαλλικη:'Γαλλική',ελληνικη:'Ελληνική',ιταλικη:'Ιταλική',ασιατικη:'Ασιατική',ινδικη:'Ινδική',ισπανικη:'Ισπανική',λιβανεζικη:'Λιβανέζικη',μαροκινη:'Μαροκινή',αμερικανικη:'Αμερικανική',μεξικανικη:'Μεξικάνικη'};
  const displayLabel=value=>labelMap[normalize(value)]||String(value||'').toLocaleLowerCase('el').replace(/(^|[\s-])([\p{L}])/gu,(_,space,letter)=>space+letter.toLocaleUpperCase('el'));
  const categoryRaw=findTag('γλυκα','γλυκο','brunch','πρωινο','σνακ','κυριως γευματα','ορεκτικα')||'';
  const cuisineRaw=findTag('γαλλικη','ελληνικη','ιταλικη','ασιατικη','ινδικη','ισπανικη','λιβανεζικη','μαροκινη','αμερικανικη','μεξικανικη')||'';
  const category=categoryRaw?displayLabel(categoryRaw):'';
  const cuisine=cuisineRaw?displayLabel(cuisineRaw):'';
  const yieldEntry=lines.map((x,i)=>({text:x.text,index:i})).find(x=>/^\d+\s*(?:τεμαχια|μεριδες|servings?|pieces?)$/i.test(normalize(x.text)));
  const metaYield=yieldEntry?.text||'';
  const yieldValue=metaYield?metaYield.replace(/\s+/g,' '):'';
  // Argiro exposes metadata in a compact header: difficulty, total (H:MM), yield,
  // preparation minutes, cooking minutes. Read only the short block after yield.
  const durationText=/^(\d+(?:[.,]\d+)?)\s*(λεπτα|λεπτό|λεπτά|minutes?|mins?|ώρες?|hours?|hrs?)$/i;
  const durationValues=[];
  if(yieldEntry){
    for(let i=yieldEntry.index+1;i<Math.min(lines.length,yieldEntry.index+9);i++){
      const value=lines[i].text;
      if(!value)continue;
      if(kind(lines[i])==='ingredients'||/^\d+(?:[.,]\d+)?\s*(?:φλ|κ\.?|g|gr|γρ|ml|kg)\b/i.test(value))break;
      const match=value.match(durationText);
      if(match){durationValues.push(value);if(durationValues.length===2)break;continue;}
      if(/^\d{1,2}:\d{2}$/.test(value)||/^(εύκολη|μεσαία|δύσκολη|easy|medium|hard)$/i.test(value))continue;
      if(durationValues.length)break;
    }
  }
  let prepTime='',cookTime='';
  // Prefer explicitly labelled durations when a site provides them.
  for(const item of lines.slice(0,Math.max(0,explicitIngredient>=0?explicitIngredient:(contentIndex>=0?contentIndex+40:40)))){
    const m=item.text.match(/(?:prep(?:aration)?|προετοιμασια)\s*:?\s*(\d+\s*(?:λεπτα|λεπτό|minutes?|mins?))/i);
    if(m)prepTime=m[1];
    const c=item.text.match(/(?:cook(?:ing)?|μαγειρεμα|ψησιμο)\s*:?\s*(\d+\s*(?:λεπτα|λεπτό|minutes?|mins?))/i);
    if(c)cookTime=c[1];
  }
  if(!prepTime&&durationValues[0])prepTime=durationValues[0];
  if(!cookTime&&durationValues[1])cookTime=durationValues[1];
  const tagList=tags.filter(tag=>tag!==categoryRaw&&tag!==cuisineRaw).map(displayLabel);

  // If a reader strips the method heading, retain the longest numbered block as a
  // conservative fallback; this prevents a page's short serving list replacing the method.
  if(!steps){
    const runs=[];let run=[];
    for(const item of lines){
      const match=item.text.match(/^\s*(\d+)[.)-]\s*(.+)$/);
      if(match){run.push({number:Number(match[1]),text:match[2].trim()});continue;}
      if(item.text&&['tips','tags','serving','related'].includes(kind(item)))break;
      if(run.length){runs.push(run);run=[];}
    }
    if(run.length)runs.push(run);
    const best=runs.filter(items=>items.length>=2).sort((a,b)=>b.length-a.length)[0];
    if(best)steps=best.map(item=>item.text).join('\n');
  }

  return normalizeRecipe({name:title,category,cuisine,yield:yieldValue,prepTime,cookTime,description,ingredients,steps,tags:tagList,source:sourceLabel});
}
export function validateBackup(data,allergens=[],idFactory=()=>crypto.randomUUID()){if(!data||typeof data!=='object'||!Array.isArray(data.recipes)||data.recipes.length>10000)throw new Error('Invalid recipe array');const seen=new Set();return data.recipes.map(raw=>{if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new Error('Invalid recipe');if(typeof raw.name!=='string'||!raw.name.trim()||raw.name.length>160)throw new Error('Invalid name');if(raw.id!==undefined&&(typeof raw.id!=='string'||raw.id.length>100||!raw.id))throw new Error('Invalid id');if(raw.photo&&typeof raw.photo==='string'&&!/^data:image\/(png|jpeg|webp);base64,/.test(raw.photo)&&!/^https:\/\//i.test(raw.photo))throw new Error('Unsafe photo URL');const r=normalizeRecipe(raw,allergens,idFactory);if(seen.has(r.id))throw new Error('Duplicate id');seen.add(r.id);if(r.ingredients.length>1000||r.tags.length>500)throw new Error('Oversized recipe');for(const i of r.ingredients){if(i.name.length>250||i.quantity.length>100||i.unit.length>50)throw new Error('Invalid ingredient')}if(r.photo&&!/^data:image\/(png|jpeg|webp);base64,/.test(r.photo)&&!/^https:\/\//i.test(r.photo))throw new Error('Unsafe photo URL');return r})}
