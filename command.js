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
 ctx.textAlign='left';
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
 el('link').textContent=live?'LIVE  //  '+(local?'LOCAL':'PUBLIC TEST'):'OFFLINE  //  PRACTICE';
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
 el('send').textContent=busy?'Sending…':(live?'Confirm ':'Practise ')+names[kind];
 el('result').textContent=last?names[last.kind]+' · '+coord(last.x,last.z)+' · '+last.status:live?'Public test. Confirmed orders affect the game.':'Server offline. Practice orders stay in this browser.';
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
 live=data.live;drop=live?data.drop:null;units=live?data.units:[];wait=live?data.wait:{};if(live)last=data.last;
 render()
}
let seq=0;
async function poll(){
 if(url&&!busy){
 const n=++seq;
 try{const r=await fetch(url+'/state',{cache:'no-store',signal:AbortSignal.timeout(4000)});if(!r.ok)throw Error();const data=await r.json();if(n===seq)update(data)}
 catch{if(n===seq)update({live:false})}
 }
 setTimeout(poll,live?750:5000)
}
el('send').onclick=async()=>{
 if(!target||busy)return;
 const order={kind,...target};
 if(!live){last={...order,status:'Practice only'};target=null;render();return}
 if(!confirm('Send '+names[kind]+' to the live Arland server at '+coord(order.x,order.z)+'?'))return;
 busy=true;seq++;render();
 try{const r=await fetch(url+'/order',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(order),signal:AbortSignal.timeout(5000)});
 if(!r.ok)throw Error();target=null;update(await r.json())}
 catch{alert('Order not confirmed. Check the last order and cooldown before trying again.')}
 finally{busy=false;render()}
};
new ResizeObserver(paint).observe(chart);map.onload=paint;map.src='assets/arland.jpg';render();
async function startFeed(){
 if(!local)try{const v=await (await fetch('/command-feed.json',{cache:'no-store'})).json();
 if(/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(v.url)&&Date.now()<v.until)url=v.url}catch{}
 poll()
}
startFeed();

