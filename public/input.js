/** Browser input layer. Physics consumes immutable samples at fixed ticks. */

/** Rising-edge latch. A frame that never samples leaves `pending` set. */
export function armEdge(latch) {
  if (latch) latch.pending = true;
  return latch;
}

/** Read the edge once. A second call is false until the next arm. */
export function consumeEdge(latch) {
  const pressed = Boolean(latch?.pending);
  if (latch) latch.pending = false;
  return pressed;
}

export function createInput(canvas, callbacks = {}) {
  const keys = new Set();
  const state = { active: false, yaw: -Math.PI / 2, pitch: -0.035, forward: 0, right: 0, ski: false, jet: false, fire: false };
  let jumpPending = false, medkitPending = false, rightMouse = false, leftMouse = false, wasLocked = false;
  const fireLatch = { pending: false };
  let movePointer=null;
  let drag = null, touchMove = { forward: 0, right: 0 }, touchJet = false, touchSki = false, touchFire = false;
  let slotPending = 0, cyclePending = 0, shieldPending = false;
  let grenadePressPending = false, grenadeReleasePending = false, grenadeTracking = false;
  let minePressPending = false, beaconPressPending = false, refitPressPending = false;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const knob = document.querySelector('#move-knob');
  const skiButton = document.querySelector('#touch-ski');
  function orient(dx, dy) {
    state.yaw -= dx * .0022;
    state.pitch = Math.max(-1.45, Math.min(1.45, state.pitch - dy * .0022));
  }
  function clear() {
    keys.clear(); rightMouse = leftMouse = touchJet = touchFire = touchSki = false; jumpPending = medkitPending = false; fireLatch.pending = false; drag = null; movePointer = null;
    slotPending = 0; cyclePending = 0; shieldPending = false;
    grenadePressPending = false; grenadeReleasePending = false; grenadeTracking = false;
    minePressPending = false; beaconPressPending = false; refitPressPending = false;
    touchMove = {forward: 0, right: 0}; state.forward = state.right = 0; state.ski = state.jet = state.fire = false;
    knob.style.transform = ''; skiButton.setAttribute('aria-pressed', 'false');
  }
  function pause() {
    state.active = false; clear();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  }
  async function start() {
    clear(); state.active = true;
    if (!coarse && canvas.requestPointerLock) {
      try { await canvas.requestPointerLock(); }
      catch { callbacks.onNotice?.('Mouse capture unavailable. Drag the scene to look; use E for jets.'); }
    }
  }
  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    if (wasLocked && !locked && state.active) { pause(); callbacks.onPause?.(); }
    wasLocked = locked;
  });
  document.addEventListener('pointerlockerror', () => callbacks.onNotice?.('Mouse capture unavailable. Drag the scene to look; use E for jets.'));
  document.addEventListener('mousemove', e => {
    if (state.active && document.pointerLockElement === canvas) orient(e.movementX, e.movementY);
  });
  canvas.addEventListener('pointerdown', e => {
    if (!state.active) return;
    if (e.pointerType === 'touch' || document.pointerLockElement !== canvas) {
      drag = {id:e.pointerId,x:e.clientX,y:e.clientY}; canvas.setPointerCapture?.(e.pointerId);
    }
    if (e.pointerType !== 'touch') {
      if (e.button === 0) {
        if (!leftMouse) armEdge(fireLatch);
        leftMouse = true;
      }
      if(e.button === 2) rightMouse = true;
    }
  });
  canvas.addEventListener('pointermove', e => {
    if(!state.active || !drag || drag.id !== e.pointerId || document.pointerLockElement === canvas) return;
    orient(e.clientX-drag.x,e.clientY-drag.y); drag.x=e.clientX;drag.y=e.clientY;
  });
  function releasePointer(e) {
    if(e.button===0) leftMouse=false;
    if(e.button===2) rightMouse=false;
    if(drag?.id===e.pointerId) drag=null;
  }
  window.addEventListener('pointerup',releasePointer);
  window.addEventListener('pointercancel',()=>clear());
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  window.addEventListener('keydown',e=>{
    if(!state.active){
      if(e.code==='KeyR'&&!e.repeat){e.preventDefault();callbacks.onReset?.();}
      return;
    }
    if(['KeyW','KeyA','KeyS','KeyD','Space','KeyE','KeyH','KeyQ','KeyR','KeyG','KeyM','KeyB','KeyF','Digit1','Digit2','Digit3','Digit4','Digit5','Escape'].includes(e.code)) e.preventDefault();
    if(e.code==='Escape'){pause();callbacks.onPause?.();return;}
    if(e.code==='KeyR'&&!e.repeat){clear();callbacks.onReset?.();return;}
    if(!e.repeat && /^Digit[1-5]$/.test(e.code)){slotPending=Number(e.code.slice(5));return;}
    if(e.code==='KeyQ'&&!e.repeat){shieldPending=true;return;}
    if(e.code==='Space'&&!keys.has('Space')) jumpPending=true;
    if(e.code==='KeyH'&&!e.repeat) medkitPending=true;
    if(e.code==='KeyG'&&!e.repeat&&!grenadeTracking) grenadePressPending=true;
    if(e.code==='KeyG') grenadeTracking=true;
    if(e.code==='KeyM'&&!e.repeat) minePressPending=true;
    if(e.code==='KeyB'&&!e.repeat) beaconPressPending=true;
    if(e.code==='KeyF'&&!e.repeat) refitPressPending=true;
    keys.add(e.code);
  });
  window.addEventListener('keyup', e => {
    if (e.code === 'KeyG' && grenadeTracking) grenadeReleasePending = true;
    if (e.code === 'KeyG') grenadeTracking = false;
    keys.delete(e.code);
  });
  function loseFocus(){if(state.active){pause();callbacks.onPause?.();}else clear();}
  window.addEventListener('blur',loseFocus);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)loseFocus();});
  const pad=document.querySelector('#move-pad');
  function movePad(e){
    const r=pad.getBoundingClientRect();let x=(e.clientX-r.left-r.width/2)/38,y=(e.clientY-r.top-r.height/2)/38;
    const m=Math.hypot(x,y);if(m>1){x/=m;y/=m;}
    touchMove={forward:-y,right:x};knob.style.transform=`translate(${x*30}px,${y*30}px)`;
  }
  pad.addEventListener('pointerdown',e=>{if(!state.active)return;e.preventDefault();movePointer=e.pointerId;pad.setPointerCapture(e.pointerId);movePad(e);});
  pad.addEventListener('pointermove',e=>{if(e.pointerId===movePointer)movePad(e);});
  function releasePad(){movePointer=null;touchMove={forward:0,right:0};knob.style.transform='';}
  pad.addEventListener('pointerup',releasePad);pad.addEventListener('pointercancel',releasePad);pad.addEventListener('lostpointercapture',releasePad);
  skiButton.addEventListener('click',()=>{if(!state.active)return;touchSki=!touchSki;if(touchSki)jumpPending=true;skiButton.setAttribute('aria-pressed',String(touchSki));});
  function holdButton(id,set){const b=document.getElementById(id);if(!b)return;b.addEventListener('pointerdown',e=>{if(!state.active)return;e.preventDefault();b.setPointerCapture(e.pointerId);set(true);});for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,()=>set(false));}
  holdButton('touch-jet',v=>touchJet=v);
  holdButton('touch-fire', v => {
    if (v && !touchFire) armEdge(fireLatch);
    touchFire = v;
  });
  const medkitButton=document.getElementById('touch-medkit');
  medkitButton?.addEventListener('pointerdown',e=>{if(!state.active)return;e.preventDefault();medkitPending=true;});
  document.getElementById('touch-cycle')?.addEventListener('pointerdown',e=>{if(!state.active)return;e.preventDefault();cyclePending+=1;});
  document.getElementById('touch-shield')?.addEventListener('pointerdown',e=>{if(!state.active)return;e.preventDefault();shieldPending=true;});
  window.addEventListener('wheel',e=>{
    if(!state.active)return;
    e.preventDefault();
    if(e.deltaY>0)cyclePending+=1;
    else if(e.deltaY<0)cyclePending-=1;
  },{passive:false});
  function sample(){
    state.forward=(keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0)+touchMove.forward;
    state.right=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0)+touchMove.right;
    state.ski=keys.has('Space')||touchSki;state.jet=keys.has('KeyE')||rightMouse||touchJet;state.fire=leftMouse||touchFire;
    const s={forward:state.forward,right:state.right,yaw:state.yaw,ski:state.ski,jet:state.jet,jumpPressed:jumpPending,fire:state.fire,firePressed:consumeEdge(fireLatch),pitch:state.pitch,medkitPressed:medkitPending,slotPressed:slotPending,cycle:cyclePending,shieldPressed:shieldPending,grenadeHeld:grenadeTracking,grenadePressed:grenadePressPending,grenadeReleased:grenadeReleasePending,refitPressed:refitPressPending,autoRefit:false,presetId:null,pendingPreset:null,minePressed:minePressPending,beaconPressed:beaconPressPending,beaconRemovePressed:false};
    jumpPending=false;medkitPending=false;slotPending=0;cyclePending=0;shieldPending=false;grenadePressPending=false;grenadeReleasePending=false;minePressPending=false;beaconPressPending=false;refitPressPending=false;return s;
  }
  return {state,sample,start,pause,clear,coarse,setOrientation(yaw,pitch=-.035){state.yaw=yaw;state.pitch=pitch;}};
}
