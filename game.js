import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.164.1/build/three.module.js';

const canvas = document.querySelector('#game');
const renderer = new THREE.WebGLRenderer({canvas, antialias:false, powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x78baf0);
scene.fog = new THREE.Fog(0x78baf0, 32, 78);
const camera = new THREE.PerspectiveCamera(72, innerWidth/innerHeight, 0.05, 180);

const ambient = new THREE.HemisphereLight(0xd9efff,0x6c7845,2.1);
scene.add(ambient);
const sun = new THREE.DirectionalLight(0xfff1c4,2.8);
sun.position.set(-25,42,18); sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024); sun.shadow.camera.left=-38; sun.shadow.camera.right=38; sun.shadow.camera.top=38; sun.shadow.camera.bottom=-38;
scene.add(sun);

const mats = {};
function tex(color, accent, size=16) {
  const c=document.createElement('canvas'); c.width=c.height=size;
  const x=c.getContext('2d'); x.fillStyle=color; x.fillRect(0,0,size,size);
  x.fillStyle=accent;
  for(let i=0;i<24;i++){const px=(i*7)%size, py=(i*11)%size; x.fillRect(px,py,1+(i%3),1+(i%2));}
  const t=new THREE.CanvasTexture(c); t.magFilter=THREE.NearestFilter; t.minFilter=THREE.NearestFilter; t.colorSpace=THREE.SRGBColorSpace; return t;
}
function mat(name){
  if(mats[name]) return mats[name];
  const map={grass:[0x71a84a,0x3d752f],dirt:[0x80603e,0x654730],stone:[0x858785,0xaaa9a1],sand:[0xdac78a,0xb9a36a],wood:[0x9a713e,0x604426],leaves:[0x4b913d,0x2f692f],planks:[0xb78548,0x80602f],brick:[0xa95a46,0x7e3f34]}[name];
  mats[name]=new THREE.MeshLambertMaterial({map:tex(map[0],map[1]), transparent:name==='leaves'}); return mats[name];
}

const world = new Map(); const group = new THREE.Group(); scene.add(group);
const key=(x,y,z)=>`${x},${y},${z}`;
function h(x,z){return Math.floor(4 + 2*Math.sin(x*.23)+1.5*Math.cos(z*.19)+Math.sin((x+z)*.11));}
function block(x,y,z,type){const id=key(x,y,z); if(world.has(id)) return; world.set(id,{type}); const geo=new THREE.BoxGeometry(1,1,1); const mesh=new THREE.Mesh(geo,mat(type)); mesh.position.set(x,y,z); mesh.castShadow=true; mesh.receiveShadow=true; mesh.userData={x,y,z}; group.add(mesh);}
function removeBlock(x,y,z){const id=key(x,y,z); if(!world.has(id))return false; world.delete(id); const mesh=group.children.find(o=>o.position.x===x&&o.position.y===y&&o.position.z===z); if(mesh)group.remove(mesh); return true;}

// Terrain
for(let x=-30;x<=30;x++) for(let z=-30;z<=30;z++){const top=h(x,z); for(let y=-2;y<=top;y++){let t=y===top?(top<3?'sand':'grass'):y>top-3?'dirt':'stone'; block(x,y,z,t);} }
// Pond
for(let x=-9;x<=-4;x++)for(let z=7;z<=12;z++){const y=h(x,z); if(y<=3){removeBlock(x,y,z);for(let yy=-1;yy<=y;yy++){} block(x,y,z,'sand');}}
const waterGeo=new THREE.BoxGeometry(1,.72,1); const waterMat=new THREE.MeshPhongMaterial({color:0x47a8c8,transparent:true,opacity:.72,shininess:90});
const water=new THREE.Mesh(waterGeo,waterMat); water.position.set(-6.5,2.45,9.5); scene.add(water);
// Trees
function tree(x,z){const base=h(x,z)+1; for(let y=0;y<5;y++)block(x,base+y,z,'wood'); for(let yy=3;yy<=5;yy++)for(let xx=-2;xx<=2;xx++)for(let zz=-2;zz<=2;zz++){if(Math.abs(xx)+Math.abs(zz)+Math.abs(yy-4)<5){const px=x+xx,py=base+yy,pz=z+zz;if(!world.has(key(px,py,pz)))block(px,py,pz,'leaves');}}}
tree(13,9);tree(-17,-10);tree(19,-14);tree(-22,15);tree(6,-20);tree(-12,20);
// Village cabin
for(let x=18;x<=24;x++)for(let z=-5;z<=1;z++)for(let y=3;y<=5;y++){if(x===18||x===24||z===-5||z===1||y===3||y===5)block(x,y,z,y===5?'planks':'wood');}
for(let y=4;y<=5;y++)for(let z=-5;z<=1;z++)block(18,y,z,'brick');
removeBlock(21,4,-5);removeBlock(21,5,-5); removeBlock(18,4,-2); removeBlock(18,5,-2);

const player={pos:new THREE.Vector3(0,h(0,0)+2.9,0),vel:new THREE.Vector3(),yaw:0,pitch:-0.12,onGround:false};
let playing=false, keys={}, selected=0;
const types=['grass','dirt','stone','sand','wood','leaves','planks'];
const hotbar=document.querySelector('#hotbar');
types.forEach((t,i)=>{const s=document.createElement('div');s.className='slot'+(i===0?' selected':'');s.innerHTML=`<div class="num">${i+1}</div><div class="block-icon icon-${t}"></div>`;hotbar.appendChild(s);});

const ray=new THREE.Raycaster(); ray.far=6;
function updateCamera(){camera.position.copy(player.pos); camera.rotation.order='YXZ';camera.rotation.y=player.yaw;camera.rotation.x=player.pitch;}
updateCamera();

function pointerLock(){if(document.pointerLockElement!==canvas)canvas.requestPointerLock?.();}
document.querySelector('#play-button').addEventListener('click',()=>{document.querySelector('#start-screen').style.display='none';playing=true;pointerLock();});
document.querySelector('#resume-button').addEventListener('click',()=>{document.querySelector('#pause-screen').classList.add('hidden');pointerLock();});
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&playing&&matchMedia('(pointer:fine)').matches)document.querySelector('#pause-screen').classList.remove('hidden');});
document.addEventListener('mousemove',e=>{if(document.pointerLockElement===canvas){player.yaw-=e.movementX*.0022;player.pitch-=e.movementY*.0022;player.pitch=Math.max(-1.45,Math.min(1.45,player.pitch));}});
addEventListener('keydown',e=>{keys[e.code]=true;if(/^Digit/.test(e.code)){selected=(+e.code.slice(5)-1)%types.length;updateSelection();}});addEventListener('keyup',e=>keys[e.code]=false);
function updateSelection(){[...hotbar.children].forEach((s,i)=>s.classList.toggle('selected',i===selected));}

function solidAt(x,y,z){const wx=Math.floor(x),wy=Math.floor(y),wz=Math.floor(z);return world.has(key(wx,wy,wz));}
function collide(pos,oldY){const r=.32, feet=pos.y-1.62, head=pos.y+.15; let collided=false;
  for(let x=Math.floor(pos.x-r);x<=Math.floor(pos.x+r);x++)for(let z=Math.floor(pos.z-r);z<=Math.floor(pos.z+r);z++)for(let y=Math.floor(feet);y<=Math.floor(head);y++)if(world.has(key(x,y,z))){collided=true;}
  return collided;
}

function targetBlock(){ray.setFromCamera(new THREE.Vector2(0,0),camera);const hits=ray.intersectObjects(group.children,false);if(hits.length)return hits[0];return null;}
function mine(){const hit=targetBlock();if(hit){const p=hit.object.position;removeBlock(p.x,p.y,p.z);}}
function place(){const hit=targetBlock();if(hit){const p=hit.object.position.clone().add(hit.face.normal);const bx=Math.round(p.x),by=Math.round(p.y),bz=Math.round(p.z);if(!world.has(key(bx,by,bz))&&Math.abs(bx-player.pos.x)+Math.abs(by-player.pos.y)+Math.abs(bz-player.pos.z)<8)block(bx,by,bz,types[selected]);}}
canvas.addEventListener('mousedown',e=>{if(!playing)return;if(document.pointerLockElement!==canvas){pointerLock();return;}if(e.button===0)mine();if(e.button===2)place();});
canvas.addEventListener('contextmenu',e=>e.preventDefault());

// Touch controls
let joyX=0,joyY=0,joyActive=false;
const joystick=document.querySelector('#joystick'), stick=document.querySelector('#stick');
function joy(e){const r=joystick.getBoundingClientRect();const t=e.touches?.[0]||e;let dx=t.clientX-(r.left+r.width/2),dy=t.clientY-(r.top+r.height/2);const d=Math.hypot(dx,dy),m=38;if(d>m){dx*=m/d;dy*=m/d;}stick.style.transform=`translate(${dx}px,${dy}px)`;joyX=dx/m;joyY=dy/m;}
joystick.addEventListener('touchstart',e=>{joyActive=true;joy(e);e.preventDefault()},{passive:false});joystick.addEventListener('touchmove',e=>{if(joyActive)joy(e);e.preventDefault()},{passive:false});joystick.addEventListener('touchend',()=>{joyActive=false;joyX=joyY=0;stick.style.transform='';});
document.querySelector('#touch-jump').addEventListener('touchstart',e=>{e.preventDefault();keys.Space=true},{passive:false});
document.querySelector('#touch-jump').addEventListener('touchend',()=>keys.Space=false);
document.querySelector('#touch-mine').addEventListener('touchstart',e=>{e.preventDefault();mine()},{passive:false});
document.querySelector('#touch-place').addEventListener('touchstart',e=>{e.preventDefault();place()},{passive:false});

let last=performance.now();
function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-last)/1000,.05);last=now;
  if(playing){
    let forward=(keys.KeyW?-1:0)+(keys.KeyS?1:0)-joyY;
    let right=(keys.KeyD?1:0)+(keys.KeyA?-1:0)+joyX;
    const len=Math.hypot(forward,right)||1;forward/=len;right/=len;
    const sin=Math.sin(player.yaw),cos=Math.cos(player.yaw);
    const speed=keys.ShiftLeft?7.2:5.2;
    const dx=(-forward*sin+right*cos)*speed*dt, dz=(-forward*cos-right*sin)*speed*dt;
    let nx=player.pos.x+dx;if(!collide({...player.pos,x:nx},player.pos.y))player.pos.x=nx;
    let nz=player.pos.z+dz;if(!collide({...player.pos,z:nz},player.pos.y))player.pos.z=nz;
    player.vel.y-=20*dt;
    if((keys.Space||keys.KeyX)&&player.onGround){player.vel.y=8;player.onGround=false;}
    let ny=player.pos.y+player.vel.y*dt; player.pos.y=ny;
    if(collide(player.pos,ny)){if(player.vel.y<0){player.onGround=true;while(collide(player.pos,ny)&&ny>0){ny+=.01;player.pos.y=ny;}player.onGround=true;}player.vel.y=0;}
    if(player.pos.y< -8){player.pos.set(0,h(0,0)+3,0);player.vel.set(0,0,0);}
  }
  updateCamera();
  document.querySelector('#coords').innerHTML=`X ${Math.round(player.pos.x)} &nbsp; Y ${Math.round(player.pos.y)} &nbsp; Z ${Math.round(player.pos.z)}`;
  renderer.render(scene,camera);
}
requestAnimationFrame(animate);

addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
