import { HOME, ENEMY, heightAt, WORLD_SIZE } from './terrain.js';

/** All objective/combat rules use simulation coordinates, never camera interpolation. */
export function pointSegmentDistanceSquared(point, a, b) {
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
  const length=dx*dx+dy*dy+dz*dz;
  const t=length>1e-12?Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.y-a.y)*dy+(point.z-a.z)*dz)/length)):0;
  return (point.x-a.x-t*dx)**2+(point.y-a.y-t*dy)**2+(point.z-a.z-t*dz)**2;
}
export function flagPosition(point) { return {x:point.x,y:heightAt(point.x,point.z)+2,z:point.z}; }
export function createGame() {
  return {
    phase:'ready',elapsed:0,hits:0,cooldown:0,nextId:0,projectiles:[],events:[],
    targets:[[-256,-25],[-218,24],[-88,-88],[145,72],[286,-30]].map(([x,z],id)=>({id,position:{x,y:heightAt(x,z)+5,z},radius:3.7,respawn:0}))
  };
}
export function resetGame(game) { Object.assign(game,createGame()); }
export function stepGame(game,player,input,previousPosition,eyeHeight,dt) {
  game.events=[];
  const position=player.position;
  if(game.phase==='ready' && Math.hypot(position.x-HOME.x,position.z-HOME.z,position.y-heightAt(HOME.x,HOME.z))>12) {
    game.phase='outbound'; game.events.push({type:'depart'});
  }
  if(game.phase==='outbound'||game.phase==='carrying')game.elapsed+=dt;
  if(game.phase==='outbound'&&pointSegmentDistanceSquared(flagPosition(ENEMY),previousPosition,position)<81) {
    game.phase='carrying';game.events.push({type:'pickup'});
  } else if(game.phase==='carrying'&&pointSegmentDistanceSquared(flagPosition(HOME),previousPosition,position)<81) {
    game.phase='complete';game.events.push({type:'complete',elapsed:game.elapsed});
  }
  game.cooldown=Math.max(0,game.cooldown-dt);
  for(const target of game.targets)target.respawn=Math.max(0,target.respawn-dt);
  if(input.fire&&game.cooldown<=0&&game.projectiles.length<32) {
    const pitch=input.pitch||0,yaw=input.yaw||0,c=Math.cos(pitch);
    const direction={x:-Math.sin(yaw)*c,y:Math.sin(pitch),z:-Math.cos(yaw)*c};
    game.projectiles.push({id:game.nextId++,age:0,position:{x:position.x+direction.x*1.5,y:position.y+eyeHeight+direction.y*1.5-.08,z:position.z+direction.z*1.5},velocity:{x:direction.x*125+player.velocity.x,y:direction.y*125+player.velocity.y,z:direction.z*125+player.velocity.z}});
    game.cooldown=.24;game.events.push({type:'fire'});
  }
  const active=[];
  for(const projectile of game.projectiles) {
    projectile.age+=dt;
    const a={...projectile.position},b={x:a.x+projectile.velocity.x*dt,y:a.y+projectile.velocity.y*dt,z:a.z+projectile.velocity.z*dt};
    let hit=null,earliest=Infinity;
    // Select the closest intersected target so a long segment cannot hit a farther target first.
    const segmentLength=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);
    for(const target of game.targets) {
      if(target.respawn>0)continue;
      if(pointSegmentDistanceSquared(target.position,a,b)<target.radius**2) {
        const distance=Math.hypot(target.position.x-a.x,target.position.y-a.y,target.position.z-a.z);
        if(distance<earliest){earliest=distance;hit=target;}
      }
    }
    let groundImpact=null;
    const n=Math.max(1,Math.ceil(segmentLength/.7));
    for(let i=1;i<=n;i++) {
      const t=i/n,p={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t};
      if(p.y<=heightAt(p.x,p.z)+.15){groundImpact=p;break;}
    }
    if(hit&&(!groundImpact||earliest<Math.hypot(groundImpact.x-a.x,groundImpact.y-a.y,groundImpact.z-a.z)+hit.radius)) {
      hit.respawn=2.2;game.hits++;game.events.push({type:'hit',position:{...hit.position}});
    } else if(groundImpact)game.events.push({type:'impact',position:groundImpact});
    else if(projectile.age<6&&Math.abs(b.x)<WORLD_SIZE*.75&&Math.abs(b.z)<WORLD_SIZE*.75){projectile.position=b;active.push(projectile);}
  }
  game.projectiles=active;
  return game;
}
export function formatTime(seconds) {
  const m=Math.floor(seconds/60),s=Math.floor(seconds%60),t=Math.floor((seconds%1)*10);
  return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}.${t}`;
}
