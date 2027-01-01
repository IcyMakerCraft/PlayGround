(() => {
'use strict';
const canvas=document.querySelector('#game'),ctx=canvas.getContext('2d',{alpha:false});
const TILE=32, types=['grass','dirt','stone','sand','wood','leaves'], colors={grass:'#74b94d',dirt:'#916743',stone:'#929b9a',sand:'#e2cc86',wood:'#a66d3c',leaves:'#4a9a50'};
let W=innerWidth,H=innerHeight,dpr=1,scale=1,cameraX=0,cameraY=0,playing=false,paused=false,last=0,toastTimer=0,dayClock=0;
function resize(){W=innerWidth;H=innerHeight;dpr=Math.min(devicePixelRatio||1,1.4);canvas.width=Math.floor(W*dpr);canvas.height=Math.floor(H*dpr);canvas.style.width=W+'px';canvas.style.height=H+'px';ctx.setTransform(dpr,0,0,dpr,0,0);}
addEventListener('resize',resize);resize();
const world=new Map(),inventory=Object.fromEntries(types.map(t=>[t,0]));
const tileKey=(x,y)=>`${x},${y}`;
function surface(x){return 9+Math.floor(Math.sin(x*.19)*1.3+Math.sin(x*.047)*2+Math.cos(x*.31)*.55);}
function natural(x,y){const top=surface(x);if(y<top||y>42)return null;if(y===top)return 'grass';if(y<top+4)return 'dirt';if(y<top+11)return 'stone';return 'stone';}
function getBlock(x,y){const k=tileKey(x,y);return world.has(k)?world.get(k):natural(x,y);}
function setBlock(x,y,t){world.set(tileKey(x,y),t);}
function clearBlock(x,y){world.set(tileKey(x,y),null);}
// Small hand-authored pixel trees, with terrain generated on demand.
function makeTree(x){const base=surface(x);for(let y=base-4;y<base;y++)setBlock(x,y,'wood');for(let dy=-7;dy<=-3;dy++)for(let dx=-2;dx<=2;dx++){if(Math.abs(dx)+Math.abs(dy+5)<4)setBlock(x+dx,base+dy,'leaves');}}
[-29,-15,15,28,40,56,70,83].forEach(makeTree);
const player={x:0,y:(surface(0)-2.4)*TILE,vx:0,vy:0,w:21,h:48,ground:false,face:1,hp:5,invuln:0};
const mobs=[];
function spawn(type,x){const y=(surface(x)-1)*TILE; mobs.push({type,x:x*TILE,y,w:type==='chicken'?23:30,h:type==='chicken'?25:35,vx:(Math.random()<.5?-1:1)*.45,hp:type==='zombie'?3:type==='skeleton'?2:1,ground:false,attack:0,shot:2+Math.random()*2,phase:Math.random()*7});}
[['pig',6],['cow',11],['chicken',-9],['pig',-18],['chicken',20],['cow',25],['zombie',34],['skeleton',48],['chicken',-35],['pig',59],['zombie',-48],['skeleton',-62]].forEach(([t,x])=>spawn(t,x));
let selected=0;const hotbar=document.querySelector('#hotbar');
function drawHotbar(){hotbar.innerHTML='';types.forEach((t,i)=>{const d=document.createElement('div');d.className='slot'+(selected===i?' selected':'');d.innerHTML=`<span class="num">${i+1}</span>${inventory[t]?`<span class="block-icon" style="background:${colors[t]}"></span><span class="slot-count">${inventory[t]}</span>`:'<span class="empty-slot"></span>'}`;d.addEventListener('click',()=>{selected=i;drawHotbar();});hotbar.appendChild(d);});}
drawHotbar();
const keys={};let jumpQueued=false;
addEventListener('keydown',e=>{
  keys[e.code]=true;
  if((e.code==='Space'||e.code==='KeyW'||e.code==='ArrowUp')&&!e.repeat)jumpQueued=true;
  if(/^Digit[1-6]$/.test(e.code)){selected=+e.code.slice(5)-1;drawHotbar();}
  if(e.code==='Escape'&&playing){paused=!paused;document.querySelector('#pause-screen').classList.toggle('hidden',!paused);}
});
addEventListener('keyup',e=>keys[e.code]=false);
function message(text){const t=document.querySelector('#toast');t.textContent=text;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),1800);}
function blockAtPixel(px,py){const wx=Math.floor((px+cameraX)/TILE),wy=Math.floor((py+cameraY)/TILE);return{x:wx,y:wy,type:getBlock(wx,wy)};}
let pointer={x:W/2,y:H/2};canvas.addEventListener('pointermove',e=>{pointer.x=e.clientX;pointer.y=e.clientY;});
function nearbyMob(wx,wy){let best=null,dist=Infinity;for(const m of mobs){if(m.hp<=0)continue;const dx=m.x/TILE-wx,dy=m.y/TILE-wy,d=Math.hypot(dx,dy);if(d<1.3&&d<dist){best=m;dist=d;}}return best;}
function mine(){const b=blockAtPixel(pointer.x,pointer.y);const mob=nearbyMob(b.x,b.y);if(mob){if(Math.abs(mob.x-player.x)<TILE*2.2){mob.hp--;mob.vx+=(mob.x<player.x?-1:1)*2.8;if(mob.hp<=0){if(['pig','cow','chicken'].includes(mob.type))message(`${mob.type} wandered off`);else message(`${mob.type} defeated`);}return;} }
  const dx=b.x*TILE+TILE/2-(player.x+player.w/2),dy=b.y*TILE+TILE/2-(player.y+player.h/2);if(!b.type||Math.hypot(dx,dy)>TILE*5){message('Get a little closer to mine');return;}
  clearBlock(b.x,b.y);inventory[b.type]++;drawHotbar();message(`+1 ${b.type}`);
}
function build(){const b=blockAtPixel(pointer.x,pointer.y);if(inventory[types[selected]]<=0){message('Mine blocks first to build');return;}if(b.type)return;const px=player.x+player.w/2,py=player.y+player.h/2;if(Math.hypot(b.x*TILE+16-px,b.y*TILE+16-py)>TILE*5)return;if(b.x*TILE<player.x+player.w&&b.x*TILE+TILE>player.x&&b.y*TILE<player.y+player.h&&b.y*TILE+TILE>player.y)return;setBlock(b.x,b.y,types[selected]);inventory[types[selected]]--;drawHotbar();}
canvas.addEventListener('pointerdown',e=>{if(!playing||paused)return;pointer.x=e.clientX;pointer.y=e.clientY;if(e.button===2||e.pointerType==='touch'&&e.shiftKey)build();else mine();});canvas.addEventListener('contextmenu',e=>e.preventDefault());
function solidAt(px,py){return !!getBlock(Math.floor(px/TILE),Math.floor(py/TILE));}
function overlapsSolid(x,y,w,h){const l=Math.floor(x/TILE),r=Math.floor((x+w-1)/TILE),t=Math.floor(y/TILE),b=Math.floor((y+h-1)/TILE);for(let tx=l;tx<=r;tx++)for(let ty=t;ty<=b;ty++)if(getBlock(tx,ty))return true;return false;}
function moveBody(o,dt,gravity=1100){o.vy=Math.min(o.vy+gravity*dt,750);let nx=o.x+o.vx*dt;if(!overlapsSolid(nx,o.y,o.w,o.h))o.x=nx;else o.vx=0;let ny=o.y+o.vy*dt;if(!overlapsSolid(o.x,ny,o.w,o.h)){o.y=ny;o.ground=false;}else{if(o.vy>0){o.y=Math.floor((o.y+o.h)/TILE)*TILE-o.h-.01;o.ground=true;}else o.y=Math.floor(o.y/TILE+1)*TILE+.01;o.vy=0;}}
function drawTile(x,y,t){const sx=Math.floor(x*TILE-cameraX),sy=Math.floor(y*TILE-cameraY);let base=colors[t]||colors.dirt;ctx.fillStyle=base;ctx.fillRect(sx,sy,TILE+1,TILE+1);
  // Consistent tiny highlights add texture without creating per-block GPU objects.
  let seed=(x*73856093^y*19349663)>>>0;ctx.fillStyle=t==='grass'?'#9bd56a':t==='stone'?'#b9c0bc':t==='sand'?'#f1dfa0':t==='wood'?'#c88c51':t==='leaves'?'#75bd59':'#ae8157';for(let i=0;i<4;i++){seed=(seed*1664525+1013904223)>>>0;ctx.fillRect(sx+4+(seed%23),sy+4+((seed>>>8)%23),2,2);}ctx.fillStyle='rgba(0,0,0,.12)';ctx.fillRect(sx,sy+TILE-3,TILE,3);if(t==='grass'){ctx.fillStyle='#4a9a42';ctx.fillRect(sx,sy,TILE,7);ctx.fillStyle='#8bc957';ctx.fillRect(sx,sy,TILE,3);}if(t==='wood'){ctx.fillStyle='#71482f';ctx.fillRect(sx+8,sy,2,TILE);ctx.fillRect(sx+23,sy,2,TILE);}}
function drawBackground(){const day=(Math.sin(dayClock*.08)+1)/2;const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,day>.25?'#79c8ed':'#253959');sky.addColorStop(.68,day>.25?'#c4e7da':'#526178');sky.addColorStop(1,'#d4d6a7');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
  const sunX=W*.78-(dayClock*3%(W+150)),sunY=H*.17;ctx.fillStyle=day>.3?'#fff0a8':'#f2f0dd';ctx.beginPath();ctx.arc(sunX,sunY,day>.3?34:20,0,Math.PI*2);ctx.fill();
  for(let layer=0;layer<3;layer++){const y=H*(.58+layer*.08),amp=35+layer*14,offset=(cameraX*(.1+layer*.1))%(W+100);ctx.beginPath();ctx.moveTo(0,H);for(let x=-100;x<=W+100;x+=8){const yy=y+Math.sin((x+offset)*.007+layer)*amp+Math.sin((x+offset)*.017)*amp*.2;ctx.lineTo(x,yy);}ctx.lineTo(W,H);ctx.closePath();ctx.fillStyle=['#a6d2aa','#85b887','#65976e'][layer];ctx.fill();}
  // Clouds
  ctx.fillStyle='#ffffffa8';for(let i=0;i<5;i++){const x=((i*239-dayClock*9)%(W+180)+W+180)%(W+180)-90,y=55+(i%3)*50;ctx.fillRect(x,y,78,17);ctx.fillRect(x+14,y-11,38,15);ctx.fillRect(x+54,y+5,27,12);}}
function drawPlayer(){const x=Math.round(player.x-cameraX),y=Math.round(player.y-cameraY);ctx.save();ctx.translate(x,y);if(player.face<0){ctx.translate(player.w,0);ctx.scale(-1,1);}if(player.invuln>0&&Math.floor(player.invuln*12)%2)ctx.globalAlpha=.45;
  // Friendly little explorer, intentionally drawn at a crisp pixel scale.
  ctx.fillStyle='#d9a774';ctx.fillRect(4,0,14,15);ctx.fillStyle='#49382f';ctx.fillRect(3,0,16,5);ctx.fillRect(2,4,4,6);ctx.fillStyle='#253c42';ctx.fillRect(13,6,2,2);ctx.fillStyle='#4a94a0';ctx.fillRect(2,16,18,18);ctx.fillStyle='#e9bd7f';ctx.fillRect(4,35,6,10);ctx.fillRect(13,35,6,10);ctx.fillStyle='#435267';ctx.fillRect(3,43,8,5);ctx.fillRect(12,43,9,5);ctx.fillStyle='#d9a774';ctx.fillRect(0,19,4,13);ctx.fillRect(20,19,4,13);ctx.restore();}
function drawMob(m){const x=Math.round(m.x-cameraX),y=Math.round(m.y-cameraY),walk=Math.sin(m.phase*7)*2;ctx.save();ctx.translate(x,y);
  if(m.type==='pig'||m.type==='cow'){ctx.fillStyle=m.type==='pig'?'#e99a9a':'#f2eee0';ctx.fillRect(2,9,m.w-4,m.h-15);ctx.fillStyle=m.type==='pig'?'#d47c80':'#3a4143';if(m.type==='cow'){ctx.fillRect(7,12,7,8);ctx.fillRect(19,20,8,7);}ctx.fillStyle=m.type==='pig'?'#efb0a8':'#f1e5cf';ctx.fillRect(m.w-9,12,10,10);ctx.fillStyle='#352d2b';ctx.fillRect(m.w-5,15,2,2);ctx.fillRect(5,m.h-8,5,8);ctx.fillRect(m.w-11,m.h-8,5,8);if(m.type==='cow'){ctx.fillStyle='#cabd94';ctx.fillRect(3,2,4,9);ctx.fillRect(m.w-12,2,4,9);}}
  else if(m.type==='chicken'){ctx.fillStyle='#fff8dd';ctx.fillRect(3,7,18,14);ctx.fillRect(10,1,12,11);ctx.fillStyle='#dc624e';ctx.fillRect(8,-2,10,5);ctx.fillRect(19,5,7,4);ctx.fillStyle='#302f2b';ctx.fillRect(18,3,2,2);ctx.fillStyle='#e9a845';ctx.fillRect(5,20,3,6);ctx.fillRect(16,20,3,6);}
  else if(m.type==='zombie'){ctx.fillStyle='#568f65';ctx.fillRect(5,1,20,14);ctx.fillStyle='#38704f';ctx.fillRect(2,16,26,18);ctx.fillStyle='#24332c';ctx.fillRect(9,7,3,3);ctx.fillRect(19,7,3,3);ctx.fillStyle='#4a6f56';ctx.fillRect(4,33,8,9);ctx.fillRect(18,33,8,9);ctx.fillStyle='#638c69';ctx.fillRect(-4,18,7,12);ctx.fillRect(28,18,7,12);}
  else{ctx.fillStyle='#d6d0bd';ctx.fillRect(6,1,19,14);ctx.fillStyle='#464953';ctx.fillRect(2,16,27,19);ctx.fillStyle='#262b35';ctx.fillRect(10,7,3,4);ctx.fillRect(19,7,3,4);ctx.fillStyle='#ddd7c4';ctx.fillRect(5,35,7,8);ctx.fillRect(20,35,7,8);ctx.fillStyle='#b9b3a3';ctx.fillRect(14,19,3,16);}
  if(m.hp<(m.type==='zombie'?3:m.type==='skeleton'?2:1)){ctx.fillStyle='#343d39';ctx.fillRect(2,-7,m.w-4,3);ctx.fillStyle='#ee705e';ctx.fillRect(2,-7,(m.w-4)*m.hp/(m.type==='zombie'?3:2),3);}ctx.restore();}

const arrows=[];
function damagePlayer(amount){if(player.invuln>0)return;player.hp=Math.max(0,player.hp-amount);player.invuln=1.2;updateHealth();if(player.hp<=0){player.hp=5;player.x=0;player.y=(surface(0)-2.4)*TILE;player.vx=0;player.vy=0;updateHealth();message('You woke up by the trail');}}
function updateHealth(){const health=document.querySelector('#health');health.innerHTML='';for(let i=0;i<5;i++){const h=document.createElement('span');h.className='heart'+(i>=player.hp?' empty':'');h.textContent='♥';health.appendChild(h);}}
updateHealth();

function updateMob(m,dt){m.phase+=dt;if(m.hp<=0)return;if(m.type==='zombie'||m.type==='skeleton'){
  const dx=player.x-m.x,dist=Math.abs(dx)/TILE;if(dist<12){m.vx=Math.sign(dx)* (m.type==='zombie'?72:36);
    if(m.type==='zombie'&&dist<1.05&&m.attack<=0){damagePlayer(1);m.attack=1.1;}
    if(m.type==='skeleton'){m.shot-=dt;if(m.shot<=0&&dist<11){arrows.push({x:m.x+m.w/2,y:m.y+12,vx:Math.sign(dx)*210,vy:(player.y-m.y)*.9,life:4});m.shot=1.8+Math.random()*1.3;}m.vx*=.35;}
  }else{m.vx=Math.sin(m.phase*.7)*18;if(Math.abs(m.vx)<2)m.vx=18*(m.phase%2>.8?1:-1);}
}else{m.vx += Math.sin(m.phase*1.7+3)*dt*14;m.vx=Math.max(-38,Math.min(38,m.vx));}
m.attack=Math.max(0,m.attack-dt);
moveBody(m,dt,950);
}
function update(dt){if(!playing||paused)return;dayClock+=dt;if(player.invuln>0)player.invuln-=dt;
  let ax=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0);player.vx+=ax*dt*1300;if(!ax)player.vx*=Math.pow(.001,dt);player.vx=Math.max(-230,Math.min(230,player.vx));player.face=ax||player.face;if(jumpQueued&&player.ground){player.vy=-430;player.ground=false;}jumpQueued=false;moveBody(player,dt,1100);
  if(player.y>H*2.5+cameraY){player.hp=5;player.x=0;player.y=(surface(0)-2.4)*TILE;player.vy=0;updateHealth();}
  mobs.forEach(m=>updateMob(m,dt));
  for(let i=arrows.length-1;i>=0;i--){const a=arrows[i];a.life-=dt;a.vy+=420*dt;a.x+=a.vx*dt;a.y+=a.vy*dt;if(a.x>player.x&&a.x<player.x+player.w&&a.y>player.y&&a.y<player.y+player.h){damagePlayer(1);arrows.splice(i,1);}else if(a.life<=0||overlapsSolid(a.x,a.y,3,3))arrows.splice(i,1);}
}

function render(){drawBackground();const midY=H*.58;cameraX+=(player.x+player.w/2-W*.48-cameraX)*.13;cameraY+=(player.y+player.h/2-midY-cameraY)*.08;if(cameraY<0)cameraY*=.5;
  const left=Math.floor(cameraX/TILE)-1,right=Math.ceil((cameraX+W)/TILE)+1,bottom=Math.ceil((cameraY+H)/TILE)+1,top=Math.floor(cameraY/TILE)-1;
  for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){const t=getBlock(x,y);if(t)drawTile(x,y,t);}
  mobs.filter(m=>m.hp>0).forEach(drawMob);drawPlayer();ctx.fillStyle='#d9c56f';for(const a of arrows){ctx.save();ctx.translate(a.x-cameraX,a.y-cameraY);ctx.rotate(Math.atan2(a.vy,a.vx));ctx.fillRect(-7,-2,14,4);ctx.restore();}
  const bx=player.x+player.w/2,by=player.y+player.h/2;document.querySelector('#coords').textContent=`X ${Math.round(bx/TILE)} · Y ${Math.round((surface(Math.round(bx/TILE))-Math.round(by/TILE))*-1)} · DAY ${1+Math.floor(dayClock/180)}`;
}
function frame(now){const dt=Math.min((now-last)/1000||0,.033);last=now;update(dt);render();requestAnimationFrame(frame);}requestAnimationFrame(frame);

function startGame(){playing=true;paused=false;document.querySelector('#start-screen').style.opacity='0';setTimeout(()=>document.querySelector('#start-screen').style.display='none',350);last=performance.now();}
document.querySelector('#play-button').addEventListener('click',startGame);
document.querySelector('#resume-button').addEventListener('click',()=>{paused=false;document.querySelector('#pause-screen').classList.add('hidden');last=performance.now();});

const stick=document.querySelector('#joystick'),stickDot=document.querySelector('#stick');let stickId=null;
stick.addEventListener('pointerdown',e=>{stickId=e.pointerId;stick.setPointerCapture(e.pointerId);});stick.addEventListener('pointermove',e=>{if(e.pointerId!==stickId)return;const r=stick.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),len=Math.hypot(dx,dy)||1,max=32,f=Math.min(1,max/len);stickDot.style.transform=`translate(${dx*f}px,${dy*f}px)`;keys.KeyA=dx*f<-8;keys.KeyD=dx*f>8;if(dy*f<-18)jumpQueued=true;});function releaseStick(e){if(e.pointerId!==stickId)return;stickId=null;stickDot.style.transform='';keys.KeyA=false;keys.KeyD=false;}stick.addEventListener('pointerup',releaseStick);stick.addEventListener('pointercancel',releaseStick);
document.querySelector('#touch-jump').addEventListener('pointerdown',()=>{jumpQueued=true;});
document.querySelector('#touch-mine').addEventListener('pointerdown',e=>{e.preventEvent?.();const r=canvas.getBoundingClientRect();pointer={x:r.width*.5,y:r.height*.58};mine();});
document.querySelector('#touch-build').addEventListener('pointerdown',()=>{pointer={x:W*.5,y:H*.58};build();});
})();
