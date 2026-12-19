// fâni's room: one candle for the wallet, one small candle for every sealed trade.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

const GROUND = 0x16161d, CORE = new THREE.Color('#E0603F');
const FLAME_V = `attribute float seed; varying vec2 vUv; varying float vS; uniform float up;
void main(){ vUv=uv; 
#ifdef USE_INSTANCING
  vec4 c=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.); float sx=length(instanceMatrix[0].xyz), sy=length(instanceMatrix[1].xyz); vS=seed;
#else
  vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); float sx=length(modelMatrix[0].xyz), sy=length(modelMatrix[1].xyz); vS=0.;
#endif
  vec3 u=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
  c.xyz+=vec3(1.,0.,0.)*position.x*sx+u*(position.y+.5)*sy; gl_Position=projectionMatrix*c; }`;
const FLAME_F = `varying vec2 vUv; varying float vS; uniform float t; uniform float power;
float n(float x){return sin(x)*.5+sin(x*2.3+1.7)*.3+sin(x*5.1+.6)*.2;}
void main(){ vec2 p=vec2((vUv.x-.5)*2.,vUv.y); float T=t*2.1+vS*37.;
  p.x+=n(T+p.y*2.2)*.16*p.y*p.y; float top=.80+n(T*1.3)*.035; float y=(p.y-.10)/(top-.10);
  float w=.34*pow(max(sin(3.14159*pow(clamp(y,0.,1.),.62)),0.),.85)*(1.-.18*y);
  float d=abs(p.x)-w; float body=(1.-smoothstep(-.03,.03,d))*step(0.,y)*step(y,1.);
  float inner=1.-smoothstep(.0,.9,length(vec2(p.x/.2,(p.y-.30)/.27)));
  vec3 col=mix(vec3(.80,.27,.15),vec3(.96,.50,.28),smoothstep(0.,1.,1.-abs(p.x)/max(w,.01)));
  col=mix(col,vec3(1.,.86,.66),inner*.9);
  float g=exp(-3.4*length(vec2(p.x*1.15,(p.y-.38)*1.25)))*(1.-smoothstep(.72,1.,max(abs(p.x),abs(p.y*2.-1.))));
  float a=max(body*.96,g*.42); col=mix(vec3(.88,.36,.22),col,body);
  gl_FragColor=vec4(col,a*power); }`;
const SMOKE_F = `varying vec2 vUv; varying float vS; uniform float t; uniform float power;
void main(){ float y=vUv.y; float x=(vUv.x-.5)*2.; float c=sin(y*5.-t*.7)*.22*y+sin(y*11.-t*1.1)*.10*y;
  float w=.03+.16*y; float a=exp(-pow((x-c)/w,2.))*(1.-y)*smoothstep(0.,.05,y)*.34; gl_FragColor=vec4(vec3(.62,.62,.66),a*power);} `;

function waxMaterial(top, glow) {
  const m = new THREE.MeshStandardMaterial({ color: 0xe6dfd2, roughness: .52 });
  m.userData.u = { uTop: { value: top }, uGlow: { value: glow } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, m.userData.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH=position.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH; uniform float uTop; uniform float uGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(.92,.40,.20)*uGlow*exp(-max(uTop-vH,0.)*3.2);');
  };
  return m;
}

export function makeRoom(canvas, trades, opt = {}) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: !!opt.still });
  r.setPixelRatio(Math.min(devicePixelRatio || 1, opt.still ? 2 : 1.75));
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(GROUND); scene.fog = new THREE.FogExp2(GROUND, .075);
  const cam = new THREE.PerspectiveCamera(32, 1, .1, 80);
  const U = { t: { value: 0 } }, mainPower = { value: 1 }, smokePower = { value: 0 };

  const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 64), new THREE.MeshStandardMaterial({ color: 0x3a3a46, roughness: .82 }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const sky = new THREE.HemisphereLight(0x8088a8, 0x16161d, .42); scene.add(sky);
  const rim = new THREE.DirectionalLight(0x9aa6d0, .55); rim.position.set(-5, 6, -6); scene.add(rim);
  const light = new THREE.PointLight(0xff9a62, 16, 16, 1.7); scene.add(light);

  // ---- the wallet candle
  const main = new THREE.Group(); scene.add(main);
  const R = .46, FULL = 3.0; let H = 1, dead = false;
  const flame = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ vertexShader: FLAME_V, fragmentShader: FLAME_F, transparent: true, depthWrite: false, uniforms: { t: U.t, power: mainPower, up: { value: 0 } } }));
  flame.scale.set(.86, 1.12, 1); flame.frustumCulled = false; flame.renderOrder = 5;
  const smoke = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ vertexShader: FLAME_V, fragmentShader: SMOKE_F, transparent: true, depthWrite: false, uniforms: { t: U.t, power: smokePower, up: { value: 0 } } }));
  smoke.scale.set(1.1, 2.6, 1); smoke.frustumCulled = false;
  const ghost = new THREE.Mesh(new THREE.CylinderGeometry(R, R, FULL, 48, 1, true), new THREE.MeshBasicMaterial({ color: 0xece7dd, transparent: true, opacity: .035, side: THREE.DoubleSide, depthWrite: false }));
  ghost.position.y = FULL / 2;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R, .006, 8, 64), new THREE.MeshBasicMaterial({ color: 0xece7dd, transparent: true, opacity: .35 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = FULL;
  scene.add(flame, smoke, ghost, ring);

  function build(frac) {
    main.clear(); H = Math.max(.1, FULL * Math.min(1, Math.max(0, frac)));
    const pts = [[0, H - .10], [.16, H - .10], [.30, H - .07], [.39, H + .01], [.43, H + .03], [R, H - .02], [R + .005, H - .12], [R, H * .5], [R + .01, .12], [R + .10, .035], [R + .24, .012], [R + .30, 0]]
      .map(p => new THREE.Vector2(p[0], Math.max(0, p[1])));
    const g = new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(72), 72), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), q = Math.hypot(x, z);
      const k = q > .3 ? 1 + .03 * Math.sin(a * 3 + 1) + .02 * Math.sin(a * 7 + y * 2) + (y < .06 ? .12 * Math.sin(a * 5 + 2) : 0) : 1;
      p.setXYZ(i, x * k, y > H * .6 && q > .3 ? y + .035 * Math.sin(a * 2 + .5) : y, z * k);
    }
    g.computeVertexNormals();
    const mat = waxMaterial(H, dead ? 0 : .85); mat.side = THREE.DoubleSide; main.add(new THREE.Mesh(g, mat));
    [[.5, .62, .050], [1.25, .30, .038], [2.5, .48, .045], [4.2, .72, .05], [5.4, .38, .04]].forEach(([a, l, w]) => {
      const L = Math.min(l, H * .7); const d = new THREE.Mesh(new THREE.CapsuleGeometry(w, L, 6, 14), mat.clone());
      d.material = waxMaterial(L / 2, dead ? 0 : .6); d.position.set(Math.cos(a) * (R + .012), H - .04 - L / 2, Math.sin(a) * (R + .012)); main.add(d);
      const b = new THREE.Mesh(new THREE.SphereGeometry(w * 1.45, 16, 12), d.material); b.position.set(d.position.x * 1.01, H - .04 - L, d.position.z * 1.01); b.scale.y = 1.3; main.add(b);
    });
    const wick = new THREE.Mesh(new THREE.CylinderGeometry(.018, .022, .24, 8), new THREE.MeshStandardMaterial({ color: 0x15110f, roughness: 1 }));
    wick.position.y = H - .0; wick.rotation.z = -.08; main.add(wick);
    flame.position.set(.01, H - .03, 0); smoke.position.set(.01, H + .1, 0); light.position.set(0, H + .55, 0);
    ghost.visible = ring.visible = !opt.noGhost;
  }

  // ---- one candle per sealed trade, in order, spiralling outward
  const N = trades.length, body = new THREE.InstancedMesh(new THREE.CylinderGeometry(.5, .56, 1, 20), new THREE.MeshStandardMaterial({ roughness: .7 }), Math.max(N, 1));
  const hits = trades.map((t, i) => [t, i]).filter(([t]) => t.s === 'hit' || t.s === 'open');
  const fgeo = new THREE.PlaneGeometry(1, 1); fgeo.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(hits.map((_, i) => .13 + i * .37)), 1));
  const small = new THREE.InstancedMesh(fgeo, new THREE.ShaderMaterial({ vertexShader: FLAME_V, fragmentShader: FLAME_F, transparent: true, depthWrite: false, uniforms: { t: U.t, power: { value: 1 }, up: { value: 0 } } }), Math.max(hits.length, 1));
  small.frustumCulled = false; small.renderOrder = 4;
  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 v; void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 v; void main(){float d=length(v-.5)*2.; gl_FragColor=vec4(vec3(.88,.36,.20)*pow(max(1.-d,0.),2.2)*.42,1.);}' }), Math.max(hits.length, 1));
  pool.renderOrder = 1; body.frustumCulled = pool.frustumCulled = false;
  const wicks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.012, .012, .12, 6), new THREE.MeshStandardMaterial({ color: 0x0d0b0c, roughness: 1 }), Math.max(N, 1)); wicks.frustumCulled = false;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), spot = [];
  trades.forEach((t, i) => {
    const a = i * 2.39996 + 3.0, d = 1.8 + Math.sqrt(i) * .62, h = .16 + Math.sqrt(t.size || .5) * .22 * (t.s === 'hit' ? 1 : .62), w = .30;
    const x = Math.cos(a) * d, z = Math.sin(a) * d; spot.push(new THREE.Vector3(x, h, z));
    body.setMatrixAt(i, M.compose(new THREE.Vector3(x, h / 2, z), Q, new THREE.Vector3(w, h, w)));
    body.setColorAt(i, new THREE.Color(t.s === 'hit' || t.s === 'open' ? 0xf0c9ae : t.s === 'void' ? 0x2c2c38 : 0x86848c));
    wicks.setMatrixAt(i, M.compose(new THREE.Vector3(x, h + .05, z), Q, new THREE.Vector3(1, 1, 1)));
  });
  hits.forEach(([t, i], k) => {
    const s = spot[i], f = .34 + Math.min(.26, Math.max(0, t.pnl || 0) * .1);
    small.setMatrixAt(k, M.compose(new THREE.Vector3(s.x, s.y, s.z), Q, new THREE.Vector3(f * .8, f * 1.15, 1)));
    pool.setMatrixAt(k, M.compose(new THREE.Vector3(s.x, .012, s.z), flat, new THREE.Vector3(2.1, 2.1, 1)));
  });
  body.count = wicks.count = N; small.count = pool.count = hits.length; scene.add(body, wicks, pool, small);
  const mark = new THREE.Mesh(new THREE.TorusGeometry(.27, .012, 8, 48), new THREE.MeshBasicMaterial({ color: 0xece7dd })); mark.rotation.x = Math.PI / 2; mark.visible = false; scene.add(mark);

  // ---- camera: p = 0 beside the candle, p = 1 above the field
  let W = 1, Hh = 1, px = 0, py = 0; const look = new THREE.Vector3(), pos = new THREE.Vector3(), ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
  function size() { W = canvas.clientWidth || 1; Hh = canvas.clientHeight || 1; r.setSize(W, Hh, false); cam.aspect = W / Hh; cam.updateProjectionMatrix(); }
  function frame(t, p) {
    U.t.value = t; const n = Math.sin(t * 7.3) * .5 + Math.sin(t * 12.7 + 1) * .3 + Math.sin(t * 3.1) * .4;
    light.intensity = mainPower.value * (16 + n * 1.3); light.position.x = n * .02;
    const tall = cam.aspect < .9, e = p * p * (3 - 2 * p); scene.fog.density = .075 - e * .058; sky.intensity = .42 + e * 1.5; light.distance = 16 + e * 10; light.intensity *= 1 + e * 1.6;
    if (opt.cam) { scene.fog.density = opt.cam.fog ?? .075; pos.set(...opt.cam.pos); look.set(...opt.cam.look); }
    else {
      const a = -.35 + e * 1.0 + px * .06, d = (tall ? 10.5 : 7.4) + e * (tall ? 13 : 6.6), y = 1.55 + e * (tall ? 13 : 8.6) + py * .12;
      pos.set(Math.sin(a) * d, y, Math.cos(a) * d);
      look.set(0, (tall ? 1.75 : 1.35) * (1 - e), 0);
      const side = tall ? 0 : 1.75 * (1 - e) + 3.1 * e; look.x -= Math.cos(a) * side; look.z += Math.sin(a) * side;   // keeps the candle right of the copy
      if (tall) look.y += e * 1.3;
    }
    cam.position.copy(pos); cam.lookAt(look); r.render(scene, cam);
  }
  build(opt.frac ?? 1); size();
  return { size, frame, build, r,
    pointer(x, y) { px = x; py = y; },
    setDead(v) { dead = v; mainPower.value = v ? 0 : 1; smokePower.value = v ? 1 : 0; },
    setPower(v) { if (!dead) mainPower.value = v; },
    pick(x, y) { cam.updateMatrixWorld(); let best = -1, bd = 36 * 36; spot.forEach((s, i) => { const q = s.clone().setY(s.y * .6).project(cam), dx = (q.x + 1) / 2 * W - x, dy = (1 - q.y) / 2 * Hh - y, dd = dx * dx + dy * dy; if (dd < bd && q.z < 1) { bd = dd; best = i; } });
      mark.visible = best >= 0; if (best >= 0) mark.position.set(spot[best].x, .03, spot[best].z); return best; } };
}
