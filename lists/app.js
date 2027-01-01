'use strict';
const $=s=>document.querySelector(s);
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('npi-lists:'+key))??fallback}catch{return fallback}};
const save=(key,value)=>{try{localStorage.setItem('npi-lists:'+key,JSON.stringify(value))}catch{}};
const money=n=>new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD',maximumFractionDigits:2,minimumFractionDigits:0}).format(n);
function link(label,url,cls){const a=el('a',label,cls);if(/^https?:\/\//i.test(url)){a.href=url;a.target='_blank';a.rel='noopener noreferrer'}return a}
function button(label,fn,cls='button'){const b=el('button',label,cls);b.type='button';b.addEventListener('click',fn);return b}
function select(label,opts){const s=el('select');s.setAttribute('aria-label',label);opts.forEach(([v,t])=>{const o=el('option',t);o.value=v;s.append(o)});return s}
function badge(t){const b=el('span',t,'tag');b.dataset.tag=t;return b}
let catalog=[],favorites=new Set(read('favorites',[])),favsOnly=false,active=null;
function renderLibrary(){const q=$('#list-search').value.trim().toLowerCase(),category=$('#category').value;
const matching=catalog.filter(l=>(!category||l.category===category)&&(!favsOnly||favorites.has(l.id))&&[l.title,l.category,l.description,...(l.tags||[])].join(' ').toLowerCase().includes(q));
const host=$('#list-cards');host.replaceChildren();if(!matching.length)host.append(el('p','No lists match.','empty'));
for(const l of matching){const card=el('article',undefined,'listcard');const img=el('img');img.src='../assets/icons/lists.svg';img.alt='';card.append(img);
const open=button('',()=>openList(l.id),'open');open.append(el('h2',l.title),el('div',l.category+' · Updated '+l.updated+' · '+(l.rows?.length??0)+' entries','meta'));card.append(open);
const star=button(favorites.has(l.id)?'★':'☆',()=>{favorites.has(l.id)?favorites.delete(l.id):favorites.add(l.id);save('favorites',[...favorites]);renderLibrary()},'star');
star.setAttribute('aria-label','Favourite '+l.title);star.setAttribute('aria-pressed',String(favorites.has(l.id)));card.append(star);host.append(card)}}
function gameImage(r,compact=false){
  const outer=el('div',undefined,'item-visual');
  Object.assign(outer.style,{display:'block',width:compact?'160px':'100%',maxWidth:'100%',marginBottom:'9px'});
  const kind=el('div',undefined,'meta');kind.style.fontSize='11px';kind.style.marginTop='3px';
  const a=el('a');a.style.display='block';a.style.textDecoration='none';
  const setLink=(url,label)=>{if(url){a.href=url;a.target='_blank';a.rel='noopener noreferrer'}else a.removeAttribute('href');a.title=label;};
  const shared={display:'block',width:'100%',aspectRatio:r.author?'2 / 3':'4 / 3',background:'#211d2c',borderRadius:'8px',overflow:'hidden'};
  const placeholder=()=>{a.replaceChildren();const p=el('div',r.title||r.name||'Item image');Object.assign(p.style,{...shared,display:'grid',placeItems:'center',boxSizing:'border-box',padding:'10px',textAlign:'center',color:'#eee',fontSize:'15px',fontWeight:'600',background:'linear-gradient(145deg,#393045,#1a2932)'});a.append(p);setLink(r.screenshots||null,'Find an image');kind.textContent='Image unavailable';};
  outer.append(a,kind);
  if(r.imagePanel&&r.image){const panel=el('div');Object.assign(panel.style,{...shared,aspectRatio:'1 / 1',backgroundImage:'url("'+r.image+'")',backgroundRepeat:'no-repeat',backgroundSize:'300% 200%',backgroundPosition:(r.imagePanel.col*50)+'% '+(r.imagePanel.row*100)+'%'});panel.setAttribute('role','img');panel.setAttribute('aria-label',(r.title||r.name||'Item')+' original concept artwork');a.append(panel);setLink(r.image,'Open full concept artwork collection');kind.textContent=r.imageKind||'Concept illustration';const test=new Image();test.onerror=placeholder;test.src=r.image;return outer}
  const candidates=[...(r.image?[{url:r.image,kind:r.imageKind||(r.system?'Gameplay screenshot':'Image'),link:r.imageLink}]:[]),...(r.imageFallbacks||[]),...(r.imageFallback?[{url:r.imageFallback,kind:'Gameplay video thumbnail',link:r.video}]:[])];
  if(!candidates.length){placeholder();return outer}
  const img=el('img');img.loading='lazy';img.decoding='async';Object.assign(img.style,{...shared,objectFit:'contain',imageRendering:'auto'});a.append(img);let idx=0;
  function show(){const item=candidates[idx];if(!item){placeholder();return}kind.textContent=item.kind+(r.imageNote?' · '+r.imageNote:'');img.alt=(r.title||r.name||'Item')+' '+item.kind.toLowerCase();setLink(item.link||item.url,'Open '+item.kind.toLowerCase());img.src=item.url}
  img.addEventListener('error',()=>{idx++;show()});show();return outer
}
function marketInfo(r){const d=el('div',undefined,'meta');if(r.condition)d.append(el('div',r.condition));if(Number.isFinite(r.market)){const diff=r.market-r.price;const val=el('div','Market ≈ '+money(r.market)+(diff>8?' · '+money(diff)+' below':diff<-8?' · '+money(-diff)+' above':' · Near market'));if(diff>8)val.style.color='#20552b';else if(diff<-8)val.style.color='#8c402d';d.append(val)}return d}
function gameLinks(r){const d=el('div',undefined,'links');d.append(link(r.shopDirect?'Store':'Store search',r.shop),link(r.videoDirect?'Gameplay':'YouTube search',r.video),link('Screenshots',r.screenshots));return d}
function renderGames(l,host){const selected=new Set(read(l.id+':basket',l.defaultBasket??[...l.rows.filter(r=>[1,2,3,4,5,6,8].includes(r.rank)).map(r=>r.system+'|'+r.title)]));
const key=r=>r.system+'|'+r.title;
const preview=el('div',undefined,'preview');for(const r of [...l.rows].filter(r=>r.rank).sort((a,b)=>a.rank-b.rank)){const card=el('article',undefined,'pick');const im=gameImage(r);if(im)card.append(im);card.append(el('span','#'+r.rank+' · '+r.system,'number'),el('strong',r.title),el('span',money(r.price),'price'));if(r.condition||Number.isFinite(r.market))card.append(marketInfo(r));card.append(el('p',r.note),gameLinks(r));preview.append(card)}
host.append(el('h3','Top '+l.rows.filter(r=>r.rank).length+' picks'),preview);
const source=el('div',undefined,'source-links');for(const c of l.collections)source.append(link(c.label+' stock ↗',c.url));host.append(source);
host.append(el('h3','All recommendations','filters-title'));
const controls=el('div',undefined,'bar'),query=el('input');query.placeholder='Search games…';query.setAttribute('aria-label','Search games');
const systems=select('Console',[['','All consoles'],...[...new Set(l.rows.map(r=>r.system))].map(x=>[x,x])]);
const interests=select('Interest',[['','All interests'],['value','Value: $20 or less'],...(l.rows.some(r=>Number.isFinite(r.market))?[['below-market','Below market value']]:[]),...['Psychedelic','Music','Co-op','Versus','Take turns','Fantasy'].map(x=>[x,x]),['selected','Shopping basket']]);
const order=select('Sort games',[['recommended','Top picks first'],['price','Lowest price'],...(l.rows.some(r=>Number.isFinite(r.market))?[['market','Largest market discount']]:[]),['expensive','Highest price'],['title','Title A–Z'],['system','Console']]);
controls.append(query,systems,interests,order);host.append(controls);
const status=el('p','', 'status');status.setAttribute('role','status');host.append(status);
const wrap=el('div',undefined,'table-wrap'),table=el('table',undefined,'results'),head=el('thead'),tr=el('tr');
for(const [t,cls] of [['Buy','check'],['Game',''],['CAD',''],['Appeal',''],['Links','']])tr.append(el('th',t,cls));head.append(tr);table.append(head);const body=el('tbody');table.append(body);wrap.append(table);host.append(wrap);
const basket=el('div',undefined,'basket'),amount=el('div',undefined,'amount'),total=el('strong'),count=el('div',undefined,'meta');amount.append(total,count);
const copy=button('Copy basket',async()=>{const chosen=l.rows.filter(r=>selected.has(key(r)));const text=chosen.map(r=>r.title+' ('+r.system+') — '+money(r.price)).join('\n')+'\nTotal: '+money(chosen.reduce((n,r)=>n+r.price,0))+' CAD';try{await navigator.clipboard.writeText(text);copy.textContent='Copied';setTimeout(()=>copy.textContent='Copy basket',1500)}catch{window.prompt('Copy shopping list',text)}},'button primary');
basket.append(amount,copy,button('Clear',()=>{selected.clear();update();renderRows()}));host.append(basket);
function update(){save(l.id+':basket',[...selected]);const chosen=l.rows.filter(r=>selected.has(key(r)));total.textContent=money(chosen.reduce((n,r)=>n+r.price,0))+' CAD';count.textContent=chosen.length+' selected · Before tax and shipping';copy.disabled=!chosen.length}
function renderRows(){const q=query.value.toLowerCase().trim(),interest=interests.value;let rows=l.rows.filter(r=>(!systems.value||r.system===systems.value)&&(!q||[r.title,r.system,...r.tags].join(' ').toLowerCase().includes(q))&&(!interest||(interest==='selected'?selected.has(key(r)):interest==='value'?r.price<=20:interest==='below-market'?Number.isFinite(r.market)&&r.market-r.price>8:r.tags.includes(interest))));
rows.sort((a,b)=>{switch(order.value){case'market':return (Number.isFinite(b.market)?b.market-b.price:-Infinity)-(Number.isFinite(a.market)?a.market-a.price:-Infinity)||a.title.localeCompare(b.title);case'price':return a.price-b.price||a.title.localeCompare(b.title);case'expensive':return b.price-a.price;case'title':return a.title.localeCompare(b.title);case'system':return a.system.localeCompare(b.system)||a.title.localeCompare(b.title);default:return (a.rank??999)-(b.rank??999)||a.price-b.price||a.title.localeCompare(b.title)}});
status.textContent=rows.length+' of '+l.rows.length+' recommendations';body.replaceChildren();
for(const r of rows){const tr=el('tr'),check=el('td',undefined,'check'),cb=el('input');cb.type='checkbox';cb.checked=selected.has(key(r));cb.setAttribute('aria-label','Select '+r.title+' '+r.system);cb.addEventListener('change',()=>{cb.checked?selected.add(key(r)):selected.delete(key(r));update();if(interest==='selected')renderRows()});check.append(cb);const g=el('td',undefined,'game');const im=gameImage(r,true);if(im)g.append(im);g.append(el('strong',r.title),el('span',r.system,'meta'));if(r.image&&r.note)g.append(el('div',r.note,'meta'));const p=el('td',money(r.price),'price');if(r.condition||Number.isFinite(r.market))p.append(marketInfo(r));const tags=el('td',undefined,'tags');for(const t of r.tags)tags.append(badge(t));const links=el('td');links.append(gameLinks(r));tr.append(check,g,p,tags,links);body.append(tr)}
if(!rows.length){const tr=el('tr'),td=el('td','No games match.');td.colSpan=5;tr.append(td);body.append(tr)}}
query.addEventListener('input',renderRows);for(const s of [systems,interests,order])s.addEventListener('change',renderRows);update();renderRows();
}

function renderShopping(l,host){
 const rows=l.rows||[], key=r=>r.id||r.title, allTotal=rows.reduce((n,r)=>n+(Number.isFinite(r.price)?r.price:0),0);
 const saved=read(l.id+':basket',null), selected=new Set(saved??rows.map(key));
 const known=new Set(read(l.id+':known-items',rows.map(key)));
 for(const r of rows)if(!known.has(key(r)))selected.add(key(r));
 save(l.id+':known-items',rows.map(key));
 const title=el('div',undefined,'topline');
 title.append(el('h3','All recommendations'),el('span',rows.length+' books · '+money(allTotal)+' CAD before tax','price'));
 host.append(title);
 const source=el('div',undefined,'source-links');for(const c of l.collections||[])source.append(link(c.label+' ↗',c.url));host.append(source);
 const controls=el('div',undefined,'bar'),query=el('input');query.placeholder='Search books…';query.setAttribute('aria-label','Search books');
 const interest=select('Purchase priority',[['','All priorities'],...Array.from(new Set(rows.map(r=>r.priority).filter(Boolean))).map(p=>[p,p]),['selected','Shopping basket']]);
 const order=select('Sort books',[['recommended','Top picks first'],['price','Lowest price'],['expensive','Highest price'],['title','Title A–Z'],['author','Author A–Z']]);
 controls.append(query,interest,order);host.append(controls);
 const status=el('p','','status');status.setAttribute('role','status');host.append(status);
 const cards=el('div',undefined,'preview shopping-grid');host.append(cards);
 const basket=el('div',undefined,'basket'),amount=el('div',undefined,'amount'),total=el('strong'),count=el('div',undefined,'meta');amount.append(total,count);
 const copy=button('Copy basket',async()=>{const chosen=rows.filter(r=>selected.has(key(r)));const contents=chosen.map(r=>r.title+' — '+money(r.price)).join('\n')+'\nTotal: '+money(chosen.reduce((n,r)=>n+r.price,0))+' CAD';try{await navigator.clipboard.writeText(contents);copy.textContent='Copied';setTimeout(()=>copy.textContent='Copy basket',1500)}catch{window.prompt('Copy shopping list',contents)}},'button primary');
 basket.append(amount,copy,button('Select all',()=>{rows.forEach(r=>selected.add(key(r)));update();renderRows()}),button('Clear',()=>{selected.clear();update();renderRows()}));host.append(basket);
 function update(){save(l.id+':basket',[...selected]);const chosen=rows.filter(r=>selected.has(key(r)));total.textContent=money(chosen.reduce((n,r)=>n+r.price,0))+' CAD';count.textContent=chosen.length+' selected · Before tax';copy.disabled=!chosen.length}
 function renderRows(){
  const q=query.value.toLowerCase().trim(),filter=interest.value;
  const matching=rows.filter(r=>(!q||[r.title,r.author,r.year,r.priority,r.description].join(' ').toLowerCase().includes(q))&&(!filter||(filter==='selected'?selected.has(key(r)):r.priority===filter)));
  matching.sort((a,b)=>{switch(order.value){case'price':return a.price-b.price||a.title.localeCompare(b.title);case'expensive':return b.price-a.price||a.title.localeCompare(b.title);case'title':return a.title.localeCompare(b.title);case'author':return (a.author||'').localeCompare(b.author||'');default:return rows.indexOf(a)-rows.indexOf(b)}});
  status.textContent=matching.length+' of '+rows.length+' recommendations';cards.replaceChildren();
  for(const r of matching){
   const card=el('article',undefined,'pick shopping-pick');
   card.append(gameImage(r));
   const num=el('span','#'+(rows.indexOf(r)+1)+' · '+(r.year||''),'number');card.append(num,el('strong',r.title),el('div',r.author,'meta'));
   const price=el('div',undefined,'topline shopping-price');price.append(el('span',money(r.price),'price'),badge(r.priority||'Recommended'));card.append(price);
   if(r.stock)card.append(el('div',r.stock,'meta'));
   card.append(el('p',r.description));
   const controls=el('div',undefined,'shopping-actions'),label=el('label'),cb=el('input');cb.type='checkbox';cb.checked=selected.has(key(r));cb.setAttribute('aria-label','Select '+r.title);cb.addEventListener('change',()=>{cb.checked?selected.add(key(r)):selected.delete(key(r));update();if(filter==='selected')renderRows()});label.append(cb,document.createTextNode(' Add to basket'));controls.append(label);
   if(r.shop?.url)controls.append(link(r.shop.label||'Store',r.shop.url));card.append(controls);cards.append(card);
  }
  if(!matching.length)cards.append(el('p','No books match.','empty'));
 }
 query.addEventListener('input',renderRows);interest.addEventListener('change',renderRows);order.addEventListener('change',renderRows);update();renderRows();
}

function renderGeneric(l,host){const columns=l.columns||[{key:'title',label:'Item'},{key:'description',label:'Details'}];const q=el('input');q.placeholder='Search entries…';q.setAttribute('aria-label','Search entries');const bar=el('div',undefined,'bar');bar.append(q);host.append(bar);const wrap=el('div',undefined,'table-wrap'),tbl=el('table',undefined,'results'),head=el('thead'),tr=el('tr');columns.forEach(c=>tr.append(el('th',c.label)));head.append(tr);const b=el('tbody');tbl.append(head,b);wrap.append(tbl);host.append(wrap);function render(){b.replaceChildren();for(const r of (l.rows||[]).filter(r=>JSON.stringify(r).toLowerCase().includes(q.value.toLowerCase()))){const tr=el('tr');for(const c of columns){const v=r[c.key],td=el('td');if(c===columns[0])td.append(gameImage(r,true));if(v&&typeof v==='object'&&v.url)td.append(link(v.label||'Open',v.url));else td.append(document.createTextNode(Array.isArray(v)?v.join(', '):String(v??'')));tr.append(td)}b.append(tr)}}q.addEventListener('input',render);render()}
function openList(id,scroll=true){const l=catalog.find(l=>l.id===id);if(!l)return;active=l;const host=$('#detail');host.replaceChildren();host.hidden=false;const top=el('div',undefined,'topline');top.append(el('span',l.category+' · Updated '+l.updated,'meta'),button('Print list',()=>window.print(),'button screenonly'));host.append(top,el('h2',l.title),el('p',l.description,'meta'));for(const note of l.notes||[])host.append(el('p',note,'notice'));if(l.type==='games')renderGames(l,host);else if(l.type==='shopping')renderShopping(l,host);else renderGeneric(l,host);if(location.hash!=='#'+id)history.replaceState(null,'','#'+id);if(scroll)host.scrollIntoView({behavior:'smooth',block:'start'})}
$('#list-search').addEventListener('input',renderLibrary);$('#category').addEventListener('change',renderLibrary);$('#favorites').addEventListener('click',()=>{favsOnly=!favsOnly;$('#favorites').setAttribute('aria-pressed',String(favsOnly));$('#favorites').textContent=favsOnly?'★ Favourites':'☆ Favourites';renderLibrary()});
fetch('catalog.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Cannot load catalog');return r.json()}).then(data=>{catalog=data;for(const c of [...new Set(data.map(l=>l.category))].sort()){const o=el('option',c);o.value=c;$('#category').append(o)}renderLibrary();const id=location.hash.slice(1);if(id&&catalog.some(l=>l.id===id))openList(id,false);else if(catalog.length===1)openList(catalog[0].id,false)}).catch(()=>{$('#list-cards').textContent='Could not load lists. Please refresh to try again.'});
