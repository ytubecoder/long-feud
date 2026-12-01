import * as THREE from './vendor/three.module.js';
import { ARMOURS, FIXED_DT, createPlayer, stepPlayer } from './physics.js';
import { WORLD_SIZE, HOME, ENEMY, heightAt, getTerrainMeshData } from './terrain.js';
import { createInput } from './input.js';
import { createGame, stepGame, resetGame, formatTime, flagPosition } from './game.js';

const $=id=>document.getElementById(id);
const canvas=$('world');
let renderer;
try {
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
} catch(error) {
  $('failure').hidden=false;
  $('failure-message').textContent='This demo needs WebGL 2. Try a current browser with hardware acceleration enabled. '+error.message;
  throw error;
}
renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
renderer.setSize(innerWidth,innerHeight);
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.15;
const scene=new THREE.Scene();scene.background=new THREE.Color('#819dad');scene.fog=new THREE.FogExp2('#8eacba',.00078);
const camera=new THREE.PerspectiveCamera(80,innerWidth/innerHeight,.08,3500);camera.rotation.order='YXZ';
scene.add(new THREE.HemisphereLight('#d0f0ff','#53634a',2.25));
const sun=new THREE.DirectionalLight('#fff2db',2.5);sun.position.set(-500,900,250);scene.add(sun);
const ambient=new THREE.AmbientLight('#99b9d0',.25);scene.add(ambient);

// Shared terrain data is the collision surface; vertices receive readable slope/altitude colour.
const data=getTerrainMeshData();
const terrainGeometry=new THREE.BufferGeometry();terrainGeometry.setAttribute('position',new THREE.BufferAttribute(data.positions,3));
terrainGeometry.setAttribute('normal',new THREE.BufferAttribute(data.normals,3));terrainGeometry.setIndex(new THREE.BufferAttribute(data.indices,1));
const colors=new Float32Array(data.positions.length),low=new THREE.Color('#667c68'),high=new THREE.Color('#8e9b80'),rock=new THREE.Color('#727c79');
for(let i=0;i<data.positions.length;i+=3){
  const h=data.positions[i+1],slope=1-data.normals[i+1];
  const variation=.035*Math.sin(data.positions[i]*.14)*Math.cos(data.positions[i+2]*.12);
  const c=low.clone().lerp(high,THREE.MathUtils.clamp((h+12)/110+variation,0,1)).lerp(rock,Math.min(1,slope*2.7));
  colors[i]=c.r;colors[i+1]=c.g;colors[i+2]=c.b;
}
terrainGeometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
scene.add(new THREE.Mesh(terrainGeometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0})));

function seeded(n){const x=Math.sin(n*127.1+311.7)*43758.5453123;return x-Math.floor(x);}
const mountainMaterial=new THREE.MeshStandardMaterial({color:'#72848a',roughness:1,flatShading:true});
for(let i=0;i<38;i++) {
  const angle=i/38*Math.PI*2,r=970+seeded(i)*430,h=150+seeded(i+30)*280;
  const mountain=new THREE.Mesh(new THREE.ConeGeometry(130+seeded(i+20)*160,h,5),mountainMaterial);
  mountain.position.set(Math.cos(angle)*r,h/2-90,Math.sin(angle)*r);mountain.rotation.y=seeded(i+5)*6;scene.add(mountain);
}
// Thin grass/stone patches provide depth cues without obstructing travel.
const pebbleGeo=new THREE.DodecahedronGeometry(1,0),pebbleMat=new THREE.MeshStandardMaterial({color:'#59685e',roughness:1});
const pebbles=new THREE.InstancedMesh(pebbleGeo,pebbleMat,280),matrix=new THREE.Matrix4(),q=new THREE.Quaternion(),v=new THREE.Vector3(),scale=new THREE.Vector3();
for(let i=0;i<280;i++) {
  const x=(seeded(i+800)-.5)*1000,z=(seeded(i+1700)-.5)*1000;
  const s=.08+seeded(i+400)*.28;v.set(x,heightAt(x,z)-s*.5,z);scale.set(s*1.8,s*.5,s);q.setFromAxisAngle(new THREE.Vector3(0,1,0),seeded(i+77)*6);matrix.compose(v,q,scale);pebbles.setMatrixAt(i,matrix);
}
scene.add(pebbles);

const cyan=0x80e8e6,amber=0xffbc72;
const standMaterial=new THREE.MeshStandardMaterial({color:'#223943',metalness:.65,roughness:.42});
function makeOutpost(point,color,label) {
  const group=new THREE.Group();group.position.set(point.x,heightAt(point.x,point.z),point.z);
  const pad=new THREE.Mesh(new THREE.CircleGeometry(19,64),new THREE.MeshStandardMaterial({color:'#405762',roughness:.8,metalness:.4}));pad.rotation.x=-Math.PI/2;pad.position.y=.025;group.add(pad);
  for(const radius of [10,18.5]){
    const ring=new THREE.Mesh(new THREE.RingGeometry(radius-.15,radius,64),new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,transparent:true,opacity:.8}));ring.rotation.x=-Math.PI/2;ring.position.y=.06;group.add(ring);
  }
  // Holographic poles and standard: intentionally non-solid, with a completely open approach.
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,8,8),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.75}));pole.position.y=4;group.add(pole);
  const banner=new THREE.Group();
  const cloth=new THREE.Mesh(new THREE.PlaneGeometry(4.5,3),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.4,side:THREE.DoubleSide,transparent:true,opacity:.9}));cloth.position.set(2.25,6.3,0);banner.add(cloth);
  const emblem=new THREE.Mesh(new THREE.RingGeometry(.45,.62,4),new THREE.MeshBasicMaterial({color:'#f1fff9',side:THREE.DoubleSide}));emblem.position.set(2.2,6.3,.025);emblem.rotation.z=Math.PI/4;banner.add(emblem);group.add(banner);
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(.8,.8,95,12,1,true),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.14,depthWrite:false,side:THREE.DoubleSide}));beam.position.y=50;group.add(beam);
  const crown=new THREE.Mesh(new THREE.TorusGeometry(3,.11,8,40),new THREE.MeshBasicMaterial({color}));crown.position.y=19;crown.rotation.x=Math.PI/2;group.add(crown);
  // Ground markings define an outpost rather than physically blocking a ski route.
  for(let i=0;i<4;i++){
    const marker=new THREE.Mesh(new THREE.PlaneGeometry(2,5),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.5,side:THREE.DoubleSide}));const a=i*Math.PI/2;marker.position.set(Math.cos(a)*14,.07,Math.sin(a)*14);marker.rotation.set(-Math.PI/2,0,-a);group.add(marker);
  }
  scene.add(group);return {group,banner,beam,crown};
}
const homeStand=makeOutpost(HOME,cyan,'Home'),enemyStand=makeOutpost(ENEMY,amber,'Enemy');
// Low luminous route stakes are visual aids rather than solid obstacles.
for(let i=0;i<20;i++){
  const x=-300+i*31,z=(i%2===0?1:-1)*(16+Math.sin(i*.5)*5);
  const stake=new THREE.Mesh(new THREE.CylinderGeometry(.12,.18,1.5,5),new THREE.MeshBasicMaterial({color:i<10?cyan:amber}));stake.position.set(x,heightAt(x,z)+.7,z);scene.add(stake);
}

let player=createPlayer('light'),game=createGame(),previous={...player.position},accumulator=0,lastTime=0,started=false,noticeTimer=0,hitTimer=0;
const projectileMeshes=new Map(),targetMeshes=new Map(),effects=[];
const projectileGeometry=new THREE.IcosahedronGeometry(.35,0),projectileMaterial=new THREE.MeshBasicMaterial({color:'#c9fff5'});
const effectGeometry=new THREE.IcosahedronGeometry(1,1);
for(const target of game.targets){
  const group=new THREE.Group();group.position.set(target.position.x,target.position.y,target.position.z);
  const outer=new THREE.Mesh(new THREE.TorusGeometry(3.5,.22,8,32),new THREE.MeshBasicMaterial({color:amber}));outer.rotation.y=Math.PI/2;group.add(outer);
  const core=new THREE.Mesh(new THREE.IcosahedronGeometry(1.7,1),new THREE.MeshStandardMaterial({color:'#ffd794',emissive:amber,emissiveIntensity:.8,roughness:.3,transparent:true,opacity:.7}));group.add(core);
  const ring2=outer.clone();ring2.scale.setScalar(.72);ring2.rotation.z=Math.PI/2;group.add(ring2);scene.add(group);targetMeshes.set(target.id,group);
}

// A small original wrist-mounted launcher gives aim and firing useful visual feedback.
const weapon=new THREE.Group();weapon.position.set(.27,-.26,-.5);
const barrel=new THREE.Mesh(new THREE.CylinderGeometry(.075,.11,.38,8),standMaterial);barrel.rotation.x=Math.PI/2;weapon.add(barrel);
const muzzle=new THREE.Mesh(new THREE.TorusGeometry(.075,.015,6,20),new THREE.MeshBasicMaterial({color:cyan}));muzzle.position.z=-.2;weapon.add(muzzle);
const grip=new THREE.Mesh(new THREE.BoxGeometry(.14,.18,.19),new THREE.MeshStandardMaterial({color:'#1b303a',roughness:.7}));grip.position.set(0,-.08,.1);weapon.add(grip);camera.add(weapon);scene.add(camera);
let recoil=0;

function notify(message,duration=3.2){$('notice').textContent=message;$('notice').style.opacity='1';noticeTimer=duration;}
function pause(){input.pause();document.body.classList.remove('playing');$('menu-title').innerHTML='Hold your<br><em>ground.</em>';$('start-button').textContent='Resume exercise';$('restart-button').hidden=false;accumulator=0;}
function reset(suit=player.armourId){
  player=createPlayer(suit);previous={...player.position};resetGame(game);input.clear();input.setOrientation(-Math.PI/2);accumulator=0;
  for(const mesh of projectileMeshes.values())scene.remove(mesh);projectileMeshes.clear();
  for(const effect of effects){scene.remove(effect.mesh);effect.mesh.material.dispose();}effects.length=0;
  for(const button of document.querySelectorAll('[data-suit]'))button.setAttribute('aria-pressed',String(button.dataset.suit===suit));
  $('menu-description').textContent='Ski the slopes. Pulse your jets over the ridges. Keep enough energy for the journey back.';
  $('suit-label').textContent=`${suit.toUpperCase()} / ${suit==='light'?'PATHFINDER':suit==='medium'?'VANGUARD':'WARDEN'}`;
  notify(`${ARMOURS[suit].name||suit} suit ready. Recover the amber standard.`,2.5);
}
const input=createInput(canvas,{onPause:pause,onReset:()=>reset(),onSuit:suit=>reset(suit),onNotice:notify});
$('start-button').addEventListener('click',()=>{started=true;document.body.classList.add('playing');input.start();accumulator=0;lastTime=performance.now();});
$('pause-button').addEventListener('click',pause);
$('restart-button').addEventListener('click',()=>{reset();$('menu-title').innerHTML='Own the<br><em>momentum.</em>';$('start-button').textContent='Enter the valley';});
for(const button of document.querySelectorAll('[data-suit]'))button.addEventListener('click',()=>reset(button.dataset.suit));

function impact(position,hit=false){
  const material=new THREE.MeshBasicMaterial({color:hit?amber:cyan,transparent:true,opacity:.8,wireframe:true,depthWrite:false});
  const mesh=new THREE.Mesh(effectGeometry,material);mesh.position.set(position.x,position.y,position.z);scene.add(mesh);effects.push({mesh,age:0});
  if(effects.length>24){const old=effects.shift();scene.remove(old.mesh);old.mesh.material.dispose();}
}
function events(){for(const event of game.events){
  if(event.type==='fire')recoil=.055;
  if(event.type==='hit'){impact(event.position,true);hitTimer=.18;}
  if(event.type==='impact')impact(event.position);
  if(event.type==='pickup')notify('STANDARD RECOVERED · Return to the cyan outpost.',4);
  if(event.type==='complete')notify(`STANDARD SECURED · ${formatTime(event.elapsed)} · Press R for another run.`,8);
}}
function renderObjects(dt){
  const alive=new Set(game.projectiles.map(p=>p.id));
  for(const [id,mesh]of projectileMeshes)if(!alive.has(id)){scene.remove(mesh);projectileMeshes.delete(id);}
  for(const p of game.projectiles){let mesh=projectileMeshes.get(p.id);if(!mesh){mesh=new THREE.Mesh(projectileGeometry,projectileMaterial);scene.add(mesh);projectileMeshes.set(p.id,mesh);}mesh.position.set(p.position.x,p.position.y,p.position.z);}
  for(const target of game.targets){const mesh=targetMeshes.get(target.id);mesh.visible=target.respawn<=0;mesh.children[1].rotation.y+=dt*.7;mesh.children[1].rotation.z+=dt*.4;}
  for(let i=effects.length-1;i>=0;i--){const effect=effects[i];effect.age+=dt;effect.mesh.scale.setScalar(1+effect.age*16);effect.mesh.material.opacity=.8*(1-effect.age/.4);if(effect.age>.4){scene.remove(effect.mesh);effect.mesh.material.dispose();effects.splice(i,1);}}
  enemyStand.banner.visible=game.phase!=='carrying'&&game.phase!=='complete';enemyStand.beam.visible=enemyStand.banner.visible;
  homeStand.crown.rotation.z+=dt*.35;enemyStand.crown.rotation.z-=dt*.35;
  recoil=Math.max(0,recoil-dt*.4);weapon.position.z=-.5+recoil;weapon.visible=input.state.active;
}
const targetProjection=new THREE.Vector3(),viewDirection=new THREE.Vector3(),towards=new THREE.Vector3();
function hud(){
  const speed=Math.hypot(player.velocity.x,player.velocity.y,player.velocity.z)*3.6;
  $('speed').textContent=String(Math.round(speed));$('energy-value').textContent=`${Math.round(player.energy)}%`;
  $('energy-bar').style.transform=`scaleX(${Math.max(0,Math.min(1,player.energy/100))})`;
  document.querySelector('.energy-track').setAttribute('aria-valuenow',String(Math.round(player.energy)));
  $('motion-state').textContent=input.state.jet&&player.energy>0?'JETS ACTIVE':!player.grounded?'AIRBORNE':input.state.ski?'SKIING':'ON FOOT';
  $('run-time').textContent=formatTime(game.elapsed);$('hit-count').textContent=String(game.hits);
  const home=game.phase==='carrying'||game.phase==='complete',point=home?HOME:ENEMY;
  const distance=Math.round(Math.hypot(point.x-player.position.x,point.z-player.position.z));
  $('objective-title').textContent=game.phase==='complete'?'Standard secured — exercise complete':home?'Return the standard home':'Recover the enemy standard';
  $('objective-distance').textContent=game.phase==='complete'?`${formatTime(game.elapsed)} · R to restart`:`${home?'Home':'Enemy'} outpost · ${distance} m`;
  $('marker-label').textContent=`${home?'HOME':'STANDARD'} · ${distance} m`;
  const target=flagPosition(point);targetProjection.set(target.x,target.y+10,target.z);towards.copy(targetProjection).sub(camera.position);camera.getWorldDirection(viewDirection);
  const inFront=towards.dot(viewDirection)>0;targetProjection.project(camera);
  const marker=$('objective-marker');marker.style.display=input.state.active&&game.phase!=='complete'?'flex':'none';
  let px=(targetProjection.x*.5+.5)*innerWidth,py=(-targetProjection.y*.5+.5)*innerHeight;
  if(!inFront){px=targetProjection.x>0?30:innerWidth-30;py=innerHeight*.45;}
  px=THREE.MathUtils.clamp(px,70,innerWidth-70);py=THREE.MathUtils.clamp(py,145,innerHeight-150);
  marker.style.left=`${px}px`;marker.style.top=`${py}px`;
  marker.style.opacity=inFront?'1':'.65';
}
function frame(timeMs){
  const frameDt=Math.min(.1,Math.max(0,(timeMs-lastTime)/1000));lastTime=timeMs;
  if(input.state.active){
    accumulator=Math.min(accumulator+frameDt,FIXED_DT*12);
    while(accumulator>=FIXED_DT){
      previous={...player.position};
      const control=input.sample();stepPlayer(player,control,FIXED_DT);
      if(player.recovering){reset(player.armourId);notify('Position recovered. A fresh exercise is ready.');break;}
      stepGame(game,player,control,previous,ARMOURS[player.armourId].eyeHeight||1.8,FIXED_DT);events();
      accumulator-=FIXED_DT;
    }
  }else{accumulator=0;previous={...player.position};}
  const alpha=input.state.active?accumulator/FIXED_DT:1;
  camera.position.set(previous.x+(player.position.x-previous.x)*alpha,previous.y+(player.position.y-previous.y)*alpha+(ARMOURS[player.armourId].eyeHeight||1.8),previous.z+(player.position.z-previous.z)*alpha);
  camera.rotation.set(input.state.pitch,input.state.yaw,0,'YXZ');
  renderObjects(input.state.active?frameDt:0);
  if(noticeTimer>0){noticeTimer-=frameDt;if(noticeTimer<=0)$('notice').style.opacity='0';}
  hitTimer=Math.max(0,hitTimer-frameDt);$('hit-flash').style.opacity=hitTimer>0?'1':'0';
  hud();renderer.render(scene,camera);
}
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));});
canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();pause();$('failure').hidden=false;$('failure-message').textContent='The graphics context was lost. Reload the page to restart the demo.';});
renderer.setAnimationLoop(frame);
// Read-only diagnostics are intentionally exposed for manual QA, without a gameplay bypass.
window.longFeudDiagnostics=()=>({phase:game.phase,position:{...player.position},velocity:{...player.velocity},energy:player.energy,suit:player.armourId,hits:game.hits,elapsed:game.elapsed,renderer:renderer.info.render});
