import { createGrid } from './geometry.js';
import { createHud } from './hud.js';
 
const canvas = document.getElementById('glCanvas');
const gl = canvas.getContext('webgl2', { stencil: true });
 
if (!gl) {
  alert('WebGL2 non disponibile su questo browser. Prova con Chrome aggiornato.');
  throw new Error('WebGL2 non supportato');
}
 
const ATTRIB_POSITION = 0;
const ATTRIB_NORMAL = 1;
const ATTRIB_TEXCOORD = 2;
 
async function loadShaderSource(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Impossibile caricare ${url} (${res.status})`);
  return res.text();
}
 
// errore di compilazione o di link degli shader: diventa un'eccezione, cosi' arriva all'alert in fondo al file
function shaderError(msg) {
  throw new Error(msg);
}

function createVAO(mesh) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
 
  const posBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.position, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(ATTRIB_POSITION);
  gl.vertexAttribPointer(ATTRIB_POSITION, 3, gl.FLOAT, false, 0, 0);
 
  const normBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, normBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.normal, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(ATTRIB_NORMAL);
  gl.vertexAttribPointer(ATTRIB_NORMAL, 3, gl.FLOAT, false, 0, 0);

  const texBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, texBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.texcoord, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(ATTRIB_TEXCOORD);
  gl.vertexAttribPointer(ATTRIB_TEXCOORD, 2, gl.FLOAT, false, 0, 0);
 
  const idxBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
 
  gl.bindVertexArray(null);
  return vao;
}
 

function createFloorVAO(mesh) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
 
  const posBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.position, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(ATTRIB_POSITION);
  gl.vertexAttribPointer(ATTRIB_POSITION, 3, gl.FLOAT, false, 0, 0);
 
  const normBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, normBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.normal, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(ATTRIB_NORMAL);
  gl.vertexAttribPointer(ATTRIB_NORMAL, 3, gl.FLOAT, false, 0, 0);

  const texBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, texBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.texcoord, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(ATTRIB_TEXCOORD);
  gl.vertexAttribPointer(ATTRIB_TEXCOORD, 2, gl.FLOAT, false, 0, 0);
 
  const idxBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
 
  gl.bindVertexArray(null);
  return vao;
}
 

// rettangolo a tutto schermo per la passata della nebbia
function createScreenQuad() {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);

  const posBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
    -1, -1,   1, -1,  -1,  1,
    -1,  1,   1, -1,   1,  1,
  ]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(ATTRIB_POSITION);
  gl.vertexAttribPointer(ATTRIB_POSITION, 2, gl.FLOAT, false, 0, 0);

  gl.bindVertexArray(null);
  return vao;
}

// framebuffer della scena: texture colore + depth texture
const sceneTarget = { framebuffer: null, color: null, depth: null, width: 0, height: 0 };

function setNearestClamp() {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

// ricrea le texture solo se il canvas cambia dimensione
function updateSceneTarget() {
  if (sceneTarget.width === canvas.width && sceneTarget.height === canvas.height) return;

  if (!sceneTarget.framebuffer) {
    sceneTarget.framebuffer = gl.createFramebuffer();
    sceneTarget.color = gl.createTexture();
    sceneTarget.depth = gl.createTexture();
  }
  sceneTarget.width = canvas.width;
  sceneTarget.height = canvas.height;

  gl.bindTexture(gl.TEXTURE_2D, sceneTarget.color);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, canvas.width, canvas.height, 0,
                gl.RGBA, gl.UNSIGNED_BYTE, null);
  setNearestClamp();

  // depth + stencil
  gl.bindTexture(gl.TEXTURE_2D, sceneTarget.depth);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH24_STENCIL8, canvas.width, canvas.height, 0,
                gl.DEPTH_STENCIL, gl.UNSIGNED_INT_24_8, null);
  setNearestClamp();
  gl.bindTexture(gl.TEXTURE_2D, null);

  gl.bindFramebuffer(gl.FRAMEBUFFER, sceneTarget.framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sceneTarget.color, 0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.TEXTURE_2D, sceneTarget.depth, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}

function loadTexture(url) {
  return new Promise((resolve, reject) => {
    const texture = gl.createTexture();
    const image = new Image();
 
    image.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.bindTexture(gl.TEXTURE_2D, null);
      resolve(texture);
    };
    image.onerror = () => reject(new Error(`Impossibile caricare la texture ${url}`));
    image.src = url;
  });
}


async function loadObjMesh(url) {
  window.positions = [];
  window.normals = [];
  window.texcoords = [];
  const meshInfo = { sourceMesh: url, noUnitize: true };
  await LoadMesh(gl, meshInfo);
  const texture = meshInfo.materials[1].parameter.get('map_Kd'); // load2mesh.js carica da solo la texture indicata da "map_Kd" nel .mtl

  const material = {
    diffuse:   window.diffuse,    // Kd
    specular:  window.specular,   // Ks
    shininess: window.shininess,  // Ns
  };
  //DEBUG
  //console.log(url, 'materiale', material);

  const vertexCount = positions.length / 3;
  const IndexArray = vertexCount > 65535 ? Uint32Array : Uint16Array;

  const mesh = {
    position: new Float32Array(positions),
    normal: new Float32Array(normals),
    texcoord: new Float32Array(texcoords),
    indices: IndexArray.from({ length: vertexCount }, (_, i) => i),
  };

  const bounds = computeBounds(url, mesh.position);

  return {
    vao: createVAO(mesh),
    count: mesh.indices.length,
    indexType: IndexArray === Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT,
    min: bounds.min,   
    max: bounds.max,
    material,
    texture,         
  };
}

// calcola il bounding box di una mesh
function computeBounds(name, pos) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], pos[i + k]);
      max[k] = Math.max(max[k], pos[i + k]);
    }
  }
  //DEBUG:
  //console.log(`${name}: ${pos.length / 3} vertici`,
  //  'min', min.map(v => v.toFixed(2)), 'max', max.map(v => v.toFixed(2)));
  return { min, max };
}
 
function degToRad(d) { return d * Math.PI / 180; }


let THETA = degToRad(45);
let PHI = degToRad(45);      
let D = 20;                   
 
const MIN_PHI = degToRad(10);
const MAX_PHI = degToRad(80);
const MIN_D = 5;
const MAX_D = 60;
 
const cameraTarget = [0, 0, 0];
const cameraUp = [0, 1, 0];
 
let dragging = false;
let lastX = 0, lastY = 0;
 
canvas.addEventListener('mousedown', (e) => {
  dragging = true;
  lastX = e.clientX;
  lastY = e.clientY;
});
window.addEventListener('mouseup', () => { dragging = false; });
window.addEventListener('mousemove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  lastX = e.clientX;
  lastY = e.clientY;
 
  rotateCamera(dx, dy);
});
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  zoomCamera(e.deltaY * 0.01);
}, { passive: false });

function rotateCamera(dx, dy) {
  THETA -= dx * 0.005;
  PHI -= dy * 0.005;
  PHI = Math.min(MAX_PHI, Math.max(MIN_PHI, PHI));
}

function zoomCamera(delta) {
  D += delta;
  D = Math.min(MAX_D, Math.max(MIN_D, D));
}

// touch sulla camera: un dito ruota, due dita zoomano (struttura di trackball-rotator.js del prof)
let touchStarted = false;
let prevx, prevy;
let prevPinch = 0;

canvas.addEventListener("touchstart", doTouchStart, false);

function pinchDistance(t) {
  return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
}

function doTouchStart(evt) {
  evt.preventDefault();
  const t = evt.targetTouches;
  if (t.length == 1) {
    prevx = t[0].clientX;
    prevy = t[0].clientY;
  } else if (t.length == 2) {
    prevPinch = pinchDistance(t);
  }
  if (!touchStarted) {
    canvas.addEventListener("touchmove", doTouchMove, false);
    canvas.addEventListener("touchend", doTouchEnd, false);
    canvas.addEventListener("touchcancel", doTouchCancel, false);
    touchStarted = true;
  }
}

function doTouchMove(evt) {
  if (!touchStarted) return;
  evt.preventDefault();
  const t = evt.targetTouches;
  if (t.length == 1) {
    const x = t[0].clientX;
    const y = t[0].clientY;
    rotateCamera(x - prevx, y - prevy);
    prevx = x;
    prevy = y;
  } else if (t.length == 2) {
    const d = pinchDistance(t);
    zoomCamera((prevPinch - d) * 0.05);
    prevPinch = d;
  }
}

function doTouchEnd(evt) {
  const t = evt.targetTouches;
  if (t.length == 0) {
    doTouchCancel();
  } else if (t.length == 1) {
    prevx = t[0].clientX;
    prevy = t[0].clientY;
  }
}

function doTouchCancel() {
  if (touchStarted) {
    touchStarted = false;
    canvas.removeEventListener("touchmove", doTouchMove, false);
    canvas.removeEventListener("touchend", doTouchEnd, false);
    canvas.removeEventListener("touchcancel", doTouchCancel, false);
  }
}

function getCameraPosition() {
  return [
    D * Math.sin(PHI) * Math.cos(THETA),
    D * Math.cos(PHI),
    D * Math.sin(PHI) * Math.sin(THETA)
  ];
}

const FOG_COLOR     = [0.0, 0.15, 0.25];   
const LIGHT_COLOR   = [0.85, 0.95, 1.0];   
const AMBIENT_COLOR = [0.4, 0.6, 0.75];

const NEAR = 0.1;
const FAR = 250;
const SHADOW_LIFT = 0.02;  // ombre appena sopra la sabbia (z-fighting)
const SHADOW_ALPHA = 0.4;

const lightControls = {
  elevazione: 54,
  azimut: 111,
  intensita: 0.6,
  ambiente: 0.71,
  densitaNebbia: 0.048,
  ombre: true,
  nebbia: true,
};

dat.GUI.TEXT_CLOSED = 'Nascondi pannello';
dat.GUI.TEXT_OPEN   = 'Mostra pannello';

// dispositivo touch: pannello più stretto e chiuso all'avvio, pulsanti di guida visibili
const isTouchDevice = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
if (isTouchDevice) document.body.classList.add('touch');

const gui = new dat.GUI({ width: Math.min(320, window.innerWidth - 20) });
if (isTouchDevice) gui.close();
const lightFolder = gui.addFolder('Luce del sole');
lightFolder.add(lightControls, 'elevazione', 5, 90).name('Altezza sull\'orizzonte (°)');
lightFolder.add(lightControls, 'azimut', 0, 360).name('Direzione (°)');
lightFolder.add(lightControls, 'intensita', 0, 2).name('Intensità');
lightFolder.open();

const waterFolder = gui.addFolder('Acqua');
waterFolder.add(lightControls, 'ambiente', 0, 1).name('Luce diffusa');
waterFolder.add(lightControls, 'densitaNebbia', 0, 0.06).name('Torbidità');
waterFolder.open();

const advancedFolder = gui.addFolder('Rendering avanzato');
advancedFolder.add(lightControls, 'ombre').name('Ombre');
advancedFolder.add(lightControls, 'nebbia').name('Nebbia');
advancedFolder.open();

// pannello di controllo 2D: canvas sovrapposto alla scena, si mostra e nasconde dal menu'
const hudCanvas = document.getElementById('hudCanvas');
const drawHud = createHud(hudCanvas, isTouchDevice);


function getLightDirection() {
  const e = degToRad(lightControls.elevazione);
  const a = degToRad(lightControls.azimut);
  return [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)];
}

function scaleColor(color, k) {
  return color.map(c => c * k);
}

// ombre su piani: L = luce (w = 0 se direzionale), n = normale del piano, Q = punto del piano
function shadowMatrix(L, n, Q) {
  const d = -(n[0] * Q[0] + n[1] * Q[1] + n[2] * Q[2]);
  const dot = n[0] * L[0] + n[1] * L[1] + n[2] * L[2] + d * L[3];
  const plane = [n[0], n[1], n[2], d];

  const m = new Float32Array(16);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      // column-major come m4
      m[col * 4 + row] = (row === col ? dot : 0) - L[row] * plane[col];
    }
  }
  return m;
}

let px, py, pz, facing;  // posizione e orientamento
let mozzoElica, sterzo;  // stato interno
let vx, vy, vz;          // velocita' attuale

let velSterzo, velRitornoSterzo, accMax, accVert,
    raggioElica, grip,
    attritoX, attritoY, attritoZ; // attriti
let key;

const BOUND = 20;        
const FLOOR_Y = -2;      
const CEILING_Y = 10;    
let pyMin, pyMax;
let subBottom = 0;
function SubInit() {
  px = py = pz = facing = 0; // posizione e orientamento
  mozzoElica = sterzo = 0;   // stato
  vx = vy = vz = 0;          // velocita' attuale
  key = [false, false, false, false, false, false];

  velSterzo = 3.4;          
  velRitornoSterzo = 0.93;  

  accMax = 0.0011;         
  accVert = 0.0005;         
  attritoZ = 0.995;  
  attritoX = 0.8;    
  attritoY = 0.995;  

  // Nota: vel max = accMax*attritoZ / (1-attritoZ)  (0.22 unita'/passo = 13 unita'/s)

  raggioElica = 0.5; 

  grip = 0.1; 
}


function SubSetLimits(meshes) {
  const minY = Math.min(...meshes.map(m => m.min[1]));
  const maxY = Math.max(...meshes.map(m => m.max[1]));
  subBottom = minY;
  pyMin = FLOOR_Y - minY;
  pyMax = CEILING_Y - maxY;
  py = Math.max(py, pyMin);   
}

function SubDoStep() {

  let vxm, vym, vzm; // velocita' in spazio sottomarino

  const cosf = Math.cos(facing * Math.PI / 180.0);
  const sinf = Math.sin(facing * Math.PI / 180.0);
  vxm = +cosf * vx - sinf * vz;
  vym = vy;
  vzm = +sinf * vx + cosf * vz;

  // gestione dello sterzo
  if (key[1]) sterzo += velSterzo;
  if (key[3]) sterzo -= velSterzo;
  sterzo *= velRitornoSterzo; // ritorno a timone fermo

  if (key[0]) vzm -= accMax;  // accelerazione in avanti
  if (key[2]) vzm += accMax;  // accelerazione indietro
  if (key[4]) vym += accVert; // salita
  if (key[5]) vym -= accVert; // discesa

  vxm *= attritoX;
  vym *= attritoY;
  vzm *= attritoZ;

  facing = facing - (vzm * grip) * sterzo;

  const da = (180.0 * vzm) / (Math.PI * raggioElica); // delta angolo
  mozzoElica += da;

  vx = +cosf * vxm + sinf * vzm;
  vy = vym;
  vz = -sinf * vxm + cosf * vzm;

  px += vx;
  py += vy;
  pz += vz;

  SubCollideRocks();

  if (px >  BOUND) { px =  BOUND; vx = 0; }
  if (px < -BOUND) { px = -BOUND; vx = 0; }
  if (pz >  BOUND) { pz =  BOUND; vz = 0; }
  if (pz < -BOUND) { pz = -BOUND; vz = 0; }
  if (py < pyMin)  { py = pyMin;  vy = 0; } // non attraversa la sabbia
  if (py > pyMax)  { py = pyMax;  vy = 0; } // non esce verso l'alto
}

const ROCKS = [
  { x:  13.0, z:  -9.0, scale: [3.6, 2.4, 2.8], rot:  35, tilt:   8 },
  { x:  16.5, z:  -5.5, scale: [1.2, 1.0, 1.4], rot: 200, tilt:  -5 },
  { x:  10.2, z: -12.5, scale: [0.9, 0.7, 1.0], rot:  80, tilt:  12 },
  { x: -14.0, z:   3.0, scale: [2.2, 1.6, 2.6], rot: 120, tilt:  -6 },
  { x:   6.0, z:  16.0, scale: [2.6, 1.3, 2.0], rot: 250, tilt:   4 },
  { x:  -7.0, z:  15.0, scale: [1.4, 1.1, 1.2], rot: 300, tilt:  10 },
];
const ROCK_LIFT = 0.05;

const PLAQUE = { x: 5, z: 3, rot: 50, tilt: -12, height: 2.6 };

// collisione: rocce come cilindri verticali, sub come 3 cerchi lungo lo scafo
const SUB_CIRCLES_Z = [-2.0, 0.8, 3.6];
const SUB_RADIUS = 1.0;
let obstacles = [];

function SubCollideRocks() {
  const sinf = Math.sin(degToRad(facing));
  const cosf = Math.cos(degToRad(facing));
  for (const rock of obstacles) {
    if (py + subBottom > rock.top) continue;

    for (const lz of SUB_CIRCLES_Z) {
      const cx = px + lz * sinf;
      const cz = pz + lz * cosf;
      const dx = cx - rock.x;
      const dz = cz - rock.z;
      const dist = Math.hypot(dx, dz);
      const minDist = SUB_RADIUS + rock.radius;
      if (dist >= minDist || dist === 0) continue;

      const nx = dx / dist, nz = dz / dist;
      const push = minDist - dist;
      px += nx * push;
      pz += nz * push;

      const vn = vx * nx + vz * nz;
      if (vn < 0) { vx -= vn * nx; vz -= vn * nz; }
    }
  }
}



function doKeyDown(e) {
  if (e.keyCode == 87) key[0] = true; // W
  if (e.keyCode == 65) key[1] = true; // A
  if (e.keyCode == 83) key[2] = true; // S
  if (e.keyCode == 68) key[3] = true; // D
  if (e.keyCode == 38) { key[4] = true; e.preventDefault(); } // freccia su
  if (e.keyCode == 40) { key[5] = true; e.preventDefault(); } // freccia giu'
}

function doKeyUp(e) {
  if (e.keyCode == 87) key[0] = false; // W
  if (e.keyCode == 65) key[1] = false; // A
  if (e.keyCode == 83) key[2] = false; // S
  if (e.keyCode == 68) key[3] = false; // D
  if (e.keyCode == 38) key[4] = false; // freccia su
  if (e.keyCode == 40) key[5] = false; // freccia giu'
}
window.addEventListener('keydown', doKeyDown, true);
window.addEventListener('keyup', doKeyUp, true);

// pulsanti touch: ognuno accende e spegne lo stesso key[i] del tasto corrispondente
for (const btn of document.querySelectorAll('#touchControls [data-key]')) {
  const i = Number(btn.dataset.key);

  function doButtonDown(evt) {
    evt.preventDefault();
    if (key) key[i] = true;
    btn.classList.add('pressed');
  }
  function doButtonUp(evt) {
    evt.preventDefault();
    if (key) key[i] = false;
    btn.classList.remove('pressed');
  }

  btn.addEventListener("touchstart", doButtonDown, false);
  btn.addEventListener("touchend", doButtonUp, false);
  btn.addEventListener("touchcancel", doButtonUp, false);
}

 
function resizeCanvasToDisplaySize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.round(canvas.clientWidth * dpr);
  const height = Math.round(canvas.clientHeight * dpr);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
    return true;
  }
  return false;
}
 
function getUniforms(program, names) {
  const locs = {};
  for (const name of names) locs[name] = gl.getUniformLocation(program, name);
  return locs;
}

async function main() {
  const [vertSource, fragSource, floorVertSource, floorFragSource,
         shadowVertSource, shadowFragSource, fogVertSource, fogFragSource, sandTexture] = await Promise.all([
    loadShaderSource('shaders/basic.vert.glsl'),
    loadShaderSource('shaders/basic.frag.glsl'),
    loadShaderSource('shaders/seafloor.vert.glsl'),
    loadShaderSource('shaders/seafloor.frag.glsl'),
    loadShaderSource('shaders/shadow.vert.glsl'),
    loadShaderSource('shaders/shadow.frag.glsl'),
    loadShaderSource('shaders/fog.vert.glsl'),
    loadShaderSource('shaders/fog.frag.glsl'),
    loadTexture('textures/color.jpg')
  ]);

  const program = webglUtils.createProgramFromSources(gl, [vertSource, fragSource], null, null, shaderError);
  const floorProgram = webglUtils.createProgramFromSources(gl, [floorVertSource, floorFragSource], null, null, shaderError);
  const shadowProgram = webglUtils.createProgramFromSources(gl, [shadowVertSource, shadowFragSource], null, null, shaderError);
  const fogProgram = webglUtils.createProgramFromSources(gl, [fogVertSource, fogFragSource], null, null, shaderError);

  const sub = await loadObjMesh('models/sottomarino.obj');
  const prop = await loadObjMesh('models/elica.obj');
  const rock = await loadObjMesh('models/roccia.obj');

  // rocce ferme: matrici e ostacoli calcolati una volta sola
  const rockRadius = Math.max(-rock.min[0], rock.max[0], -rock.min[2], rock.max[2]);
  const rockModelMatrices = [];
  obstacles = [];
  for (const r of ROCKS) {
    const [sx, sy, sz] = r.scale;
    const y = FLOOR_Y + ROCK_LIFT * sy;
    let m = m4.translate(m4.identity(), r.x, y, r.z);
    m = m4.yRotate(m, degToRad(r.rot));
    m = m4.xRotate(m, degToRad(r.tilt));
    m = m4.scale(m, sx, sy, sz);
    rockModelMatrices.push(m);

    obstacles.push({
      x: r.x,
      z: r.z,
      radius: rockRadius * Math.max(sx, sz) * 0.9,
      top: y + rock.max[1] * sy,
    });
  }

    // targa per la foto
  const plaque = await loadObjMesh('models/targa.obj');
  const plaqueScale = PLAQUE.height / (plaque.max[1] - plaque.min[1]);
  let plaqueModelMatrix = m4.translate(m4.identity(), PLAQUE.x, FLOOR_Y - 0.1, PLAQUE.z);
  plaqueModelMatrix = m4.yRotate(plaqueModelMatrix, degToRad(PLAQUE.rot));
  plaqueModelMatrix = m4.xRotate(plaqueModelMatrix, degToRad(PLAQUE.tilt));
  plaqueModelMatrix = m4.scale(plaqueModelMatrix, plaqueScale, plaqueScale, plaqueScale);
  plaqueModelMatrix = m4.translate(plaqueModelMatrix, 0, -plaque.min[1], 0);
  const plaqueRadius = 0.45 * (plaque.max[0] - plaque.min[0]) * plaqueScale;
  obstacles.push({ x: PLAQUE.x, z: PLAQUE.z, radius: plaqueRadius, top: FLOOR_Y + PLAQUE.height });

  const floor = createGrid(300, 50, 60);
  const floorVAO = createFloorVAO(floor);
  const floorIndexCount = floor.indices.length;
  const floorModelMatrix = m4.translate(m4.identity(), 0, FLOOR_Y, 0);
  const floorNormalMatrix = m4.transpose(m4.inverse(floorModelMatrix)); 

  const subU = getUniforms(program, [
    'uProjectionMatrix', 'uViewMatrix', 'uModelMatrix', 'uNormalMatrix',
    'uViewWorldPosition', 'uLightDirection', 'uLightColor', 'uAmbientColor',
    'uDiffuseColor', 'uSpecularColor', 'uShininess', 'uTexture',
  ]);
  const floorU = getUniforms(floorProgram, [
    'uProjectionMatrix', 'uViewMatrix', 'uModelMatrix', 'uNormalMatrix',
    'uSandTexture', 'uLightDirection', 'uLightColor', 'uAmbientColor',
  ]);
  const shadowU = getUniforms(shadowProgram, [
    'uProjectionMatrix', 'uViewMatrix', 'uModelMatrix', 'uShadowMatrix', 'uShadowAlpha',
  ]);
  const fogU = getUniforms(fogProgram, [
    'uColorTexture', 'uDepthTexture', 'uFogColor', 'uFogDensity', 'uNear', 'uFar',
  ]);

  const screenVAO = createScreenQuad();

  gl.clearColor(...FOG_COLOR, 1.0);
  gl.enable(gl.DEPTH_TEST);

  SubInit();
  SubSetLimits([sub, prop]);

  function drawMesh(mesh, modelMatrix) {
    gl.uniformMatrix4fv(subU.uModelMatrix, false, modelMatrix);
    gl.uniformMatrix4fv(subU.uNormalMatrix, false, m4.transpose(m4.inverse(modelMatrix)));
    gl.uniform3fv(subU.uDiffuseColor, mesh.material.diffuse);
    gl.uniform3fv(subU.uSpecularColor, mesh.material.specular);
    gl.uniform1f(subU.uShininess, mesh.material.shininess);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, mesh.texture);
    gl.uniform1i(subU.uTexture, 0);
    gl.bindVertexArray(mesh.vao);
    gl.drawElements(gl.TRIANGLES, mesh.count, mesh.indexType, 0);
  }

  function drawShadow(mesh, modelMatrix) {
    gl.uniformMatrix4fv(shadowU.uModelMatrix, false, modelMatrix);
    gl.bindVertexArray(mesh.vao);
    gl.drawElements(gl.TRIANGLES, mesh.count, mesh.indexType, 0);
  }

  let lastTime = 0;
  let accumulator = 0;
  const deltaTimeFisica = 1/60;

  function render(timeMs) {
    const currentTime = timeMs * 0.001;
    let frameTime = lastTime ? currentTime - lastTime : 0;
    lastTime = currentTime;
    frameTime = Math.min(frameTime, 0.25); 

    accumulator += frameTime;

    while (accumulator >= deltaTimeFisica) {
      SubDoStep();
      accumulator -= deltaTimeFisica;
    }

    
    drawHud({
      speed: Math.hypot(vx, vy, vz) / deltaTimeFisica,
      maxSpeed: accMax * attritoZ / (1 - attritoZ) / deltaTimeFisica,
      height: py - pyMin,
      maxHeight: pyMax - pyMin,
    });
    

    if (resizeCanvasToDisplaySize()) {
      gl.viewport(0, 0, canvas.width, canvas.height);
    }

    // con la nebbia attiva la scena va prima nel framebuffer
    const fogOn = lightControls.nebbia;
    if (fogOn) {
      updateSceneTarget();
      gl.bindFramebuffer(gl.FRAMEBUFFER, sceneTarget.framebuffer);
    }

    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);

    const aspect = canvas.width / canvas.height;
    const projectionMatrix = m4.perspective(degToRad(45), aspect, NEAR, FAR);

    const cameraPosition = getCameraPosition();
    const cameraMatrix = m4.lookAt(cameraPosition, cameraTarget, cameraUp);
    const viewMatrix = m4.inverse(cameraMatrix);

    const lightDirection = getLightDirection();
    const lightColor   = scaleColor(LIGHT_COLOR, lightControls.intensita);
    const ambientColor = scaleColor(AMBIENT_COLOR, lightControls.ambiente);

    gl.useProgram(program);
    gl.uniformMatrix4fv(subU.uProjectionMatrix, false, projectionMatrix);
    gl.uniformMatrix4fv(subU.uViewMatrix, false, viewMatrix);
    gl.uniform3fv(subU.uViewWorldPosition, cameraPosition);
    gl.uniform3fv(subU.uLightDirection, lightDirection);
    gl.uniform3fv(subU.uLightColor, lightColor);
    gl.uniform3fv(subU.uAmbientColor, ambientColor);

    let modelMatrix = m4.identity();
    modelMatrix = m4.translate(modelMatrix, px, py, pz);
    modelMatrix = m4.yRotate(modelMatrix, degToRad(facing));
    drawMesh(sub, modelMatrix);

    const propModelMatrix = m4.zRotate(modelMatrix, degToRad(mozzoElica));
    drawMesh(prop, propModelMatrix);

    for (const m of rockModelMatrices) drawMesh(rock, m);
    drawMesh(plaque, plaqueModelMatrix);
    gl.bindVertexArray(null);

    gl.useProgram(floorProgram);
    gl.uniformMatrix4fv(floorU.uProjectionMatrix, false, projectionMatrix);
    gl.uniformMatrix4fv(floorU.uViewMatrix, false, viewMatrix);
    gl.uniformMatrix4fv(floorU.uModelMatrix, false, floorModelMatrix);
    gl.uniformMatrix4fv(floorU.uNormalMatrix, false, floorNormalMatrix);
    gl.uniform3fv(floorU.uLightDirection, lightDirection);
    gl.uniform3fv(floorU.uLightColor, lightColor);
    gl.uniform3fv(floorU.uAmbientColor, ambientColor);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sandTexture);
    gl.uniform1i(floorU.uSandTexture, 0);

    gl.bindVertexArray(floorVAO);
    gl.drawElements(gl.TRIANGLES, floorIndexCount, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(null);

    // ombre su piani
    if (lightControls.ombre) {
      const light = [...lightDirection, 0];
      const planePoint = [0, FLOOR_Y + SHADOW_LIFT, 0];
      const S = shadowMatrix(light, [0, 1, 0], planePoint);

      gl.useProgram(shadowProgram);
      gl.uniformMatrix4fv(shadowU.uProjectionMatrix, false, projectionMatrix);
      gl.uniformMatrix4fv(shadowU.uViewMatrix, false, viewMatrix);
      gl.uniformMatrix4fv(shadowU.uShadowMatrix, false, S);
      gl.uniform1f(shadowU.uShadowAlpha, SHADOW_ALPHA);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      // stencil: ogni pixel scurito una volta sola
      gl.enable(gl.STENCIL_TEST);
      gl.stencilFunc(gl.EQUAL, 0, 0xFF);
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
      gl.depthMask(false);

      drawShadow(sub, modelMatrix);
      drawShadow(prop, propModelMatrix);
      for (const m of rockModelMatrices) drawShadow(rock, m);
      drawShadow(plaque, plaqueModelMatrix);
      gl.bindVertexArray(null);

      gl.depthMask(true);
      gl.disable(gl.STENCIL_TEST);
      gl.disable(gl.BLEND);
    }

    // seconda passata sul canvas per la nebbia
    if (fogOn) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.disable(gl.DEPTH_TEST);

      gl.useProgram(fogProgram);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sceneTarget.color);
      gl.uniform1i(fogU.uColorTexture, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, sceneTarget.depth);
      gl.uniform1i(fogU.uDepthTexture, 1);
      gl.uniform3fv(fogU.uFogColor, FOG_COLOR);
      gl.uniform1f(fogU.uFogDensity, lightControls.densitaNebbia);
      gl.uniform1f(fogU.uNear, NEAR);
      gl.uniform1f(fogU.uFar, FAR);

      gl.bindVertexArray(screenVAO);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.bindVertexArray(null);

      // libero le texture prima del frame successivo
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.enable(gl.DEPTH_TEST);
    }

    requestAnimationFrame(render);
  }

  requestAnimationFrame(render);
}
 
main().catch(err => {
  console.error(err);
  alert(`Errore di inizializzazione: ${err.message}`);
});