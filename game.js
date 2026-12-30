(()=>{
const canvas=document.querySelector('#game'),ctx=canvas.getContext('2d');const eggUI=document.querySelector('#eggCount'),bloomUI=document.querySelector('#bloomCount'),overlay=document.querySelector('#overlay'),startBtn=document.querySelector('#startBtn'),cardTitle=document.querySelector('#cardTitle'),cardText=document.querySelector('#cardText'),soundBtn=document.querySelector('#soundBtn');
const W=960,H=540,ground=416;let scale=1,ox=0,oy=0,last=0,playing=false,won=false,sound=false,audio=null,elapsed=0,eggs=0,bloom=0,player={x:480,y:ground,face:1},tongue=0,held={left:false,right:false,tongue:false},tongueCooldown=0,toast='',toastTime=0,shake=0;
const colors=['#ffcf58','#ff8d8d','#8ad9ef','#bd9ae8','#ffad61','#f7a7c7','#96d783'];let critters=[],egglets=[],helpers=[],particles=[],flowers=[];
function resize(){const r=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);canvas.width=Math.max(1,Math.round(r.width*d));canvas.height=Math.max(1,Math.round(r.height*d));scale=Math.min(canvas.width/W,canvas.height/H);ox=(canvas.width-W*scale)/2;oy=(canvas.height-H*scale)/2}new ResizeObserver(resize).observe(canvas);resize();
function spawn(){critters=Array.from({length:12},(_,i)=>({x:48+i*76+(Math.random()*28-14),y:ground-4,baseY:ground-4,phase:Math.random()*6.2,speed:.28+Math.random()*.38,dir:Math.random()<.5?-1:1,type:i%5,color:colors[i%colors.length],alive:true}));flowers=Array.from({length:22},(_,i)=>({x:22+i*43+Math.random()*20,y:ground+18+Math.random()*42,c:colors[i%colors.length]}))}spawn();
function rounded(x,y,w,h,r,fill,stroke){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.lineWidth=2;ctx.strokeStyle=stroke;ctx.stroke()}}
function ell(x,y,rx,ry,c){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()}
function drawCloud(x,y,s=1){ctx.save();ctx.translate(x,y);ctx.scale(s,s);ell(0,7,31,11,'#ffffffa8');ell(-17,2,14,13,'#fff');ell(0,-5,18,18,'#fff');ell(20,1,15,12,'#fff');ctx.restore()}
function background(t){let sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#88d9d4');sky.addColorStop(.64,'#d7f0c9');sky.addColorStop(1,'#b5e5ad');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
// sun and drifting clouds
ell(786,89,44,44,'#ffe99a');ell(786,89,34,34,'#fff0ad');drawCloud(130+(t*7%1120)-80,105,.88);drawCloud(480+(t*4%1140)-80,66,.66);
// mountains
ctx.fillStyle='#87c9ae';ctx.beginPath();ctx.moveTo(0,302);ctx.lineTo(120,176);ctx.lineTo(202,284);ctx.lineTo(330,145);ctx.lineTo(478,302);ctx.lineTo(606,191);ctx.lineTo(738,303);ctx.lineTo(858,163);ctx.lineTo(960,282);ctx.lineTo(960,430);ctx.lineTo(0,430);ctx.fill();ctx.fillStyle='#b8e3b1';ctx.beginPath();ctx.moveTo(272,209);ctx.lineTo(330,145);ctx.lineTo(395,226);ctx.lineTo(357,212);ctx.lineTo(336,225);ctx.lineTo(315,206);ctx.fill();ctx.beginPath();ctx.moveTo(809,216);ctx.lineTo(858,163);ctx.lineTo(917,230);ctx.lineTo(880,214);ctx.lineTo(856,226);ctx.fill();
// distant hill
ctx.fillStyle='#85ca91';ctx.beginPath();ctx.moveTo(0,347);ctx.quadraticCurveTo(180,281,373,347);ctx.quadraticCurveTo(574,405,760,327);ctx.quadraticCurveTo(882,289,960,335);ctx.lineTo(960,470);ctx.lineTo(0,470);ctx.fill();
// grassland surface
ctx.fillStyle='#79c879';ctx.beginPath();ctx.moveTo(0,382);ctx.quadraticCurveTo(170,335,355,388);ctx.quadraticCurveTo(580,432,745,375);ctx.quadraticCurveTo(865,342,960,373);ctx.lineTo(960,540);ctx.lineTo(0,540);ctx.fill();ctx.fillStyle='#69b967';ctx.fillRect(0,440,960,100);
// far trees
for(let i=0;i<8;i++){let x=i*150+22;let h=43+(i*19%26);ctx.fillStyle='#a27255';ctx.fillRect(x-5,ground-h+7,10,h);ell(x,ground-h,24,27,['#55ad75','#49a879','#6cbd78'][i%3]);ell(x-11,ground-h+1,12,16,'#77c988')}
// near shrubs/flowers
for(let i=0;i<flowers.length;i++){const f=flowers[i];ctx.strokeStyle='#428b50';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(f.x,ground+25);ctx.lineTo(f.x,ground+4);ctx.stroke();ell(f.x,ground+4,3.8,3.8,f.c);ell(f.x-4,ground+1,3,3,'#fff4d0');ell(f.x+4,ground+1,3,3,'#fff4d0')}
// little tufts
ctx.strokeStyle='#4b9d56';ctx.lineWidth=2;for(let i=0;i<35;i++){let x=(i*73+21)%960;ctx.beginPath();ctx.moveTo(x,ground+5);ctx.lineTo(x-3,ground-2-(i%4));ctx.moveTo(x,ground+5);ctx.lineTo(x+4,ground-1);ctx.stroke()}}
function drawCritter(c,t){if(!c.alive)return;let bob=Math.sin(t*4+c.phase)*3,x=c.x,y=c.y+bob;ctx.save();ctx.translate(x,y);ctx.scale(c.dir,1); // soft shadow
ell(0,2,19,4,'#388d5540');if(c.type===0){ // bunny
ell(0,-14,14,12,c.color);ell(-6,-31,5,14,c.color);ell(5,-32,5,14,c.color);ell(-6,-31,2,9,'#ffd3cf');ell(5,-32,2,9,'#ffd3cf');ell(5,-16,2,2,'#263b38');ell(12,-10,3,2,'#f28a8b')
}else if(c.type===1){ // chick
ell(0,-13,15,13,c.color);ell(4,-25,9,8,c.color);ell(14,-22,5,3,'#f49a53');ell(7,-27,1.8,2,'#263b38');ctx.strokeStyle='#f49a53';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-2,-2);ctx.lineTo(-3,3);ctx.moveTo(5,-2);ctx.lineTo(5,3);ctx.stroke()
}else if(c.type===2){ // fox kit
ell(0,-14,16,12,'#ed9a65');ell(6,-26,11,9,'#ed9a65');ctx.fillStyle='#ed9a65';ctx.beginPath();ctx.moveTo(-5,-19);ctx.lineTo(-15,-32);ctx.lineTo(0,-26);ctx.fill();ctx.beginPath();ctx.moveTo(11,-20);ctx.lineTo(19,-31);ctx.lineTo(20,-17);ctx.fill();ell(8,-27,2,2,'#263b38');ell(16,-22,3,2,'#fff4dc');ell(-14,-11,7,4,'#f5c29b')
}else if(c.type===3){ // turtle
ell(0,-12,16,10,'#70bd83');ell(-1,-18,13,9,'#a77951');ctx.strokeStyle='#f3d09a';ctx.lineWidth=2;ctx.beginPath();ctx.arc(-1,-18,7,Math.PI,0);ctx.stroke();ell(9,-14,2,2,'#243d35');ell(12,-5,4,3,'#58a66e')
}else{ // mouse
ell(0,-13,14,10,'#b49add');ell(7,-23,9,7,'#b49add');ell(1,-29,6,6,'#b49add');ell(2,-29,3,3,'#f6b7c8');ell(9,-24,2,2,'#263b38');ctx.strokeStyle='#685878';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(15,-13);ctx.lineTo(22,-15);ctx.stroke()}
ctx.restore()}
function drawEgg(x,y,color,open=false){ctx.save();ctx.translate(x,y);if(!open){ctx.beginPath();ctx.ellipse(0,0,12,17,0,0,Math.PI*2);ctx.fillStyle='#fff9e8';ctx.fill();ctx.strokeStyle='#e7d8b8';ctx.lineWidth=1.5;ctx.stroke();ell(-3,-8,3,4,color);ell(4,1,3.2,4,color);ell(-3,9,2,2.7,color)}else{ell(0,1,12,11,'#fff9e8');ctx.fillStyle='#fff9e8';ctx.beginPath();ctx.moveTo(-11,-1);ctx.lineTo(-8,-12);ctx.lineTo(-2,-5);ctx.lineTo(4,-13);ctx.lineTo(10,-2);ctx.fill();ell(0,-8,5,5,color);ell(2,-9,1,1,'#36514b')}ctx.restore()}
function drawYoshi(t){ctx.save();ctx.translate(player.x,player.y+Math.sin(t*7)*1.6);ctx.scale(player.face,1);ell(0,2,34,8,'#35875b55'); // tail
ctx.fillStyle='#53b96c';ctx.beginPath();ctx.moveTo(-24,-30);ctx.quadraticCurveTo(-43,-40,-49,-31);ctx.quadraticCurveTo(-39,-26,-28,-23);ctx.fill(); // feet
ell(-11,-3,11,7,'#e96556');ell(12,-3,12,7,'#e96556');ell(-11,-4,7,2,'#ffb16e');ell(12,-4,7,2,'#ffb16e'); // torso
ell(-1,-28,23,26,'#57c873');ell(12,-25,11,17,'#f8f2d9'); // arms
ell(-5,-23,8,7,'#68d382'); // neck and head
ell(14,-48,13,18,'#54c772');ell(27,-60,20,17,'#58c975');ell(45,-54,16,9,'#63ce7e');ell(49,-51,12,6,'#fff4df');ell(20,-75,10,8,'#69d385');ell(27,-76,8,7,'#6ed88b'); // eyes
ell(29,-65,8,10,'#fff');ell(33,-64,3,5,'#29453b');ell(34,-65,1.2,1.5,'#fff'); // cheek
ell(44,-48,3,2,'#f68e8c'); // saddle
ell(-2,-44,12,8,'#ee6d56');ell(-2,-45,8,5,'#ff9b69');
// tongue stretches on action
if(tongue>0){let length=220*(1-tongue/0.55);ctx.strokeStyle='#ed6b78';ctx.lineWidth=9;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(52,-52);ctx.quadraticCurveTo(90+length*.4,-48,52+length,-50);ctx.stroke();ell(52+length,-50,8,5,'#ef7780')}
ctx.restore()}
function pop(x,y,color,count=14){for(let i=0;i<count;i++){let a=Math.random()*6.28,s=1+Math.random()*3;particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-1,life:.5+Math.random()*.6,c:color,r:2+Math.random()*3})}}
function say(text){toast=text;toastTime=1.6}
function bloomFlower(){flowers.push({x:28+Math.random()*904,y:ground+18+Math.random()*40,c:colors[Math.floor(Math.random()*colors.length)]})}
function tongueHit(){if(tongueCooldown>0||!playing)return;tongue=.52;tongueCooldown=.65;playTone(360,.07);let target=null,best=Infinity;for(const c of critters){if(!c.alive)continue;let dx=(c.x-player.x)*player.face,dy=Math.abs(c.y-player.y+34);if(dx>0&&dx<235&&dy<72&&dx<best){best=dx;target=c}}if(target){target.alive=false;eggs++;bloom=Math.min(100,bloom+4);bloomFlower();egglets.push({x:player.x-player.face*30,y:ground-24,age:0,color:target.color,ready:false});pop(target.x,target.y-20,target.color);say(['PLOP! A new egg!','Friend safely tucked in!','Eggcellent catch!'][Math.floor(Math.random()*3)]);playTone(520,.12);eggUI.textContent=eggs;bloomUI.textContent=bloom+'%';if(eggs>=10){won=true;setTimeout(showWin,500)}}else{say('Almost! Get a little closer.')}}
function playTone(freq,duration){if(!sound)return;try{audio??=new(window.AudioContext||window.webkitAudioContext)();const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.value=freq;g.gain.setValueAtTime(.035,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+duration)}catch{}}
function showWin(){playing=false;overlay.classList.remove('hidden');cardTitle.innerHTML='A valley full<br>of new friends!';cardText.textContent=`You helped ${eggs} little friends hatch into helpers, and the whole meadow is blooming. What an eggcellent day!`;startBtn.textContent='Play again';document.querySelector('.controls').innerHTML='<span>Little friends make a big difference ✨</span>'}
function update(dt,t){if(playing){if(held.left){player.x-=240*dt;player.face=-1}if(held.right){player.x+=240*dt;player.face=1}player.x=Math.max(35,Math.min(W-45,player.x));if(held.tongue)tongueHit();for(let i=0;i<critters.length;i++){const c=critters[i];if(c.alive){c.x+=Math.sin(t*c.speed+c.phase)*19*dt;c.x=Math.max(24,Math.min(W-24,c.x));c.y=c.baseY+Math.sin(t*3+c.phase)*2}}
for(const e of egglets){e.age+=dt;if(!e.ready&&e.age>2.3){e.ready=true;helpers.push({x:e.x,y:ground-7,color:e.color,phase:Math.random()*7});bloom=Math.min(100,bloom+6);bloomFlower();bloomUI.textContent=bloom+'%';pop(e.x,e.y,e.color,18);playTone(680,.2)}}egglets=egglets.filter(e=>e.age<3.2);tongue=Math.max(0,tongue-dt);tongueCooldown=Math.max(0,tongueCooldown-dt);if(toastTime>0)toastTime-=dt}
for(const p of particles){p.x+=p.vx;p.y+=p.vy;p.vy+=3*dt;p.life-=dt}particles=particles.filter(p=>p.life>0);}
function draw(t){ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#b8ead4';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.setTransform(scale,0,0,scale,ox,oy);background(t);
for(const c of critters)drawCritter(c,t);for(const h of helpers){let x=h.x+Math.sin(t*1.7+h.phase)*7;drawEgg(x,ground-14,h.color,true);ell(x,ground-10,15,4,'#428d5644')}
for(const e of egglets){if(!e.ready){let bounce=Math.sin(e.age*8)*3;drawEgg(e.x,e.y+bounce,e.color);if(e.age>1.55){ctx.fillStyle='#fff';ctx.font='16px system-ui';ctx.fillText('✦',e.x+16,e.y-18)}}}
drawYoshi(t);for(const p of particles){ctx.globalAlpha=Math.max(0,p.life);ell(p.x,p.y,p.r,p.r,p.c);ctx.globalAlpha=1}
if(toastTime>0){ctx.globalAlpha=Math.min(1,toastTime*2);rounded(325,110,310,38,17,'#fff8e9e9');ctx.fillStyle='#527661';ctx.font='bold 15px system-ui';ctx.textAlign='center';ctx.fillText(toast,480,135);ctx.textAlign='start';ctx.globalAlpha=1}
if(playing&&eggs<10){rounded(24,24,150,29,14,'#fff8e8d9');ctx.fillStyle='#47755b';ctx.font='bold 12px system-ui';ctx.fillText('FRIENDS FOUND  '+eggs+'/10',38,43)}
if(eggs>=10){ctx.fillStyle='#fff5';ctx.fillRect(0,0,W,H)}
}
function frame(now){let dt=Math.min(.04,(now-last)/1000||0);last=now;elapsed+=dt;update(dt,elapsed);draw(elapsed);requestAnimationFrame(frame)}requestAnimationFrame(frame);
function begin(){eggs=0;bloom=0;eggUI.textContent='0';bloomUI.textContent='0%';won=false;player.x=480;player.face=1;egglets=[];helpers=[];particles=[];cardTitle.innerHTML='The valley needs<br>a little magic!';cardText.textContent='Help Yoshi gather wandering forest friends with a silly stretchy tongue. Every friend becomes a colorful egg, then hatches into a happy helper. No one gets hurt—just a little sparkle-powered surprise.';startBtn.textContent="Let's play!";document.querySelector('.controls').innerHTML='<span><b class="key">←</b><b class="key">→</b> move</span><span><b class="key">SPACE</b> tongue</span><span>collect 10 friends</span>';spawn();playing=true;overlay.classList.add('hidden');say('Find a friend and press SPACE!')}
startBtn.addEventListener('click',begin);soundBtn.addEventListener('click',()=>{sound=!sound;soundBtn.textContent='♫ sound: '+(sound?'on':'off');if(sound)playTone(620,.12)});
function setKey(e,on){let k=e.key.toLowerCase();if(['arrowleft','a'].includes(k))held.left=on;if(['arrowright','d'].includes(k))held.right=on;if([' ','arrowup','w'].includes(k)){held.tongue=on;if(on&&!e.repeat)tongueHit()}if(['arrowleft','arrowright',' ','arrowup','a','d','w'].includes(k))e.preventDefault()}window.addEventListener('keydown',e=>setKey(e,true));window.addEventListener('keyup',e=>setKey(e,false));window.addEventListener('blur',()=>held={left:false,right:false,tongue:false});document.querySelectorAll('.touch').forEach(b=>{let key=b.dataset.key;const on=e=>{e.preventDefault();held[key]=true;if(key==='tongue')tongueHit()};const off=e=>{e.preventDefault();held[key]=false};b.addEventListener('pointerdown',on);b.addEventListener('pointerup',off);b.addEventListener('pointercancel',off);b.addEventListener('pointerleave',off)});
})();