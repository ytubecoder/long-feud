import * as THREE from './vendor/three.module.js';
import { ARMOURS, FIXED_DT, createPlayer } from './physics.js';
import { WORLD_SIZE, HOME_FLAG, ENEMY_FLAG, HOME_FACING, heightAt, normalAt } from './terrain.js';
import { routeMarkers, boundary as boundaryRules } from './levels/relay-valley.js';
import { createInput } from './input.js';
import { createBindingMap, renderControlGrid, renderDesktopHint } from './ui/controller.js';
import { applyPreferences, createPreferences, loadPreferences } from './ui/preferences.js';
import { createGame, stepSimulation, flagPosition } from './game.js';
import { allSolids } from './world-layout.js';
import { createBuildingView } from './building-view.js';
import { inSpawnPreparation, pauseStations, prepareSpawn, queuePreset, restartExercise, resumeStations, startRepairDrill } from './stations.js';
import { createPresetBook } from './presets.js';
import { editorView, queueMenuSuit, stationPrompt } from './ui/loadouts.js';
import { discVelocity, sweepProjectile } from './combat.js';
import { nextView, thirdPersonCamera } from './third-person.js';
import { createSuitFigure } from './suit-figure.js';
import { WORLD_ART, addWorldArt, createLauncher } from './world-art.js';
import { createTerrainView } from './terrain-view.js';
import { createGroundMaterial, groundDiagnostics } from './ground-material.js';
import { createGameAudio } from './audio.js';
import { reasonText } from './ui/reasons.js';
import { adaptState } from './ui/state.js';
import { advancePresentation, beginFrame, createEventLog, endFrame, ingestSimulationTick, presentNotice, startSession, visibleNotifications } from './ui/events.js';
import { createHud, failedViewEye } from './ui/hud.js';
import { applyPreset, grantSpawnHand, normalisePreset, parseDevLoadout } from './loadouts.js';
import { createPackState } from './packs.js';
import { applyEquipmentReadout, captureEquipmentEvents, createEquipmentView, resetEquipmentView, updateEquipmentView } from './equipment-view.js';
import './tuning.js'; // TEMPORARY movement-tuning panel; remove with public/tuning.js

const $=id=>document.getElementById(id);
const canvas=$('world');
const bindings=createBindingMap();
renderDesktopHint($('desktop-hint'),bindings);
renderControlGrid($('control-grid'),bindings);
function syncSoundButtons(enabled,volume){
  const label=enabled?'Sound on':'Sound off';
  for(const id of ['sound-toggle','settings-sound-toggle']){
    const node=$(id);
    if(!node)continue;
    node.setAttribute('aria-pressed',String(enabled));
    node.textContent=label;
  }
  const percent=String(Math.round(volume*100));
  const text=`${Math.round(volume*100)}%`;
  if(document.activeElement!==$('sound-volume'))$('sound-volume').value=percent;
  $('sound-volume-value').value=text;
  if($('settings-volume')&&document.activeElement!==$('settings-volume'))$('settings-volume').value=percent;
  if($('settings-volume-value'))$('settings-volume-value').textContent=text;
}
const sound=createGameAudio({onStatus:({enabled,volume,status})=>{
  syncSoundButtons(enabled,volume);
  const message=status==='unavailable'?'Sound is unavailable. You can keep playing.':status==='partial'?'Some sounds are unavailable. You can keep playing.':status==='loading'?'Loading sound…':'';
  if($('sound-status').textContent!==message)$('sound-status').textContent=message;
}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)sound.pause();});
window.addEventListener('pagehide',()=>sound.pause());
const loadedPreferences=loadPreferences(localStorage);
const preferences=createPreferences(localStorage);
if(loadedPreferences.source==='storage'){
  sound.setEnabled(loadedPreferences.values.audioEnabled);
  sound.setVolume(loadedPreferences.values.volume);
}else if(loadedPreferences.source!=='threw'){
  const audio=sound.getStatus();
  preferences.set({audioEnabled:audio.enabled,volume:audio.volume});
}
applyPreferences(document,preferences.get());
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

let player=createPlayer('light'),game=createGame(),previous={...player.position},accumulator=0,lastTime=0,started=false;
const presentationLog=createEventLog();
startSession(presentationLog);
function presetStorage(){
  try {
    const store=localStorage;
    return {getItem(key){return store.getItem(key);},setItem(key,value){store.setItem(key,value);}};
  } catch {
    return null;
  }
}
const book=createPresetBook(presetStorage());
queuePreset(player,book.selected());
player.autoRefit=book.autoRefit();
function syncSuitButtons(suitId){
  for(const button of document.querySelectorAll('[data-suit]'))button.setAttribute('aria-pressed',String(button.dataset.suit===suitId));
}
syncSuitButtons(book.selected().armourId);
for(const notice of book.notices()){
  presentNotice(presentationLog,{channel:'refusal',type:notice.type,text:`Saved loadouts were recovered (${notice.reason}).`,life:4});
}
let editorDraft=null;
let editorFrom='menu';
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
// Held a little inboard and higher than the corner, so the launcher sits between the
// crosshair and the readiness panel instead of under it (checked at 1440×900 and 1280×720).
const WEAPON_REST={x:.21,y:-.17,z:-.72};
const weapon=createLauncher(cyan);camera.add(weapon);scene.add(camera);
weapon.position.set(WEAPON_REST.x,WEAPON_REST.y,WEAPON_REST.z);
// A portrait screen has no free corner: its lower half is the HUD, which already
// names the held item, so the first-person launcher is not drawn there.
const weaponRoom=()=>camera.aspect>=1;
const equipmentView=createEquipmentView(scene,THREE);
// Third-person view (V): a suit figure and a boom camera. Firing still uses the eye and aim.
const suitFigure=createSuitFigure(cyan);scene.add(suitFigure.group);
let cameraView=preferences.get().cameraView==='third'?'third':'first',cameraBoom=0,bodyShown=false;
const BODY_MIN_BOOM=.6;
function cameraCast(a,b){const hit=sweepProjectile(a,b,0,{solids:game.solids||[]});return hit?hit.t:null;}
function toggleView(){cameraView=nextView(cameraView);preferences.set({cameraView});}
let recoil=0;
let devLoadout={active:false,ok:false,reason:'absent',preset:null,notice:''};
applyDevSpawn(player,book.selected().armourId);syncPackRegistry(devLoadout);publishDevNotice(devLoadout);

function syncReturnButton(){
  const node=$('return-exercise');
  if(!node)return;
  const menuOpen=!document.body.classList.contains('playing')&&!document.body.classList.contains('result-open');
  node.hidden=!(menuOpen&&game.mode==='repair-drill');
}
function syncPauseLabels(){
  const drill=game.mode==='repair-drill';
  const restart=$('restart-button');
  if(restart)restart.textContent=drill?'Restart drill':'Restart exercise';
  return drill;
}
function showPauseMenu(){pauseStations(game,[player]);document.body.classList.remove('playing');$('menu-title').innerHTML='Hold your<br><em>ground.</em>';$('start-button').textContent=syncPauseLabels()?'Resume drill':'Resume exercise';$('restart-button').hidden=false;accumulator=0;syncReturnButton();}
function pause(){input.pause();}
function restoreBriefing(){
  document.body.classList.remove('result-open');
  $('menu-title').innerHTML='Own the<br><em>momentum.</em>';
  $('menu-description').textContent='Ski the slopes. Pulse your jets over the ridges. Keep enough energy for the journey back.';
  $('start-button').textContent='Enter the valley';
  $('restart-button').textContent='Restart exercise';
  $('restart-button').hidden=true;
  syncReturnButton();
}
function retireEffects(){
  for(const effect of effects){scene.remove(effect.mesh);effect.mesh.material.dispose();}
  effects.length=0;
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
/** The `?slots=…&pack=…` development switch as a preset record, or null. */
function devPresetRecord(dev,suit){
  if(!dev||!dev.ok||!dev.preset)return null;
  return {id:'development',name:'Development',armourId:suit,items:dev.preset.items,packId:dev.preset.packId};
}
function openResult(){
  retireEffects();
  input.enterDead();
  document.body.classList.remove('playing');
  document.body.classList.add('result-open');
  $('restart-button').hidden=true;
  accumulator=0;
  syncReturnButton();
  syncMenuVeil();
}
function failAttempt(){
  retireEffects();
  sound.reset();
  if(game.mode==='repair-drill')input.pause();
  else openResult();
}
const FAILED_EYE_CLEARANCE=0.5;
let aliveEye=null;
function rememberAliveEye(){
  if(!player||player.alive===false)return;
  const eye=(ARMOURS[player.armourId]&&ARMOURS[player.armourId].eyeHeight)||1.8;
  aliveEye={x:player.position.x,y:player.position.y+eye,z:player.position.z};
}
function clearRunPresentation(){
  previous={...player.position};
  input.clear();
  accumulator=0;
  for(const view of projectileMeshes.values()){scene.remove(view.mesh);scene.remove(view.trail);view.trail.geometry.dispose();}projectileMeshes.clear();
  for(const effect of effects){scene.remove(effect.mesh);effect.mesh.material.dispose();}effects.length=0;
  startSession(presentationLog);
}
// One spawn path for the exercise and the repair drill: dev loadout, packs,
// spawn hand and equipment view reset, then the shared run presentation reset.
function spawnRun(drill){
  const suit=book.selected().armourId;
  // The development URL switch overrides the saved preset for this exercise spawn only.
  const dev=parseDevLoadout(location.search||'',suit);
  devLoadout=dev;
  syncPackRegistry(dev);
  if(drill)startRepairDrill(player,game);
  else restartExercise(player,game,devPresetRecord(dev,suit)||book.selected());
  if(player.pack==='veil')player.pack=createPackState('veil');
  grantSpawnHand(player);
  resetEquipmentView(equipmentView);
  publishDevNotice(dev);
  clearRunPresentation();
  if(drill)input.setOrientation(0,0);
  else input.setOrientation(HOME_FACING);
}
function restart(){
  sound.reset();
  player.autoRefit=book.autoRefit();
  spawnRun(game.mode==='repair-drill');
  syncSuitButtons(book.selected().armourId);
  $('menu-description').textContent='Ski the slopes. Pulse your jets over the ridges. Keep enough energy for the journey back.';
  syncReturnButton();
}
function beginDrill(event){
  closeSettings({focus:false});
  document.body.classList.remove('result-open');
  sound.reset();
  player.autoRefit=book.autoRefit();
  spawnRun(true);
  syncSuitButtons(book.selected().armourId);
  resumeStations(game);
  void sound.start();
  started=true;
  document.body.classList.add('playing');
  input.start(event);
  accumulator=0;
  lastTime=performance.now();
  syncReturnButton();
}
function returnToExercise(){
  sound.reset();
  player.autoRefit=book.autoRefit();
  spawnRun(false);
  syncSuitButtons(book.selected().armourId);
  $('menu-description').textContent='Ski the slopes. Pulse your jets over the ridges. Keep enough energy for the journey back.';
  document.body.classList.remove('playing');
  document.body.classList.remove('result-open');
  $('menu-title').innerHTML='Own the<br><em>momentum.</em>';
  $('start-button').textContent='Enter the valley';
  $('restart-button').textContent='Restart exercise';
  $('restart-button').hidden=true;
  syncReturnButton();
}
const input=createInput(canvas,{
  onPause:showPauseMenu,
  onStopLoops:()=>sound.stopLoops(),
  onReset:()=>{restart();if(document.body.classList.contains('result-open'))restoreBriefing();},
  onNotice:(message)=>presentNotice(presentationLog,{channel:'refusal',type:'input.notice',text:message,life:2.5}),
  onLoadout:()=>openLoadout(),
  onToggleView:()=>toggleView(),
  onEditorClose:(event)=>closeLoadout(event),
}, {bindings,loadoutSource(){
  const preset=devPresetRecord(devLoadout,book.selected().armourId)||book.selected();
  return {autoRefit:book.autoRefit(),presetId:preset.id,pendingPreset:preset};
}});
input.setOrientation(HOME_FACING);
const hudView=createHud(document,{
  onRestart(){restart();restoreBriefing();},
  onEditorClose:(event)=>closeLoadout(event),
  onEditorCommand:(action,payload)=>applyEditorCommand(action,payload),
});
// ui/hud.js rebuilds the #hud children. The boundary countdown and the gear
// readout are dedicated rows that no notification channel can hold, so they
// join the mount here and are written from the view model each frame.
for(const id of ['boundary-warning','gear-readout','gear-charge']){const node=$(id);if(node)$('hud').append(node);}
function setEditorChromeInert(on){
  for(const id of ['menu','hud','touch-controls','topbar','world','game']){
    const node=$(id);
    if(node)node.inert=on;
  }
}
function syncMenuVeil(){
  const settingsOpen=$('hud-settings')&&$('hud-settings').hidden!==true;
  const loadoutOpen=$('hud-loadout')&&$('hud-loadout').hidden!==true;
  document.body.classList.toggle('dialog-over-menu',settingsOpen||loadoutOpen);
}
function loadoutView(draft=null){return editorView(player,book,draft,{preparing:inSpawnPreparation(game,player)});}
// Spawn preparation: before the player leaves the home pad, the selected preset is equipped at once.
// It happens outside a simulation tick, so the notice is presented here.
function announcePrepared(result){
  if(result.applied){resetEquipmentView(equipmentView);presentNotice(presentationLog,{channel:'localResult',type:'loadout.prepared',life:2.5});}
  else if(result.reason==='obstructed')presentNotice(presentationLog,{channel:'refusal',type:'loadout.obstructed',text:'Armour does not fit',life:2.5});
  return result;
}
function openLoadout(){
  const mode=input.controller.mode();
  if(mode==='error'||mode==='editor')return;
  editorFrom=mode;
  const effect=input.enterEditor();
  if(!effect.accepted||!effect.changed)return;
  if(mode==='gameplay')pauseStations(game,[player]);
  setEditorChromeInert(true);
  editorDraft=null;
  hudView.openEditor(loadoutView());
  syncMenuVeil();
}
function closeLoadout(event){
  if(input.controller.mode()!=='editor')return;
  setEditorChromeInert(false);
  hudView.closeEditor();
  syncMenuVeil();
  const back=editorFrom;
  editorDraft=null;
  announcePrepared(prepareSpawn(player,game,book.selected()));
  if(back==='gameplay'){
    resumeStations(game);
    document.body.classList.add('playing');
    input.start(event);
    accumulator=0;
    lastTime=performance.now();
  }else if(back==='dead'){
    input.enterDead();
  }else{
    input.enterMenu();
  }
}
function applyEditorCommand(action,payload={}){
  editorDraft=null;
  let deleteIssue=null;
  if(action==='select'&&payload.id){
    book.select(payload.id);
    queuePreset(player,book.selected());
  }else if(action==='edit'){
    const result=book.edit(payload.id||book.selectedId(),{armourId:payload.armourId,items:payload.items,packId:payload.packId,name:payload.name});
    if(result.saved)queuePreset(player,book.selected());
    else editorDraft={id:book.selectedId(),armourId:payload.armourId,items:payload.items,packId:payload.packId,name:payload.name};
  }else if(action==='create'){
    book.create();
    queuePreset(player,book.selected());
  }else if(action==='duplicate'){
    book.duplicate(book.selectedId());
    queuePreset(player,book.selected());
  }else if(action==='delete'){
    const result=book.delete(payload.id||book.selectedId());
    if(result.ok)queuePreset(player,book.selected());
    else deleteIssue={reason:result.reason||'minimum_presets',message:'minimum_presets: At least three presets are required.',control:'delete',itemId:null};
  }else if(action==='reset'){
    book.reset();
    player.autoRefit=false;
    queuePreset(player,book.selected());
  }else if(action==='autoRefit'){
    book.setAutoRefit(payload.value===true);
  }
  syncSuitButtons(book.selected().armourId);
  const view=loadoutView(editorDraft);
  if(deleteIssue)view.issue=deleteIssue;
  hudView.syncEditor(view);
}
function syncSettingsForm(values){
  $('hud-scale').value=String(Math.round(values.hudScale*100));
  $('hud-text').value=String(Math.round(values.textScale*100));
  $('hud-safe').value=String(values.safeInset);
  $('hud-safe-value').textContent=`${values.safeInset} px`;
  $('hud-opacity').value=String(Math.round(values.hudOpacity*100));
  $('hud-opacity-value').textContent=`${Math.round(values.hudOpacity*100)}%`;
  $('hud-palette').value=values.palette;
  $('hud-reticle').value=values.reticle;
  $('hud-reduced-motion').checked=values.reducedMotion;
  $('hud-reduced-flash').checked=values.reducedFlash;
  syncSoundButtons(values.audioEnabled,values.volume);
}
function applySettingsPatch(patch){
  const next=preferences.set(patch);
  applyPreferences(document,next);
  syncSettingsForm(next);
  return next;
}
function closeSettings(options={}){
  const panel=$('hud-settings');
  if(!panel)return;
  const wasOpen=panel.hidden!==true;
  panel.hidden=true;
  if($('menu'))$('menu').inert=false;
  if($('topbar'))$('topbar').inert=false;
  syncMenuVeil();
  if(wasOpen&&options.focus!==false)$('open-settings').focus();
}
function openSettings(){
  syncSettingsForm(preferences.get());
  if($('menu'))$('menu').inert=true;
  if($('topbar'))$('topbar').inert=true;
  $('hud-settings').hidden=false;
  syncMenuVeil();
  $('hud-scale').focus();
}
function readSettingsPatch(){
  return {
    hudScale:Number($('hud-scale').value)/100,
    textScale:Number($('hud-text').value)/100,
    safeInset:Number($('hud-safe').value),
    hudOpacity:Number($('hud-opacity').value)/100,
    palette:$('hud-palette').value,
    reticle:$('hud-reticle').value,
    reducedMotion:$('hud-reduced-motion').checked,
    reducedFlash:$('hud-reduced-flash').checked,
  };
}
syncSettingsForm(preferences.get());
for(const id of ['hud-scale','hud-text','hud-safe','hud-opacity','hud-palette','hud-reticle','hud-reduced-motion','hud-reduced-flash']){
  $(id).addEventListener('input',()=>applySettingsPatch(readSettingsPatch()));
  $(id).addEventListener('change',()=>applySettingsPatch(readSettingsPatch()));
}
function setSoundEnabled(enabled){
  sound.setEnabled(enabled);
  if(sound.getStatus().enabled)void sound.unlock();
  preferences.set({audioEnabled:sound.getStatus().enabled});
}
$('sound-toggle').addEventListener('click',()=>setSoundEnabled(!sound.getStatus().enabled));
$('settings-sound-toggle').addEventListener('click',()=>setSoundEnabled(!sound.getStatus().enabled));
function onVolume(event){
  sound.setVolume(Number(event.target.value)/100);
  preferences.set({volume:sound.getStatus().volume});
}
$('sound-volume').addEventListener('input',onVolume);
$('settings-volume').addEventListener('input',onVolume);
$('open-settings').addEventListener('click',openSettings);
$('settings-back').addEventListener('click',()=>closeSettings());
$('settings-reset').addEventListener('click',()=>{
  const next=preferences.reset();
  applyPreferences(document,next);
  sound.setEnabled(next.audioEnabled);
  sound.setVolume(next.volume);
  cameraView=next.cameraView;
  syncSettingsForm(next);
});
$('hud-settings').addEventListener('click',(event)=>{if(event.target===$('hud-settings'))closeSettings();});
window.addEventListener('keydown',(event)=>{
  if($('hud-settings').hidden||event.key!=='Escape')return;
  event.preventDefault();
  event.stopPropagation();
  closeSettings();
},true);
$('start-button').addEventListener('click',(event)=>{closeSettings({focus:false});if(!started||game.phase==='failed'||player.alive===false)restart();resumeStations(game);void sound.start();started=true;document.body.classList.add('playing');input.start(event);accumulator=0;lastTime=performance.now();syncReturnButton();});
$('pause-button').addEventListener('click',pause);
$('restart-button').addEventListener('click',()=>{restart();$('menu-title').innerHTML='Own the<br><em>momentum.</em>';$('start-button').textContent='Enter the valley';syncPauseLabels();syncReturnButton();});
if($('open-loadout'))$('open-loadout').addEventListener('click',()=>openLoadout());
if($('open-repair-drill'))$('open-repair-drill').addEventListener('click',(event)=>beginDrill(event));
if($('return-exercise'))$('return-exercise').addEventListener('click',()=>returnToExercise());
for(const button of document.querySelectorAll('[data-suit]'))button.addEventListener('click',()=>{announcePrepared(queueMenuSuit(player,book,button.dataset.suit,game));syncSuitButtons(book.selected().armourId);});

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
  if(event.type==='damage_applied'&&event.kind==='practice'&&event.hpDamage>0)impact(event.position,true,event.rawDamage>=160?20:event.rawDamage>=90?15:7.5);
  // Blaster and plasma impacts are drawn by equipment-view.
  if(event.type==='impact'&&event.itemId!=='plasma'&&event.itemId!=='blaster')impact(event.position,false,event.blastRadius??7.5);
  // Refusals, pickup, capture and shield notices reach the HUD through ui/events.js channels.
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
  recoil=Math.max(0,recoil-dt*.4);weapon.position.z=WEAPON_REST.z+recoil;weapon.visible=input.state.active&&!bodyShown&&weaponRoom();
}
const targetProjection=new THREE.Vector3(),viewDirection=new THREE.Vector3(),towards=new THREE.Vector3();
function projectMarker(view){
  const marker=view&&view.objective&&view.objective.marker;
  if(!marker||!marker.point||view.objective.result)return null;
  const target=flagPosition(marker.point);
  targetProjection.set(target.x,target.y+10,target.z);
  towards.copy(targetProjection).sub(camera.position);
  camera.getWorldDirection(viewDirection);
  const inFront=towards.dot(viewDirection)>0;
  targetProjection.project(camera);
  let px=(targetProjection.x*.5+.5)*innerWidth,py=(-targetProjection.y*.5+.5)*innerHeight;
  if(!inFront){px=targetProjection.x>0?innerWidth-48:48;py=innerHeight*.45;}
  return {x:px,y:py,inFront};
}
function aimCone(){
  const cone=$('spread-cone');
  const showSpread=player.selected==='chaingun'&&input.state.active;
  if(cone.hidden!==!showSpread)cone.hidden=!showSpread;
  if(!showSpread)return;
  const radius=Math.tan(Math.PI/180)/Math.tan(40*Math.PI/180)*(innerHeight/2);
  const size=`${radius*2}px`;
  if(cone.style.width!==size){cone.style.width=size;cone.style.height=size;}
}
/** Out-of-bounds countdown from the pure view model. Stays up while outside or refilling. */
function renderBoundary(view){
  const row=view&&view.boundary;
  const node=$('boundary-warning');
  if(!node)return;
  const show=Boolean(row&&row.visible);
  if(node.hidden===show)node.hidden=!show;
  if(!show)return;
  const message=$('boundary-message');
  if(message.textContent!==row.text)message.textContent=row.text;
  const time=$('boundary-time');
  if(time.textContent!==row.timeText)time.textContent=row.timeText;
}
// The hand-item strip (HUD spec: its own strip, labelled with its keys) sits on the
// equipment block's top edge, right-aligned with it, so it never floats alone.
let handStripKey='';
function placeHandStrip(projected){
  const strip=$('gear-readout');
  if(!strip||!projected||!(projected.equipmentWidth>0))return;
  const key=`${projected.equipmentLeft}|${projected.equipmentTop}|${projected.equipmentWidth}|${strip.offsetHeight}`;
  if(key===handStripKey)return;
  handStripKey=key;
  strip.style.left=`${projected.equipmentLeft}px`;
  strip.style.width=`${projected.equipmentWidth}px`;
  strip.style.top=`${Math.max(0,projected.equipmentTop-strip.offsetHeight-6)}px`;
  strip.style.bottom='auto';
}
function frame(timeMs){
  const frameDt=Math.min(.1,Math.max(0,(timeMs-lastTime)/1000));lastTime=timeMs;
  beginFrame(presentationLog);
  let steps=0;
  if(input.state.active){
    accumulator=Math.min(accumulator+frameDt,FIXED_DT*12);
    while(accumulator>=FIXED_DT){
      rememberAliveEye();
      previous={...player.position};
      const wasGrounded=player.grounded,incomingVelocity={...player.velocity};
      keepVeilWritable();
      const control=input.sample();
      stepSimulation(game,player,control,FIXED_DT);
      if(player.recovering){const drill=game.mode==='repair-drill';restart();presentNotice(presentationLog,{channel:'objective',type:'position.recovered',text:drill?'Position recovered. The repair drill is ready.':'Position recovered. A fresh exercise is ready.',life:2.5});break;}
      if(!wasGrounded&&player.grounded)sound.landing(incomingVelocity,normalAt(player.position.x,player.position.z));
      events();
      ingestSimulationTick(presentationLog,game,player);
      if(game.phase==='failed'||player.alive===false){failAttempt();break;}
      accumulator-=FIXED_DT;
      steps+=1;
    }
  }else{accumulator=0;previous={...player.position};}
  const cues=endFrame(presentationLog);
  sound.present(cues);
  const paused=!input.state.active;
  advancePresentation(presentationLog,paused?0:steps*FIXED_DT,{paused,invalidate(item){
    if(item.type==='flag.local_pickup'&&game.phase!=='carrying')return true;
    if(item.type==='hp.critical.enter'&&player.maxHp>0&&player.hp/player.maxHp>0.3)return true;
    if(item.type==='energy.low.enter'&&player.energy>0.2)return true;
    return false;
  }});
  const notifications=visibleNotifications(presentationLog);
  presentationView=adaptState(game,player,input.state);
  const resultOpen=document.body.classList.contains('result-open');
  // This frame can still present the capture one-shot. The exclusive transition then
  // stops movement loops once and leaves that one-shot playing. Later result frames
  // skip update. Failure has already called sound.reset().
  if(!resultOpen)sound.update(player,input.state,normalAt(player.position.x,player.position.z));
  if(presentationView&&presentationView.objective&&presentationView.objective.result&&!resultOpen)openResult();
  const alpha=input.state.active?accumulator/FIXED_DT:1;
  const failedView=document.body.classList.contains('result-open')||player.alive===false||game.phase==='failed';
  let camX,camY,camZ,feetY=null;
  if(failedView){
    if(!aliveEye)rememberAliveEye();
    const ground=aliveEye?heightAt(aliveEye.x,aliveEye.z):heightAt(player.position.x,player.position.z);
    const eye=failedViewEye(aliveEye||{x:player.position.x,y:player.position.y+(ARMOURS[player.armourId].eyeHeight||1.8),z:player.position.z},ground,FAILED_EYE_CLEARANCE);
    camX=eye.x;camY=eye.y;camZ=eye.z;
  }else{
    const eye=ARMOURS[player.armourId].eyeHeight||1.8;
    camX=previous.x+(player.position.x-previous.x)*alpha;
    camY=previous.y+(player.position.y-previous.y)*alpha+eye;
    camZ=previous.z+(player.position.z-previous.z)*alpha;
    feetY=camY-eye;
  }
  if(failedView){cameraBoom=0;camera.position.set(camX,camY,camZ);}
  else{
    const boomed=thirdPersonCamera({x:camX,y:camY,z:camZ},input.state.yaw,input.state.pitch,cameraView,cameraBoom,frameDt,cameraCast);
    cameraBoom=boomed.boom;
    camera.position.set(boomed.position.x,boomed.position.y,boomed.position.z);
  }
  bodyShown=!failedView&&cameraBoom>BODY_MIN_BOOM;
  suitFigure.update(player,{feet:{x:camX,y:feetY??camY,z:camZ},yaw:input.state.yaw,pitch:input.state.pitch,ski:input.state.ski,dt:input.state.active?frameDt:0,time:timeMs/1000,visible:bodyShown});
  world.sky.position.copy(camera.position);
  camera.rotation.set(input.state.pitch,input.state.yaw,0,'YXZ');
  terrainView.update(camera.position.x,camera.position.z,input.state.yaw);
  renderObjects(input.state.active?frameDt:0);
  const display=preferences.get();
  $('hit-flash').style.opacity=display.reducedFlash?'0':(notifications.hit?'1':'0');
  aimCone();
  const coarse=matchMedia('(pointer: coarse)').matches;
  const station=stationPrompt(game,player,input.state,{next:book.selected(),bindingLabel:input.bindings.refit.label,prepare:inSpawnPreparation(game,player),loadoutLabel:coarse?'':input.bindings.loadout.label});
  const hudProjected=hudView.render(presentationView,{
    markerScreen:projectMarker(presentationView),
    exclusive:!input.state.active||document.body.classList.contains('result-open'),
    viewport:{width:innerWidth,height:innerHeight},
    coarse,
    notifications,
    hudScale:display.hudScale,
    textScale:display.textScale,
    safeInset:display.safeInset,
    station,
  });
  renderBoundary(presentationView);
  const reducedMotion=display.reducedMotion||matchMedia('(prefers-reduced-motion: reduce)').matches;
  updateEquipmentView(equipmentView,game,player,{yaw:input.state.yaw,pitch:input.state.pitch,reducedMotion});
  applyEquipmentReadout(presentationView.gear,camera,{grenade:input.bindings.grenade.label,mine:input.bindings.mine.label,beacon:input.bindings.beacon.label});
  placeHandStrip(hudProjected);
  renderer.render(scene,camera);
}
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));});
canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();input.enterError();document.body.classList.remove('playing');$('failure').hidden=false;$('failure-message').textContent='The graphics context was lost. Reload the page to restart the demo.';});
renderer.setAnimationLoop(frame);
// Read-only diagnostics are intentionally exposed for manual QA, without a gameplay bypass.
window.longFeudDiagnostics=()=>({phase:game.phase,position:{...player.position},velocity:{...player.velocity},energy:player.energy,hp:player.hp,disc:player.ammo?.disc??0,ammo:{...player.ammo},selected:player.selected,slots:[...(player.slots||[])],shield:player.shieldActive,pack:player.pack,medkits:player.medkits,alive:player.alive,suit:player.armourId,hand:{...(player.hand||{})},throwables:(game.throwables||[]).map(item=>({id:item.id,kind:item.kind,state:item.state,position:{...item.position}})),view:cameraView,cameraBoom,look:{yaw:input.state.yaw,pitch:input.state.pitch},bodyMeshes:suitFigure.meshCount(),spawnPreparation:inSpawnPreparation(game,player),hits:game.hits,elapsed:game.elapsed,mode:game.mode,drillComplete:game.drillComplete===true,inputMode:input.controller.mode(),stations:(game.stations||[]).map(station=>({id:station.id,hp:station.hp,operational:station.operational,claimantId:station.claimantId})),boundaryTime:game.boundaryTime,outsideMission:game.outsideMission,terrain:terrainView.stats(),backdrop:world.backdrop.stats(),buildings:buildingView.stats(),renderer:renderer.info.render,audio:sound.getStatus(),ground:groundDiagnostics(),presentation:presentationView,preferences:preferences.get(),equipment:{...equipmentView.diagnostics(),devLoadout:{active:!!devLoadout.active,reason:devLoadout.reason||'',notice:devLoadout.notice||''}}});
