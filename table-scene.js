import * as T from 'three';
import faceMeshes from './media/face-meshes.json';

const colors = [0x26252d, 0x512631, 0x343944, 0x392832, 0x4a2e36, 0x2e353d, 0x35212e, 0x42403a, 0x342d2b, 0x4a3136, 0x33404a, 0x44242e, 0x594238, 0x242431, 0x443632, 0x37303a];
const skins = [0xbc947e, 0xc08e73, 0x795341, 0xc28e78, 0xd7a991, 0xab7e62, 0x946548, 0xbe927c, 0xc49a86, 0xc18d70, 0xc08d69, 0xb78b77, 0x825743, 0xb99580, 0xc4917c, 0xa78064];
const cube = new T.BoxGeometry(1, 1, 1);
const sphere = new T.SphereGeometry(1, 24, 16);
const cylinder = new T.CylinderGeometry(1, 1, 1, 40);
const taper = new T.CylinderGeometry(.78, 1, 1, 40);
const tableEdge = new T.LatheGeometry([
  [0, .762], [.968, .762], [.989, .773], [.998, .797], [1, .839],
  [.996, .856], [.987, .875], [.974, .886], [0, .886]
].map(([x, y]) => new T.Vector2(x, y)), 100);
const faceGeometries = faceMeshes.map(([packed, indices]) => {
  const positions = [], uv = [], color = [];
  for (let i = 0; i < packed.length; i += 6) {
    positions.push(packed[i] / 10000, packed[i + 1] / 10000, packed[i + 2] / 10000);
    uv.push(packed[i + 3] / 10000, packed[i + 4] / 10000);
    color.push(1, 1, 1, packed[i + 5]);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new T.Float32BufferAttribute(color, 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
});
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
  object(table, tableEdge, materials.satinWalnut, [0,0,0], [1.86,1,1.15]);
  const tabletop = object(table, new T.CircleGeometry(1,100), materials.satinWalnut,
    [0,.89,0], [1.811,1.12,1]);
  tabletop.rotation.x = -Math.PI / 2;
  tabletop.castShadow = false;
  for (const radius of [.924, .942]) {
    const line = new T.Mesh(new T.TorusGeometry(radius,.0028,6,100), brass);
    line.rotation.x = -Math.PI / 2;
    line.scale.set(1.86,1.15,1);
    line.position.y = .891;
    table.add(line);
  }
  object(table, taper, oak, [0,.46,0], [.16,.58,.16]);
  round(table, trim, [0,.7,0], [.29,.065,.29]);
  round(table, oak, [0,.245,0], [.23,.11,.23]);
  round(table, trim, [0,.17,0], [.25,.075,.25]);
  for (const angle of [0,Math.PI/2,Math.PI,Math.PI*1.5]) {
    const foot = new T.Group();
    foot.rotation.y = angle;
    table.add(foot);
    between(foot,oak,[0,.21,.11],[0,.09,.67],.075,.095);
    oval(foot,trim,[0,.067,.67],[.105,.06,.129]);
  }
  const lamp = new T.Group();
  lamp.position.set(.25,0,-.16);
  table.add(lamp);
  round(lamp, brass, [0,.919,0], [.092,.043,.092]);
  round(lamp, brass, [0,1.048,0], [.018,.24,.018]);
  object(lamp, taper, shade, [0,1.165,0], [.137,.113,.137]);
  const lipGeometry = new T.TorusGeometry(.043,.0035,8,26);
  for (const [x,z,angle] of [[-.79,-.21,.26],[.75,.30,-.28],[-.25,.56,.09]]) {
    const card = new T.Group();
    card.position.set(x,.892,z);
    card.rotation.y = angle;
    table.add(card);
    box(card, materials.paper, [0,.012,0], [.218,.024,.154]);
    box(card, materials.paper, [.008,.027,-.007], [.205,.008,.147]).rotation.y=.06;
    for(let i=0;i<4;i++) box(card, trim, [-.02,.0315,-.044+i*.023], [.104-i*.011,.001,.002]);
    const tumbler = new T.Group();
    tumbler.position.set(x+.24,.895,z+.076);
    table.add(tumbler);
    round(tumbler, materials.glassBase, [0,.009,0], [.045,.018,.045]).castShadow=false;
    round(tumbler, materials.dram, [0,.047,0], [.037,.068,.037]).castShadow=false;
    const wall = new T.Mesh(new T.CylinderGeometry(.043,.043,.115,30,1,true), materials.glass);
    wall.position.y=.07;
    tumbler.add(wall);
    const rim = new T.Mesh(lipGeometry,materials.glassBase);
    rim.rotation.x=Math.PI/2;
    rim.position.y=.127;
    tumbler.add(rim);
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

function makeHair(avatar, long) {
  const positions = [], colors = [], indices = [];
  const rows = 16, columns = 40;
  const part = avatar % 2 ? .16 : -.11;
  const hat = [0,2,4,6,7,10,11,13,15].includes(avatar);
  for (let row = 0; row <= rows; row++) for (let col = 0; col <= columns; col++) {
    const azimuth = col / columns * Math.PI * 2;
    const front = (1 + Math.cos(azimuth)) / 2;
    const backLength = long ? 2.83 : hat ? 2.19 : 2.34;
    const edge = backLength - (backLength - .91) * front ** 2.2
      + Math.sin(azimuth * 3 + part) * .10 * front;
    const theta = Math.max(.013, row / rows * edge);
    const ripple = Math.sin(azimuth * 12 - theta * 4 + avatar) * .004
      + Math.sin(azimuth * 5 + theta * 7) * .005;
    const radius = Math.sin(theta);
    const x = Math.sin(azimuth) * radius * (.119 + ripple + (long ? .012 : 0));
    const y = Math.cos(theta) * (.139 + ripple);
    const z = Math.cos(azimuth) * radius * (.119 + ripple);
    positions.push(x, y, z);
    const shade = .77 + .16 * Math.sin(azimuth * 9 - theta * 4 + avatar) + .07 * Math.sin(theta * 10);
    colors.push(shade, shade, shade);
    if (row > 0 && col > 0) {
      const i = row * (columns + 1) + col;
      indices.push(i, i - 1, i - columns - 1, i - 1, i - columns - 2, i - columns - 1);
    }
  }
  const hair = new T.BufferGeometry();
  hair.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  hair.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  hair.setIndex(indices);
  hair.computeVertexNormals();
  return hair;
}

const longHair = new Set([1,3,6,9,12,14]);
const hairstyles = skins.map((_, index) => makeHair(index, longHair.has(index)));

function person(group, player, materials, headAngle) {
  const id = player.avatar ?? 0;
  const muted = !player.alive;
  const jacket = mat(muted ? 0x414044 : colors[id] ?? colors[0], .93);
  const skin = mat(muted ? 0x93847c : skins[id] ?? skins[0], .87);
  skin.color.multiplyScalar(.73);
  const dark = materials.cloth;
  const hair = mat(id === 4 ? 0x705240 : id % 3 === 0 ? 0x43342f : 0x241a19, .79, { vertexColors: true, side: T.DoubleSide });
  const shirt = mat(id % 3 === 1 ? 0x9c6c6d : 0xb8a99a, .9);
  const shoes = materials.trim;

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
  const head = new T.Group();
  head.position.set(0,1.37,-.04);
  head.rotation.y = headAngle;
  const headParts = new T.Group();
  headParts.position.set(0,-1.37,.04);
  head.add(headParts);
  group.add(head);
  oval(headParts,skin,[0,1.372,-.041],[.114,.145,.111]);
  const face = new T.Mesh(faceGeometries[id] || faceGeometries[0], muted ? materials.faceOut : materials.face);
  face.position.set(0,1.367,0);
  face.renderOrder = 1;
  headParts.add(face);
  oval(headParts,skin,[0,1.31,-.035],[.09,.078,.077]);
  object(headParts, hairstyles[id] || hairstyles[0], hair, [0,1.389,-.044], [1,1,1]);
  for(const side of [-1,1]) oval(headParts,skin,[side*.108,1.359,-.032],[.024,.033,.026]);
  if([0,2,4,6,7,10,11,13,15].includes(id)){
    const hat = id === 10 ? materials.panama : jacket;
    const broad = [6,10,11].includes(id);
    const brim = round(headParts,hat,[0,1.478,-.018],[broad ? .183 : .145,.018,.157]);
    brim.rotation.z = id === 7 ? -.10 : .06;
    const crown = id === 2 || id === 4
      ? oval(headParts,hat,[0,1.49,-.025],[.105,.091,.097])
      : object(headParts,taper,hat,[0,1.528,-.022],[.104,.086,.094]);
    crown.rotation.z = brim.rotation.z;
    round(headParts,dark,[0,1.499,-.024],[.106,.016,.094]);
  }
  if(id===0||id===8){
    between(headParts,oak,[.044,1.320,.102],[.099,1.300,.206],.008);
    oval(headParts,materials.ember,[.101,1.299,.208],[.009,.008,.009]);
  }
  if([3,5,10,11].includes(id)){
    between(group,dark,[.36,.067,-.16],[.31,.82,-.35],.025);
    between(group,brass,[.31,.81,-.35],[.303,.93,-.37],.009);
    const handle=new T.Mesh(new T.TorusGeometry(.044,.008,8,18,Math.PI*1.42),oak);
    handle.position.set(.334,.93,-.37);
    handle.rotation.y=.8;
    group.add(handle);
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
  const imageLoader = new T.TextureLoader();
  const walnut = imageLoader.load('/walnut.jpg', () => {
    renderer.shadowMap.needsUpdate = true;
    render();
  });
  walnut.colorSpace = T.SRGBColorSpace;
  walnut.anisotropy = Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const photos = imageLoader.load('/avatars.jpg', render);
  photos.colorSpace = T.SRGBColorSpace;
  function faceMaterial(out) {
    return mat(out ? 0x86736f : 0xffdfcd, .88, {
      map: photos, emissiveMap: photos, emissive: out ? 0x271a18 : 0x5e4440, emissiveIntensity: .52,
      vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide
    });
  }
  const wood = (c, r=.65)=>mat(c,r,{map:tex});
  const materials = {
    oak:wood(0x79513e),trim:wood(0x432c29),face:faceMaterial(false),faceOut:faceMaterial(true),
    satinWalnut:new T.MeshPhysicalMaterial({color:0xf8dfca,map:walnut,roughness:.43,clearcoat:.41,clearcoatRoughness:.40}),
    floor:[wood(0x6b5244),wood(0x765640),wood(0x5d4439),wood(0x674b3e),wood(0x704c37)],
    wall:mat(0x57333d,.97),brass:mat(0x97654a,.45,{metalness:.35}),
    upholstery:mat(0x4f2635,.92),shade:mat(0xb07c4f,.53,{emissive:0xfb923e,emissiveIntensity:1.25}),
    paper:mat(0xb9a38c,.94),glass:mat(0xe4cbbe,.24,{transparent:true,opacity:.27,depthWrite:false,side:T.DoubleSide}),glassBase:mat(0xbda091,.29,{metalness:.20}),dram:mat(0x662d11,.30,{transparent:true,opacity:.85}),
    cloth:mat(0x292934,.94),panama:mat(0xd1bbaa,.94),fur:mat(0x725448,1),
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
      const toViewer = Math.atan2(-x,camera.position.z-z);
      const turn = Math.atan2(Math.sin(toViewer-group.rotation.y),Math.cos(toViewer-group.rotation.y));
      person(group,player,materials,T.MathUtils.clamp(turn*.43,-.57,.57));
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
