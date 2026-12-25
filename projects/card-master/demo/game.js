'use strict';
const $=s=>document.querySelector(s), root=$('#game'), KEY='npi-cardmaster-playtest-01';
const A=['STR','DEX','END','INT','PER','MST'], labels=['Strength','Dexterity','Endurance','Intellect','Perception','Mastery'];
const R=[['Human','+1 STR, +1 PER',{STR:1,PER:1}],['Vaelari','+2 MST',{MST:2}],['Korrun','+2 END',{END:2}],['Nyreth','+2 PER',{PER:2}],['Sareth','+2 DEX',{DEX:2}],['Hollowborn','+2 INT',{INT:2}]];
const C=[['Harbinger','Offense & retaliation'],['Warden','Protection & punishment'],['Archivist','Knowledge & capacity'],['Oracle','Foresight & influence'],['Seeker','Discovery & adaptation'],['Transmuter','Combination & manipulation']];
const EC={Fire:'#f3956b',Water:'#6dbde9',Air:'#d1b3f2',Earth:'#d4ba71',Unbound:'#b7a8bb'};
const OPP={Fire:'Water',Water:'Fire',Air:'Earth',Earth:'Air'};
const S=[
{id:'spark',n:'Cinder Dart',e:'Fire',t:'Assault',r:0,c:1,v:8,kind:'hit',pic:5},
{id:'ember',n:'Ember Gate',e:'Fire',t:'Assault',r:1,c:2,v:12,kind:'hit',pic:5},
{id:'flame',n:'Sunblade',e:'Fire',t:'Assault',r:2,c:2,v:17,kind:'hit',pic:0},
{id:'tide',n:'Tidal Edge',e:'Water',t:'Assault',r:0,c:1,v:7,kind:'hit',pic:2},
{id:'ice',n:'Frozen Mirror',e:'Water',t:'Ward',r:1,c:1,v:9,kind:'block',pic:2},
{id:'heal',n:'Healing Spring',e:'Water',t:'Restoration',r:0,c:1,v:9,kind:'heal',pic:2},
{id:'storm',n:'Windlash',e:'Air',t:'Assault',r:0,c:1,v:7,kind:'hit',pic:3},
{id:'veil',n:'Veil of Winds',e:'Air',t:'Ward',r:0,c:1,v:7,kind:'block',pic:3},
{id:'sight',n:'Foresight',e:'Air',t:'Manipulation',r:1,c:1,v:2,kind:'draw',pic:3},
{id:'stone',n:'Stone Aegis',e:'Earth',t:'Ward',r:0,c:1,v:10,kind:'block',pic:0},
{id:'spike',n:'Earthspike',e:'Earth',t:'Assault',r:0,c:1,v:8,kind:'hit',pic:0},
{id:'quake',n:'Rift Quake',e:'Earth',t:'Assault',r:2,c:2,v:18,kind:'hit',pic:0},
{id:'vigor',n:'Inner Sun',e:'Fire',t:'Empowerment',r:1,c:1,v:4,kind:'emp',pic:5},
{id:'bind',n:'Grasping Roots',e:'Earth',t:'Hex',r:1,c:1,v:5,kind:'weak',pic:4},
{id:'nova',n:'Astral Tempest',e:'Air',t:'Assault',r:3,c:2,v:23,kind:'hit',pic:3},
{id:'ocean',n:'Ocean of Stars',e:'Water',t:'Restoration',r:3,c:2,v:25,kind:'heal',pic:2},
{id:'titan',n:'Titan Seal',e:'Earth',t:'Ward',r:4,c:2,v:28,kind:'block',pic:0}
];
const RAR=['Common','Uncommon','Rare','Epic','Relic'];
const IT=[
{id:'iron',n:'Iron Sword',type:'weapon',v:4,price:22},{id:'amber',n:'Amber Blade',type:'weapon',v:7,price:42},
{id:'leather',n:'Wayfarer Coat',type:'armor',v:2,price:20},{id:'mail',n:'Rune Mail',type:'armor',v:4,price:44},
{id:'tonic',n:'Restoration Tonic',type:'heal',v:20,price:12},{id:'stock',n:'Merchant’s Writ',type:'stock',v:1,price:14}
];
const EN=[{n:'Ashbound Sentinel',e:'Fire',hp:26,atk:11,art:0},{n:'Drowned Warden',e:'Water',hp:28,atk:10,art:2},{n:'Hollow Construct',e:'Unbound',hp:24,atk:12,art:0},{n:'Stone Revenant',e:'Earth',hp:30,atk:12,art:0}];
const boss={n:'The Gatekeeper',e:'Earth',hp:49,atk:15,art:0,boss:true};
const EVENTS={
hall:{title:'The Silent Passage',type:'Passage',pic:2,desc:'The walls pulse with a faint blue light. There is nothing here but the way forward.'},
door:{title:'The Hollow Door',type:'Door',pic:5,desc:'Ancient hinges stir. The open doorway leads deeper into the Vault.'},
fight:{title:'An Unwelcome Presence',type:'Encounter',pic:0,desc:'Something moves between the pillars. Its intent becomes clear as it turns toward you.'},
boss:{title:'The Gatekeeper',type:'Boss',pic:0,desc:'An ancient guardian bars your path. Destroy it to remove up to eight non-exit events from the deck.'},
treasure:{title:'The Amber Cache',type:'Treasure',pic:4,desc:'A chest of relics waits beneath a broken statue. Take its contents.'},
puzzle:{title:'The Four Seals',type:'Puzzle',pic:3,desc:'An inscription reads: “I devour all I touch, yet water brings my end. What Essence am I?”'},
quest:{title:'The Broken Reliquary',type:'Quest',pic:4,desc:'A fragment of a missing reliquary glows in the dust. Dorn at the pub sought these remnants.'},
npc:{title:'The Lost Merchant',type:'NPC',pic:1,desc:'A merchant in the dark offers a free common Sigil or a warning about the dungeon.'},
rest:{title:'A Quiet Shrine',type:'Rest',pic:3,desc:'A warm golden light beckons. Rest and recover 12 HP.'},
exit:{title:'The Far Gate',type:'Exit',pic:5,desc:'The stone arch opens onto daylight. The next settlement lies beyond.'}
};
const rand=n=>Math.floor(Math.random()*n), pick=a=>a[rand(a.length)], shuffle=a=>{let b=[...a];for(let i=b.length-1;i>0;i--){let j=rand(i+1);[b[i],b[j]]=[b[j],b[i]]}return b};
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const pos=i=>`${(i%3)*50}% ${Math.floor(i/3)*100}%`;
const btn=(label,action,cl='',disabled=false)=>`<button type="button" data-do="${action}" class="${cl}" ${disabled?'disabled':''}>${label}</button>`;
const art=(p,cl='')=>`<div class="area-art ${cl}" style="background-position:${pos(p)}" role="img" aria-label="Illustrated scene"></div>`;
const portrait=(which,i)=>`<span class="portrait" style="background-image:url(${which}.webp);background-position:${pos(i)}"></span>`;
const newState=()=>({scene:'intro',name:'',race:0,cls:0,stats:{},assigned:{},draws:[],sel:-1,gold:70,level:1,xp:0,hp:0,max:0,collection:[],items:[],gear:{weapon:2,armor:1},stock:[],quest:0,fragments:0,deck:[],event:null,notice:'',log:[],used:0,cleared:0,thin:0,round:1,turn:0,open:null});
let g=newState();
try{const saved=JSON.parse(localStorage.getItem(KEY));if(saved&&saved.scene&&Array.isArray(saved.collection))g=saved;}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(g))}catch(e){}}
function notify(s){g.notice=s;}
function log(s){g.log.unshift(s);g.log=g.log.slice(0,12);}
function change(scene){g.scene=scene;g.notice='';g.open=null;}
function stat(s){return (g.stats[s]||0)}
function cap(){return 8+stat('MST')*(g.level+1)}
function maxhp(){return 20+5*stat('END')+(g.level-1)*3}
function fixhp(){g.max=maxhp();g.hp=Math.min(g.hp,g.max)}
function addCard(id){if(g.collection.length>=cap()){notify('Your Sigil capacity is full. The extra Sigil could not be kept.');return false}g.collection.push(id);return true}
function packRarity(weights){let n=Math.random()*100;for(let i=0;i<weights.length;i++){n-=weights[i];if(n<0)return i}return 0}
function cardOfR(i){return pick(S.filter(s=>s.r===i)).id}
function stock(){return shuffle(IT.map(x=>x.id)).slice(0,3)}
function statDraw(){g.draws=Array.from({length:6},()=>({v:2+rand(4),bonus:Math.random()<.36?pick(['ANY',...A]):null}));g.assigned={};g.stats={};g.sel=-1;change('create')}
function assign(i){if(g.sel<0||Object.values(g.assigned).includes(g.sel)||g.assigned[A[i]]!==undefined)return;g.assigned[A[i]]=g.sel;g.sel=-1;}
function preStat(a){const d=g.draws[g.assigned[a]];if(!d)return null;let v=d.v+(d.bonus==='ANY'||d.bonus===a?1:0);for(let k of A){if(k!==a&&g.draws[g.assigned[k]]?.bonus===a)v++}return v+(R[g.race][2][a]||0)}
function finalize(){if(Object.keys(g.assigned).length!==6)return;g.stats=Object.fromEntries(A.map(a=>[a,preStat(a)]));g.name=g.name.trim()||'Wayfarer';g.max=maxhp();g.hp=g.max;g.collection=['spark','spark','ember','tide','stone','stone','heal','storm','veil','spike'];g.stock=stock();change('town');notify('You receive 10 starter Sigils, 70 gold, a worn blade, and a travel coat.');}
function xp(n){g.xp+=n;let thresholds=[0,100,300,600,1000,1500,2100,2800,3600,4500];while(g.level<10&&g.xp>=thresholds[g.level]){g.level++;g.stats.MST++;fixhp();g.hp=Math.min(g.max,g.hp+8);log('Level '+g.level+'! +1 Mastery for this playtest.');}}
function status(){return `<div class="status"><div class="hero-mini">${portrait('races',g.race)}<div><strong>${esc(g.name)}</strong><span>${R[g.race][0]} · ${C[g.cls][0]} · Lv ${g.level}</span></div></div><div class="metric hp"><b>${g.hp}/${g.max}</b> Health</div><div class="metric gold"><b>${g.gold}g</b> Gold</div><div class="metric sig"><b>${g.collection.length}/${cap()}</b> Sigils</div><div class="metric"><b>${g.xp}</b> XP</div></div>`}
function notice(){return g.notice?`<div class="notice">${esc(g.notice)}</div>`:''}
function logBox(){return `<div class="log">${g.log.map(x=>'<div>'+esc(x)+'</div>').join('')}</div>`}
function cardText(s){return ({hit:'Deal '+s.v+' damage',block:'Gain '+s.v+' Guard',heal:'Restore '+s.v+' HP',draw:'Draw '+s.v+' more Sigils',emp:'Gain +'+s.v+' damage this combat',weak:'Reduce next incoming attack by '+s.v})[s.kind]}
function card(id,act='',disabled=false){let s=S.find(x=>x.id===id);let attrs=act?`data-do="${act}" ${disabled?'disabled':''}`:'disabled';return `<button class="playcard ${act?'':'preview'}" style="--ec:${EC[s.e]}" ${attrs}><span class="cardart ${s.id==='ember'?'ember':''}" style="${s.id==='ember'?'':'background-position:'+pos(s.pic)}"><span class="cardcost">${s.c}</span></span><span class="cardbody"><small>${s.e} · ${s.t}</small><strong>${s.n}</strong><span>${cardText(s)}</span><span class="rare">${RAR[s.r]}</span></span></button>`}
function itemDesc(i){return ({weapon:'+'+i.v+' weapon damage',armor:i.v+' passive armor',heal:'Restore '+i.v+' HP',stock:'Add 1 random item to shop stock'})[i.type]}
function item(i,buy){return `<div class="itemcard"><b>${i.n}</b><span>${itemDesc(i)}</span><div class="divider">${btn(buy?'Buy · '+i.price+'g':'Use',buy?'item:'+i.id:'use:'+i.id,'',buy&&g.gold<i.price)}</div></div>`}
function side(){let tally={};for(let i of g.collection)tally[i]=(tally[i]||0)+1;return `<aside class="panel"><div class="row"><h3>Character card</h3><span class="badge">Lv ${g.level}</span></div><div class="stats">${A.map(a=>`<div class="stat">${a}<b>${stat(a)}</b></div>`).join('')}</div><p class="sub">Weapon +${g.gear.weapon} · Armor ${g.gear.armor} · Carry capacity ${cap()}</p><div class="divider"><div class="row"><h3>Sigil collection</h3><span class="badge">${g.collection.length}/${cap()}</span></div><div class="inventory">${Object.entries(tally).map(([k,n])=>`<span>${S.find(s=>s.id===k).n} ×${n}</span>`).join('')||'No Sigils remaining'}</div></div><div class="divider"><h3>Item pouch</h3>${g.items.length?g.items.map(id=>item(IT.find(x=>x.id===id),false)).join(''):'<p class="sub">No consumable items.</p>'}</div><div class="divider"><h3>Quest ledger</h3><p class="sub">${g.quest===0?'Speak to Dorn in the pub.':g.quest===1?'Broken Reliquary · '+g.fragments+'/2 fragments':'Broken Reliquary · Completed'}</p></div></aside>`}
function intro(){return `<section class="intro-grid"><div><div class="eyebrow">The Sigil System · Playtest 01</div><h1>Card Master</h1><p style="font:25px Georgia;color:var(--gold)">The world is broken.<br>Its magic survives in cards.</p><p>Draw your fate. Enter the town of Veyrath, build a finite collection of Sigils, and cross the Sunken Vault. Every spell you play is lost forever.</p>${btn('Begin your journey →','begin','primary')}<p class="sub">A short, randomized adventure. Your progress saves on this device.</p></div><div class="intro-art" role="img" aria-label="The shattered lands of Veyrath"></div></section>`}
function creation(){let n=Object.keys(g.assigned).length;return `<div class="screenhead"><div class="eyebrow">Character creation</div><h2>Draw your destiny</h2><p>Choose a race and class. Select a Stat Card, then the attribute to which you want to apply it.</p></div><div class="cols"><div class="stack"><div class="panel"><h3>Your ancestry</h3><div class="tiles" style="margin-top:9px">${R.map(([name,desc],i)=>`<button class="choice ${g.race===i?'selected':''}" data-do="race:${i}">${portrait('races',i)}<span class="label">${name}<span class="small">${desc}</span></span></button>`).join('')}</div></div><div class="panel"><h3>Your calling</h3><div class="tiles" style="margin-top:9px">${C.map(([name,desc],i)=>`<button class="choice ${g.cls===i?'selected':''}" data-do="cls:${i}">${portrait('classes',i)}<span class="label">${name}<span class="small">${desc}</span></span></button>`).join('')}</div></div></div><div class="stack"><div class="panel"><h3>Six cards of fate</h3><div class="draws">${g.draws.map((d,i)=>{let used=Object.values(g.assigned).includes(i);return `<button class="draw ${used?'used':''} ${g.sel===i?'selected':''}" data-do="select:${i}" ${used?'disabled':''}><span>STAT</span><b>${d.v}</b><span>${d.bonus?'+1 '+(d.bonus==='ANY'?'ANY':d.bonus):'—'}</span></button>`}).join('')}</div><p class="sub">A +1 ANY applies to the assigned stat. A named +1 applies to that attribute. Race bonuses are added separately.</p><div class="stats">${A.map((a,i)=>`<button class="stat ${g.sel>=0&&g.assigned[a]===undefined?'available':''}" data-do="assign:${i}" ${g.sel<0||g.assigned[a]!==undefined?'disabled':''} title="${labels[i]}">${a}<b>${preStat(a)??'—'}</b></button>`).join('')}</div><div class="row"><span class="sub">${n}/6 allocated</span>${btn('Undo all','undo','quiet',n===0)}</div></div><div class="panel"><label for="charname" class="eyebrow">Name your character</label><input id="charname" class="input" maxlength="24" placeholder="Wayfarer" value="${esc(g.name)}"><p class="sub" style="margin:8px 0">Mastery increases how many Sigils you can carry.</p>${btn('Enter Veyrath →','finalize','primary',n!==6)}</div></div></div>`}
function town(){const head=`<div class="screenhead"><div class="eyebrow">Settlement card · Veyrath</div><h2>Veyrath — The Lantern Quarter</h2></div>`;
let content='';
if(!g.open){content=`<div class="panel"><div class="event-grid">${art(1)}<div><div class="event-type">Settlement</div><h3>The last light before the Vault</h3><p>The merchant’s lanterns illuminate the ruins. Gather supplies before you open the Sunken Vault.</p></div></div><div class="town-actions">${[['Inn','Rest and recover','inn'],['Pub','Rumors and quests','pub'],['Sigil shop','Randomized packs','cards'],['Item shop','Equipment and stock','items']].map(([t,d,k])=>`<button data-do="open:${k}"><b>${t}</b><small>${d}</small></button>`).join('')}</div><div class="divider">${btn('Open the Sunken Vault →','enter','primary')}</div>${notice()}</div>`;}
else {let title={inn:'The Lantern Inn',pub:'Dorn’s Pub',cards:'The Sigil Merchant',items:'The Item Merchant'}[g.open];
let details='';
if(g.open==='inn')details=`<p>Restore all health for 8 gold.</p><div class="choices">${btn('Rest · 8g','restTown','primary',g.gold<8||g.hp===g.max)}</div>`;
if(g.open==='pub')details=`<div class="event-grid">${portrait('races',0)}<div><h3>Dorn, relic hunter</h3><p>“Find the two fragments of the Broken Reliquary. Each lies somewhere in the Sunken Vault. Retrieve both and the Vault will yield its secrets.”</p></div></div><div class="choices">${g.quest===0?btn('Accept quest','questAccept','primary'):'<span class="badge">Quest accepted</span>'}</div><p class="sub">Rumor: solving a puzzle removes non-exit cards. The Gatekeeper removes even more. The exit can appear on any draw.</p>`;
if(g.open==='cards')details=`<p>Each cache contains 5 random Sigils. More expensive packs improve your odds of rare cards.</p><div class="town-actions">${PACKS.map((p,i)=>`<button class="pack" data-do="pack:${i}" ${g.gold<p.price||g.collection.length+5>cap()?'disabled':''}><strong>${p.n}</strong><span>${p.desc}</span><b>${p.price}g</b></button>`).join('')}</div>${g.collection.length+5>cap()?'<p class="sub" style="margin-top:8px">Not enough capacity for a full pack.</p>':''}${g.lastPack?.length?`<div class="divider"><h3>Unsealed cache</h3><div class="card-list" style="margin-top:8px">${g.lastPack.map(id=>card(id)).join('')}</div></div>`:''}`;
if(g.open==='items')details=`<p>Stock is randomly drawn and remains fixed until the expedition ends. Merchant’s Writs or the paid service add one random item.</p><div class="stack" style="margin-top:10px">${g.stock.length?g.stock.map(id=>item(IT.find(i=>i.id===id),true)).join(''):'<p>Out of stock.</p>'}</div><div class="divider">${btn('Add random item · 10g','stock','',g.gold<10)}</div>`;
content=`<div class="panel"><div class="row"><h2>${title}</h2>${btn('← Town','backTown','quiet')}</div><div class="divider">${details}</div>${notice()}</div>`;}
return head+status()+`<div class="cols">${content}${side()}</div>`}
const PACKS=[{n:'Wanderer’s Cache',price:25,weights:[90,10,0,0,0],desc:'90% common · 10% uncommon'},{n:'Adventurer’s Cache',price:50,weights:[60,30,10,0,0],desc:'10% rare · 30% uncommon'},{n:'Master’s Cache',price:100,weights:[25,40,25,5,5],desc:'Chance at epic and relic'},{n:'Aethren Cache',price:250,weights:[0,30,45,20,5],desc:'No common Sigils'}];
function enter(){g.deck=shuffle(['hall','door','fight','fight','fight','boss','treasure','treasure','puzzle','quest','quest','npc','rest','exit']);g.event=null;g.cleared=0;g.thin=0;g.log=[];change('dungeon');notify('The Vault deck is shuffled. There is one Exit Card. You cannot backtrack.');}
function thin(n){let remove=0;while(n--){let choices=g.deck.map((e,i)=>e!=='exit'?i:-1).filter(i=>i>=0);if(!choices.length)break;g.deck.splice(pick(choices),1);remove++}g.thin+=remove;return remove}
function next(){if(g.event&&!g.resolved||!g.deck.length)return;g.event=g.deck.shift();g.resolved=false;g.notice='';g.cleared++;}
function resolve(s){g.resolved=true;notify(s)}
function dungeon(){let e=EVENTS[g.event],odds=g.deck.includes('exit')?Math.round(100/g.deck.length):0;let content='';
if(!e)content=`<div class="event-grid">${art(2)}<div><div class="event-type">Dungeon card</div><h2>The Sunken Vault</h2><p>Draw a card. Each one is a new event; the past is sealed behind you.</p></div></div><div class="divider">${btn('Draw first event','drawEvent','primary')}</div>`;
else {let options='';
if(g.resolved)options=btn('Draw next event →','drawEvent','primary');
else if(['hall','door'].includes(g.event))options=btn('Continue forward','resolve');
else if(['fight','boss'].includes(g.event))options=btn('Enter combat','fight','primary');
else if(g.event==='treasure')options=btn('Open treasure','treasure','primary');
else if(g.event==='puzzle')options=`<div class="choices">${['Fire','Water','Air','Earth'].map(x=>btn(x,'puzzle:'+x)).join('')}</div>`;
else if(g.event==='quest')options=btn(g.quest===1?'Claim the fragment':'Inspect relic','fragment','primary');
else if(g.event==='npc')options=btn('Accept a Sigil','npcCard')+btn('Hear the warning','npcRumor');
else if(g.event==='rest')options=btn('Rest at shrine','shrine');
else if(g.event==='exit')options=btn('Cross into the next town','exit','primary');
content=`<div class="event-grid">${art(e.pic)}<div><div class="event-type">${e.type} card</div><h2>${e.title}</h2><p>${e.desc}</p></div></div><div class="divider choices">${options}</div>`;}
return `<div class="screenhead"><div class="eyebrow">Dungeon expedition</div><h2>The Sunken Vault</h2></div>${status()}<div class="cols"><div class="stack"><div class="panel"><div class="deck"><div class="back">✦</div><div><h3>${g.deck.length} cards remaining</h3><p class="sub">${g.event==='exit'?'Exit revealed':odds+'% chance of drawing the Exit next'} · ${g.thin} thinned · ${g.cleared} events drawn</p></div></div></div><div class="panel">${content}${notice()}${logBox()}</div></div>${side()}</div>`}
function startBattle(){g.enemy=structuredClone(g.event==='boss'?boss:pick(EN));g.enemy.max=g.enemy.hp;g.enemy.block=0;g.round=1;g.focus=3;g.guard=0;g.emp=0;g.weak=0;g.last=null;g.combo=0;g.draw=shuffle(g.collection);g.discard=[];g.hand=[];g.log=[];g.intent='attack';g.intentDmg=g.enemy.atk;g.scene='battle';g.notice='';drawHand(5);log(g.enemy.n+' prepares an attack.');}
function drawHand(n){while(n--){if(!g.draw.length){if(!g.discard.length)break;g.draw=shuffle(g.discard);g.discard=[]}g.hand.push(g.draw.shift())}}
function multiplier(e){return g.last===e?Math.min(3,1+0.5*g.combo):1}
function affinity(s){return g.enemy.e==='Unbound'?1:s.e===OPP[g.enemy.e]?1.5:s.e===g.enemy.e?.5:1}
function attack(d){let blocked=Math.min(g.enemy.block,d);g.enemy.block-=blocked;d-=blocked;g.enemy.hp=Math.max(0,g.enemy.hp-d);return d}
function finishBattle(){let enemy=g.enemy;g.gold+=enemy.boss?35:15;xp(enemy.boss?90:45);let id=cardOfR(enemy.boss?2:0);let gain=addCard(id);let n=enemy.boss?thin(8):0;g.scene='reward';g.reward={name:enemy.n,gold:enemy.boss?35:15,xp:enemy.boss?90:45,id,gain,n};g.resolved=true;g.notice='';}
function hitCheck(){if(g.enemy.hp<=0){finishBattle();return true}return false}
function doCard(i){const id=g.hand[i],s=S.find(x=>x.id===id);if(!s||g.focus<s.c)return;g.focus-=s.c;g.hand.splice(i,1);let ci=g.collection.indexOf(id);if(ci>=0)g.collection.splice(ci,1);g.used++;let m=multiplier(s.e);g.combo=g.last===s.e?g.combo+1:1;g.last=s.e;let v=Math.round(s.v*m),result='';
if(s.kind==='hit'){let dmg=attack(Math.round((s.v*m+g.emp)*affinity(s)));result=dmg+' damage';}
if(s.kind==='block'){g.guard+=v;result='+'+v+' Guard';}
if(s.kind==='heal'){const old=g.hp;g.hp=Math.min(g.max,g.hp+v);result='+'+(g.hp-old)+' HP';}
if(s.kind==='draw'){drawHand(v);result='draw '+v;}
if(s.kind==='emp'){g.emp+=v;result='+'+v+' combat damage';}
if(s.kind==='weak'){g.weak+=v;result='weaken next attack by '+v;}
log(s.n+' · '+result+(m>1?' · '+m+'× Resonance':'')+'. Sigil consumed.');hitCheck()}
function basic(t){if(g.focus<1)return;g.focus--;if(t==='attack'){let d=attack(stat('STR')+g.gear.weapon+g.emp);log('Weapon attack · '+d+' damage.');hitCheck()}else if(t==='guard'){let n=4+g.gear.armor;g.guard+=n;log('Guard · +'+n+' block.')}else{g.guard+=Math.max(3,stat('DEX'));log('Evade · +'+Math.max(3,stat('DEX'))+' mitigation.')}} 
function endRound(){let e=g.enemy;if(g.intent==='attack'){let d=Math.max(0,g.intentDmg-g.guard-g.gear.armor-g.weak);g.hp=Math.max(0,g.hp-d);log(e.n+' strikes for '+d+' HP after mitigation.');g.weak=0;}else if(g.intent==='defend'){e.block+=7;log(e.n+' raises 7 armor.')}else{e.atk+=3;log(e.n+' empowers its attacks by 3.')}if(!g.hp){change('dead');return}g.discard.push(...g.hand);g.hand=[];g.focus=3;g.guard=0;g.last=null;g.combo=0;g.round++;let intents=['attack','attack','defend','empower'];g.intent=g.round%3===0?'attack':pick(intents);g.intentDmg=e.atk+(e.boss&&g.round%3===0?4:0);drawHand(5)}
function battle(){let e=g.enemy;let intent=g.intent==='attack'?'Attack · '+g.intentDmg+' damage':g.intent==='defend'?'Defend · +7 armor':'Empower · +3 attack';return `<div class="screenhead"><div class="eyebrow">Combat · Round ${g.round}</div><h2>${e.n}</h2></div>${status()}<div class="battle"><div class="panel"><div class="row"><div><h3>Your hand</h3><p class="sub">Played Sigils are permanently consumed.</p></div><div><div class="focus" aria-label="${g.focus} of 3 focus">${[1,2,3].map(n=>`<i class="${n<=g.focus?'on':''}"></i>`).join('')}</div><span class="sub">Focus ${g.focus}/3</span></div></div><div class="row" style="margin:12px 0"><span class="badge">Guard ${g.guard} + ${g.gear.armor} armor</span><span class="badge">${g.last?g.last+' resonance · next '+multiplier(g.last)+'×':'No active Resonance'}</span><span class="badge">Draw ${g.draw.length} · Discard ${g.discard.length}</span></div><div class="card-list">${g.hand.length?g.hand.map((id,i)=>card(id,'play:'+i,g.focus<S.find(x=>x.id===id).c)).join(''):'<p>No cards in hand. Basic actions remain available.</p>'}</div><div class="battle-actions">${btn('Weapon attack · '+(stat('STR')+g.gear.weapon+g.emp),'basic:attack','',g.focus<1)}${btn('Guard · '+(4+g.gear.armor),'basic:guard','',g.focus<1)}${btn('Evade · '+Math.max(3,stat('DEX')),'basic:evade','',g.focus<1)}${btn('End turn →','end','primary')}</div><p class="sub" style="margin-top:10px">Basic actions cost 1 Focus and never consume cards. Unplayed cards are recycled. Opposite Essence deals 1.5× damage; matching Essence deals 0.5×.</p>${logBox()}</div><aside class="enemycard">${art(e.art)}<div><div class="event-type" style="color:var(--red)">Enemy card · ${e.e}</div><h3>${e.n}</h3><div class="meter"><span style="width:${e.hp/e.max*100}%"></span></div><p class="sub">${e.hp}/${e.max} HP · ${e.block} armor</p></div><div class="intent">${intent}</div><p class="sub">Weakness: ${OPP[e.e]||'None'}${g.weak?' · Weakened '+g.weak:''}</p></aside></div>`}
function reward(){let r=g.reward;return `<div class="screenhead"><div class="eyebrow">Victory · Reward cards</div><h2>${r.name} defeated</h2></div>${status()}<div class="cols"><div class="panel"><div class="event-grid">${art(4)}<div><h3>Spoils of battle</h3><p>${r.gold} gold · ${r.xp} XP${r.n?' · '+r.n+' dungeon cards removed':''}</p><p class="sub">${r.gain?'A Sigil is added to your collection.':'Your collection was full; the Sigil could not be kept.'}</p></div></div><div class="card-list" style="margin-top:14px;max-width:200px">${card(r.id)}</div><div class="divider">${btn('Return to the dungeon →','returnDungeon','primary')}</div></div>${side()}</div>`}
function endScreen(dead=false){return `<div class="intro-grid"><div><div class="eyebrow">${dead?'Journey ended':'Expedition complete'}</div><h1>${dead?'The Vault claims another.':'The Far Gate opens.'}</h1><p>${dead?'Your health is depleted. Begin a new journey and try a different approach.':'You have reached the next town, Lysmere. The Sunken Vault is behind you.'}</p><div class="panel"><div class="stats"><div class="stat">Events<b>${g.cleared}</b></div><div class="stat">Thinned<b>${g.thin}</b></div><div class="stat">Sigils spent<b>${g.used}</b></div></div><p>${g.collection.length} Sigils saved · ${g.gold} gold · ${g.xp} XP</p></div><div class="choices">${btn('Start another journey','new','primary')}</div></div>${art(dead?0:5,'large-art')}</div>`}
function render(){root.innerHTML=({intro,create:creation,town,dungeon,battle,reward,dead:()=>endScreen(true),win:()=>endScreen(false)}[g.scene]||intro)();save();}
function action(a){let [k,v]=a.split(':');let i=Number(v);switch(k){
case'new':g=newState();break;
case'begin':statDraw();break;
case'race':g.race=i;break;
case'cls':g.cls=i;break;
case'select':g.sel=i;break;
case'assign':assign(i);break;
case'undo':g.assigned={};g.sel=-1;break;
case'finalize':finalize();break;
case'open':g.open=v;g.notice='';g.lastPack=[];break;
case'backTown':g.open=null;g.notice='';break;
case'restTown':if(g.gold>=8){g.gold-=8;g.hp=g.max;notify('You wake restored.')};break;
case'questAccept':g.quest=1;notify('Quest accepted: find both relic fragments.');break;
case'pack':{let p=PACKS[i];if(g.gold<p.price||g.collection.length+5>cap())break;g.gold-=p.price;g.lastPack=Array.from({length:5},()=>cardOfR(packRarity(p.weights)));g.collection.push(...g.lastPack);notify('Five random Sigils added to your collection.');break}
case'item':{let it=IT.find(x=>x.id===v);if(!it||g.gold<it.price||!g.stock.includes(v))break;g.gold-=it.price;g.stock.splice(g.stock.indexOf(v),1);if(['weapon','armor'].includes(it.type)){g.gear[it.type]=Math.max(g.gear[it.type],it.v);notify(it.n+' equipped (best gear retained).')}else{g.items.push(v);notify(it.n+' added to your pouch.')}break}
case'use':{let it=IT.find(x=>x.id===v);if(!g.items.includes(v)||!it)break;if(it.type==='heal'){g.hp=Math.min(g.max,g.hp+it.v);notify('Recovered health.')}else if(it.type==='stock'){g.stock.push(pick(IT).id);notify('One random item added to shop stock.')}g.items.splice(g.items.indexOf(v),1);break}
case'stock':if(g.gold>=10){g.gold-=10;let it=pick(IT);g.stock.push(it.id);notify(it.n+' added to existing stock.')}break;
case'enter':enter();break;
case'drawEvent':next();break;
case'resolve':resolve('You move deeper into the Vault.');break;
case'fight':startBattle();break;
case'treasure':{let gold=12+rand(13),id=cardOfR(Math.random()<.25?1:0);g.gold+=gold;let ok=addCard(id);resolve('Found '+gold+' gold'+(ok?' and '+S.find(s=>s.id===id).n:'; collection full')+'.');break}
case'puzzle':if(v==='Fire'){let n=thin(3);xp(25);resolve('Correct. The seal opens. '+n+' non-exit cards removed; +25 XP.')}else resolve('The seal remains closed. No cards removed.');break;
case'fragment':if(g.quest===1){g.fragments++;if(g.fragments>=2){g.quest=2;let n=thin(5);g.gold+=25;xp(50);resolve('Quest complete! +25 gold, +50 XP, '+n+' non-exit cards removed.')}else resolve('Fragment recovered: '+g.fragments+'/2.')}else resolve('The relic is silent. You have no active quest.');break;
case'npcCard':{let id=cardOfR(0);let ok=addCard(id);resolve(ok?'The merchant gifts you '+S.find(s=>s.id===id).n+'.':'No capacity for the merchant’s gift.');break}
case'npcRumor':resolve('“The exit is always in the deck. You can reach it without fighting the Gatekeeper.”');break;
case'shrine':g.hp=Math.min(g.max,g.hp+12);resolve('The shrine restores health.');break;
case'exit':change('win');break;
case'play':doCard(i);break;
case'basic':basic(v);break;
case'end':endRound();break;
case'returnDungeon':g.scene='dungeon';g.notice='Victory! Continue forward.';break;
}render()}
root.addEventListener('click',e=>{let b=e.target.closest('[data-do]');if(!b||b.disabled)return;action(b.dataset.do);});
root.addEventListener('input',e=>{if(e.target.id==='charname'){g.name=e.target.value;save()}});
$('#reset').addEventListener('click',()=>{if(g.scene==='intro'||confirm('Abandon this journey and begin again?')){g=newState();render()}});
render();
