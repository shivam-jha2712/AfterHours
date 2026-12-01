import * as T from 'three';
import seated from './media/seated-depth.json';

const cube = new T.BoxGeometry(1, 1, 1);
const sphere = new T.SphereGeometry(1, 24, 16);
const cylinder = new T.CylinderGeometry(1, 1, 1, 40);
const taper = new T.CylinderGeometry(.78, 1, 1, 40);
const tableEdge = new T.LatheGeometry([
  [0, .762], [.968, .762], [.989, .773], [.998, .797], [1, .839],
  [.996, .856], [.987, .875], [.974, .886], [0, .886]
].map(([x, y]) => new T.Vector2(x, y)), 100);
const reliefs = seated.depth.map((depth, avatar) => {
  const mesh = new T.PlaneGeometry(.63, .88, seated.size - 1, seated.size - 1);
  mesh.translate(0, .44, 0);
  const points = mesh.getAttribute('position');
  const uv = mesh.getAttribute('uv');
  const col = avatar % 4, row = Math.floor(avatar / 4);
  for (let i = 0; i < points.count; i++) {
    points.setZ(i, depth[i] / 255 * .145);
    uv.setXY(i, (col + uv.getX(i)) / 4, (3 - row + uv.getY(i)) / 4);
  }
  mesh.computeVertexNormals();
  return mesh;
});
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
  return table;
}

function plate(name, alive, crowded) {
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
  sprite.position.set(0, 1.78, 0);
  sprite.scale.set(crowded ? .35 : .48, crowded ? .088 : .12, 1);
  sprite.renderOrder = 2;
  return sprite;
}

function makeSeat(group, player, materials, angle, crowded) {
  const { oak, trim, upholstery, cloth } = materials;
  const chair = new T.Group();
  chair.rotation.y = angle;
  chair.scale.x = crowded ? .82 : 1;
  group.add(chair);
  box(chair, oak, [0,.49,-.08],[.56,.075,.53]);
  box(chair, upholstery, [0,.534,-.07],[.52,.065,.49]);
  const back = box(chair, oak, [0,.947,-.35],[.57,.80,.085]);
  back.rotation.x = -.12;
  const leather = box(chair, upholstery, [0,.957,-.302],[.47,.68,.08]);
  leather.rotation.x = -.12;
  for (const x of [-.23,.23]) {
    for (const z of [-.30,.16]) between(chair,oak,[x,.48,z],[x*1.09,.027,z-.026],.029);
    between(chair,cloth,[x*.53,.56,.02],[x*.58,.48,.31],.09,.09);
    between(chair,cloth,[x*.58,.48,.31],[x*.58,.12,.43],.077,.073);
    oval(chair,trim,[x*.58,.065,.44],[.082,.048,.13]);
  }

  const character = new T.Mesh(reliefs[player.avatar] || reliefs[0], player.alive ? materials.character : materials.characterOut);
  character.position.set(0,.76,.04);
  character.rotation.y = angle * .24;
  character.scale.x = crowded ? .83 : 1;
  character.castShadow = true;
  character.receiveShadow = true;
  group.add(character, plate(player.name, player.alive, crowded));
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
  const portraitAtlas = imageLoader.load('/seated-avatars.webp', () => {
    renderer.shadowMap.needsUpdate = true;
    render();
  });
  portraitAtlas.colorSpace = T.SRGBColorSpace;
  portraitAtlas.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  function characterMaterial(out) {
    return mat(out ? 0x756166 : 0xffe7d7, .94, {
      map: portraitAtlas, alphaTest: .24, side: T.DoubleSide,
      emissiveMap: portraitAtlas, emissive: out ? 0x352b2e : 0x746358, emissiveIntensity: .58
    });
  }
  const wood = (c, r=.65)=>mat(c,r,{map:tex});
  const materials = {
    oak:wood(0x79513e),trim:wood(0x432c29),character:characterMaterial(false),characterOut:characterMaterial(true),
    satinWalnut:new T.MeshPhysicalMaterial({color:0xf8dfca,map:walnut,roughness:.43,clearcoat:.41,clearcoatRoughness:.40}),
    floor:[wood(0x6b5244),wood(0x765640),wood(0x5d4439),wood(0x674b3e),wood(0x704c37)],
    wall:mat(0x57333d,.97),brass:mat(0x97654a,.45,{metalness:.35}),
    upholstery:mat(0x4f2635,.92),shade:mat(0xb07c4f,.53,{emissive:0xfb923e,emissiveIntensity:1.25}),
    paper:mat(0xb9a38c,.94),glass:mat(0xe4cbbe,.24,{transparent:true,opacity:.27,depthWrite:false,side:T.DoubleSide}),glassBase:mat(0xbda091,.29,{metalness:.20}),dram:mat(0x662d11,.30,{transparent:true,opacity:.85}),
    cloth:mat(0x28242b,.94),

  };
  const table = makeRoom(scene,materials);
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
  camera.position.set(0,1.59,3.17);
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
    camera.fov=camera.aspect<1.2?70:50;
    camera.updateProjectionMatrix();
    render();
  }
  function updateSeats(others) {
    for(const seat of [...players.children]){
      seat.traverse(node=>{
        if(node.isSprite){node.material.map.dispose();node.material.dispose();}
      });

      players.remove(seat);
    }
    // The viewer owns the near seat. Everyone else wraps around the far and side edges.
    const crowded = others.length > 9;
    const halfWidth = crowded ? 2.68 : Math.min(2.26, 1.52 + others.length * .11);
    table.scale.x = crowded ? 1.36 : 1;
    others.forEach((player, index) => {
      const pan = others.length === 1 ? 0 : 2 * index / (others.length - 1) - 1;
      const x = pan * halfWidth;
      const z = -.37 - 1.36 * Math.sqrt(1 - .96 * pan * pan);
      const group = new T.Group();
      group.position.set(x, 0, z);
      makeSeat(group, player, materials, Math.atan2(-x, -z), crowded);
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
