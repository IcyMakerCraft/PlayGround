(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const W = canvas.width, H = canvas.height;
  const characters = [
    { id:'mallow', name:'Mallow', role:'The daydreamer', desc:'A hop-first, ask-later kind of hero.', trait:'SUPER BOUNCE', color:'#df7958', pants:'#567e68', hair:'#684e3b', speed:3.3, jump:12.4 },
    { id:'pip', name:'Pip', role:'The quick one', desc:'Small feet, enormous get-up-and-go.', trait:'QUICK FEET', color:'#78a6af', pants:'#526f7a', hair:'#594a3a', speed:4.15, jump:10.8 },
    { id:'bea', name:'Bea', role:'The soft landing', desc:'A cloud-light double hop for tricky spots.', trait:'CLOUD HOP', color:'#d98897', pants:'#77778b', hair:'#57483e', speed:3.5, jump:11.2 }
  ];
  const items = [
    { id:'everyday', name:'Everyday', icon:'🧥', price:0, kind:'base', color:null },
    { id:'sun-cap', name:'Sun cap', icon:'🧢', price:12, kind:'hat', color:'#e67f59' },
    { id:'garden-beret', name:'Garden beret', icon:'🪖', price:15, kind:'beret', color:'#668ea4' },
    { id:'daisy-crown', name:'Daisy crown', icon:'🌼', price:20, kind:'flower', color:'#f1ba56' },
    { id:'cloud-cape', name:'Cloud cape', icon:'🦸', price:24, kind:'cape', color:'#e8bb5e' },
    { id:'berry-jacket', name:'Berry jacket', icon:'🧶', price:18, kind:'jacket', color:'#ae7182' }
  ];
  const defaults = { coins:18, rescued:[], selected:'mallow', owned:['everyday'], equipped:{mallow:'everyday',pip:'everyday',bea:'everyday'}, homes:1 };
  let data;
  try { data = {...defaults, ...JSON.parse(localStorage.getItem('buttonwood-save') || '{}')}; }
  catch { data = {...defaults}; }
  data.rescued = Array.isArray(data.rescued) ? data.rescued : [];
  data.owned = Array.isArray(data.owned) ? data.owned : ['everyday'];
  data.equipped = {...defaults.equipped, ...(data.equipped || {})};
  const save = () => { try { localStorage.setItem('buttonwood-save', JSON.stringify(data)); } catch {} };

  let mode = 'village', running = false, cameraX = 0, lastTime = 0, time = 0, soundOn = false;
  let hero = null, enemies = [], levelCoins = [], particles = [], hearts = 3, runRescues = 0, runCoins = 0, invincible = 0, toastTimer = 0;
  const keys = new Set(), touch = {left:false,right:false,jump:false};
  const worldWidth = 3160;
  const platforms = [
    {x:0,y:463,w:580,h:100},{x:650,y:463,w:390,h:100},{x:1110,y:463,w:490,h:100},{x:1690,y:463,w:500,h:100},{x:2280,y:463,w:880,h:100},
    {x:265,y:384,w:105,h:17},{x:465,y:327,w:104,h:17},{x:755,y:386,w:110,h:17},{x:930,y:330,w:105,h:17},
    {x:1200,y:377,w:115,h:17},{x:1415,y:320,w:100,h:17},{x:1770,y:380,w:115,h:17},{x:1975,y:324,w:105,h:17},
    {x:2390,y:385,w:105,h:17},{x:2580,y:328,w:110,h:17},{x:2850,y:374,w:100,h:17}
  ];
  const baseItems = [
    {x:320,y:337},{x:352,y:337},{x:500,y:280},{x:795,y:336},{x:965,y:281},{x:1240,y:327},{x:1458,y:273},
    {x:1820,y:329},{x:2015,y:276},{x:2430,y:334},{x:2617,y:280},{x:2880,y:322},{x:1085,y:420},{x:2200,y:420}
  ];
  let levelIndex = 0;

  function setSprite(el, character, item, extra='') {
    const c = characters.find(x=>x.id===character) || characters[0];
    const worn = items.find(x=>x.id===item) || items[0];
    let shirt = worn.kind==='jacket' ? worn.color : c.color;
    const hat = worn.kind==='hat' ? `<span class="hat" style="background:${worn.color}"></span>` : worn.kind==='beret' ? `<span class="hat hat-beret" style="background:${worn.color}"></span>` : worn.kind==='flower' ? '<span class="flower">✿</span>' : '';
    const cape = worn.kind==='cape' ? `<span class="cape" style="background:${worn.color}"></span>` : '';
    el.innerHTML = `<span class="sprite ${c.id} ${extra}" style="--shirt:${shirt};--pants:${c.pants};--hair:${c.hair}">${cape}<span class="hair"></span>${hat}<span class="head"></span><span class="eye"></span><span class="body"></span><span class="strap"></span><span class="legs"></span><span class="shoe"></span></span>`;
  }
  function updateHUD() {
    $('coin-count').textContent = data.coins;
    $('rescued-count').textContent = data.rescued.length;
    $('stat-friends').textContent = data.rescued.length;
    $('stat-homes').textContent = Math.max(1, Math.ceil(data.rescued.length / 3) + 1);
    $('village-count-label').textContent = data.rescued.length ? `${data.rescued.length} FRIEND${data.rescued.length===1?'':'S'} AT HOME` : 'YOUR VILLAGE';
    $('village-message').textContent = data.rescued.length ? 'The village is a little livelier.' : 'Your story starts here.';
    $('friend-quote').textContent = data.rescued.length ? 'Turns out, there’s room for everyone.' : 'Every little heart deserves a place to bloom.';
    const stage = $('villager-stage');
    stage.innerHTML = '';
    const count = Math.min(data.rescued.length, 6);
    for (let i=0;i<count;i++) {
      const wrap = document.createElement('span'); wrap.className='villager-sprite';
      const tint = ['#d58d6c','#839e75','#b78698','#79a4a9','#d0a354','#8c81a1'][i%6];
      wrap.innerHTML = `<span class="sprite tiny" style="--shirt:${tint};--pants:#70806a;--hair:#775541"><span class="hair"></span><span class="head"></span><span class="eye"></span><span class="body"></span><span class="legs"></span><span class="shoe"></span></span>`;
      stage.appendChild(wrap);
    }
    if (!count) stage.innerHTML = '<span class="village-empty">✿</span><span class="village-empty">⌂</span><span class="village-empty">✿</span>';
    renderPicker(); renderCloset(); renderHero();
  }
  function renderPicker() {
    const holder=$('character-picker'); holder.innerHTML='';
    characters.forEach(c=>{
      const button=document.createElement('button'); button.className=`character-card ${data.selected===c.id?'selected':''}`;
      button.innerHTML=`${data.selected===c.id?'<span class="select-check">✓</span>':''}<div class="character-art"></div><h3>${c.name}</h3><p>${c.role}</p>`;
      setSprite(button.querySelector('.character-art'),c.id,data.equipped[c.id]||'everyday','');
      button.addEventListener('click',()=>{data.selected=c.id;save();updateHUD();}); holder.appendChild(button);
    });
  }
  function renderCloset() {
    const holder=$('item-list'); holder.innerHTML='';
    const ownedCount=data.owned.length;
    $('closet-count').textContent=`${ownedCount} / ${items.length}`;
    items.forEach(item=>{
      const owned=data.owned.includes(item.id), equipped=data.equipped[data.selected]===item.id;
      const button=document.createElement('button'); button.className=`closet-item ${owned?'owned':'locked'} ${equipped?'equipped':''}`;
      button.title=owned ? (equipped?'Currently wearing':'Wear this outfit') : `Buy ${item.name} for ${item.price} coins`;
      button.innerHTML=`<span class="item-visual"><span class="item-emoji">${item.icon}</span></span><b>${item.name}</b><small>${equipped?'Wearing':owned?'OWNED':`${item.price} ✦`}</small>`;
      button.addEventListener('click',()=>{
        if (owned) { data.equipped[data.selected]=item.id; save(); updateHUD(); showToast(`${characters.find(c=>c.id===data.selected).name} looks lovely!`); }
        else if(data.coins>=item.price){data.coins-=item.price;data.owned.push(item.id);data.equipped[data.selected]=item.id;save();updateHUD();showToast(`${item.name} is yours!`);}
        else showToast(`You need ${item.price-data.coins} more coins for ${item.name}.`);
      }); holder.appendChild(button);
    });
  }
  function renderHero() {
    const c=characters.find(x=>x.id===data.selected)||characters[0];
    $('hero-name').textContent=c.name; $('hero-description').textContent=c.desc; $('hero-trait').textContent=c.trait;
    setSprite($('player-preview'),c.id,data.equipped[c.id]||'everyday','large');
  }
  function showToast(message) {
    const el=$('canvas-toast'); el.textContent=message; el.hidden=false; el.style.animation='none'; void el.offsetWidth; el.style.animation='';
    clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.hidden=true,2300);
  }
  function startRun() {
    mode='level'; running=true; cameraX=0; hearts=3; runRescues=0; runCoins=0; invincible=0; levelIndex++;
    hero={x:65,y:400,vx:0,vy:0,w:28,h:44,onGround:false,face:1,extraHop:true,anim:0};
    enemies=[{x:385,y:422,vx:0.65,alive:true,id:0},{x:855,y:422,vx:-0.68,alive:true,id:1},{x:1275,y:422,vx:0.72,alive:true,id:2},{x:1875,y:422,vx:-.7,alive:true,id:3},{x:2505,y:422,vx:.75,alive:true,id:4},{x:2780,y:422,vx:-.6,alive:true,id:5}];
    levelCoins=baseItems.map(c=>({...c,taken:false})); particles=[];
    $('canvas-overlay').hidden=true; $('canvas-hud').hidden=false; $('map-button').hidden=true;
    $('scene-title').textContent='Mossy Meadow';$('scene-subtitle').textContent='A sunny little place with a few grumbles';$('chapter-icon').textContent='☘';$('scene-status').innerHTML='<i></i> OUT EXPLORING';$('scene-status').style.background='#f8eedc';$('scene-status').style.color='#b68549';
    $('level-name').textContent='MOSSY MEADOW';$('level-rescues').textContent='0';$('game-tip').textContent='Tip: hop right on a grumbler to help them find their happy place.';
    $('canvas-overlay').hidden=true;
    updateHUD(); requestAnimationFrame(loop);
  }
  function returnHome() {
    running=false; mode='village'; data.coins+=5; save(); updateHUD();
    $('canvas-hud').hidden=true; $('canvas-overlay').hidden=false; $('map-button').hidden=true;
    $('scene-title').textContent='Buttonwood Village';$('scene-subtitle').textContent='A tiny home for unlikely friends';$('chapter-icon').textContent='⌂';$('scene-status').innerHTML='<i></i> SAFE & SUNNY';$('scene-status').style.background='';$('scene-status').style.color='';
    $('game-tip').textContent=runRescues ? `You brought ${runRescues} new friend${runRescues===1?'':'s'} home! Here’s a 5 coin thank-you.` : 'A fresh day, a fresh chance to make a friend.';
    $('canvas-overlay').querySelector('.overlay-kicker').textContent=runRescues?`${runRescues} NEW FRIEND${runRescues===1?'':'S'} FOUND`:'A NEW LITTLE ADVENTURE';
    $('canvas-overlay').querySelector('h2').innerHTML=runRescues?'Look who\'s<br><em>home!</em>':'Rescue the<br><em>misunderstood.</em>';
    $('canvas-overlay').querySelector('p').textContent=runRescues?`You found ${runRescues} grumbly friend${runRescues===1?'':'s'} and brought them safely to Buttonwood. Your kindness earned 5 bonus coins!`:'The grumbly critters aren’t bad — they just need a place to belong. Boing on by, then bring them home!';
    $('canvas-overlay').querySelector('#start-run span').textContent='Head out exploring';
    showToast(runRescues?`${runRescues} friend${runRescues===1?'':'s'} welcomed home · +5 coins`:'Back in Buttonwood · +5 coins');
  }
  function hitEnemy(enemy) {
    if(!enemy.alive)return; enemy.alive=false; runRescues++; data.rescued.push({id:`friend-${Date.now()}-${runRescues}`,kind:enemy.id});
    data.coins+=2; runCoins+=2; hero.vy=-7.4; $('level-rescues').textContent=runRescues; updateHUD();
    for(let i=0;i<12;i++) particles.push({x:enemy.x+14,y:enemy.y+10,vx:(Math.random()-.5)*4,vy:-Math.random()*4-1,life:38,color:['#e8ae56','#f5d894','#84ac81'][i%3]});
    showToast('A grumbler found a new home! +2 ✦');
  }
  function handleHit() {
    if(invincible>0)return; hearts--; invincible=110; hero.vy=-6;hero.vx=-hero.face*3;
    if(hearts<=0){hearts=3;hero.x=Math.max(50,hero.x-210);hero.y=370;hero.vx=0;showToast('A little tumble! You’re back on your feet.');}
    else showToast(`Ouch! ${hearts} little ${hearts===1?'heart':'hearts'} left — try a hop.`);
  }
  function loop(now) {
    if(!running)return;
    const dt=Math.min(2,(now-lastTime)/16.67||1); lastTime=now; time+=dt; update(dt); drawLevel(); requestAnimationFrame(loop);
  }
  function update(dt) {
    const c=characters.find(x=>x.id===data.selected)||characters[0];
    const left=keys.has('ArrowLeft')||keys.has('KeyA')||touch.left, right=keys.has('ArrowRight')||keys.has('KeyD')||touch.right;
    hero.anim+=dt*(Math.abs(hero.vx)>.2?.2:0);
    if(left){hero.vx=-c.speed;hero.face=-1;} else if(right){hero.vx=c.speed;hero.face=1;} else hero.vx*=Math.pow(.74,dt);
    const jumpPressed=keys.has('Space')||keys.has('ArrowUp')||keys.has('KeyW')||touch.jump;
    if(jumpPressed&&!hero.jumpLock){
      if(hero.onGround){hero.vy=-c.jump;hero.onGround=false;hero.extraHop=true;}
      else if(c.id==='bea'&&hero.extraHop){hero.vy=-9.2;hero.extraHop=false;for(let i=0;i<6;i++)particles.push({x:hero.x+14,y:hero.y+25,vx:(Math.random()-.5)*2,vy:Math.random()*1,life:22,color:'#fff5da'});}
      hero.jumpLock=true;
    }
    if(!jumpPressed)hero.jumpLock=false;
    hero.vy+=.56*dt; if(hero.vy>12)hero.vy=12;
    const prevY=hero.y; hero.x+=hero.vx*dt; hero.x=Math.max(0,Math.min(worldWidth-hero.w,hero.x)); hero.y+=hero.vy*dt; hero.onGround=false;
    for(const p of platforms){
      if(hero.x+hero.w>p.x&&hero.x<p.x+p.w&&prevY+hero.h<=p.y+5&&hero.y+hero.h>=p.y&&hero.vy>=0){hero.y=p.y-hero.h;hero.vy=0;hero.onGround=true;}
    }
    if(hero.y>H+30){hero.x=Math.max(40,hero.x-180);hero.y=350;hero.vy=0;handleHit();}
    for(const e of enemies){if(!e.alive)continue;e.x+=e.vx*dt;if(e.x<80||e.x>worldWidth-90)e.vx*=-1;
      e.y=422;
      const overlap=hero.x+hero.w>e.x+2&&hero.x<e.x+27&&hero.y+hero.h>e.y&&hero.y<e.y+30;
      if(overlap){if(hero.vy>1&&hero.y+hero.h<e.y+19){hero.y=e.y-hero.h;hitEnemy(e);}else handleHit();}
    }
    for(const coin of levelCoins){if(coin.taken)continue;const dx=hero.x+hero.w/2-coin.x,dy=hero.y+hero.h/2-coin.y;if(dx*dx+dy*dy<25*25){coin.taken=true;data.coins++;runCoins++;save();updateHUD();for(let i=0;i<5;i++)particles.push({x:coin.x,y:coin.y,vx:(Math.random()-.5)*3,vy:-Math.random()*3,life:25,color:'#efbd58'});}}
    particles=particles.filter(p=>p.life>0);particles.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=.12*dt;p.life-=dt;});
    if(invincible>0)invincible-=dt;
    cameraX=Math.max(0,Math.min(worldWidth-W,hero.x-W*.36));
    $('progress-fill').style.width=`${Math.min(100,(hero.x/(worldWidth-80))*100)}%`;
    if(hero.x>worldWidth-145)returnHome();
  }
  const rect=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
  function drawSky() {
    const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#a8d7dc');sky.addColorStop(.72,'#e5e9d0');sky.addColorStop(1,'#e9d9b8');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    // soft cloudy pixel clusters
    for(let i=0;i<6;i++){let x=((i*221-time*.23)%(W+220)+W+220)%(W+220)-100,y=69+(i%3)*48;ctx.fillStyle='#f9f5df88';ctx.fillRect(x,y,74,16);ctx.fillRect(x+14,y-10,42,18);ctx.fillRect(x+28,y+12,39,7);}
    ctx.fillStyle='#f5cb78';ctx.beginPath();ctx.arc(802,93,33,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff0c650';ctx.beginPath();ctx.arc(802,93,47,0,Math.PI*2);ctx.fill();
    // distant hills
    for(let layer=0;layer<3;layer++){ctx.beginPath();let y=311+layer*43;ctx.moveTo(0,H);for(let x=0;x<=W+20;x+=80){let wx=x+cameraX*(.10+layer*.08);ctx.lineTo(x,y+Math.sin(wx*.008+layer*2)*23+Math.cos(wx*.016)*10);}ctx.lineTo(W,H);ctx.closePath();ctx.fillStyle=['#a6c89d','#91b78c','#7fa77d'][layer];ctx.fill();}
    // tree silhouettes
    for(let i=0;i<14;i++){let wx=i*260+70;let x=wx-cameraX*.55;if(x<-50||x>W+50)continue;const y=328+(i%3)*17;rect(x-5,y-37,10,44,'#795d48');ctx.fillStyle=i%2?'#6e9a73':'#78a27a';ctx.beginPath();ctx.arc(x,y-48,27,0,Math.PI*2);ctx.arc(x-15,y-35,20,0,Math.PI*2);ctx.arc(x+14,y-34,20,0,Math.PI*2);ctx.fill();}
  }
  function drawLevel() {
    drawSky(); ctx.save();ctx.translate(-cameraX,0);
    // ground layers
    for(const p of platforms){
      if(p.y===463){rect(p.x,p.y,p.w,p.h,'#79a46e');rect(p.x,p.y,p.w,10,'#95bd7d');rect(p.x,p.y+10,p.w,7,'#e1c98a');rect(p.x,p.y+17,p.w,p.h,'#bb966a');
        for(let x=p.x+12;x<p.x+p.w;x+=33){rect(x,p.y+33,3,3,'#a37d5c');rect(x+15,p.y+57,4,3,'#a37d5c');}}
      else {rect(p.x,p.y,p.w,p.h,'#d9b77d');rect(p.x,p.y,p.w,5,'#8fb67b');rect(p.x,p.y+5,p.w,p.h-5,'#c9a570');for(let x=p.x+19;x<p.x+p.w;x+=35)rect(x,p.y+8,2,2,'#ac8a65');}
    }
    // flower flecks
    for(let i=0;i<58;i++){let wx=i*57+23,x=wx;if(x<cameraX-20||x>cameraX+W+10)continue;let y=446+(i%4)*4;rect(x,y,3,3,['#f2d578','#fbf3d9','#d99480'][i%3]);}
    // coin collectibles
    for(const coin of levelCoins)if(!coin.taken){let bob=Math.sin(time*.12+coin.x)*3;ctx.fillStyle='#f0bd55';ctx.beginPath();ctx.ellipse(coin.x,coin.y+bob,7,10,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff0af';ctx.fillRect(coin.x-2,coin.y-5+bob,2,10);}
    // distant finish cottage
    drawCottage(worldWidth-205,346,1.05);
    for(const e of enemies)if(e.alive)drawCritter(e.x,e.y,time+e.id*4);
    if(hero){if(invincible<=0||Math.floor(invincible/6)%2===0)drawHero(hero);}
    for(const p of particles){ctx.globalAlpha=Math.min(1,p.life/12);rect(p.x,p.y,4,4,p.color);ctx.globalAlpha=1;}
    ctx.restore();
    // hearts
    ctx.font='17px sans-serif';for(let i=0;i<3;i++){ctx.globalAlpha=i<hearts?1:.35;ctx.fillStyle=i<hearts?'#df887a':'#738075';ctx.fillText('♥',W-78+i*21,34);}ctx.globalAlpha=1;
    // chapter finish gate hint
    if(hero&&hero.x>worldWidth-490){ctx.fillStyle='#fff9e6d9';roundRect(ctx,565,72,194,30,14);ctx.fillStyle='#65795e';ctx.font='10px "DM Mono", monospace';ctx.textAlign='center';ctx.fillText('HOME IS JUST A HOP AWAY →',662,91);ctx.textAlign='left';}
  }
  function roundRect(c,x,y,w,h,r){c.beginPath();c.roundRect(x,y,w,h,r);c.fill();}
  function drawHero(h) {
    const c=characters.find(x=>x.id===data.selected)||characters[0],item=items.find(x=>x.id===data.equipped[c.id])||items[0];
    const bob=h.onGround&&Math.abs(h.vx)>.5?Math.sin(h.anim*1.8)*2:0, x=h.x,y=h.y+bob;
    const shirt=item.kind==='jacket'?item.color:c.color;
    // cape behind body
    if(item.kind==='cape'){ctx.fillStyle=item.color;ctx.beginPath();ctx.moveTo(x+7,y+20);ctx.lineTo(x-3,y+42);ctx.lineTo(x+12,y+38);ctx.lineTo(x+18,y+21);ctx.fill();}
    // feet
    rect(x+3,y+39,10,5,'#705a4c');rect(x+16,y+39,10,5,'#705a4c');
    rect(x+6,y+34,8,7,c.pants);rect(x+17,y+34,8,7,c.pants);
    // body
    rect(x+4,y+19,22,18,shirt);rect(x+7,y+21,15,3,'#ffffff22');
    if(item.kind!=='jacket'){rect(x+8,y+21,3,13,'#e8c87d');rect(x+19,y+21,3,13,'#e8c87d');}
    // arms
    rect(x+1,y+23,5,13,shirt);rect(x+24,y+22,5,13,shirt);rect(x,y+33,6,5,'#f1c99b');rect(x+24,y+32,6,5,'#f1c99b');
    // head and ears
    rect(x+7,y+5,18,17,'#f1c99b');rect(x+4,y+10,4,7,'#f1c99b');rect(x+24,y+10,4,7,'#f1c99b');
    // hair shape
    ctx.fillStyle=c.hair;ctx.fillRect(x+5,y+2,22,8);ctx.fillRect(x+5,y+7,5,8);if(c.id==='bea')ctx.fillRect(x+21,y+6,6,11);if(c.id==='pip')ctx.fillRect(x+8,y,15,5);
    ctx.fillStyle='#39423c';ctx.fillRect(x+19,y+12,2,3);ctx.fillRect(x+23,y+13,2,2);
    // outfit hat
    if(item.kind==='hat'){ctx.fillStyle=item.color;ctx.fillRect(x+4,y,24,6);ctx.fillRect(x+2,y+5,29,4);ctx.fillStyle='#fff2d6';ctx.fillRect(x+13,y+1,5,3);}
    if(item.kind==='beret'){ctx.fillStyle=item.color;ctx.beginPath();ctx.ellipse(x+17,y+2,12,6,-.18,0,Math.PI*2);ctx.fill();ctx.fillRect(x+12,y+5,13,2);}
    if(item.kind==='flower'){ctx.fillStyle='#f6d169';ctx.beginPath();ctx.arc(x+7,y+2,4,0,Math.PI*2);ctx.fill();ctx.fillStyle='#f7f1cf';ctx.beginPath();ctx.arc(x+7,y+2,2,0,Math.PI*2);ctx.fill();}
    if(h.face<0){ctx.save();ctx.translate(x*2+28,0);ctx.scale(-1,1); /* charming side-eye remains readable */ ctx.restore();}
  }
  function drawCritter(x,y,t) {
    const hop=Math.max(0,Math.sin(t*.09))*5;
    ctx.save();ctx.translate(x,y-hop);
    // round mossy creature with grumpy brows
    ctx.fillStyle='#78996e';ctx.beginPath();ctx.ellipse(13,17,14,13,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#93b47e';ctx.beginPath();ctx.ellipse(10,12,8,5,-.4,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#eee6c9';ctx.fillRect(7,14,4,5);ctx.fillRect(16,14,4,5);ctx.fillStyle='#4b5548';ctx.fillRect(8,16,2,3);ctx.fillRect(17,16,2,3);
    ctx.strokeStyle='#4e5e49';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(6,12);ctx.lineTo(11,14);ctx.moveTo(15,14);ctx.lineTo(21,12);ctx.stroke();
    ctx.strokeStyle='#617958';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(9,24);ctx.quadraticCurveTo(14,20,19,24);ctx.stroke();
    ctx.fillStyle='#607c5d';ctx.fillRect(4,27,6,3);ctx.fillRect(18,27,6,3);ctx.restore();
  }
  function drawCottage(x,y,s) {
    ctx.save();ctx.translate(x,y);ctx.scale(s,s);
    ctx.fillStyle='#f2e3bc';ctx.fillRect(0,22,86,75);ctx.fillStyle='#d57b61';ctx.beginPath();ctx.moveTo(-8,26);ctx.lineTo(41,-10);ctx.lineTo(94,26);ctx.closePath();ctx.fill();
    ctx.fillStyle='#fbefcf';ctx.fillRect(12,40,18,22);ctx.fillRect(56,40,18,22);ctx.fillStyle='#8aa8a0';ctx.fillRect(16,44,10,14);ctx.fillRect(60,44,10,14);ctx.fillStyle='#a96b51';ctx.fillRect(35,58,18,39);ctx.fillStyle='#f0c866';ctx.beginPath();ctx.arc(48,77,2,0,Math.PI*2);ctx.fill();ctx.fillStyle='#89a974';ctx.fillRect(37,-16,8,10);ctx.beginPath();ctx.arc(41,-20,7,0,Math.PI*2);ctx.fill();
    ctx.restore();
  }
  function drawVillage() {
    cameraX=0;ctx.clearRect(0,0,W,H);
    const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#b8dce0');sky.addColorStop(.68,'#e7e8ce');sky.addColorStop(1,'#f0d7a5');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    ctx.fillStyle='#f6d37c';ctx.beginPath();ctx.arc(780,103,34,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff0c655';ctx.beginPath();ctx.arc(780,103,50,0,Math.PI*2);ctx.fill();
    // clouds
    for(let i=0;i<5;i++){let x=(i*230+time*.12)%(W+100)-50,y=71+(i%3)*43;ctx.fillStyle='#fff9e995';ctx.fillRect(x,y,67,13);ctx.fillRect(x+15,y-11,34,18);ctx.fillRect(x+31,y+10,35,7);}
    // hills
    ctx.fillStyle='#a6c696';ctx.beginPath();ctx.moveTo(0,354);for(let x=0;x<=W;x+=40)ctx.lineTo(x,340+Math.sin(x*.009)*27);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.fill();
    // back trees
    for(let i=0;i<9;i++){let x=i*123+38,y=349+(i%2)*14;rect(x,y-45,10,51,'#82654d');ctx.fillStyle=i%2?'#77a477':'#85ad7a';ctx.beginPath();ctx.arc(x+5,y-53,28,0,Math.PI*2);ctx.arc(x-12,y-39,19,0,Math.PI*2);ctx.arc(x+23,y-38,19,0,Math.PI*2);ctx.fill();}
    // path
    ctx.fillStyle='#e7c889';ctx.beginPath();ctx.ellipse(495,470,510,118,0,Math.PI,Math.PI*2);ctx.fill();ctx.fillRect(0,468,W,72);
    // cottages
    drawCottage(122,315,.92);drawCottage(736,302,1.13);drawCottage(826,350,.72);
    // fences
    for(let x=30;x<160;x+=20){rect(x,400,4,26,'#d8bd83');rect(x-4,405,12,4,'#e9d8a8');rect(x-4,416,12,4,'#e9d8a8');}
    for(let x=635;x<720;x+=20){rect(x,411,4,25,'#d8bd83');rect(x-4,416,12,4,'#e9d8a8');rect(x-4,426,12,4,'#e9d8a8');}
    // flower beds
    for(let i=0;i<32;i++){let x=(i*37+9)%W,y=451+(i%3)*13;rect(x,y,4,4,['#f4d57a','#e99583','#fff0d0'][i%3]);}
    // signpost to level
    rect(581,349,7,83,'#8c684b');ctx.fillStyle='#f3e4b7';ctx.fillRect(548,345,76,34);ctx.fillStyle='#c98764';ctx.fillRect(548,345,76,5);ctx.fillStyle='#567554';ctx.font='9px "DM Mono",monospace';ctx.textAlign='center';ctx.fillText('MEADOW →',586,366);ctx.textAlign='left';
    // rescued pals hanging around
    const visible=Math.min(data.rescued.length,4);
    for(let i=0;i<visible;i++){const x=365+i*38,y=423;drawCritter(x,y,time+i*8);ctx.fillStyle='#f4ecce';ctx.beginPath();ctx.arc(x+6,y+4,2,0,Math.PI*2);ctx.fill();}
    // selected hero
    let c=characters.find(x=>x.id===data.selected)||characters[0];let fake={x:480,y:390+(Math.sin(time*.06)*2),face:1,onGround:true,anim:time*.12};drawHero(fake);
    // butterflies
    for(let i=0;i<3;i++){let x=205+i*300+Math.sin(time*.03+i)*17,y=306+Math.cos(time*.06+i)*8;ctx.fillStyle=['#e9a66b','#e3c36a','#d8898f'][i];ctx.fillRect(x,y,4,4);ctx.fillRect(x+7,y,4,4);ctx.fillStyle='#796f57';ctx.fillRect(x+5,y,2,6);}
  }
  function draw() { if(mode==='village')drawVillage();else drawLevel(); }
  function frame(now){time=now/16.67;draw();requestAnimationFrame(frame);}

  $('start-run').addEventListener('click',startRun);
  $('village-button').addEventListener('click',returnHome);
  $('sound-toggle').addEventListener('click',()=>{soundOn=!soundOn;$('sound-toggle').textContent=soundOn?'♫':'♪';$('sound-toggle').style.background=soundOn?'#eef4e9':'';showToast(soundOn?'Village sounds on':'Village sounds off');});
  window.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','Space'].includes(e.code))e.preventDefault();keys.add(e.code);});
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',()=>{keys.clear();touch.left=touch.right=touch.jump=false;});
  document.querySelectorAll('[data-control]').forEach(button=>{
    const control=button.dataset.control;
    const down=e=>{e.preventDefault();button.setPointerCapture?.(e.pointerId);touch[control]=true;};
    const up=e=>{e.preventDefault();touch[control]=false;};
    button.addEventListener('pointerdown',down);button.addEventListener('pointerup',up);button.addEventListener('pointercancel',up);button.addEventListener('lostpointercapture',up);
  });
  updateHUD(); requestAnimationFrame(frame);
})();
