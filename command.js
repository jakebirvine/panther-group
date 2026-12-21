const el=id=>document.getElementById(id);
const chart=el('chart'),ctx=chart.getContext('2d'),map=new Image();
const names={supply:'Supply drop',mortar:'Artillery',air:'Airstrike'};
const choices=[...document.querySelectorAll('[data-kind]')];
const local=location.hostname==='127.0.0.1';
let url=local?'http://127.0.0.1:8710':'';
let units=[],live=false,kind='supply',target=null,last=null,drop=null,wait={},busy=false;
let w,h,scale,cx=1950,cz=2100,zoom=1,grid=true,drag=null;
const span=4000.32; // 5 tiles, 256 logical pixels each, 12.501 m per pixel at zoom zero, level 2
const xy=(x,z)=>[w/2+(x-cx)*scale,h/2+(cz-z)*scale];
const world=(a,b)=>[cx+(a-w/2)/scale,cz-(b-h/2)/scale];
const coord=(x,z)=>'E '+Math.round(x).toString().padStart(4,'0')+'  N '+Math.round(z).toString().padStart(4,'0');
const clamp=v=>Math.min(3950,Math.max(0,v));
function paint(){
 if(!chart.clientWidth||!chart.clientHeight)return;
 const d=window.devicePixelRatio||1;
 w=chart.clientWidth;h=chart.clientHeight;
 if(chart.width!==Math.round(w*d)||chart.height!==Math.round(h*d)){chart.width=Math.round(w*d);chart.height=Math.round(h*d)}
 ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
 scale=Math.min(w/3900,h/3270)*zoom;
 const [l,t]=xy(-50,span-50),size=span*scale;
 if(map.naturalWidth)ctx.drawImage(map,l,t,size,size);
 ctx.font='11px monospace';ctx.fillStyle='#ffffffaa';
 if(grid){
 ctx.strokeStyle='#f0efe52e';ctx.lineWidth=1;ctx.beginPath();
 for(let v=0;v<=4000;v+=zoom>=3?100:500){
 const [a,b]=xy(v,v);ctx.moveTo(a,0);ctx.lineTo(a,h);ctx.moveTo(0,b);ctx.lineTo(w,b);
 if(v%500===0){if(a>55&&a<w-45)ctx.fillText(v,a+4,15);if(b>53&&b<h-50)ctx.fillText(v,w-31,b-4)}
 }ctx.stroke();
 }
 ctx.fillStyle='#fff';ctx.textAlign='center';ctx.fillText('N',w-25,21);ctx.fillText('▲',w-25,34);
 const length=zoom>=3?100:500;
 ctx.fillRect(w/2-length*scale/2,h-19,length*scale,2);ctx.fillText(length+' m',w/2,h-25);
 for(const u of units){
 const [a,b]=xy(u.x,u.z);
 ctx.save();ctx.translate(a,b);ctx.rotate(u.yaw*Math.PI/180);
 ctx.beginPath();ctx.moveTo(0,-13);ctx.lineTo(9,9);ctx.lineTo(0,5);ctx.lineTo(-9,9);ctx.closePath();
 ctx.fillStyle='#75deff';ctx.strokeStyle='#101820';ctx.lineWidth=2;ctx.fill();ctx.stroke();ctx.restore();
 label(u.name,a,b-22,'#a9e7ff');
 }
 const markers=[last,target];
 if(drop && drop.id!==last?.id && (drop.active||drop.phase==='landed'))markers.unshift({...drop,kind:'supply'});
 for(const p of markers){
 if(!p)continue;
 const [a,b]=xy(p.x,p.z),color=p===target?'#ffd75f':'#ffffff';
 ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.arc(a,b,13,0,Math.PI*2);
 for(let i=0;i<4;i++){let r=i*Math.PI/2;ctx.moveTo(a+7*Math.cos(r),b+7*Math.sin(r));ctx.lineTo(a+20*Math.cos(r),b+20*Math.sin(r))}
 ctx.stroke();
 const cargo=p.kind==='supply'&&drop?.id===p.id&&drop?.active;
 if(cargo){
  ctx.beginPath();ctx.arc(a,b,8,Math.PI,2*Math.PI);ctx.lineTo(a+3,b+5);ctx.lineTo(a-3,b+5);ctx.closePath();ctx.fillStyle='#f4c84c';ctx.fill();
 }
 label(p===target?'TARGET':cargo?'RESUPPLY '+drop.h+' m':names[p.kind].toUpperCase(),a,b+34,color)
 }
 drawSplash();ctx.textAlign='left';
}
function label(s,a,b,c){const width=ctx.measureText(s).width+12;ctx.fillStyle='#111419ef';ctx.fillRect(a-width/2,b-13,width,19);ctx.fillStyle=c;ctx.fillText(s,a,b)}
function focusAt(f,a=w/2,b=h/2){
 const [x,z]=world(a,b);zoom=Math.max(1,Math.min(12,zoom*f));scale=Math.min(w/3900,h/3270)*zoom;
 cx=clamp(x-(a-w/2)/scale);cz=clamp(z+(b-h/2)/scale);paint()
}
el('plus').onclick=()=>focusAt(1.5);el('minus').onclick=()=>focusAt(1/1.5);
el('home').onclick=()=>{cx=1950;cz=2100;zoom=1;paint()};
el('grid').onclick=()=>{grid=!grid;el('grid').setAttribute('aria-pressed',grid);paint()};
chart.onwheel=e=>{e.preventDefault();focusAt(e.deltaY<0?1.2:1/1.2,e.offsetX,e.offsetY)};
chart.onpointerdown=e=>{chart.setPointerCapture(e.pointerId);drag=[e.offsetX,e.offsetY,cx,cz]};
chart.onpointermove=e=>{
 const a=e.offsetX,b=e.offsetY;el('coords').textContent=coord(...world(a,b));
 if(!drag)return;
 cx=clamp(drag[2]-(a-drag[0])/scale);cz=clamp(drag[3]+(b-drag[1])/scale);paint()
};
function aim(x,z){target=x>=0&&x<=3950&&z>=0&&z<=3950?{x:Math.round(x),z:Math.round(z)}:null;render()}
chart.onpointerup=e=>{if(drag&&Math.hypot(e.offsetX-drag[0],e.offsetY-drag[1])<5)aim(...world(e.offsetX,e.offsetY));drag=null};
chart.onpointercancel=()=>drag=null;
chart.onkeydown=e=>{
 if(['+','=','-'].includes(e.key))focusAt(e.key==='-'?0.7:1.4);
 if(!e.key.startsWith('Arrow'))return;
 e.preventDefault();const s=e.shiftKey?1:10;
 aim(clamp((target?.x??cx)+s*((e.key==='ArrowRight')-(e.key==='ArrowLeft'))),clamp((target?.z??cz)+s*((e.key==='ArrowUp')-(e.key==='ArrowDown'))))
};
choices.forEach((b,i)=>b.onclick=()=>{kind=b.dataset.kind;document.querySelector('.row span').textContent='0'+(i+1)+' / 03';render()});
el('clear').onclick=()=>aim(-1,-1);
function render(){
 el('link').textContent=live?'LIVE  //  VERIFIED':'LOCKED';
 el('link').classList.toggle('live',live);
 choices.forEach(b=>{const k=b.dataset.kind;b.setAttribute('aria-pressed',k===kind);b.querySelector('b').textContent=wait[k]?wait[k]+'s':k===kind?'✓':''});
 el('aim').textContent=target?coord(target.x,target.z):'Select a point on land';
 const airborne=drop?.active;
 el('cargo').hidden=!drop;
 if(drop){
  el('flight').textContent=({released:'FREE FALL',descending:'UNDER CANOPY',landed:'LANDED',failed:'FAILED',blocked:'BLOCKED'})[drop.phase];
  el('dropinfo').textContent=airborne?drop.h+' m above ground · '+drop.eta+'s left':coord(drop.x,drop.z)+(drop.phase==='landed'?' · Delivered':' · Select open ground');
  el('descent').hidden=!airborne;
  el('descent').value=600-drop.h;
  if(airborne)choices[0].querySelector('b').textContent=drop.eta+'s';
 }
 el('send').disabled=(kind==='supply'&&airborne)||busy||!target||!!wait[kind]||last?.status==='Pending';
 el('send').textContent=busy?'Sending…':'Confirm '+names[kind];
 el('result').textContent=last?[last.actor,names[last.kind],coord(last.x,last.z),last.status,outcome(last)].filter(Boolean).join(' · '):live?'Confirmed orders affect the live game.':'';
 el('count').textContent=String(units.length).padStart(2,'0');
 const list=el('roster');
 if(list.dataset.ids!==JSON.stringify(units.map(u=>[u.id,u.name]))+live){
 list.dataset.ids=JSON.stringify(units.map(u=>[u.id,u.name]))+live;
 list.textContent=units.length?'':live?'Waiting for players to spawn.':'No live positions.';
 units.forEach(u=>{const b=document.createElement('button');b.textContent='▲  '+u.name;b.onclick=()=>{const p=units.find(v=>v.id===u.id);if(p){cx=p.x;cz=p.z;zoom=3;paint()}};list.append(b)})
 }
 paint()
}
function update(data){
 if(live!==data.live){target=null;last=null}
 live=data.live;drop=live?data.drop:null;units=live?data.units:[];wait=live?data.wait:{};last=live?data.last:null;roomUpdate(data);
 render()
}
const station=el('station'),gate=el('gate');
const site='https://panthergroup.community';
let token='',seq=0,expires=0,timer,epoch=0;
const callback=new URLSearchParams(location.search);
if(callback.has('code')||callback.has('error'))history.replaceState(null,'',location.pathname);
const messages={
 full:['Station full','All four seats are occupied. This page will retry automatically when a seat opens.'],
 login:['Command sign-in','Use your Discord account to get started. Allow access to your profile and server membership so we can check your Panther Group Command Station role.'],
 link:['Link your Bohemia ID','Spawn on the Panther server, then enter your player name here. A private hint in Reforger will show your code. Stay connected until you verify it.'],
 role:['Command Station role required','Join Panther Group on Discord and ask staff for the free Command Station role. This page checks again automatically.'],
 roleOffline:['Discord check unavailable','Access stays locked until Discord confirms your Command Station role. Retrying automatically.'],
 playing:['You’re in the game','Your account is linked. Disconnect from the server to unlock this station. This page checks automatically.'],
 pending:['Checking game identities','A connected player has no verified Bohemia ID yet. Command stays locked while the roster is incomplete.'],
 offline:['Server unavailable','Live command is locked. This page will retry automatically.'],
 setup:['Discord setup pending','The administrator needs to finish connecting Discord. Command access is locked.'],
 checking:['Checking access','Contacting the command server…']
};
function account(name){
 document.querySelector('.account').hidden=!token;
 el('identity').textContent=name?'Discord · '+name:'';
}
function lock(reason,info={}){
 station.hidden=true;gate.hidden=false;
 if(live||units.length||last||target||el('audit').open){update({live:false});el('coords').textContent='E —  N —'}
 account(info.name);
 const pending=reason==='link'&&info.server!=='ready';
 const key=pending?info.server:reason;
 const [title,body]=messages[key]||messages.offline;
 el('access-title').textContent=title;el('explain').textContent=body;
 el('link').classList.remove('live');el('link').textContent=reason==='playing'?'IN GAME  //  LOCKED':'LOCKED';
 el('discord').hidden=!['login','setup'].includes(reason);
 el('discord').disabled=reason!=='login';
 el('pair').hidden=reason!=='link'||pending;
 if(!['link','checking','roleOffline','offline','pending'].includes(reason)){el('verify').hidden=true;el('pin').value='';el('callsign').value=''}
 if(reason==='roleOffline'&&info.retry>0)el('explain').textContent='Discord has temporarily limited role checks. Retrying in '+info.retry+' seconds. Keep this tab open.';
 if(['playing','role','roleOffline'].includes(reason))el('notice').textContent='';
}
async function api(path,body){
 if(!url||Date.now()>=expires)throw Error('offline');
 const headers=token?{Authorization:'Bearer '+token}:{};
 if(body)headers['Content-Type']='application/json';
 const res=await fetch(url+path,{headers,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(path==='/auth/finish'?18000:4500),method:body?'POST':'GET',body:body?JSON.stringify(body):undefined});
 return {status:res.status,data:await res.json()};
}
function clearSession(){disconnect();token='';sessionStorage.removeItem('pg-session');epoch++;seq++}
function apply({status,data}){
 if(status===401){clearSession();lock('login');return}
 if(status===403){lock(data.reason,data);return}
 if((status===200||status===202||status===409)&&data.live){
  account(data.name||el('identity').textContent.replace(/^Discord · /,''));
  gate.hidden=true;station.hidden=false;update(data);return
 }
 lock('offline')
}
let channel;
const cloud='https://panther-command.jakebirvine.workers.dev';
function disconnect(){
 const old=channel;
 channel=null;
 if(old){old.onclose=null;old.close()}
}
function stream(){
 if(channel)return;
 const socket=channel=new WebSocket(cloud.replace('https:','wss:')+'/ws');
 let request;
 function ping(){
  if(channel!==socket)return;
  if(document.hidden||!token){disconnect();return}
  if(busy){timer=setTimeout(ping,500);return}
  request=seq;
  socket.send(token);
  clearTimeout(timer);
  timer=setTimeout(()=>socket.close(),6500)
 }
 socket.onopen=ping;
 socket.onmessage=event=>{
  if(channel!==socket)return;
  clearTimeout(timer);
  if(request===seq&&!busy)apply(JSON.parse(event.data));
  if(token)timer=setTimeout(ping,2000);
  else {disconnect();timer=setTimeout(poll,100)}
 };
 socket.onclose=()=>{
  if(channel!==socket)return;
  channel=null;clearTimeout(timer);
  if(!document.hidden){lock('offline');timer=setTimeout(poll,5000)}
 };
 timer=setTimeout(()=>socket.close(),8000)
}
async function poll(){
 if(url===cloud&&token&&!document.hidden&&!busy){
  if(channel)disconnect();
  clearTimeout(timer);stream();return
 }
 clearTimeout(timer);
 if(busy||document.hidden)return;
 const n=++seq;
 try{
  const reply=await api(token?'/state':'/auth/info');
  if(n!==seq)return;
  if(token)apply(reply);
  else lock(reply.data.configured?'login':'setup');
 }catch{if(n===seq)lock('offline')}
 if(url===cloud&&!token)return;
 if(n===seq||!token)timer=setTimeout(poll,live?750:token?2000:8000)
}
el('discord').onclick=async()=>{
 if(location.origin!==site){location.assign(site+'/command');return}
 try{
  el('discord').disabled=true;
  const {data,status}=await api('/auth/start',{});
  if(status!==200||new URL(data.authorize).origin!=='https://discord.com')throw Error();
  sessionStorage.setItem('pg-flow',JSON.stringify({state:data.state,proof:data.proof,url}));
  location.assign(data.authorize)
 }catch{el('notice').textContent='Sign-in could not start. Try again shortly.';el('discord').disabled=false}
};
el('logout').onclick=async()=>{
 const req=api('/auth/logout',{}).catch(()=>{});
 clearSession();busy=false;lock('login');el('notice').textContent='';await req;poll()
};
for(const action of ['pair','verify']){
 el(action).onsubmit=async event=>{
  event.preventDefault();const button=event.target.querySelector('button');button.disabled=true;
  const current=epoch;
  try{
   const first=action==='pair';
   const reply=await api(first?'/auth/request':'/auth/verify',first?{name:el('callsign').value.trim()}:{pin:el('pin').value});
   if(epoch!==current)return;
   if(reply.status===401||reply.status===403){apply(reply);return}
   if(reply.status===429){el('notice').textContent='Too many requests. Wait five minutes and retry.';return}
   if(first&&reply.status===202){
    el('verify').hidden=false;
    el('notice').textContent='Check Reforger for the private hint. The code lasts five minutes. If it’s missing, check the name and retry in 30 seconds.';
    el('pin').focus()
   }else if(reply.data.linked){el('notice').textContent='';await poll()}
   else el('notice').textContent='Unable to link. Check the code and stay in game. Accounts can only be linked once.'
  }catch{el('notice').textContent='Unable to reach the server.'}
  finally{button.disabled=false}
 }
}
el('send').onclick=async()=>{
 if(!target||busy||!live||station.hidden||wait[kind])return;
 const order={kind,...target};
 if(!confirm('Send '+names[kind]+' to the live Arland server at '+coord(order.x,order.z)+'?'))return;
 disconnect();clearTimeout(timer);busy=true;const n=++seq;render();
 try{
  const reply=await api('/order',order);if(n!==seq)return;
  if(reply.status===202)target=null;
  apply(reply);
  if(reply.status===409&&live)el('result').textContent='Order not accepted. Check cooldowns and active deliveries.'
 }catch{if(n===seq)lock('offline')}
 finally{busy=false;if(live)render();timer=setTimeout(poll,500)}
};
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){disconnect();seq++;clearTimeout(timer);lock('checking')}
 else poll()
});
window.addEventListener('pagehide',()=>{disconnect();seq++;clearTimeout(timer);lock('checking')});
window.addEventListener('pageshow',e=>{if(e.persisted)poll()});
new ResizeObserver(()=>{if(!station.hidden)paint()}).observe(chart);
map.onload=()=>{if(!station.hidden)paint()};map.src='assets/arland.jpg';
async function startFeed(){
 try{
  if(local){expires=Infinity}
  else{
   url=cloud;expires=Infinity
  }
  const saved=JSON.parse(sessionStorage.getItem('pg-session')||'null');
  if(saved?.url===url)token=saved.token;
  if(callback.has('code')||callback.has('error')){
   const flow=JSON.parse(sessionStorage.getItem('pg-flow')||'null');
   sessionStorage.removeItem('pg-flow');
   if(!flow||flow.url!==url||!callback.get('code')||callback.get('state')!==flow.state)throw Error();
   const {data}=await api('/auth/finish',{code:callback.get('code'),state:flow.state,proof:flow.proof});
   if(!data.token)throw Error();
   token=data.token;sessionStorage.setItem('pg-session',JSON.stringify({token,url}))
  }
 }catch{if(callback.has('code')||callback.has('error'))el('notice').textContent='Sign-in was cancelled or expired. Please try again.'}
 await poll()
}
let previousFeed='',records=[],splash=null,seenStrike='',historySeq=0;
const node=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};
const clockText=t=>new Date(t).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',hour12:false});
function outcome(order){
 if(order.kind==='supply'||!order.status?.startsWith('Spawned'))return '';
 if(!order.kills)return 'Kill data unavailable';
 const friendly=order.kills.filter(k=>k.friendly).length;
 const unknown=order.kills.filter(k=>k.team==='UNKNOWN').length;
 return order.kills.length+' confirmed player kills · '+friendly+' friendly'+(unknown?' · '+unknown+' unknown team':'');
}
function splashFrame(){
 if(!splash||station.hidden)return;
 if(performance.now()-splash.start>=2900)splash=null;
 paint();if(splash)requestAnimationFrame(splashFrame);
}
function drawSplash(){
 if(!splash)return;
 const [a,b]=xy(splash.x,splash.z);
 const elapsed=performance.now()-splash.start;
 ctx.save();
 for(let i=0;i<splash.n;i++){
  const t=(elapsed-i*215)/1750;
  if(t<0||t>1)continue;
  const x=a+(i-(splash.n-1)/2)*12*scale;
  ctx.globalAlpha=(1-t)*.95;ctx.strokeStyle='#ffb64d';ctx.fillStyle='#ff8a3544';
  ctx.lineWidth=3*(1-t)+1;ctx.beginPath();ctx.arc(x,b,6+50*Math.sqrt(t),0,2*Math.PI);ctx.fill();ctx.stroke();
 }
 ctx.restore();
}
function roomUpdate(d){
 const cd=d.cooldown||{seconds:0};
 const left=cd.seconds;
 wait=Object.fromEntries(choices.map(b=>[b.dataset.kind,left]));
 el('shared').textContent=left?'ALL SUPPORT  /  '+names[cd.kind].toUpperCase()+'  /  '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):'ALL SUPPORT READY';
 el('timer').max=d.durations?.[cd.kind]||1;el('timer').value=left;
 el('review').hidden=!d.manage;
 if(!d.manage){el('audit').close();historySeq++;records=[];el('records').replaceChildren()}
 const members=d.members||[],messages=d.messages||[];
 const key=JSON.stringify([members,messages.at(-1)?.id]);
 if(previousFeed!==key){
  previousFeed=key;
  el('occupied').textContent=members.length+' / 4';
  el('members').replaceChildren(...members.map(name=>node('span',name)));
  const feed=el('messages'),near=feed.scrollHeight-feed.scrollTop-feed.clientHeight<50;
  const old=feed.lastElementChild?.dataset.msg;
  const keep=new Set(messages.map(m=>m.id));
  for(const child of [...feed.children])if(!keep.has(child.dataset.msg))child.remove();
  const known=new Set([...feed.children].map(n=>n.dataset.msg));
  for(const m of messages){
   if(known.has(m.id))continue;
   const row=node('div',''),author=node('b',m.name+' ');
   row.dataset.msg=m.id;
   author.style.color=['#ffd75f','#97d9fb','#b0df9e','#ffad91'][[...m.name].reduce((s,c)=>s+c.charCodeAt(0),0)%4];
   row.append(node('time',clockText(m.at)),author,document.createTextNode(m.text));feed.append(row);
  }
  if(near||!old||messages.at(-1)?.name===d.name)el('unread').onclick();
  else if(old!==messages.at(-1)?.id)el('unread').hidden=false;
 }
 if(!d.live){splash=null;el('message').value='';el('feedback').textContent='';el('searchLog').value=''}
 if(d.live&&last&&last.kind!=='supply'&&last.id!==seenStrike&&last.status.startsWith('Spawned')){
  seenStrike=last.id;
  if(d.now-last.when<6000&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   splash={...last,start:performance.now(),n:Number(last.status.split('×')[1])||1};requestAnimationFrame(splashFrame)
  }
 }
}
el('unread').onclick=()=>{const feed=el('messages');feed.scrollTop=feed.scrollHeight;el('unread').hidden=true};
el('messages').onscroll=()=>{const f=el('messages');if(f.scrollHeight-f.scrollTop-f.clientHeight<40)el('unread').hidden=true};
el('compose').onsubmit=async e=>{
 e.preventDefault();const input=el('message'),text=input.value.trim(),current=epoch;
 if(!live||station.hidden||!text||input.disabled)return;
 input.disabled=true;
 try{
  const response=await api('/chat',{text});
  if(epoch!==current||station.hidden)return;
  if([401,403].includes(response.status)){apply(response);return}
  if(response.status===201){input.value='';el('feedback').textContent=''}
  else el('feedback').textContent=response.status===429?'Wait a moment before sending again.':'Message not sent.';
 }catch{el('feedback').textContent='Message not sent.'}
 finally{input.disabled=false;if(!station.hidden)input.focus()}
};
function showLog(){
 const q=el('searchLog').value.trim().toLowerCase();
 const rows=records.filter(r=>(!el('friendlyOnly').checked||r.kills?.some(k=>k.friendly))&&[r.actor,r.guid,r.discord].some(v=>v.toLowerCase().includes(q)));
 const list=el('records');list.replaceChildren();
 if(!rows.length)list.textContent=records.length?'No matching calls on loaded pages.':'No support calls recorded yet.';
 for(const r of rows){
  const card=node('article','');
  card.append(node('strong',r.actor+' · '+names[r.kind]),node('small',new Date(r.stamp).toLocaleString()+' · '+coord(r.x,r.z)+' · '+r.result),node('small','Discord '+r.discord+' · Bohemia '+r.guid));
  const result=node('div',outcome({...r,status:r.result}));
  if(r.kills?.some(k=>k.friendly))result.className='friendly';
  card.append(result);
  for(const k of r.kills||[])card.append(node('div',k.name+' · '+k.team+(k.friendly?' · FRIENDLY':'')));
  list.append(card)
 }
}
async function loadLog(older=false){
 const n=++historySeq;
 if(!older){records=[];el('records').textContent='Loading…';el('older').hidden=true}
 try{
  const r=await api('/history',older?{before:records.at(-1).stamp}:{});
  if(n!==historySeq||station.hidden)return;
  if(r.status!==200){el('audit').close();await poll();return}
  records.push(...r.data.rows);el('older').hidden=!r.data.more;showLog()
 }catch{if(n===historySeq)el('records').textContent='Review unavailable. Refresh to retry.'}
}
el('review').onclick=()=>{el('audit').showModal();loadLog()};
el('closeLog').onclick=()=>el('audit').close();
el('audit').onclose=()=>{historySeq++;records=[];el('records').replaceChildren()};
el('refreshLog').onclick=()=>loadLog();el('older').onclick=()=>loadLog(true);
el('friendlyOnly').onchange=showLog;el('searchLog').oninput=showLog;

startFeed();
