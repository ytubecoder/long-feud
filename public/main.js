import * as THREE from './vendor/three.module.js';
import { ARMOURS, FIXED_DT, createPlayer } from './physics.js';
import { WORLD_SIZE, HOME_FLAG, ENEMY_FLAG, HOME_FACING, heightAt, normalAt } from './terrain.js';
import { routeMarkers, boundary as boundaryRules } from './levels/relay-valley.js';
import { createInput } from './input.js';
import { createGame, stepSimulation, resetGame, formatTime, flagPosition } from './game.js';
import { allSolids } from './world-layout.js';
import { createBuildingView } from './building-view.js';
import { pauseStations, resumeStations } from './stations.js';
import { discVelocity } from './combat.js';
import { WEAPONS } from './weapons.js';
import { WORLD_ART, addWorldArt, createLauncher } from './world-art.js';
import { createTerrainView } from './terrain-view.js';
import { createGroundMaterial, groundDiagnostics } from './ground-material.js';
import { createGameAudio } from './audio.js';
import { reasonText, shotRefusalText } from './ui/reasons.js';
import { adaptState, equipmentReadout, motionLabel } from './ui/state.js';
import { beginFrame, createEventLog, endFrame, ingestSimulationTick, startSession } from './ui/events.js';
import { applyPreset, grantSpawnHand, normalisePreset, parseDevLoadout } from './loadouts.js';
import { createPackState } from './packs.js';
import { applyEquipmentReadout, captureEquipmentEvents, createEquipmentView, equipmentNoticeText, resetEquipmentView, updateEquipmentView } from './equipment-view.js';

const $=id=>document.getElementById(id);
const canvas=$('world');
const sound=createGameAudio({onStatus:({enabled,volume,status})=>{
  $('sound-toggle').setAttribute('aria-pressed',String(enabled));
  $('sound-toggle').textContent=enabled?'Sound on':'Sound off';
  $('sound-volume').value=String(Math.round(volume*100));
  $('sound-volume-value').value=`${Math.round(volume*100)}%`;
  const message=status==='unavailable'?'Sound is unavailable. You can keep playing.':status==='partial'?'Some sounds are unavailable. You can keep playing.':status==='loading'?'Loading sound…':'';
  if($('sound-status').textContent!==message)$('sound-status').textContent=message;
}});
$('sound-toggle').addEventListener('click',()=>{sound.setEnabled(!sound.getStatus().enabled);if(sound.getStatus().enabled)void sound.unlock();});
$('sound-volume').addEventListener('input',event=>sound.setVolume(Number(event.target.value)/100));
document.addEventListener('visibilitychange',()=>{if(document.hidden)sound.pause();});
window.addEventListener('pagehide',()=>sound.pause());
let renderer;
try {
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,logarithmicDepthBuffer:true,powerPreference:'high-performance'});
} catch(error) {
  $('failure').hidden=false;
  $('failure-message').textContent='This demo needs WebGL 2. Try a current browser with hardware acceleration enabled.';
  throw error;
}
renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
renderer.setSize(innerWidth,innerHeight);
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.05;
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(80,innerWidth/innerHeight,.08,40000);camera.rotation.order='YXZ';
const world=addWorldArt(scene,{worldSize:WORLD_SIZE,heightAt});
const groundMaterial=createGroundMaterial();
const terrainView=createTerrainView(scene, groundMaterial);

const cyan=WORLD_ART.home,amber=WORLD_ART.enemy;
function makeOutpost(point,color,label) {
  const group=new THREE.Group();group.name=`${label} / open capture pad`;group.position.set(point.x,heightAt(point.x,point.z),point.z);
  const pad=new THREE.Mesh(new THREE.CircleGeometry(19,64),new THREE.MeshStandardMaterial({color:'#aaa2aa',roughness:.92,metalness:.08}));pad.rotation.x=-Math.PI/2;pad.position.y=.025;group.add(pad);
  for(const radius of [10,18.5]){
    const ring=new THREE.Mesh(new THREE.RingGeometry(radius-.15,radius,64),new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,transparent:true,opacity:.8}));ring.rotation.x=-Math.PI/2;ring.position.y=.06;group.add(ring);
  }
  // Holographic poles and standard: intentionally non-solid, with a completely open approach.
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,8,8),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.5,depthWrite:false}));pole.position.y=4;group.add(pole);
  const banner=new THREE.Group();
  const cloth=new THREE.Mesh(new THREE.PlaneGeometry(4.5,3),new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,transparent:true,opacity:.67,depthWrite:false}));cloth.position.set(2.25,6.3,0);banner.add(cloth);
  const emblem=new THREE.Mesh(new THREE.RingGeometry(.45,.62,4),new THREE.MeshBasicMaterial({color:'#f1fff9',side:THREE.DoubleSide,transparent:true,opacity:.8,depthWrite:false}));emblem.position.set(2.2,6.3,.025);emblem.rotation.z=Math.PI/4;banner.add(emblem);group.add(banner);
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(.8,.8,95,12,1,true),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.14,depthWrite:false,side:THREE.DoubleSide}));beam.position.y=50;group.add(beam);
  const crown=new THREE.Mesh(new THREE.TorusGeometry(3,.11,8,40),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.72,depthWrite:false}));crown.position.y=19;crown.rotation.x=Math.PI/2;group.add(crown);
  // Ground markings define an outpost rather than physically blocking a ski route.
  for(let i=0;i<4;i++){
    const marker=new THREE.Mesh(new THREE.PlaneGeometry(2,5),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.5,side:THREE.DoubleSide}));const a=i*Math.PI/2;marker.position.set(Math.cos(a)*14,.07,Math.sin(a)*14);marker.rotation.set(-Math.PI/2,0,-a);group.add(marker);
  }
  scene.add(group);return {group,banner,beam,crown};
}
const homeStand=makeOutpost(HOME_FLAG,cyan,'Home'),enemyStand=makeOutpost(ENEMY_FLAG,amber,'Enemy');
// One merged ground mark for the north-flank cues. Flush with the ground, non-solid.
const routePositions=[],routeNormals=[],routeColors=[],routeIndices=[];
const routeCyan=new THREE.Color(cyan),routeAmber=new THREE.Color(amber);
routeMarkers.forEach((mark,i)=>{
  const y=heightAt(mark.x,mark.z)+.04,color=i<routeMarkers.length/2?routeCyan:routeAmber;
  const base=routePositions.length/3,hx=1.4,hz=.45;
  for(const [ox,oz] of [[-hx,-hz],[hx,-hz],[-hx,hz],[hx,hz]]){
    routePositions.push(mark.x+ox,y,mark.z+oz);routeNormals.push(0,1,0);routeColors.push(color.r,color.g,color.b);
  }
  routeIndices.push(base,base+2,base+1,base+1,base+2,base+3);
});
const routeGeometry=new THREE.BufferGeometry();
routeGeometry.setAttribute('position',new THREE.Float32BufferAttribute(routePositions,3));
routeGeometry.setAttribute('normal',new THREE.Float32BufferAttribute(routeNormals,3));
routeGeometry.setAttribute('color',new THREE.Float32BufferAttribute(routeColors,3));
routeGeometry.setIndex(routeIndices);
const routeMarks=new THREE.Mesh(routeGeometry,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.85,depthWrite:false,side:THREE.DoubleSide}));
routeMarks.name='Non-solid route marks';scene.add(routeMarks);

let player=createPlayer('light'),game=createGame(),previous={...player.position},accumulator=0,lastTime=0,started=false,noticeTimer=0,hitTimer=0;
const presentationLog=createEventLog();
startSession(presentationLog);
let presentationView=null;
const buildingView=createBuildingView(scene, allSolids());
const projectileMeshes=new Map(),targetMeshes=new Map(),effects=[];
const projectileGeometry=new THREE.CylinderGeometry(.46,.46,.07,24),projectileMaterial=new THREE.MeshBasicMaterial({color:'#d7fff6'});
const bulletGeometry=new THREE.SphereGeometry(.06,8,6),bulletMaterial=new THREE.MeshBasicMaterial({color:'#f2d48a'});
const grenadeGeometry=new THREE.SphereGeometry(.18,12,8);
const grenadeMaterial=new THREE.MeshBasicMaterial({color:'#9ee7df'}),grenadeArmedMaterial=new THREE.MeshBasicMaterial({color:'#ffb15e'});
const mortarGeometry=new THREE.SphereGeometry(.34,12,8);
const mortarMaterial=new THREE.MeshBasicMaterial({color:'#d7c4ff'}),mortarArmedMaterial=new THREE.MeshBasicMaterial({color:'#ff7a59'});
const trailMaterial=new THREE.LineBasicMaterial({color:'#9ee7df',transparent:true,opacity:.75});
const DISC_UP=new THREE.Vector3(0,1,0),discDirection=new THREE.Vector3();
const effectGeometry=new THREE.IcosahedronGeometry(1,1);
for(const target of game.targets){
  const group=new THREE.Group();group.position.set(target.position.x,target.position.y,target.position.z);
  const outer=new THREE.Mesh(new THREE.TorusGeometry(3.5,.22,8,32),new THREE.MeshBasicMaterial({color:amber}));outer.rotation.y=Math.PI/2;group.add(outer);
  const core=new THREE.Mesh(new THREE.IcosahedronGeometry(1.7,1),new THREE.MeshStandardMaterial({color:'#ffd794',emissive:amber,emissiveIntensity:.8,roughness:.3,transparent:true,opacity:.7}));group.add(core);
  const ring2=outer.clone();ring2.scale.setScalar(.72);ring2.rotation.z=Math.PI/2;group.add(ring2);scene.add(group);targetMeshes.set(target.id,group);
}

// The equipment study supplies the shell/material vocabulary, not a new weapon rule.
const weapon=createLauncher(cyan);weapon.position.set(.27,-.26,-.5);camera.add(weapon);scene.add(camera);
const equipmentView=createEquipmentView(scene,THREE);
let recoil=0;
let devLoadout={active:false,ok:false,reason:'absent',preset:null,notice:''};
applyDevSpawn(player,'light');syncPackRegistry(devLoadout);publishDevNotice(devLoadout);

function notify(message,duration=3.2){$('notice').textContent=message;$('notice').style.opacity='1';noticeTimer=duration;}
function pause(){pauseStations(game,[player]);input.pause();sound.pause();document.body.classList.remove('playing');$('menu-title').innerHTML='Hold your<br><em>ground.</em>';$('start-button').textContent='Resume exercise';$('restart-button').hidden=false;accumulator=0;}
function failAttempt(){
  input.pause();sound.reset();document.body.classList.remove('playing');accumulator=0;
  $('menu-title').textContent='Suit lost';
  $('menu-description').textContent='The attempt failed. Restart to return to the home pad with a full suit.';
  $('start-button').textContent='Restart exercise';$('restart-button').hidden=true;
}
function applyDevSpawn(body,suit){
  const dev=parseDevLoadout(location.search||'',suit);
  devLoadout=dev;
  if(dev.ok){
    const preset={id:'development',name:'Development',armourId:suit,items:dev.preset.items,packId:dev.preset.packId};
    applyPreset(body,preset,'spawn');
    if(body.pack==='veil') body.pack=createPackState('veil');
    body.pendingPreset=normalisePreset(preset);
  }
  grantSpawnHand(body);
  return dev;
}
function syncPackRegistry(dev){
  if(dev&&dev.ok&&dev.preset&&dev.preset.packId==='veil') game.packRegistry={deployers:{},sensorsAvailable:true};
  else delete game.packRegistry;
}
function publishDevNotice(dev){
  const node=$('dev-loadout-notice');
  if(!node) return;
  let text=dev&&dev.notice?dev.notice:'';
  if(dev&&typeof dev.reason==='string'&&/[_:]/.test(dev.reason)&&text.includes(dev.reason)){
    const phrase=reasonText(dev.reason);
    const fragment=phrase?phrase.charAt(0).toLowerCase()+phrase.slice(1):'';
    if(fragment)text=text.split(dev.reason).join(fragment);
  }
  node.textContent=text;
  node.hidden=!text;
}
function keepVeilWritable(){
  if(player.pack==='veil') player.pack=createPackState('veil');
  if(player.pack&&player.pack.id==='veil'&&!game.packRegistry) game.packRegistry={deployers:{},sensorsAvailable:true};
}
function reset(suit=player.armourId){
  sound.reset();
  player=createPlayer(suit);
  const dev=applyDevSpawn(player,suit);
  previous={...player.position};resetGame(game);syncPackRegistry(dev);resetEquipmentView(equipmentView);publishDevNotice(dev);input.clear();input.setOrientation(HOME_FACING);accumulator=0;
  for(const view of projectileMeshes.values()){scene.remove(view.mesh);scene.remove(view.trail);view.trail.geometry.dispose();}projectileMeshes.clear();
  for(const effect of effects){scene.remove(effect.mesh);effect.mesh.material.dispose();}effects.length=0;
  for(const button of document.querySelectorAll('[data-suit]'))button.setAttribute('aria-pressed',String(button.dataset.suit===suit));
  $('menu-description').textContent='Ski the slopes. Pulse your jets over the ridges. Keep enough energy for the journey back.';
  $('suit-label').textContent=`${suit.toUpperCase()} / ${suit==='light'?'PATHFINDER':suit==='medium'?'VANGUARD':'WARDEN'}`;
  notify(`${ARMOURS[suit].name||suit} suit ready. Recover the amber standard.`,2.5);
  startSession(presentationLog);
}
const input=createInput(canvas,{onPause:pause,onReset:()=>reset(),onNotice:notify});
input.setOrientation(HOME_FACING);
$('start-button').addEventListener('click',()=>{if(game.phase==='failed'||player.alive===false)reset();resumeStations(game);void sound.start();started=true;document.body.classList.add('playing');input.start();accumulator=0;lastTime=performance.now();});
$('pause-button').addEventListener('click',pause);
$('restart-button').addEventListener('click',()=>{reset();$('menu-title').innerHTML='Own the<br><em>momentum.</em>';$('start-button').textContent='Enter the valley';});
for(const button of document.querySelectorAll('[data-suit]'))button.addEventListener('click',()=>reset(button.dataset.suit));

function impact(position,hit=false,blastRadius=7.5){
  const material=new THREE.MeshBasicMaterial({color:hit?amber:cyan,transparent:true,opacity:.8,wireframe:true,depthWrite:false});
  const mesh=new THREE.Mesh(effectGeometry,material);mesh.position.set(position.x,position.y,position.z);scene.add(mesh);
  effects.push({mesh,age:0,scale:Math.max(.15,(blastRadius||0)/7.5)});
  if(effects.length>24){const old=effects.shift();scene.remove(old.mesh);old.mesh.material.dispose();}
}
function events(){
  captureEquipmentEvents(equipmentView,game);
  for(const event of game.events){
  sound.event(event,player,input.state.yaw);
  if(event.type==='fire')recoil=.055;
  if(event.type==='damage_applied'&&event.kind==='practice'&&event.hpDamage>0){impact(event.position,true,event.rawDamage>=160?20:event.rawDamage>=90?15:7.5);hitTimer=.18;}
  if(event.type==='impact'&&event.itemId!=='plasma'&&event.itemId!=='blaster')impact(event.position,false,event.blastRadius??7.5);
  const gearNotice=equipmentNoticeText(event);if(gearNotice)notify(gearNotice,1.6);
  else if(event.type==='shot_rejected'){const text=shotRefusalText(event.reason);if(text)notify(text,1.6);}
  if(event.type==='shield_depleted')notify('Shield depleted.',1.4);
  if(event.type==='pickup')notify('STANDARD RECOVERED · Return to the cyan outpost.',4);
  if(event.type==='complete')notify(`STANDARD SECURED · ${formatTime(event.elapsed)} · Press R for another run.`,8);
}}
function makeProjectile(weaponId){
  const geometry=weaponId==='chaingun'?bulletGeometry:weaponId==='grenade'?grenadeGeometry:weaponId==='mortar'?mortarGeometry:projectileGeometry;
  const material=weaponId==='chaingun'?bulletMaterial:weaponId==='grenade'?grenadeMaterial:weaponId==='mortar'?mortarMaterial:projectileMaterial;
  const mesh=new THREE.Mesh(geometry,material);
  const trailGeometry=new THREE.BufferGeometry();
  trailGeometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(6),3));
  const trail=new THREE.Line(trailGeometry,trailMaterial);
  scene.add(mesh);scene.add(trail);
  return {mesh,trail,previous:null,weaponId};
}
function renderObjects(dt){
  buildingView.update(game.stations);
  const alive=new Set(game.projectiles.map(p=>p.id));
  for(const [id,view]of projectileMeshes)if(!alive.has(id)){scene.remove(view.mesh);scene.remove(view.trail);view.trail.geometry.dispose();projectileMeshes.delete(id);}
  for(const p of game.projectiles){
    const kind=p.itemId||p.weaponId;
    if(kind==='blaster'||kind==='plasma') continue;
    let view=projectileMeshes.get(p.id);
    if(!view){view=makeProjectile(p.weaponId||'disc');projectileMeshes.set(p.id,view);}
    if(p.weaponId==='grenade')view.mesh.material=(p.age>=1||p.armed)?grenadeArmedMaterial:grenadeMaterial;
    if(p.weaponId==='mortar')view.mesh.material=(p.age>=2||p.armed)?mortarArmedMaterial:mortarMaterial;
    view.mesh.position.set(p.position.x,p.position.y,p.position.z);
    const velocity=p.weaponId&&p.weaponId!=='disc'&&p.velocity?p.velocity:discVelocity(p);
    discDirection.set(velocity.x,velocity.y,velocity.z);
    if(discDirection.lengthSq()>1e-10){
      discDirection.normalize();
      view.mesh.quaternion.setFromUnitVectors(DISC_UP,discDirection);
      if(p.weaponId!=='chaingun'&&!matchMedia('(prefers-reduced-motion: reduce)').matches) view.mesh.rotateY(p.age*24);
    }
    const from=view.previous||p.position;
    const trail=view.trail.geometry.getAttribute('position');
    trail.setXYZ(0,from.x,from.y,from.z);trail.setXYZ(1,p.position.x,p.position.y,p.position.z);trail.needsUpdate=true;
    view.previous={x:p.position.x,y:p.position.y,z:p.position.z};
  }
  for(const target of game.targets){const mesh=targetMeshes.get(target.id);mesh.visible=target.respawn<=0;mesh.children[1].rotation.y+=dt*.7;mesh.children[1].rotation.z+=dt*.4;}
  for(let i=effects.length-1;i>=0;i--){const effect=effects[i];effect.age+=dt;effect.mesh.scale.setScalar((1+effect.age*16)*(effect.scale||1));effect.mesh.material.opacity=.8*(1-effect.age/.4);if(effect.age>.4){scene.remove(effect.mesh);effect.mesh.material.dispose();effects.splice(i,1);}}
  enemyStand.banner.visible=game.phase!=='carrying'&&game.phase!=='complete';enemyStand.beam.visible=enemyStand.banner.visible;
  homeStand.crown.rotation.z+=dt*.35;enemyStand.crown.rotation.z-=dt*.35;
  recoil=Math.max(0,recoil-dt*.4);weapon.position.z=-.5+recoil;weapon.visible=input.state.active;
}
const targetProjection=new THREE.Vector3(),viewDirection=new THREE.Vector3(),towards=new THREE.Vector3();
function hud(){
  const speed=Math.hypot(player.velocity.x,player.velocity.y,player.velocity.z)*3.6;
  $('speed').textContent=String(Math.round(speed));
  const hpNow=Math.max(0,player.hp),hpMax=player.maxHp||1,percent=Math.round(Math.max(0,Math.min(1,player.energy))*100);
  $('hp-value').textContent=`${Math.round(hpNow)} / ${Math.round(hpMax)}`;
  $('hp-bar').style.transform=`scaleX(${Math.max(0,Math.min(1,hpNow/hpMax))})`;
  $('hp-track').setAttribute('aria-valuenow',String(Math.round(hpNow)));
  $('hp-track').setAttribute('aria-valuemax',String(Math.round(hpMax)));
  $('energy-value').textContent=`${percent}%`;
  $('energy-bar').style.transform=`scaleX(${Math.max(0,Math.min(1,player.energy))})`;
  $('energy-track').setAttribute('aria-valuenow',String(percent));
  const selected=WEAPONS[player.selected]||WEAPONS.disc;
  const pool=selected.resource?player.ammo?.[selected.resource]:null;
  const ammoText=pool==null?'—':pool<=0?`${pool} empty`:`${pool}`;
  $('weapon-label').childNodes[0].textContent=`${selected.name} `;
  $('weapon-ammo').textContent=ammoText;
  const strip=$('slot-strip');
  for(let i=0;i<strip.children.length;i++){
    const cell=strip.children[i];
    const id=player.slots?.[i]||'';
    const item=id?WEAPONS[id]:null;
    cell.textContent=id?String(i+1):'–';
    cell.dataset.empty=String(!id);
    if(player.selectedIndex===i&&id)cell.setAttribute('aria-current','true');else cell.removeAttribute('aria-current');
    cell.setAttribute('aria-label',id?`Slot ${i+1} ${item?.name||id}`:`Slot ${i+1} empty`);
  }
  let shieldText='Energy pack';
  if(player.pack==='shield'){
    if(player.shieldActive)shieldText='Shield on';
    else if(player.shieldLockout>0)shieldText='Shield locked';
    else if(player.shieldDepleted)shieldText='Shield depleted';
    else shieldText='Shield off';
  }
  $('shield-state').textContent=shieldText;
  $('touch-shield')?.setAttribute('aria-pressed',player.shieldActive?'true':'false');
  $('pack-label').textContent=player.pack==='shield'?'PACK · SHIELD':'PACK · ENERGY';
  const cone=$('spread-cone');
  const showSpread=player.selected==='chaingun'&&input.state.active;
  cone.hidden=!showSpread;
  if(showSpread){
    const radius=Math.tan(Math.PI/180)/Math.tan(40*Math.PI/180)*(innerHeight/2);
    cone.style.width=`${radius*2}px`;cone.style.height=`${radius*2}px`;
  }
  $('medkit-count').textContent=String(player.medkits??0);
  $('medkit-progress').textContent=player.medkit?` ${Math.min(100,Math.round(100*player.medkit.delivered/35))}%`:'';
  $('motion-state').textContent=motionLabel(player,input.state);
  $('run-time').textContent=formatTime(game.elapsed);$('hit-count').textContent=String(game.hits);
  const home=game.phase==='carrying'||game.phase==='complete',point=home?HOME_FLAG:ENEMY_FLAG;
  const boundaryWarning=$('boundary-warning');
  const showBoundary=input.state.active&&game.phase!=='failed'&&game.phase!=='complete'&&(game.outsideMission||game.boundaryTime<boundaryRules.countdownSeconds);
  if(boundaryWarning.hidden===showBoundary){
    boundaryWarning.hidden=!showBoundary;
    if(showBoundary) $('boundary-message').textContent='Return to the mission area';
  }
  if(showBoundary){
    const timeText=game.boundaryTime.toFixed(1);
    const timeNode=$('boundary-time');
    if(timeNode.textContent!==timeText) timeNode.textContent=timeText;
  }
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
  beginFrame(presentationLog);
  if(input.state.active){
    accumulator=Math.min(accumulator+frameDt,FIXED_DT*12);
    while(accumulator>=FIXED_DT){
      previous={...player.position};
      const wasGrounded=player.grounded,incomingVelocity={...player.velocity};
      keepVeilWritable();
      const control=input.sample();
      stepSimulation(game,player,control,FIXED_DT);
      if(player.recovering){reset(player.armourId);notify('Position recovered. A fresh exercise is ready.');break;}
      if(!wasGrounded&&player.grounded)sound.landing(incomingVelocity,normalAt(player.position.x,player.position.z));
      events();
      ingestSimulationTick(presentationLog,game,player);
      if(game.phase==='failed'||player.alive===false){failAttempt();break;}
      accumulator-=FIXED_DT;
    }
  }else{accumulator=0;previous={...player.position};}
  endFrame(presentationLog);
  presentationView=adaptState(game,player,input.state);
  const alpha=input.state.active?accumulator/FIXED_DT:1;
  const eye=ARMOURS[player.armourId].eyeHeight||1.8;
  const camX=previous.x+(player.position.x-previous.x)*alpha;
  const camY=previous.y+(player.position.y-previous.y)*alpha+eye;
  const camZ=previous.z+(player.position.z-previous.z)*alpha;
  camera.position.set(camX,camY,camZ);
  world.sky.position.set(camX,camY,camZ);
  camera.rotation.set(input.state.pitch,input.state.yaw,0,'YXZ');
  terrainView.update(camX,camZ,input.state.yaw);
  sound.update(player,input.state,normalAt(player.position.x,player.position.z));
  renderObjects(input.state.active?frameDt:0);
  if(noticeTimer>0){noticeTimer-=frameDt;if(noticeTimer<=0)$('notice').style.opacity='0';}
  hitTimer=Math.max(0,hitTimer-frameDt);$('hit-flash').style.opacity=hitTimer>0?'1':'0';
  hud();
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
  updateEquipmentView(equipmentView,game,player,{yaw:input.state.yaw,pitch:input.state.pitch,reducedMotion});
  applyEquipmentReadout(equipmentReadout(game,player),camera);
  renderer.render(scene,camera);
}
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));});
canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();pause();$('failure').hidden=false;$('failure-message').textContent='The graphics context was lost. Reload the page to restart the demo.';});
renderer.setAnimationLoop(frame);
// Read-only diagnostics are intentionally exposed for manual QA, without a gameplay bypass.
window.longFeudDiagnostics=()=>({phase:game.phase,position:{...player.position},velocity:{...player.velocity},energy:player.energy,hp:player.hp,disc:player.ammo?.disc??0,ammo:{...player.ammo},selected:player.selected,slots:[...(player.slots||[])],shield:player.shieldActive,pack:player.pack,medkits:player.medkits,alive:player.alive,suit:player.armourId,hits:game.hits,elapsed:game.elapsed,mode:game.mode,stations:(game.stations||[]).map(station=>({id:station.id,hp:station.hp,operational:station.operational,claimantId:station.claimantId})),boundaryTime:game.boundaryTime,outsideMission:game.outsideMission,terrain:terrainView.stats(),backdrop:world.backdrop.stats(),buildings:buildingView.stats(),renderer:renderer.info.render,audio:sound.getStatus(),ground:groundDiagnostics(),presentation:presentationView,equipment:{...equipmentView.diagnostics(),devLoadout:{active:!!devLoadout.active,reason:devLoadout.reason||'',notice:devLoadout.notice||''}}});
