import * as T from 'three';

const colors = [0x26252d, 0x512631, 0x343944, 0x392832, 0x4a2e36, 0x2e353d, 0x35212e, 0x42403a, 0x342d2b, 0x4a3136, 0x33404a, 0x44242e, 0x594238, 0x242431, 0x443632, 0x37303a];
const skins = [0xbc947e, 0xc08e73, 0x795341, 0xc28e78, 0xd7a991, 0xab7e62, 0x946548, 0xbe927c, 0xc49a86, 0xc18d70, 0xc08d69, 0xb78b77, 0x825743, 0xb99580, 0xc4917c, 0xa78064];
const cube = new T.BoxGeometry(1, 1, 1);
const sphere = new T.SphereGeometry(1, 24, 16);
const cylinder = new T.CylinderGeometry(1, 1, 1, 40);
const taper = new T.CylinderGeometry(.78, 1, 1, 40);
const coatShape = new T.LatheGeometry([
  [0, .57], [.19, .58], [.22, .67], [.22, .79],
  [.23, .93], [.249, 1.01], [.23, 1.07], [.155, 1.14], [0, 1.16]
].map(([x, y]) => new T.Vector2(x, y)), 24);
const mat = (color, roughness = .78, extra = {}) => new T.MeshStandardMaterial({ color, roughness, ...extra });

function object(parent, geometry, material, position, size) {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.scale.set(...size);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
const box = (parent, material, position, size) => object(parent, cube, material, position, size);
const oval = (parent, material, position, size) => object(parent, sphere, material, position, size);
const round = (parent, material, position, size) => object(parent, cylinder, material, position, size);
const between = (parent, material, from, to, width, depth = width) => {
  const first = new T.Vector3(...from), last = new T.Vector3(...to);
  const axis = last.clone().sub(first);
  const mesh = object(parent, taper, material, first.lerp(last, .5).toArray(), [width, axis.length(), depth]);
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize());
  return mesh;
};

function grain() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#927466';
  ctx.fillRect(0, 0, 256, 256);
  let seed = 3151;
  for (let i = 0; i < 840; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const y = seed % 256;
    const x = (seed >>> 8) % 256;
    ctx.strokeStyle = i % 3 === 0 ? '#dec3a922' : '#20130d24';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + 22, y - 1, x + 55, y + 2, x + 95, y);
    ctx.stroke();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

function makeRoom(scene, materials) {
  const { oak, trim, brass, shade, floor, wall, upholstery } = materials;
  const room = new T.Group();
  scene.add(room);
  for (let z = -8; z <= 5; z++) {
    for (let x = -8; x <= 8; x++) {
      const plank = box(room, floor[(x*x + z*z*3 + x*z*2) % floor.length],
        [x * .52, -.04, z * 1.05 + (x % 2) * .52], [.515, .09, 1.043]);
      plank.castShadow = false;
    }
  }
  box(room, wall, [0, 1.8, -5.7], [9, 3.6, .22]);
  for (const side of [-1, 1]) {
    box(room, wall, [side * 4.35, 1.8, -.65], [.21, 3.6, 10.4]);
    box(room, oak, [side * 4.21, .46, -.65], [.12, .92, 10.4]);
    for(let i=-4;i<=3;i++) box(room, trim, [side*4.11, .5, i*1.3], [.12, .88, .045]);
    box(room, trim, [side * 4.13, .96, -.65], [.16, .10, 10.4]);
    const roof = box(room, oak, [side * 2.19, 4.25, -.65], [4.66, .18, 10.4]);
    roof.rotation.z = -side * .31;
    for (let z = -5.35; z < 4; z += 2.15) {
      const beam = box(room, trim, [side * 2.1, 4.12, z], [4.68, .24, .2]);
      beam.rotation.z = -side * .31;
    }
  }
  box(room, oak, [0, .46, -5.54], [8.5, .92, .16]);
  box(room, trim, [0, .96, -5.45], [8.65, .1, .2]);
  const glass = mat(0x8c1826, .43, { emissive: 0xab1226, emissiveIntensity: .54 });
  const glassDark = mat(0x581822, .5, { emissive: 0x811023, emissiveIntensity: .34 });
  for (const x of [-2.7, 0, 2.7]) {
    box(room, trim, [x, 2.55, -5.47], [1.55, 2.76, .17]);
    for (let col = -1; col <= 1; col++) for (let row = 0; row < 4; row++) {
      box(room, (col+row)%2 === 0 ? glass : glassDark, [x+col*.43, 1.59+row*.64, -5.35], [.405, .615, .05]);
    }
    const diamond = box(room, brass, [x, 2.56, -5.31], [.31, .31, .045]);
    diamond.rotation.z = Math.PI/4;
  }
  for (const x of [-1.38, 1.38]) {
    box(room, brass, [x, 2.25, -5.26], [.21, .36, .14]);
    round(room, shade, [x, 2.35, -5.12], [.08, .29, .08]);
    const light = new T.PointLight(0xffa067, 10, 6, 2);
    light.position.set(x, 2.38, -4.93);
    scene.add(light);
  }
  box(room, trim, [0, 4.74, -.65], [.23, .21, 10.4]);
  between(room, brass, [0,4.73,0], [0,3.55,0], .025);
  const ring = new T.Mesh(new T.TorusGeometry(.47, .023, 10, 36), brass);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 3.53;
  room.add(ring);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    round(room, shade, [Math.cos(a)*.47, 3.65, Math.sin(a)*.47], [.035, .2, .035]);
  }

  const table = new T.Group();
  scene.add(table);
  round(table, trim, [0,.79,0], [1.83,.10,1.12]);
  round(table, oak, [0,.85,0], [1.84,.064,1.13]);
  round(table, brass, [0,.886,0], [1.63,.007,.93]);
  round(table, upholstery, [0,.893,0], [1.612,.013,.915]);
  object(table, taper, oak, [0,.48,0], [.19,.59,.19]);
  round(table, trim, [0,.17,0], [.25,.09,.25]);
  box(table, oak, [0,.085,0], [1.28,.12,.19]);
  box(table, oak, [0,.085,0], [.19,.12,.94]);
  const lampBase = round(table, brass, [0,.92,0], [.115,.04,.115]);
  lampBase.castShadow = false;
  round(table, brass, [0,1.105,0], [.023,.33,.023]);
  object(table, taper, shade, [0,1.295,0], [.18,.13,.18]);
  for (const [x,z,angle] of [[-.75,-.19,.26],[.68,.30,-.28],[-.27,.52,.09]]) {
    const note = box(table, materials.paper, [x,.91,z], [.25,.024,.17]);
    note.rotation.y = angle;
    const glass = round(table, materials.glass, [x+.21,.982,z+.065], [.045,.145,.045]);
    glass.castShadow=false;
  }
}

function plate(name, alive) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = alive ? '#28151d' : '#261f21';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = alive ? '#a96559' : '#786464';
  ctx.strokeRect(2, 2, 252, 60);
  ctx.fillStyle = '#fff1e5';
  ctx.font = 'bold 27px system-ui';
  ctx.textAlign = 'center';
  const label = name.length > 18 ? name.slice(0, 17) + '…' : name;
  ctx.fillText(label, 128, 41, 230);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  const sprite = new T.Sprite(new T.SpriteMaterial({ map: texture, depthTest: false }));
  sprite.position.set(0, 1.88, 0);
  sprite.scale.set(.64,.16,1);
  sprite.renderOrder = 2;
  return sprite;
}

function person(group, player, materials) {
  const id = player.avatar ?? 0;
  const muted = !player.alive;
  const jacket = mat(muted ? 0x414044 : colors[id] ?? colors[0], .93);
  const skin = mat(muted ? 0x93847c : skins[id] ?? skins[0], .87);
  const dark = materials.cloth;
  const hair = mat(id % 3 === 0 ? 0x534640 : 0x292426, .94);
  const shirt = mat(id % 3 === 1 ? 0x9c6c6d : 0xb8a99a, .9);
  const shoes = materials.trim;
  const eye = materials.eye;
  const feminine = [1,3,4,6,9,11,12,14].includes(id);
  const fur = materials.fur;
  const { oak, upholstery, brass } = materials;
  group.userData.personalMaterials = [jacket, skin, hair, shirt];
  box(group, oak, [0,.48,-.09],[.57,.09,.56]);
  box(group, upholstery, [0,.532,-.07],[.51,.075,.49]);
  box(group, oak, [0,.93,-.36],[.57,.83,.09]);
  box(group, upholstery, [0,.96,-.306],[.45,.65,.074]);
  for(const x of [-.23,.23]) for(const z of [-.30,.15]) {
    between(group,oak,[x,.47,z],[x*1.13,.035,z-.028],.038);
  }
  object(group,coatShape,jacket,[0,0,-.035],[feminine ? .92 : 1,1,.64]);
  const shirtFront = object(group, taper, shirt, [0,1.012,.093], [.088,.24,.047]);
  shirtFront.rotation.z = Math.PI;
  for (const y of [.77, .83, .89]) oval(group, brass, [0,y,.121], [.014,.014,.008]);
  between(group,skin,[0,1.13,-.018],[0,1.29,-.018],.059);
  for(const side of [-1,1]) {
    const x=.156*side;
    between(group,dark,[x,.565,.02],[x,.53,.37],.103,.108);
    between(group,dark,[x,.52,.36],[x,.12,.43],.084,.082);
    oval(group,shoes,[x,.07,.49],[.091,.055,.155]);
    oval(group,jacket,[side*.207,.996,-.005],[.085,.097,.086]);
    between(group,jacket,[side*.219,.99,.02],[side*.275,.73,.15],.073,.074);
    between(group,jacket,[side*.275,.73,.15],[side*.18,.84,.34],.059,.057);
    between(group,shirt,[side*.19,.826,.31],[side*.177,.839,.349],.047,.042);
    oval(group,skin,[side*.175,.845,.376],[.058,.035,.069]);
    const lapel = oval(group,feminine?fur:jacket,[side*.105,1.069,.066],[.059,.13,.052]);
    lapel.rotation.z=side*.40;
  }
  oval(group,skin,[0,1.365,-.009],[.116,.154,.112]);
  oval(group,skin,[0,1.315,.024],[.091,.087,.085]);
  oval(group,hair,[0,1.431,-.052],[.118,.12,.084]);
  if(feminine) {
    oval(group,hair,[0,1.36,-.077],[.119,.157,.075]);
    oval(group,hair,[-.095,1.30,-.027],[.046,.117,.068]);
    oval(group,hair,[.095,1.30,-.027],[.046,.117,.068]);
  }
  for(const side of [-1,1]){
    oval(group,skin,[side*.112,1.355,-.013],[.026,.039,.022]);
    oval(group,eye,[side*.042,1.382,.091],[.022,.010,.010]);
    oval(group,dark,[side*.042,1.382,.099],[.007,.008,.006]);
    const brow=oval(group,hair,[side*.043,1.406,.093],[.029,.006,.009]);
    brow.rotation.z=side*.10;
  }
  oval(group,skin,[0,1.361,.106],[.021,.034,.031]);
  oval(group,materials.lip,[0,1.323,.102],[.034,.007,.012]);
  if([0,2,8,13].includes(id)) oval(group,hair,[0,1.337,.106],[.040,.012,.012]);
  if([0,2,4,6,7,10,11,13,15].includes(id)){
    round(group,jacket,[0,1.481,-.01],[feminine ? .187 : .161,.024,.147]);
    object(group,taper,jacket,[0,1.529,-.021],[.105,.091,.083]);
    round(group,brass,[0,1.491,-.021],[.108,.011,.088]);
  }
  if(id===0||id===8){
    between(group,oak,[.029,1.321,.108],[.078,1.302,.199],.009);
    oval(group,materials.ember,[.079,1.302,.199],[.010,.010,.010]);
  }
  group.add(plate(player.name,player.alive));
}

export function createScene(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.36;

  const scene = new T.Scene();
  scene.background = new T.Color(0x22141a);
  scene.fog = new T.FogExp2(0x22141a, .042);
  const tex = grain();
  const wood = (c, r=.65)=>mat(c,r,{map:tex});
  const materials = {
    oak:wood(0x79513e),trim:wood(0x432c29),
    floor:[wood(0x6b5244),wood(0x765640),wood(0x5d4439),wood(0x674b3e),wood(0x704c37)],
    wall:mat(0x57333d,.97),brass:mat(0x97654a,.45,{metalness:.35}),
    upholstery:mat(0x4f2635,.92),shade:mat(0xb07c4f,.53,{emissive:0xfb923e,emissiveIntensity:1.25}),
    paper:mat(0xb9a38c,.94),glass:mat(0x72635a,.22,{metalness:.18}),
    cloth:mat(0x292934,.94),eye:mat(0xc9b4a1,.62),lip:mat(0x75423e,.86),fur:mat(0x725448,1),
    ember:mat(0xe98753,.55,{emissive:0xfd5224,emissiveIntensity:.9})
  };
  makeRoom(scene,materials);
  const ambient = new T.HemisphereLight(0xf4cec1,0x473746,1.24);
  scene.add(ambient);
  const key = new T.SpotLight(0xffdec1,57,15,.84,.54,1.9);
  key.position.set(-.45,3.9,1.05);
  key.target.position.set(0,.62,0);
  key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);
  key.shadow.bias=-.0003;
  key.shadow.normalBias=.018;
  scene.add(key,key.target);
  const fill = new T.PointLight(0xa52b45,11,9,2);
  fill.position.set(0,2.6,-3.9);
  scene.add(fill);
  const bounce = new T.PointLight(0xffa77e,5,8,2);
  bounce.position.set(1.6,1.85,2.2);
  scene.add(bounce);

  const camera = new T.PerspectiveCamera(58,1,.045,33);
  camera.position.set(0,1.66,3.16);
  camera.rotation.order='YXZ';

  const players = new T.Group();
  scene.add(players);
  let frame;
  function render() {
    if(frame) return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      renderer.render(scene,camera);
    });
  }
  function resize(width,height) {
    if(!width||!height)return;
    renderer.setSize(width,height,false);
    camera.aspect=width/height;
    camera.fov=camera.aspect<1.2?69:54;
    camera.updateProjectionMatrix();
    render();
  }
  function updateSeats(others) {
    for(const seat of [...players.children]){
      seat.traverse(node=>{
        if(node.isSprite){node.material.map.dispose();node.material.dispose();}
      });
      seat.userData.personalMaterials.forEach(material=>material.dispose());
      players.remove(seat);
    }
    others.forEach((player, index)=>{
      const theta=(index+1)*Math.PI*2/(others.length+1);
      const group=new T.Group();
      const x=Math.sin(theta)*2.15;
      const z=Math.cos(theta)*1.50;
      group.position.set(x,0,z);
      group.rotation.y=Math.atan2(-x,-z);
      person(group,player,materials);
      players.add(group);
    });
    renderer.shadowMap.needsUpdate=true;
    render();
  }
  function look(yaw,pitch) {
    camera.rotation.y=-T.MathUtils.degToRad(yaw);
    camera.rotation.x=T.MathUtils.degToRad(-10+pitch);
    render();
  }
  function phase(value) {
    key.intensity=value==='night'?33:57;
    ambient.intensity=value==='night' ? .72 : 1.24;
    fill.intensity=value==='night'?16:11;
    render();
  }
  look(0,0);
  return { resize,updateSeats,look,phase };
}

