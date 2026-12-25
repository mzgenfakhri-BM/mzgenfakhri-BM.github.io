import * as THREE from "three";

const canvas = document.getElementById("scene");
const root = document.documentElement;
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function fail() { root.classList.add("no-webgl"); canvas.style.display = "none"; }

let renderer;
try {
  const isMobile = window.matchMedia("(max-width: 800px)").matches;
  renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !isMobile, powerPreference: "high-performance" });
} catch (e) { fail(); }

if (renderer) {
  window.__sceneOK = true;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(0, 0, 9);

  /* ---------- Noise blob (custom shader) ---------- */
  const NOISE = /* glsl */`
    vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
    vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
    vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
    vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
    float snoise(vec3 v){
      const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
      vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
      vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
      vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
      i=mod289(i);
      vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
      float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
      vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
      vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
      vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
      vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
      vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
      vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
      vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
      p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
      vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
      return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
    }`;

  const isSmall = () => window.innerWidth < 800;
  const blobGeo = new THREE.IcosahedronGeometry(1.55, isSmall() ? 28 : 56);
  const blobMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uAmp: { value: 0.24 },
      uHover: { value: 0 },
      uAlpha: { value: 1 },
      cA: { value: new THREE.Color("#f6b73c") },
      cB: { value: new THREE.Color("#ff6a5c") },
      cC: { value: new THREE.Color("#c86bfa") },
      cD: { value: new THREE.Color("#2dd4bf") }
    },
    vertexShader: NOISE + /* glsl */`
      uniform float uTime; uniform float uAmp; uniform float uHover;
      varying vec3 vN; varying vec3 vView; varying float vD;
      float disp(vec3 p){
        float n = snoise(p*0.8 + vec3(uTime*0.16));
        n += 0.28*snoise(p*1.7 - vec3(uTime*0.22));
        return n;
      }
      void main(){
        vec3 p = position;
        float d = disp(normalize(p));
        float amp = uAmp + uHover*0.12;
        vec3 np = p + normal * d * amp;
        // approximate new normal with neighbours
        vec3 t = normalize(cross(normal, vec3(0.0,1.0,0.0)+vec3(0.0001)));
        vec3 b = normalize(cross(normal, t));
        float e = 0.02;
        vec3 p1 = p + t*e; vec3 p2 = p + b*e;
        p1 += normalize(p1) * disp(normalize(p1)) * amp;
        p2 += normalize(p2) * disp(normalize(p2)) * amp;
        vec3 nn = normalize(cross(p1-np, p2-np));
        if (dot(nn, normal) < 0.0) nn = -nn;
        vN = normalize(normalMatrix * nn);
        vec4 mv = modelViewMatrix * vec4(np,1.0);
        vView = normalize(-mv.xyz);
        vD = d;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 cA; uniform vec3 cB; uniform vec3 cC; uniform vec3 cD; uniform float uTime; uniform float uAlpha;
      varying vec3 vN; varying vec3 vView; varying float vD;
      void main(){
        float f = pow(1.0 - max(dot(vN, vView), 0.0), 2.2);
        float t = 0.5 + 0.5*sin(vD*1.6 + uTime*0.3 + vN.y*1.2);
        vec3 base = mix(cA, cB, smoothstep(0.1, 0.9, t));
        base = mix(base, cC, smoothstep(0.75, 1.0, t)*0.45);
        vec3 col = base*0.42 + mix(cD, cC, vN.x*0.5+0.5)*f*1.2;
        // soft key light
        vec3 L = normalize(vec3(0.6, 0.8, 0.9));
        float diff = max(dot(vN, L), 0.0);
        float spec = pow(max(dot(reflect(-L, vN), vView), 0.0), 28.0);
        col += base*diff*0.35 + vec3(1.0,0.95,0.85)*spec*0.55;
        col *= 0.95;
        gl_FragColor = vec4(col, uAlpha);
      }`
  });
  const blob = new THREE.Mesh(blobGeo, blobMat);

  /* ---------- Wire shell ---------- */
  const shell = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(2.35, 1)),
    new THREE.LineBasicMaterial({ color: 0xf6b73c, transparent: true, opacity: 0.22 })
  );

  /* ---------- Orbit ring + cubes ---------- */
  const orbit = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(2.75, 0.008, 8, 220),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28 })
  );
  ring.rotation.x = Math.PI / 2;
  orbit.add(ring);
  const cubeColors = [0xf6b73c, 0x2dd4bf, 0xf472b6, 0xffffff, 0xff7a59, 0x8b5cf6];
  const cubes = [];
  for (let i = 0; i < 9; i++) {
    const s = 0.09 + Math.random() * 0.1;
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(s, s, s),
      new THREE.MeshBasicMaterial({ color: cubeColors[i % cubeColors.length], transparent: true, opacity: 0.9 })
    );
    m.userData = { a: (i / 9) * Math.PI * 2, r: 2.75, sp: 0.18 + Math.random() * 0.12, wob: Math.random() * Math.PI * 2 };
    orbit.add(m); cubes.push(m);
  }
  orbit.rotation.set(0.45, 0, -0.32);

  const hero = new THREE.Group();
  hero.add(blob, shell, orbit);
  scene.add(hero);

  /* ---------- Particles ---------- */
  const N = isSmall() ? 700 : 1500;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const palette = [new THREE.Color("#f6b73c"), new THREE.Color("#ffffff"), new THREE.Color("#2dd4bf"), new THREE.Color("#f472b6")];
  for (let i = 0; i < N; i++) {
    const r = 5 + Math.random() * 12;
    const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
    pos[i * 3 + 2] = r * Math.cos(ph) - 4;
    const c = palette[Math.random() < 0.6 ? 1 : (Math.random() * palette.length) | 0];
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  pGeo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const dotTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const g = c.getContext("2d"); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(255,255,255,.55)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const stars = new THREE.Points(pGeo, new THREE.PointsMaterial({
    size: 0.09, map: dotTex, vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending
  }));
  scene.add(stars);

  /* ---------- Layout / interaction ---------- */
  let rtl = root.dir === "rtl";
  window.addEventListener("langchange", (e) => { rtl = e.detail.rtl; });

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener("pointermove", (e) => {
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  let hoverT = 0;
  const heroEl = document.querySelector(".hero-title");
  if (heroEl) {
    heroEl.addEventListener("pointerenter", () => { hoverT = 1; });
    heroEl.addEventListener("pointerleave", () => { hoverT = 0; });
  }

  let W = 0, H = 0;
  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSmall() ? 1.5 : 1.75));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.fov = W < 800 ? 52 : 40;
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize);
  resize();

  const cur = { x: 2.3, y: 0, s: 1 };
  function targetLayout() {
    const p = Math.min(window.scrollY / (H || 1), 1.6);
    const side = rtl ? -1 : 1;
    if (W < 800) {
      // phone: sit at the top, behind the text, then drift away
      return { x: 1.3 * side, y: 2.85 + p * 1.4, s: 0.52, a: Math.max(0.5 - p * 0.2, 0.22) };
    }
    const baseX = W < 1100 ? 2.6 : 3.05;
    // desktop: stay on the side away from the text, drift out and soften as you scroll
    const q = Math.min(p, 1);
    const x = side * baseX * (1 + 0.22 * q);
    return { x, y: -q * 0.4, s: 1 - q * 0.2, a: Math.max(1 - p * 0.9, 0.14) };
  }

  const clock = new THREE.Clock();
  let running = true;
  document.addEventListener("visibilitychange", () => {
    running = !document.hidden;
    if (running) { clock.getDelta(); loop(); }
  });

  function frame(dt, t) {
    pointer.x += (pointer.tx - pointer.x) * Math.min(dt * 3, 1);
    pointer.y += (pointer.ty - pointer.y) * Math.min(dt * 3, 1);

    const L = targetLayout();
    const k = Math.min(dt * 4, 1);
    cur.x += (L.x - cur.x) * k; cur.y += (L.y - cur.y) * k; cur.s += (L.s - cur.s) * k;
    hero.position.set(cur.x, cur.y, 0);
    hero.scale.setScalar(cur.s);
    blobMat.uniforms.uAlpha.value += (L.a - blobMat.uniforms.uAlpha.value) * k;
    shell.material.opacity = 0.22 * blobMat.uniforms.uAlpha.value;
    ring.material.opacity = 0.28 * blobMat.uniforms.uAlpha.value;
    cubes.forEach((c) => { c.material.opacity = 0.9 * blobMat.uniforms.uAlpha.value; });

    blobMat.uniforms.uTime.value = t;
    blobMat.uniforms.uHover.value += (hoverT - blobMat.uniforms.uHover.value) * Math.min(dt * 2.5, 1);

    blob.rotation.y = t * 0.12 + pointer.x * 0.5;
    blob.rotation.x = pointer.y * 0.35;
    shell.rotation.y = -t * 0.08 + pointer.x * 0.25;
    shell.rotation.z = t * 0.05;
    orbit.rotation.y = t * 0.1;
    cubes.forEach((c) => {
      const u = c.userData; u.a += dt * u.sp;
      c.position.set(Math.cos(u.a) * u.r, Math.sin(t * 0.9 + u.wob) * 0.18, Math.sin(u.a) * u.r);
      c.rotation.x += dt * 0.8; c.rotation.y += dt * 1.1;
    });
    orbit.visible = W >= 800;
    stars.rotation.y = t * 0.015 + pointer.x * 0.06;
    stars.rotation.x = pointer.y * 0.04;
    camera.position.x = pointer.x * 0.35;
    camera.position.y = -pointer.y * 0.25;
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }

  function loop() {
    if (!running) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    frame(dt, clock.elapsedTime);
    requestAnimationFrame(loop);
  }

  if (reduced) {
    frame(1, 2.0);
    window.addEventListener("scroll", () => frame(1, 2.0), { passive: true });
    window.addEventListener("resize", () => frame(1, 2.0));
  } else {
    loop();
  }

  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); fail(); });
}
