import * as THREE from 'three';

const $ = (id) => document.getElementById(id);
const ui = {
  loading:$('loading'), hud:$('hud'), error:$('error'), errorText:$('errorText'),
  pause:$('pauseMenu'), health:$('healthValue'), healthBar:$('healthBar'),
  stamina:$('staminaValue'), staminaBar:$('staminaBar'), water:$('waterValue'),
  waterBar:$('waterBar'), ammo:$('ammoValue'), reserve:$('reserveValue'),
  weapon:$('weaponName'), objective:$('objectiveText'), toast:$('toast'), prompt:$('prompt')
};

const state = {
  health:100, stamina:100, water:78, ammo:30, reserve:90, weapon:0,
  paused:false, aiming:false, firing:false, sprinting:false, moveX:0, moveY:0,
  yaw:0, pitch:0, lastShot:0, lastEnemyHit:0, lastWaterTick:0,
  objective:0, collected:new Set(), defeated:0
};
const weapons = [
  {name:'RIFLE',mag:30,ammo:30,reserve:90,rate:115,damage:34,spread:.012},
  {name:'PISTOL',mag:12,ammo:12,reserve:48,rate:260,damage:24,spread:.018},
  {name:'SHOTGUN',mag:6,ammo:6,reserve:24,rate:720,damage:15,spread:.105},
  {name:'MELEE',mag:1,ammo:1,reserve:0,rate:560,damage:48,spread:0}
];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let scene,camera,renderer,clock,player,weaponRig,raycaster,worldObjects=[],enemies=[],pickups=[],interactables=[];
let joystickPointer=null,lookPointer=null,lastLookX=0,lastLookY=0,toastTimer=0;

function toast(message){
  ui.toast.textContent=message;ui.toast.classList.add('show');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>ui.toast.classList.remove('show'),1900);
}
function updateHUD(){
  ui.health.textContent=Math.ceil(state.health);ui.healthBar.style.width=state.health+'%';
  ui.stamina.textContent=Math.ceil(state.stamina);ui.staminaBar.style.width=state.stamina+'%';
  ui.water.textContent=Math.ceil(state.water);ui.waterBar.style.width=state.water+'%';
  const w=weapons[state.weapon];ui.weapon.textContent=w.name;
  ui.ammo.textContent=state.weapon===3?'—':w.ammo;ui.reserve.textContent=state.weapon===3?'':w.reserve;
  ui.objective.textContent=state.objective===0?'Search the greenhouse for supplies':state.objective===1?'Reach the industrial corridor':'Find the warehouse exit route';
}
function material(color,roughness=1,metalness=0){return new THREE.MeshStandardMaterial({color,roughness,metalness});}
function box(x,y,z,sx,sy,sz,mat,group=scene){
  const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;group.add(m);worldObjects.push(m);return m;
}
function cylinder(x,y,z,r1,r2,h,mat,group=scene){
  const m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,10),mat);m.position.set(x,y,z);m.castShadow=true;group.add(m);worldObjects.push(m);return m;
}
function addPickup(id,type,x,y,z,label){
  const color=type==='water'?0x73a9bd:type==='ammo'?0xc3a46b:type==='med'?0xb75d54:0xb5b78b;
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(.38,.38,.38),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.18,roughness:.45}));
  mesh.position.set(x,y,z);mesh.castShadow=true;scene.add(mesh);
  pickups.push({id,type,mesh,label});
}
function addWall(x,z,w,h,depth,mat=material(0x56604e)){box(x,h/2,z,w,h,depth,mat);}
function createGreenhouse(){
  const concrete=material(0x55594c),rust=material(0x594638,.85,.55),glass=new THREE.MeshStandardMaterial({color:0x9ab4a0,roughness:.25,metalness:.1,transparent:true,opacity:.19,side:THREE.DoubleSide}),soil=material(0x343b2b);
  box(0,-.18,0,22,.35,36,concrete);
  // Long side walls and greenhouse ribs.
  addWall(-11,0,.35,5.8,36);addWall(11,0,.35,5.8,36);
  for(let z=-17;z<=17;z+=4){
    cylinder(-10.7,2.8,z,.13,.13,5.6,rust);cylinder(10.7,2.8,z,.13,.13,5.6,rust);
    const beam=box(0,5.5,z,21.5,.16,.18,rust);beam.rotation.z=0;
  }
  // Roof panes with deliberate missing sections.
  for(let z=-16;z<=16;z+=4){
    for(let side of [-1,1]){
      if((z===-4&&side===1)||(z===8&&side===-1)||(z===16&&side===1))continue;
      const pane=new THREE.Mesh(new THREE.PlaneGeometry(10.5,3.9),glass);
      pane.position.set(side*5.25,5.1,z);pane.rotation.x=Math.PI/2;pane.rotation.z=side===1?-.49:.49;scene.add(pane);
    }
  }
  // Central overgrown path.
  const path=box(0,.015,0,3.2,.04,33,material(0x414438));path.receiveShadow=true;
  for(let i=0;i<170;i++){
    const x=(Math.random()-.5)*9.8,z=(Math.random()-.5)*31;
    if(Math.abs(x)<1.8)continue;
    const height=.18+Math.random()*.65;
    const weed=new THREE.Mesh(new THREE.ConeGeometry(.045,height,4),material(i%3?0x4d6840:0x71804b));
    weed.position.set(x,height/2,z);weed.rotation.z=(Math.random()-.5)*.35;scene.add(weed);
  }
  // Left-side laboratory benches, shelves and research clutter.
  for(let z=-11;z<=11;z+=5){
    box(-7.7,1.05,z,4.3,.18,1.35,material(0x665b48));
    for(let x of [-9.5,-6])for(let dz of [-.48,.48])box(x,.5,z+dz,.12,1,.12,rust);
    box(-7.5,1.55,z-.2,.5,.8,.5,material(0x343b3c));
    box(-8.8,1.22,z+.35,.6,.16,.4,material(0x8b8a75));
  }
  // Right side A-frame tent and survivor cache.
  const fabric=material(0x5b634b),tent=new THREE.Group();scene.add(tent);tent.position.set(7.4,0,2);
  const left=box(-.85,.85,0,.12,1.7,2.6,fabric,tent);left.rotation.z=-.7;
  const right=box(.85,.85,0,.12,1.7,2.6,fabric,tent);right.rotation.z=.7;
  box(0,.04,0,2.6,.08,2.8,material(0x393c31),tent);
  for(let i=0;i<5;i++)box(7.2+(i%2)*1.1,.45,6+Math.floor(i/2)*.8,.85,.85,.8,material(0x69543d));
  // Door to industrial corridor at far end.
  box(-1.18,1.5,-17.8,.24,3,.25,rust);
  box(1.18,1.5,-17.8,.24,3,.25,rust);
  box(0,2.92,-17.8,2.6,.22,.25,rust);
  addPickup('water-start','water',-6,.45,1,'Water bottle');
  addPickup('ammo-start','ammo',-8,.45,-4,'Rifle ammunition');
  addPickup('med-start','med',7,.45,-5,'Medical pouch');
  addPickup('ammo-tent','ammo',8,.45,6,'Ammunition box');
}
function createCorridors(){
  const rust=material(0x4b4135),wall=material(0x343c35),floor=material(0x454940);
  const group=new THREE.Group();group.position.set(0,0,-22);scene.add(group);
  const f=new THREE.Mesh(new THREE.BoxGeometry(10,.3,20),floor);f.position.set(0,-.18,0);group.add(f);
  for(const x of [-5,5]){const w=new THREE.Mesh(new THREE.BoxGeometry(.35,4,20),wall);w.position.set(x,2,0);group.add(w);}
  for(let z=-9;z<=9;z+=4){const p=new THREE.Mesh(new THREE.BoxGeometry(10,.22,.22),rust);p.position.set(0,3.8,z);group.add(p);}
  for(let z=-7;z<=7;z+=5){cylinder(-4.5,2.8,z,.13,.13,9,rust,group);cylinder(4.5,2.8,z,.1,.1,9,material(0x69715e),group);}
  box(-1.25,1.4,-32,.25,2.8,.3,rust);
  box(1.25,1.4,-32,.25,2.8,.3,rust);
  box(0,2.82,-32,2.8,.16,.3,rust);
  // connecting passage from greenhouse end into corridor.
  addPickup('corridor-water','water',-3,.5,-26,'Water bottle');
  addPickup('corridor-ammo','ammo',3,.5,-31,'Pistol ammunition');
}
function createWarehouse(){
  const base=material(0x4c5048),metal=material(0x555d58,.7,.65),wood=material(0x66523d);
  const group=new THREE.Group();group.position.set(0,0,-47);scene.add(group);
  const floor=new THREE.Mesh(new THREE.BoxGeometry(24,.35,24),base);floor.position.y=-.2;group.add(floor);
  for(const x of [-12,12]){const w=new THREE.Mesh(new THREE.BoxGeometry(.4,6,24),base);w.position.set(x,3,0);group.add(w);}
  for(const z of [-12,12]){const w=new THREE.Mesh(new THREE.BoxGeometry(24,6,.4),base);w.position.set(0,3,z);group.add(w);}
  for(let x of [-8,-3,3,8]){
    for(let z of [-7,0,7]){
      box(x,1.3,z-47,1.9,2.6,1.8,wood);
      box(x,2.8,z-47,2.1,.12,2,metal);
    }
  }
  for(let x of [-10,-5,0,5,10])box(x,5.7, -47, .16,.18,22,metal);
  addPickup('warehouse-med','med',-8,.5,-49,'Medical kit');
  addPickup('warehouse-ammo','ammo',8,.5,-54,'Rifle ammunition');
  addPickup('warehouse-water','water',-2,.5,-56,'Water bottle');
}
function createEnemy(x,z,kind='scavenger'){
  const group=new THREE.Group();group.position.set(x,0,z);scene.add(group);
  const skin=material(kind==='guard'?0x55584b:0x65604d),cloth=material(kind==='guard'?0x353d38:0x4b493a);
  const body=new THREE.Mesh(new THREE.BoxGeometry(.62,1,.35),cloth);body.position.y=1.05;body.castShadow=true;group.add(body);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.25,10,8),skin);head.position.y=1.72;head.castShadow=true;group.add(head);
  const legMat=material(0x292e29);
  for(let side of [-1,1]){const leg=new THREE.Mesh(new THREE.BoxGeometry(.2,.72,.23),legMat);leg.position.set(side*.17,.38,0);group.add(leg);}
  const arm=new THREE.Mesh(new THREE.BoxGeometry(.18,.75,.2),skin);arm.position.set(.4,1.05,-.02);arm.rotation.z=-.25;group.add(arm);
  enemies.push({group,hp:kind==='guard'?110:75,kind,state:'patrol',target:new THREE.Vector3(x+(Math.random()-.5)*5,0,z+4+Math.random()*5),speed:kind==='guard'?1.45:1.15,lastAttack:0,alive:true});
}
function createWorld(){
  scene=new THREE.Scene();scene.background=new THREE.Color(0x89958a);scene.fog=new THREE.FogExp2(0x89958a,.014);
  camera=new THREE.PerspectiveCamera(74,innerWidth/innerHeight,.08,180);camera.position.set(0,1.7,13);
  renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
  $('game').prepend(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xcbd8d0,0x303a2c,2.1));
  const sun=new THREE.DirectionalLight(0xffe5b4,2.6);sun.position.set(-8,15,7);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);scene.add(sun);
  // Dust motes suspended in the morning light.
  const dustGeo=new THREE.BufferGeometry(),dust=[];
  for(let i=0;i<450;i++)dust.push((Math.random()-.5)*19,Math.random()*5.2,(Math.random()-.5)*30);
  dustGeo.setAttribute('position',new THREE.Float32BufferAttribute(dust,3));
  const dustCloud=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:0xe7dfb9,size:.035,transparent:true,opacity:.42}));
  scene.add(dustCloud);
  createGreenhouse();createCorridors();createWarehouse();
  createEnemy(-4,-7);createEnemy(3,-29,'guard');createEnemy(-5,-51);createEnemy(7,-57,'guard');
  player=new THREE.Group();scene.add(player);player.position.set(0,0,13);player.add(camera);
  camera.position.set(0,1.65,0);raycaster=new THREE.Raycaster();
  createWeaponView();
  clock=new THREE.Clock();
  window.addEventListener('resize',onResize);
}
function createWeaponView(){
  weaponRig=new THREE.Group();camera.add(weaponRig);weaponRig.position.set(.32,-.28,-.55);
  const dark=material(0x252b26,.5,.65),wood=material(0x514638);
  const barrel=new THREE.Mesh(new THREE.BoxGeometry(.09,.09,.65),dark);barrel.position.set(0,.06,-.18);weaponRig.add(barrel);
  const receiver=new THREE.Mesh(new THREE.BoxGeometry(.16,.17,.28),dark);receiver.position.set(0,-.015,.12);weaponRig.add(receiver);
  const stock=new THREE.Mesh(new THREE.BoxGeometry(.12,.14,.3),wood);stock.position.set(0,-.04,.37);weaponRig.add(stock);
  const grip=new THREE.Mesh(new THREE.BoxGeometry(.09,.2,.1),wood);grip.position.set(0,-.16,.14);grip.rotation.x=-.2;weaponRig.add(grip);
  const sleeve=new THREE.Mesh(new THREE.BoxGeometry(.22,.22,.34),material(0x4b5840));sleeve.position.set(-.23,-.22,.25);weaponRig.add(sleeve);
}
function onResize(){if(!camera||!renderer)return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));}
function shoot(){
  if(state.paused)return;const w=weapons[state.weapon],now=performance.now();
  if(now-state.lastShot<w.rate)return;state.lastShot=now;
  if(state.weapon!==3&&w.ammo<=0){toast('MAGAZINE EMPTY — RELOAD');return;}
  if(state.weapon!==3)w.ammo--;
  if(state.weapon===3){raycaster.setFromCamera(new THREE.Vector2(0,0),camera);const candidates=enemies.filter(e=>e.alive).map(e=>e.group);const hit=raycaster.intersectObjects(candidates,true)[0];if(hit){const e=enemies.find(v=>v.group===hit.object.parent||v.group===hit.object.parent?.parent);if(e)damageEnemy(e,w.damage);}else toast('MELEE SWING');}
  else{
    const spread=state.aiming?w.spread*.42:w.spread;
    raycaster.setFromCamera(new THREE.Vector2((Math.random()-.5)*spread,(Math.random()-.5)*spread),camera);
    const targets=enemies.filter(e=>e.alive).map(e=>e.group);
    const hit=raycaster.intersectObjects(targets,true)[0];
    if(hit){let e=enemies.find(v=>{let n=hit.object;while(n){if(n===v.group)return true;n=n.parent;}return false;});if(e)damageEnemy(e,w.damage*(state.weapon===2?1:1));}
    weaponRig.position.z=.12;
  }
  updateHUD();
}
function damageEnemy(e,amount){e.hp-=amount;toast('HOSTILE HIT');if(e.hp<=0){e.alive=false;scene.remove(e.group);state.defeated++;toast('HOSTILE DOWN');if(state.defeated>=2)state.objective=1;updateHUD();}}
function reload(){
  if(state.weapon===3)return;const w=weapons[state.weapon];if(w.ammo>=w.mag||w.reserve<=0){toast('CANNOT RELOAD');return;}
  const amount=Math.min(w.mag-w.ammo,w.reserve);w.ammo+=amount;w.reserve-=amount;updateHUD();toast('RELOADED');
}
function nextWeapon(){state.weapon=(state.weapon+1)%weapons.length;updateHUD();toast(weapons[state.weapon].name+' EQUIPPED');}
function interact(){
  let best=null,bestD=2.7;
  for(const p of pickups){if(state.collected.has(p.id))continue;const d=player.position.distanceTo(p.mesh.position);if(d<bestD){best=p;bestD=d;}}
  if(!best){if(player.position.z<-17&&state.objective===0){state.objective=1;toast('OBJECTIVE UPDATED: ENTER THE CORRIDORS');updateHUD();return;}if(player.position.z<-38&&state.objective===1){state.objective=2;toast('WAREHOUSE REACHED');updateHUD();return;}toast('NOTHING TO INTERACT WITH');return;}
  state.collected.add(best.id);scene.remove(best.mesh);
  if(best.type==='water'){state.water=clamp(state.water+35,0,100);toast('WATER COLLECTED +35');}
  if(best.type==='ammo'){const target=best.id.includes('pistol')?weapons[1]:weapons[0];target.reserve+=best.id.includes('pistol')?12:24;toast('AMMUNITION COLLECTED');}
  if(best.type==='med'){state.health=clamp(state.health+40,0,100);toast('MEDICAL SUPPLIES USED +40');}
  updateHUD();
}
function setPaused(value){state.paused=value;ui.pause.classList.toggle('hidden',!value);ui.hud.classList.toggle('hidden',value);if(renderer)renderer.domElement.style.filter=value?'blur(3px)':'none';}
function updateEnemies(dt){
  const now=performance.now();
  for(const e of enemies){if(!e.alive)continue;const dist=e.group.position.distanceTo(player.position);
    if(dist<12)e.state='chase';else if(dist>17)e.state='patrol';
    const target=e.state==='chase'?player.position:e.target;
    const dir=new THREE.Vector3().subVectors(target,e.group.position);dir.y=0;
    if(dir.length()>.35){dir.normalize();e.group.position.addScaledVector(dir,e.speed*dt);e.group.rotation.y=Math.atan2(dir.x,dir.z);}
    else if(e.state==='patrol'){e.target.set((Math.random()-.5)*10,0,e.group.position.z+(Math.random()-.5)*8);}
    if(dist<1.65&&now-e.lastAttack>1250){e.lastAttack=now;state.health=clamp(state.health-9,0,100);toast('YOU ARE UNDER ATTACK');updateHUD();if(state.health<=0){toast('YOU HAVE FALLEN — RESTART SESSION');setPaused(true);}}
  }
}
function update(dt){
  if(state.paused)return;
  const speed=state.sprinting&&state.stamina>1?5.3:state.aiming?1.8:3.35;
  if(state.sprinting&&Math.abs(state.moveY)+Math.abs(state.moveX)>.1)state.stamina=clamp(state.stamina-23*dt,0,100);else state.stamina=clamp(state.stamina+13*dt,0,100);
  const forward=new THREE.Vector3(-Math.sin(state.yaw),0,-Math.cos(state.yaw));
  const right=new THREE.Vector3(Math.cos(state.yaw),0,-Math.sin(state.yaw));
  const move=forward.multiplyScalar(-state.moveY).add(right.multiplyScalar(state.moveX));
  if(move.lengthSq()>0){move.normalize();player.position.addScaledVector(move,speed*dt);}
  player.position.x=clamp(player.position.x,-9.7,9.7);player.position.z=clamp(player.position.z,-62,16);
  camera.rotation.order='YXZ';camera.rotation.y=state.yaw;camera.rotation.x=state.pitch;
  weaponRig.position.x=.32+(state.moveX*.025);weaponRig.position.y=-.28+Math.sin(performance.now()*.008)*.008*(move.lengthSq()?1:0);
  weaponRig.position.z=THREE.MathUtils.lerp(weaponRig.position.z,-.55,.16);
  if(state.firing)shoot();
  const now=performance.now();if(now-state.lastWaterTick>15000){state.lastWaterTick=now;state.water=clamp(state.water-.8,0,100);if(state.water<20)state.health=clamp(state.health-.6,0,100);updateHUD();}
  updateEnemies(dt);
  const nearest=pickups.find(p=>!state.collected.has(p.id)&&player.position.distanceTo(p.mesh.position)<2.7);
  ui.prompt.textContent=nearest?'TAP USE — '+nearest.label.toUpperCase():'';
  ui.prompt.classList.toggle('show',!!nearest);
}
function bindControls(){
  const joy=$('joystick'),stick=$('stick');
  joy.addEventListener('pointerdown',e=>{joystickPointer=e.pointerId;joy.setPointerCapture(e.pointerId);moveStick(e);});
  joy.addEventListener('pointermove',e=>{if(e.pointerId===joystickPointer)moveStick(e);});
  const release=e=>{if(e.pointerId===joystickPointer){joystickPointer=null;state.moveX=state.moveY=0;stick.style.transform='translate(0,0)';}};
  joy.addEventListener('pointerup',release);joy.addEventListener('pointercancel',release);
  function moveStick(e){const r=joy.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),len=Math.hypot(dx,dy),max=39,s=len>max?max/len:1;state.moveX=dx*s/max;state.moveY=dy*s/max;stick.style.transform=`translate(${dx*s}px,${dy*s}px)`;}
  renderer.domElement.addEventListener('pointerdown',e=>{if(e.clientX<innerWidth*.43&&innerWidth>innerHeight)return;lookPointer=e.pointerId;lastLookX=e.clientX;lastLookY=e.clientY;renderer.domElement.setPointerCapture(e.pointerId);});
  renderer.domElement.addEventListener('pointermove',e=>{if(e.pointerId!==lookPointer||state.paused)return;const dx=e.clientX-lastLookX,dy=e.clientY-lastLookY;lastLookX=e.clientX;lastLookY=e.clientY;state.yaw-=dx*.0042;state.pitch=clamp(state.pitch-dy*.0035,-1.25,1.25);});
  renderer.domElement.addEventListener('pointerup',e=>{if(e.pointerId===lookPointer)lookPointer=null;});
  const hold=(id,key)=>{const el=$(id);el.addEventListener('pointerdown',e=>{e.preventDefault();state[key]=true;});['pointerup','pointercancel','pointerleave'].forEach(ev=>el.addEventListener(ev,()=>state[key]=false));};
  hold('fireBtn','firing');$('reloadBtn').addEventListener('click',reload);$('interactBtn').addEventListener('click',interact);
  $('weaponBtn').addEventListener('click',nextWeapon);$('sprintBtn').addEventListener('pointerdown',()=>state.sprinting=true);['pointerup','pointercancel','pointerleave'].forEach(ev=>$('sprintBtn').addEventListener(ev,()=>state.sprinting=false));
  $('aimBtn').addEventListener('click',()=>{state.aiming=!state.aiming;$('aimBtn').textContent=state.aiming?'AIM ON':'AIM';camera.fov=state.aiming?54:74;camera.updateProjectionMatrix();});
  $('pauseBtn').addEventListener('click',()=>setPaused(true));$('resumeBtn').addEventListener('click',()=>setPaused(false));
  $('restartBtn').addEventListener('click',()=>location.reload());
  window.addEventListener('keydown',e=>{if(e.code==='KeyW')state.moveY=-1;if(e.code==='KeyS')state.moveY=1;if(e.code==='KeyA')state.moveX=-1;if(e.code==='KeyD')state.moveX=1;if(e.code==='Space')shoot();if(e.code==='KeyR')reload();if(e.code==='KeyE')interact();if(e.code==='Escape')setPaused(!state.paused);});
  window.addEventListener('keyup',e=>{if(['KeyW','KeyS'].includes(e.code))state.moveY=0;if(['KeyA','KeyD'].includes(e.code))state.moveX=0;});
}
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.05);update(dt);renderer.render(scene,camera);}
function start(){
  try{createWorld();bindControls();updateHUD();ui.loading.classList.add('hidden');ui.hud.classList.remove('hidden');toast('YOU ARE ALONE. FIND SUPPLIES.');animate();}
  catch(err){console.error(err);ui.loading.classList.add('hidden');ui.error.classList.remove('hidden');ui.errorText.textContent=err.message||'Unknown startup error';}
}
start();