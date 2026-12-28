// Lembah Peri 3D • Danau Awan, v8
// Buka index.html untuk melihat perubahan. Lihat BACA-DULU.txt untuk panduan fungsi.
(() => {
  "use strict";
  const A = window.THREE;
  const $ = (id) => document.getElementById(id), v = $("view"), { sin, cos, hypot, abs, min, max, round, floor, ceil, atan2, exp, sqrt, PI: pi } = Math, T = pi * 2, V = A.Vector3, C = A.Color, clamp = (x, l, h) => max(l, min(h, x)), mix = (a, b, t) => a + (b - a) * t;
  let seed = 18;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647, shade = (f, t) => new C(f).multiplyScalar(1 + t);
  const roofs = ["#b75034", "#287479", "#465981", "#913453", "#ae6b2c", "#46603d", "#79527a", "#443b50", "#819052", "#a49e5d", "#b99485", "#ab673c", "#987567", "#988997", "#545656", "#cbc494"], stone = "#e0c28f", cream = "#ffe6b1", sand = "#c2a378", wood = "#78412e", gold = "#ffc253", trim = "#ffedc5", green = "#5e8637";
  let W, H, clock = 9.37, auto = true, dirty = true, shadow = true, quality = 1, tool = 0, ink = 0, angle = 0, groupIndex = 0, active = new Map(), state = [], patches = [], past = [], future = [], drag = null, selected = null, keys = {}, hover = null, saved = true, stamp = null, forest = [], phase = 0;
  window.addEventListener("error", () => {
    if (!$("boot").hidden) $("boot").textContent = "Tampilan 3D gagal dimuat. Buka dengan Chrome atau Edge dan aktifkan akselerasi grafis.";
  });
  const R = new A.WebGLRenderer({ canvas: v, alpha: true, antialias: true, powerPreference: "high-performance" }), scene = new A.Scene(), cam = new A.PerspectiveCamera(36, 1, 0.24, 650), sun = new A.DirectionalLight(), sky = new A.HemisphereLight(), ray = new A.Raycaster(), focus = new V(0, 2, 0), aim = new V(0, 2, 0);
  R.shadowMap.enabled = true;
  R.shadowMap.autoUpdate = false;
  R.shadowMap.type = A.PCFSoftShadowMap;
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.034;
  sun.shadow.bias = -26e-5;
  scene.add(sky, sun, sun.target);
  scene.background = new C();
  scene.fog = new A.FogExp2(16773063, 6e-3);
  let yaw = 0.6, tilt = 0.56, dist = 42, az = yaw, pitch = tilt, zoom = dist;
  // Keep the CPU and GPU budgets independent of the size of the saved city.
  let pressure = 0, frameWindow = 0, frameSamples = 0, goodWindows = 0, lastAdapt = 0, visualQueue = [], lastClock = -1, lastShadowTime = 0;

  function screenRatio() {
    let maxPix = quality === 2 ? 48e5 : quality === 0 ? 82e4 : [205e4, 148e4, 102e4, 74e4][pressure];
    let maxScale = quality === 2 ? 2 : quality === 0 ? 0.78 : [1.18, 0.96, 0.81, 0.69][pressure];
    return max(0.38, min(devicePixelRatio, maxScale, sqrt(maxPix / max(W * H, 1))));
  }

  function loadLevel() {
    return quality === 0 ? 3 : quality === 2 ? 0 : pressure;
  }

  function applyBudget() {
    let lightMode = loadLevel() >= 2;
    document.body.classList.toggle("lite", lightMode);
    if (abs(R.getPixelRatio() - screenRatio()) > 8e-3) R.setPixelRatio(screenRatio());
    shadow = true;
  }

  function monitorFrames(dt, t) {
    if (quality !== 1 || dt <= 0 || document.hidden) return;
    dt = min(0.18, dt);
    frameWindow += dt;
    frameSamples++;
    if (frameWindow < 1.25 || frameSamples < 9) return;
    let mean = frameWindow / frameSamples;
    frameWindow = 0;
    frameSamples = 0;
    goodWindows = mean < 0.02 ? goodWindows + 1 : 0;
    let newLevel = pressure;
    if (mean > 0.031 && pressure < 3) newLevel += mean > 0.062 ? 2 : 1;
    else if (goodWindows >= 5 && pressure > 0 && t - lastAdapt > 9500) newLevel--;
    if (newLevel !== pressure) {
      pressure = clamp(newLevel, 0, 3);
      lastAdapt = t;
      goodWindows = 0;
      applyBudget();
    }
  }

  function updateBudgetedModels() {
    let first = performance.now();
    while (visualQueue.length && performance.now() - first < 3.5) {
      let o = visualQueue.pop();
      if (active.has(o) && o !== drag?.o) refresh(o);
    }
  }

  function refreshQuality() {
    let lastSize = sun.shadow.mapSize.x, sz = min(R.capabilities.maxTextureSize, quality === 2 ? 3072 : quality === 1 ? 1536 : 768);
    if (lastSize !== sz) {
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.mapSize.set(sz, sz);
    }
    pressure = 0;
    frameSamples = 0;
    frameWindow = 0;
    goodWindows = 0;
    sun.castShadow = quality !== 0;
    resize();
    applyBudget();
    hidePlan();
    planKey = "";
    for (let ch of chunks) {
      dispose(ch.flow);
      ch.flow = null;
      if (ch.decor) {
        dispose(ch.decor);
        ch.decor = null;
        ch.ready = false;
      }
    }
    visualQueue = state.filter((o) => o.k === 4 || o.k === 24 || o.k === 48);
  }

  function quickGraphics() {
    quality = quality === 0 ? 1 : 0;
    refreshQuality();
    save();
    notify(quality === 0 ? "Grafis ringan aktif · G untuk kembali" : "Grafis seimbang otomatis");
  }

  function resize() {
    W = innerWidth;
    H = innerHeight;
    R.setPixelRatio(screenRatio());
    R.setSize(W, H, false);
    cam.aspect = W / H;
    cam.setViewOffset(W, H, 0, H > 530 ? min(20, H * 0.028) : 20, W, H);
    cam.updateProjectionMatrix();
    shadow = dirty = true;
  }
  onresize = resize;
  resize();

  function camera(dt) {
    const k = 1 - exp(-dt * 11), speed = dt * max(7, zoom * 0.52) * (keys.shift ? 2.35 : 1), key2 = (s) => keys[s] ? 1 : 0;
    if (!drag) {
      az += (key2("e") - key2("q")) * 1.55 * dt;
      pan((key2("d") - key2("a")) * speed, (key2("s") - key2("w")) * speed);
    }
    yaw = mix(yaw, az, k);
    tilt = mix(tilt, pitch, k);
    dist = mix(dist, zoom, k);
    aim.y = height(aim.x, aim.z) + min(4, 1 + zoom * 0.042);
    if (state[0]?.lake8) aim.y += min(1.41, zoom * 0.028);
    if (state[0]?.city7) aim.y += min(2.6, zoom * 0.048);
    if (state[0]?.cloud6) aim.y += min(2.54, zoom * 0.045);
    let target7 = selected || view7;
    if (view7 && (selected || !active.has(view7) || hypot(aim.x - view7.x, aim.z - view7.z) > 0.25)) view7 = null;
    if ((crafted(target7) || design7(target7?.k)) && !drag && active.has(target7) && hypot(aim.x - target7.x, aim.z - target7.z) < zoom * 0.25) {
      let g = active.get(target7);
      let m = g.userData.shell.geometry;
      if (!m.boundingBox) m.computeBoundingBox();
      aim.y = max(aim.y, g.position.y + min(m.boundingBox.max.y * g.scale.y * 0.52, zoom * 0.29));
    }
    focus.lerp(aim, k);
    let d = dist * min(1.72, max(1, 0.91 / cam.aspect));
    cam.position.set(sin(yaw) * cos(tilt), sin(tilt), cos(yaw) * cos(tilt)).multiplyScalar(d).add(focus);
    cam.position.y = max(height(cam.position.x, cam.position.z) + 1.4, cam.position.y);
    cam.lookAt(focus);
    cam.updateMatrixWorld();
    let value = round(focus.x) + "  ·  " + round(focus.z);
    if ($("coord").textContent !== value) $("coord").textContent = value;
  }

  function pan(x, z) {
    aim.x = clamp(aim.x + x * cos(yaw) + z * sin(yaw), -183, 183);
    aim.z = clamp(aim.z + z * cos(yaw) - x * sin(yaw), -183, 183);
  }
  // Hand-built repeating materials. Four gray-scale swatches share one sampler.
  // Periodic gradient detail stored in a single GPU texture. R is cloud noise,
  // G is fine ground grain, BA encodes an XY tangent normal.
  const field8 = new Float32Array(65536);
  {
    let h = 4811;
    for (let i = 0; i < field8.length; i++) {
      h = h * 16807 % 2147483647;
      field8[i] = h / 1073741824 - 1;
    }
  }

  function noise8(x, z, mask = 255) {
    let u = floor(x), v2 = floor(z), a = x - u, b = z - v2;
    a *= a * (3 - 2 * a);
    b *= b * (3 - 2 * b);
    let i = u & mask, j = u + 1 & mask, k = (v2 & mask) * 256, l = (v2 + 1 & mask) * 256;
    return mix(mix(field8[k + i], field8[k + j], a), mix(field8[l + i], field8[l + j], a), b);
  }

  function grain8() {
    let n = 256, p = new Uint8Array(n * n * 4), b = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      let k = i + j * n, x = i / n, y = j / n;
      let f = noise8(x * 8, y * 8, 7) * 0.57 + noise8(x * 16 + 4, y * 16, 15) * 0.272 + noise8(x * 32, y * 32, 31) * 0.148 + noise8(x * 64, y * 64, 63) * 0.071 + noise8(x * 128, y * 128, 127) * 0.032;
      let g = 0.52 * noise8(x * 32, y * 32, 31) + 0.38 * noise8(x * 64 + 26, y * 64, 63) + 0.29 * noise8(x * 128, y * 128, 127) + 0.32 * field8[k];
      b[k] = 0.61 * g + 0.48 * f;
      p[4 * k] = clamp(128 + 137 * f, 0, 255);
      p[4 * k + 1] = clamp(128 + 111 * g, 0, 255);
    }
    for (let i = 0; i < n * n; i++) {
      let u = i & 255, j = i - u, x = b[j + (u - 1 & 255)] - b[j + (u + 1 & 255)], y = b[i - 256 & 65535] - b[i + 256 & 65535];
      let f = 127 / sqrt(1 + x * x + y * y);
      p[4 * i + 2] = 128 + f * x;
      p[4 * i + 3] = 128 + f * y;
    }
    let tex = new A.DataTexture(p, n, n);
    tex.minFilter = A.LinearMipMapLinearFilter;
    tex.magFilter = A.LinearFilter;
    tex.wrapS = tex.wrapT = A.RepeatWrapping;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    return tex;
  }
  // Keep the diffuse swatches in R, build slope using wrapped central differences
  // into GB. Re-run after the two integrated stone and roof swatches finish loading.

  function relief8(d, w, h, k) {
    let strength = 255 / k;
    for (let j = 0; j < h; j++) {
      let y = j * w * 4, a = (j & 1023) === 0 ? y + 1023 * w * 4 : y - w * 4, b = (j & 1023) === 1023 ? y - 1023 * w * 4 : y + w * 4;
      for (let x = 0; x < w; x++) {
        let i = y + x * 4, g = d[(x & 1023) === 0 ? i + 4092 : i - 4] - d[(x & 1023) === 1023 ? i - 4092 : i + 4], r = d[a + 4 * x] - d[b + 4 * x];
        let f = 127 / sqrt(strength * strength + g * g + r * r);
        d[i + 1] = 128 + g * f;
        d[i + 2] = 128 + r * f;
      }
    }
  }
  const granular8 = grain8();

  function cloth() {
    let cv = document.createElement("canvas");
    cv.width = cv.height = 2048;
    let c = cv.getContext("2d", { willReadFrequently: true });
    c.fillStyle = "#ddd";
    c.scale(2, 2);
    c.fillRect(0, 0, 1024, 1024);
    for (let k = 0; k < 4; k++) {
      let rect = function(x, y, w, h, val) {
        c.fillStyle = "rgb(" + [val, val, val] + ")";
        c.fillRect(x, y, w, h);
      };
      c.save();
      c.translate(512 * (k % 2), 512 * floor(k / 2));
      c.beginPath();
      c.rect(0, 0, 512, 512);
      c.clip();
      if (k < 2) {
        rect(0, 0, 512, 512, k ? 142 : 162);
        for (let j = 0; j < 8; j++) for (let i = -1; i < 9; i++) {
          let w = k ? 64 : 128, x = i * w + j % 2 * w / 2, y = j * 64, a = 202 + floor(rand() * 39);
          rect(x + 1, y + 1, w - 3, 61, a);
          rect(x + 3, y + 2, w - 7, 3, 249);
          rect(x + 2, y + 56, w - 4, 6, k ? 164 : 198);
          if (k) {
            rect(x + 2, y + 4, 6, 51, a - 23);
            rect(x + w - 9, y + 2, 5, 54, a + 10);
            rect(x + 2, y + 49, w - 5, 6, a - 17);
          }
        }
      } else if (k == 2) {
        for (let i = 0; i < 14; i++) rect(0, i * 512 / 14, 512, 2, 137);
        for (let i = 0; i < 1450; i++) rect(rand() * 512, rand() * 512, rand() * 86, rand() * 2, 169 + floor(rand() * 85));
      } else {
        for (let i = 0; i < 2300; i++) {
          c.fillStyle = i % 2 ? "#ffffec29" : "#76633520";
          c.beginPath();
          c.ellipse(rand() * 512, rand() * 512, 3 + rand() * 14, 1 + rand() * 5, -0.66, 0, T);
          c.fill();
        }
      }
      c.restore();
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    let p = c.getImageData(0, 0, 2048, 2048);
    for (let j = 0; j < p.data.length; j += 4) {
      let n = (rand() - 0.5) * 18;
      for (let u = 0; u < 3; u++) p.data[j + u] += n;
    }
    relief8(p.data, 2048, 2048, 0.93);
    c.putImageData(p, 0, 0);
    let tex = new A.CanvasTexture(cv);
    tex.flipY = false;
    tex.anisotropy = min(8, R.capabilities.getMaxAnisotropy());
    // Offline atlas. Diffuse maps from Poly Haven, Castle Brick 07 and Ceramic Roof 01 (CC0).
    // Baking subtle relief into the swatches preserves the painted palette without extra samplers.
    function relief(src, slot, mean) {
      let im = new Image();
      im.onload = () => {
        let off = slot * 1024;
        c.drawImage(im, off, 0, 1024, 1024);
        let data = c.getImageData(off, 0, 1024, 1024), dst = data.data, orig = dst.slice();
        for (let y = 0; y < 1024; y++) for (let x = 0; x < 1024; x++) {
          let i = (x + y * 1024) * 4;
          let up = orig[(x + (y + 1023) % 1024 * 1024) * 4], down = orig[(x + (y + 1) % 1024 * 1024) * 4];
          let val = clamp(216 + (orig[i] - mean) * (slot ? 0.89 : 0.94) + 0.31 * (up - down), 108, 255);
          dst[i] = dst[i + 1] = dst[i + 2] = val;
        }
        relief8(dst, 1024, 1024, slot ? 1.82 : 1.69);
        c.putImageData(data, off, 0);
        tex.needsUpdate = true;
      };
      im.src = "data:image/webp;base64," + src;
    }
    relief(V8_STONE, 0, 92);
    relief(V8_ROOF, 1, 139);
    return tex;
  }

  function leaves6() {
    let c = document.createElement("canvas");
    c.width = c.height = 512;
    let ctx = c.getContext("2d"), s = 723;
    let rng = () => (s = s * 16807 % 2147483647) / 2147483647;
    ctx.fillStyle = "#818181";
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 7900; i++) {
      let x = rng() * 512, y = rng() * 512, a = -1.2 + rng() * 2.4;
      let size = (1.9 + rng() * 3.5) * (i < 700 ? 3.98 : i < 2300 ? 2.06 : 1), l = round(25 + rng() * 207);
      ctx.fillStyle = "rgba(" + l + "," + l + "," + l + ",.57)";
      for (let u of [x, x > 256 ? x - 512 : x + 512]) for (let v2 of [y, y > 256 ? y - 512 : y + 512]) {
        if (u < -24 || v2 < -24 || u > 536 || v2 > 536) continue;
        ctx.beginPath();
        ctx.ellipse(u, v2, size, size * 0.51, a, 0, T);
        ctx.fill();
      }
    }
    let tex = new A.CanvasTexture(c);
    tex.wrapS = tex.wrapT = A.RepeatWrapping;
    tex.anisotropy = 2;
    return tex;
  }
  const foliage6 = leaves6();
  let ageLevel8 = 0.88, gradeLevel8 = 0.77, cloudLevel8 = 0.6, reflect8 = true;
  let common8 = {
    grainMap8: { value: granular8 },
    age8: { value: 1 },
    grade8: { value: 1 },
    skyT8: { value: 0 },
    cloud8: { value: 0.6 },
    fogColor8: { value: new C() },
    horizon8: { value: new C() },
    density8: { value: 3e-3 },
    day8: { value: 1 },
    dusk8: { value: 0 },
    solar8: { value: new V() },
    quality8: { value: 1 },
    flow8: { value: new A.Vector2() }
  };
  const env8 = `
 uniform sampler2D grainMap8;
 uniform float grade8,skyT8,density8,day8,dusk8,cloud8,age8,quality8;
 uniform vec3 fogColor8,horizon8,solar8;
 uniform vec2 flow8;
 vec3 film8(vec3 c){
  c=max(c,vec3(0.));
  float l=dot(c,vec3(.2126,.7152,.0722));
  vec3 tint=mix(vec3(.89,1.,1.105),vec3(1.07,1.,.913),smoothstep(.028,.55,l));
  vec3 g=max(vec3(0.),mix(vec3(l),c,1.047)*tint*1.072-.009*day8);
  vec3 b=max(vec3(0.),g-.71);
  g=min(g,vec3(.71))+b/(1.+b*2.38);
  return mix(c,g,grade8);
 }
 vec3 air8(vec3 c,vec3 world){
  vec3 view=world-cameraPosition;
  float z=length(view);
  float low=exp(-max(0.,world.y)*.072);
  float shaft=pow(max(.0,dot(normalize(view),solar8)),7.)*day8;
  float d=z*density8;
  float amount=1.-exp(-d*d*(.73+low*.77)-max(0.,d-.13)*(.176+.286*low));
  vec3 haze=mix(fogColor8,horizon8,low*.57+shaft*.35);
  return mix(c,haze+vec3(.24,.126,.048)*shaft,min(.978,amount));
 }
`;

  function effect8(s, world) {
    Object.assign(s.uniforms, common8);
    s.vertexShader = "varying float above8;\n" + s.vertexShader.replace("#include <project_vertex>", "above8=position.y;\n#include <project_vertex>");
    s.fragmentShader = env8 + "\nvarying float above8;\n" + s.fragmentShader.replace("void main() {", `
 mat3 surfaceBasis8(vec3 p,vec3 n,vec2 uv8){
  vec3 x=dFdx(p),y=dFdy(p),a=cross(y,n),b=cross(n,x);
  vec2 s=dFdx(uv8),t=dFdy(uv8);
  vec3 u=a*s.x+b*t.x,v=a*s.y+b*t.y;
  float k=inversesqrt(max(1.e-16,max(dot(u,u),dot(v,v))));
  return mat3(u*k,v*k,n);
 }
 void main() {
 vec3 mapN8=vec3(0.,0.,1.);
 vec2 mapUV8=vec2(0.);
 float power8=0.;`).replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
 if(quality8>.1&&power8>.01){
  mat3 tangent8=surfaceBasis8(-vViewPosition,normal,mapUV8);
  normal=normalize(tangent8*vec3(mapN8.xy*power8,max(.35,mapN8.z)));
 }`).replace("#include <opaque_fragment>", `
 vec3 world8=${world};
 if(quality8>.1&&cloud8>.015){
 vec2 cloudUV8=world8.xz*.0021+flow8;
 float shade8=smoothstep(.46,.72,texture2D(grainMap8,cloudUV8).r+.36*(cloud8-.59));
 outgoingLight*=1.-day8*.177*shade8;
 }
 outgoingLight=film8(air8(outgoingLight,world8));
 #include <opaque_fragment>`).replace("#include <fog_fragment>", "");
  }

  function light8(day, warm, b, a) {
    let u = common8;
    u.age8.value = ageLevel8;
    u.grade8.value = gradeLevel8;
    u.cloud8.value = cloudLevel8;
    u.day8.value = day;
    u.dusk8.value = warm;
    u.solar8.value.set(-65 * cos(a), max(15, b * 72), 33).normalize();
    u.quality8.value = loadLevel() >= 3 ? 0 : loadLevel() >= 1 ? 1 : 2;
    u.density8.value = haze * clamp(0.171 / dist, 316e-5, 75e-4);
    u.fogColor8.value.set("#accada").lerp(new C("#f3b693"), warm * 0.77).lerp(new C("#273968"), 1 - day);
    u.horizon8.value.set("#ffedc8").lerp(new C("#ffb574"), warm).lerp(new C("#526295"), 1 - day);
  }
  const atlas = cloth(), night = { value: 0 }, mat = new A.MeshLambertMaterial({ vertexColors: true, flatShading: false });
  mat.side = A.DoubleSide;
  mat.shadowSide = A.FrontSide;
  mat.onBeforeCompile = (s) => {
    effect8(s, "wp");
    Object.assign(s.uniforms, { foliage6: { value: foliage6 }, tiles: { value: atlas }, night, tick: breeze, amount: gust, white: frost });
    s.vertexShader = "attribute float pat; varying vec3 tile; varying vec3 wp; uniform float tick,amount;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
 tile=vec3(uv,pat);wp=(modelMatrix*vec4(position,1.)).xyz;
 if(pat>4.5&&pat<6.5){
 float wave=sin(tick*1.53+wp.z*.67+wp.x*.46)+.58*sin(tick*2.09+wp.y*1.82+wp.x*1.29);
 float fine=sin(tick*4.67+dot(wp,vec3(2.3,1.7,3.6)));
 float k=(pat<5.5?.156:.104*uv.y)*amount;
 transformed.x+=k*(wave+.19*fine);transformed.z+=k*.6*cos(tick+wp.x);transformed.y+=k*.28*fine;}
 `);
    s.fragmentShader = "uniform sampler2D foliage6;uniform sampler2D tiles;uniform float night,tick,white;varying vec3 tile,wp;\n" + s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
 if(tile.z>8.5){
 float streak=sin(22.*wp.y+tick*5.7+wp.z*.4+sin(6.*wp.x+wp.z*8.));
 float sunpoint=pow(max(0.,streak),7.);
 diffuseColor.rgb*=.83+.15*streak;
 totalEmissiveRadiance=vec3(.62,.9,.91)*(.036+.26*sunpoint)*(.98-.81*night);
 }else if(tile.z>7.5){
 float grit=texture2D(tiles,.505+fract(wp.xz*.085)*.49).r;
 float shade=texture2D(tiles,.505+fract(wp.xz*.39)*.49).r;
 float edge=tile.x+(grit-.84)*.5+(shade-.84)*.39;
 if(edge>1.)discard;
 diffuseColor.rgb=mix(vec3(.66,.43,.216),vec3(.31,.22,.089),smoothstep(.54,1.,edge))*(.53+.61*grit+.65*(shade-.84));
 }else if(tile.z>6.5){if(tile.x>1.)discard;float u=sin(2.*wp.x+tick+sin(wp.z*1.2+tick*.2));float b=sin(17.*wp.z+u*2.+tick*.9+1.28*sin(wp.x*3.1+wp.z*.61-tick*.75));float water=texture2D(tiles,vec2(.52)+.46*fract(vec2(wp.x*.09+tick*.02,wp.z*.31+u*.03+tick*.03))).r;
 diffuseColor.rgb=mix(mix(vec3(.018,.196,.227),vec3(.123,.344,.276),smoothstep(.39,.99,tile.x))+.005*b+.014*u+.137*(water-.85),vec3(.56,.76,.84),white);
 diffuseColor.rgb+=vec3(.08,.10,.036)*smoothstep(.45,1.,tile.x)+vec3(.09,.085,.052)*smoothstep(.9,.99,tile.x);
 float ripples=sin(wp.x*2.9+wp.z*5.+sin(wp.x*4.+tick*.7)+sin(wp.z*3.+tick*.76));
 float caustic=pow(max(.0,.56*ripples+.44*sin(wp.x*6.5-wp.z*3.+1.42*u+tick*.5)),8.);
 diffuseColor.rgb+=vec3(.16,.22,.13)*caustic;
 diffuseColor.rgb+=vec3(.12,.18,.15)*smoothstep(.83,1.,sin(tile.x*37.-tick*1.67+u))*smoothstep(.67,.97,tile.x);
 totalEmissiveRadiance=vec3(.55,.87,.87)*(smoothstep(1.91,2.,u+b)*.43+.25*smoothstep(.96,1.,tile.x)*smoothstep(-.2,.6,u));}
 else if(tile.z>4.5){float grain=texture2D(tiles,.505+.488*fract(wp.xy*.82+wp.zy*.55)).r;
 diffuseColor.rgb*=(.744+.31*tile.y)*(.37+.72*grain);totalEmissiveRadiance=diffuseColor.rgb*(.25-.21*night);
 if(tile.z<5.5){
 vec2 u=wp.xy*.29+wp.zz*vec2(.184,.065);
 float g=texture2D(foliage6,u).r,h=texture2D(foliage6,u*.53).r;
 float cloudlet=texture2D(grainMap8,wp.xz*.27+wp.zy*.091).g;
 float flecks=.29+.69*g+.36*h+.38*cloudlet;
 diffuseColor.rgb*=flecks;
 totalEmissiveRadiance*=flecks*.74;
 }}
  else if(tile.z>4.1){
  vec2 uv=tile.xy;
  float trim=1.-smoothstep(.375,.5,max(abs(uv.x-.5),abs(uv.y-.5)));
  vec3 eye=normalize(cameraPosition-wp);
  float glint=uv.x*.88+uv.y*.64+eye.x*.28+eye.z*.2;
  float shine=.28*exp(-pow(abs(glint-.54)*12.,2.))+.08*exp(-pow(abs(glint-.77)*36.,2.));
  vec3 tint=mix(vec3(.045,.087,.085),vec3(.39,.62,.74),smoothstep(.13,1.,uv.y));
  float ridge=.48+.072*sin(uv.x*12.+2.8*eye.x)+.025*cos(uv.x*26.-wp.x)+eye.y*.31;
  float stripe=.044*sin(wp.y*14.+wp.x*3.2+wp.z*4.2)-.29*(1.-smoothstep(ridge-.04,ridge+.012,uv.y));
  vec3 day=tint*(.58+.25*trim+stripe)+vec3(shine);
  vec3 lit=mix(vec3(1.87,.64,.095),vec3(2.08,1.31,.45),uv.y)*(.62+.37*trim+.09*sin(uv.x*31.));
  if(tile.z>4.3){
   vec2 grid=vec2(uv.x*3.+uv.y*4.,uv.x*3.-uv.y*4.);
   vec2 halfcell=abs(fract(grid)-.5);
   float lead=smoothstep(.406,.482,max(halfcell.x,halfcell.y));
   float cell=mod(floor(grid.x)+2.*floor(grid.y)+12.,4.);
   vec3 hue=cell<.5?vec3(.24,.68,1.):cell<1.5?vec3(1.,.42,.23):cell<2.5?vec3(.27,.87,.72):vec3(1.,.84,.42);
   day=mix(hue*.53,vec3(.058,.032,.031),lead);
   lit=mix(hue*vec3(1.41,1.063,.91),vec3(.045,.024,.02),lead);
  }
  diffuseColor.rgb=day*.46*(1.-night);
  totalEmissiveRadiance=mix(day*.45,lit,night);
 }
 else if(tile.z>3.5){diffuseColor.rgb*=1.-night;totalEmissiveRadiance=mix(vec3(1.45,.602,.108),vec3(2.1,1.12,.29),smoothstep(.0,1.,tile.y*3.2))*night;}
 else if(tile.z>-.5){float idx=floor(tile.z+.5);vec2 a=vec2(mod(idx,2.),floor(idx*.5));
 vec2 tiled8=(a+.006+.988*fract(tile.xy))*.5;
 vec3 surface8=textureGrad(tiles,tiled8,dFdx(tile.xy)*.494,dFdy(tile.xy)*.494).rgb;
 float value=surface8.r;
 vec2 nxy8=surface8.gb*2.-1.;
 mapN8=vec3(nxy8,sqrt(max(.02,1.-dot(nxy8,nxy8))));
 mapUV8=tile.xy;
 power8=idx==2.?.59:idx==3.?.22:.89;
 diffuseColor.rgb*=clamp(1.+(value-.865)*1.62,.34,1.23);
 float fleck=texture2D(tiles,.505+fract(wp.xy*.19+wp.zy*.13)*.489).r;
 diffuseColor.rgb*=.19+.94*fleck;
 vec2 spill8=vec2(wp.x*.177+wp.z*.152,wp.y*.052+.011*wp.z);
 vec2 patina8=texture2D(grainMap8,spill8).rg;
 vec2 pits8=texture2D(grainMap8,wp.xy*.23+wp.zy*vec2(.25,.023)).rg;
 float pores8=smoothstep(.19,.69,1.-value+.23*(.58-pits8.g));
 float watermarks8=smoothstep(.46,.87,patina8.r+.29*(pits8.r-.5)+pores8*.2);
 float soil8=1.-smoothstep(.09,1.61,above8+.72*(pits8.r-.5));
 float damp8=clamp(watermarks8*.34+soil8*.54+pores8*.27,0.,.82)*age8;
 vec3 tint8=idx==2.?vec3(.62,.606,.516):vec3(.426,.51,.326);
 diffuseColor.rgb*=mix(vec3(1.),tint8,damp8);
 float lichen8=smoothstep(.605,.84,.61*patina8.r+.54*pits8.g+pores8*.16+.1*soil8);
 if(idx<2.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.116,.181,.042),age8*lichen8*.46*(1.-white));

 if(idx==1.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.9,.97),white*value);}
 `);
  };
  const geo = { bud: new A.OctahedronGeometry(0.5, 0), box: new A.BoxGeometry(), ball: new A.IcosahedronGeometry(0.5, 0), leaf: new A.DodecahedronGeometry(0.5, 0), tube: new A.CylinderGeometry(0.5, 0.5, 1, 32), cone: new A.CylinderGeometry(5e-3, 0.5, 1, 32), hip: new A.CylinderGeometry(1e-3, 0.7071, 1, 4, 1, false, pi / 4), gable: new A.CylinderGeometry(0.5, 0.5, 1, 3), lit: new A.BoxGeometry() };
  // Curved silhouette in local panel coordinates. The window detail mesh keeps
  // a single picking ID, including its sill, frame, lead and the flower box.
  const lathe = (points, n = 56) => new A.LatheGeometry(points.map(([x, y]) => new A.Vector2(x, y)), n);
  geo.poolRim = lathe([[1.94, 0.49], [2.03, 0.41], [2.14, 0.41], [2.21, 0.46], [2.22, 0.52], [2.18, 0.57], [2.14, 0.585], [1.97, 0.585], [1.93, 0.55], [1.94, 0.49]], 72);
  geo.urn = lathe([[0.64, 0.4], [0.64, 0.5], [0.6, 0.57], [0.46, 0.6], [0.44, 0.68], [0.32, 0.71], [0.33, 0.8], [0.23, 0.95], [0.29, 1.14], [0.34, 1.21], [0.35, 1.26], [0.6, 1.29], [0.78, 1.36], [0.91, 1.5], [1.02, 1.53], [1.04, 1.6], [1, 1.66], [0.93, 1.66], [0.91, 1.59], [0.1, 1.51]]);
  geo.fleur = lathe([[0.32, 1.57], [0.31, 1.7], [0.24, 1.78], [0.13, 1.84], [0.17, 1.97], [0.25, 2.06], [0.24, 2.16], [0.12, 2.26], [0, 2.47]], 24);
  geo.jet = new A.TubeGeometry(new A.QuadraticBezierCurve3(new V(0.92, 1.626, 0), new V(1.39, 1.87, 0), new V(1.52, 0.436, 0)), 16, 0.031, 6, false);
  geo.splash = new A.TorusGeometry(0.126, 0.012, 5, 20);
  geo.pad = new A.CylinderGeometry(0.5, 0.494, 1, 25, 1, false, 0.18, T - 0.36);

  function springWell() {
    tube("#a7896a", 0, 0.061, 0, 4.45, 0.204, 0);
    tube("#bda383", 0, 0.274, 0, 4.24, 0.306, 0);
    part("poolRim", stone, 0, 0, 0, 1, 1, 1, 0, 0, 0, 3);
    for (let i = 0; i < 32; i++) {
      let a = i * T / 32;
      box(i % 3 ? "#e8cca1" : "#f6dfb7", 2.071 * sin(a), 0.581, 2.071 * cos(a), 0.397, 0.083, 0.246, a, 3);
    }
    tube("#36ada8", 0, 0.453, 0, 3.915, 0.052, 9);
    part("urn", stone, 0, 0, 0, 1, 1, 1, 0, 0, 0, 3);
    tube("#72d4d0", 0, 1.583, 0, 1.887, 0.055, 9);
    part("fleur", gold, 0, 0, 0, 1);
    for (let i = 0; i < 10; i++) {
      let a = i * T / 10;
      part("jet", "#9ae5eb", 0, 0, 0, 1, 1, 1, -a, 0, 0, 9);
      let x = 1.52 * cos(a), z = 1.52 * sin(a);
      part("splash", "#bcfbef", x, 0.491, z, 1, 1, 1, a, pi * 0.5, 0, 9);
      for (let j = 0; j < 3; j++) orb("#b3e4d8", x + 0.08 * sin(j * 2), 0.5 + 0.033 * cos(a * 7 + j), z + 0.08 * cos(j * 2), 0.058, 0.092, 0.058);
    }
  }

  function archShape(rise = 0.34) {
    let shape = new A.Shape();
    shape.moveTo(-0.5, -0.5);
    shape.lineTo(0.5, -0.5);
    shape.lineTo(0.5, 0.5 - rise);
    for (let i = 1; i <= 16; i++) shape.lineTo(cos(pi * i / 16) * 0.5, 0.5 - rise + rise * sin(pi * i / 16));
    shape.closePath();
    let g = new A.ShapeGeometry(shape), v2 = g.attributes.position;
    for (let i = 0; i < v2.count; i++) g.attributes.uv.setXY(i, v2.getX(i) + 0.5, v2.getY(i) + 0.5);
    return g;
  }
  geo.trunk = new A.CylinderGeometry(0.295, 0.59, 1, 9);
  geo.canopy = new A.SphereGeometry(0.5, 11, 8);
  geo.firs = new A.ConeGeometry(0.5, 1, 18, 2, true);
  geo.knob = new A.SphereGeometry(0.5, 10, 8);
  for (let k of ["canopy", "firs"]) {
    let p = geo[k].attributes.position;
    for (let j = 0; j < p.count; j++) {
      let x = p.getX(j), y = p.getY(j), z = p.getZ(j);
      if (k === "firs") {
        let u = atan2(x, z), d = cos(9 * u) > 0.5 ? 1 : 0.78, l = y < -0.45 ? 1 : 0.82;
        p.setXYZ(j, x * l * d, y + (y < 0.4 ? (1 - d) * 0.77 + sin(3 * u) * 0.054 : 0), z * l * d);
      } else {
        let b = 1 + 0.132 * sin(16 * x + 10 * z) * cos(19 * y + 5 * x) + 0.098 * sin(z * 20 + x * 19 - y * 13);
        p.setXYZ(j, x * b, y * b, z * b);
      }
    }
  }
  geo.ridge = new A.CylinderGeometry(0.5, 0.5, 1, 10);
  geo.arch = archShape();
  geo.oak = archShape(0.249);
  geo.glass = new A.PlaneGeometry(1, 1);
  geo.vault = archShape();
  let casement = "grid";

  function pickCasement(k) {
    casement = k;
    for (let b of document.querySelectorAll("[data-casement]")) b.setAttribute("aria-pressed", String(k === b.dataset.casement));
  }
  for (let b of document.querySelectorAll("[data-casement]")) b.onclick = () => pickCasement(b.dataset.casement);
  pickCasement(casement);
  let wallPoints = null, buf, cur, faces, defaults, tag = -1, wind, paths;

  function reset() {
    wallPoints = null;
    buf = { p: [], c: [], uv: [], pat: [], idx: [], ids: [] };
    faces = [];
    defaults = [];
    tag = -1;
    wind = null;
  }
  const dummy = new A.Object3D(), vec = new V();

  function part(type, f, x, y, z, w, h = w, d = w, a = 0, b = 0, l = 0, tex = -1) {
    if (cur?.paint && [wall, stone, cream].includes(f)) f = cur.paint;
    if (cur?.timber && f == wood) f = cur.timber;
    let g = quality < 2 && type === "ball" && tex === 6 ? geo.bud : geo[type], p = g.attributes.position, uv = g.attributes.uv, n = g.attributes.normal, col = new C(f), base = buf.p.length / 3;
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(b, a, l, "YXZ");
    dummy.updateMatrix();
    for (let i = 0; i < p.count; i++) {
      vec.fromBufferAttribute(p, i).applyMatrix4(dummy.matrix);
      buf.p.push(vec.x, vec.y, vec.z);
      let m = 0.89 + 0.11 * (p.getY(i) + 0.5);
      buf.c.push(col.r * m, col.g * m, col.b * m);
      let su = abs(n.getX(i)) > 0.9 ? d : w, sv = abs(n.getY(i)) > 0.9 ? d : h;
      if (type == "tube" || type == "cone") su = w * pi;
      let u = uv.getX(i) * su, vv = uv.getY(i) * sv;
      if (tex == 1 && type == "box") [u, vv] = [vv, l > 0 ? u : -u];
      if (tex === 0 && type === "box" && abs(n.getY(i)) < 0.5) {
        let side = abs(n.getX(i)) > 0.5;
        u += side ? x * sin(a) + z * cos(a) : x * cos(a) - z * sin(a);
        vv += y - h * 0.5;
      }
      if (tex == 2 && h > w) [u, vv] = [vv, u];
      if (type === "glass" || type === "vault") buf.uv.push(uv.getX(i), uv.getY(i));
      else buf.uv.push(u / (tex === 0 ? 10.9 : tex === 1 ? 5.86 : 3.6), vv / (tex === 0 ? -10.45 : tex === 1 ? 4.2 : 3.2));
      buf.pat.push(type == "lit" ? 4 : tex);
    }
    let len = g.index?.count || p.count;
    for (let i = 0; i < len; i++) {
      buf.idx.push(base + (g.index ? g.index.array[i] : i));
      if (i % 3 == 0) buf.ids.push(tag);
    }
  }

  function flush(cast = true) {
    let g = new A.BufferGeometry();
    for (let [k, a, s] of [["position", "p", 3], ["color", "c", 3], ["uv", "uv", 2], ["pat", "pat", 1]]) g.setAttribute(k, new A.Float32BufferAttribute(buf[a], s));
    g.setIndex(buf.idx);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    let m = new A.Mesh(g, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    m.userData.ids = Int32Array.from(buf.ids);
    return m;
  }

  function box(f, x, y, z, w, h, d, a = 0, t = -1, l = 0, b = 0) {
    part("box", f, x, y, z, w, h, d, a, b, l, t);
  }

  function tube(f, x, y, z, w, h, t = -1) {
    part("tube", f, x, y, z, w, h, w, 0, 0, 0, t);
  }

  function orb(f, x, y, z, w, h = w, d = w) {
    part("ball", f, x, y, z, w, h, d);
  }

  function beam(x, y, z, w, h, d, a = 0, l = 0) {
    box(wood, x, y, z, w, h, d, a, 2, l);
  }

  function flag(x, y, z) {
    tube(wood, x, y + 0.86, z, 0.078, 1.82);
    orb(gold, x, y + 1.8, z, 0.2);
    box("#c34937", x + 0.55, y + 1.33, z, 1.08, 0.58, 0.047);
    box(gold, x + 0.47, y + 1.33, z + 3e-3, 0.27, 0.27, 0.072, 0, -1, 0.78);
  }

  function face(x, z, a, w, h, low = 0, r = 0) {
    return faces.push({ x, z, a, w, h, low, r }) - 1;
  }

  function opening(f, u, y, door = false) {
    defaults.push({ f, u, y, door });
  }

  function pose(f, u, y = f.low) {
    if (f.roof) {
      let delta = f.half * (1 - (y - f.low) / f.rise);
      return { x: f.x + sin(f.a) * delta, z: f.z - u * sin(f.a), a: f.a };
    }
    let a = f.a + (f.r ? u / f.r : 0);
    return { x: f.x + (f.r ? f.r * sin(a) : u * cos(a)), z: f.z + (f.r ? f.r * cos(a) : -u * sin(a)), a };
  }

  function fixture(f, o) {
    if (o.kind === 36 || o.kind === 37 || f.roof) {
      topper(f, o);
      return;
    }
    let { x, z, a } = pose(f, o.u, o.y), y = o.y;
    function panel(type, col, u, b, l, w, h, d, roll = 0, t = -1) {
      part(type, col, x + u * cos(a) + l * sin(a), y + b, z - u * sin(a) + l * cos(a), w, h, d, a, 0, roll, t);
    }
    if (o.door) {
      panel("oak", "#362626", 0, 7e-3, 0.114, 1.37, 2.26, 0.06);
      panel("oak", "#91502e", 0, -0.014, 0.144, 1.147, 2.115, 0.04, 0, 2);
      for (let j = -3; j <= 3; j++) {
        let u = j * 0.158, t = 0.54 + 0.47 * sqrt(max(0, 1 - (abs(u) / 0.56) ** 2));
        panel("box", j % 2 ? "#95512e" : "#9e5b35", u, (t - 1.01) / 2, 0.157, 0.148, 1.01 + t, 0.031, 0, 2);
      }
      for (let j = 0; j < 13; j++) {
        let t = j * pi / 12, cap = j === 6;
        panel("box", cap ? trim : j % 3 ? sand : stone, 0.693 * cos(t), 0.538 + 0.63 * sin(t), 0.104, cap ? 0.275 : 0.224, 0.181, 0.309, t, 0);
      }
      for (let side of [-1, 1]) {
        for (let m = 0; m < 5; m++) panel("box", m % 2 ? stone : sand, side * 0.684, -0.87 + 0.311 * m, 0.086, 0.209, 0.298, 0.28, 0, 0);
        for (let h of [-0.53, 0.37]) {
          panel("box", "#493939", 0.39 * side, h, 0.196, 0.307, 0.078, 0.049);
          panel("ball", "#be8e51", side * 0.31, h, 0.227, 0.044, 0.044, 0.04);
        }
      }
      panel("box", "#51312b", 0, -0.034, 0.182, 0.027, 2.056, 0.023);
      panel("box", "#49372e", 0.314, -0.05, 0.204, 0.114, 0.26, 0.047);
      panel("knob", gold, 0.31, -0.01, 0.251, 0.133, 0.128, 0.127);
      panel("box", sand, 0, -1.01, 0.19, 1.54, 0.18, 0.637, 0, 0, 0);
      panel("box", stone, 0, -0.936, 0.237, 1.56, 0.08, 0.628);
      return;
    }
    let variant = o.design || (f.r ? "cross" : f.h >= 5.5 && o.y > 3 ? "arch" : "grid");
    let arched = variant === "arch" || variant === "rose", stained = variant === "rose";
    const oak = "#68402d", iron = "#372a28", creamWood = "#b3865a";
    let glass = arched ? "vault" : "glass";
    if (arched) {
      panel("arch", iron, 0, -0.015, 0.119, 0.964, 1.33, 0.02);
      panel("arch", creamWood, 0, -8e-3, 0.132, 0.846, 1.203, 0.02);
      panel(glass, "#80adbd", 0, -0.012, 0.151, 0.73, 1.073, 0.01, 0, stained ? 4.4 : 4.23);
      for (let j = 0; j < 11; j++) {
        let t = j * pi / 10;
        panel("box", j === 5 ? trim : j % 2 ? stone : sand, 0.472 * cos(t), 0.187 + 0.453 * sin(t), 0.097, j === 5 ? 0.172 : 0.129, 0.153, 0.237, t, 0);
      }
      for (let j of [-1, 1]) panel("box", sand, j * 0.467, -0.218, 0.079, 0.128, 0.839, 0.219, 0, 0);
      panel("box", oak, 0, 0.121, 0.174, 0.802, 0.047, 0.05);
      if (!stained) {
        panel("box", iron, 0, -0.018, 0.175, 0.044, 1.092, 0.044);
        for (let j of [-1, 1]) panel("box", oak, j * 0.184, -0.194, 0.169, 0.029, 0.693, 0.043);
      }
    } else {
      panel("box", "#382724", 0, 6e-3, 0.037, 0.956, 1.289, 0.219, 0, 2);
      panel("box", creamWood, 0, 0, 0.158, 0.817, 1.14, 0.032, 0, 2);
      panel(glass, "#91bdc8", 0, 0, 0.182, 0.731, 1.041, 0.016, 0, 4.23);
      panel("box", f.r ? sand : oak, 0, 0.65, 0.05, 1.08, 0.113, 0.36, 0, f.r ? 0 : 2);
      for (let j of [-1, 1]) panel("box", oak, 0.442 * j, 0.015, 0.15, 0.062, 1.194, 0.085, 0, 2);
      if (variant === "cross") for (let j of [-1, 1]) panel("box", iron, 0, 0, 0.209, 0.049, 1.244, 0.05, j * 0.595);
      else {
        panel("box", oak, 0, 0, 0.21, 0.054, 1.096, 0.05);
        for (let j of [-1, 1]) panel("box", iron, 0, 0.177 * j, 0.197, 0.76, 0.035, 0.031);
      }
    }
    panel("box", sand, 0, -0.676, 0.076, 1.005, 0.093, 0.284, 0, 0);
    panel("box", trim, 0, -0.614, 0.112, 1.142, 0.091, 0.398);
    if (!f.r && !f.path && o.y < 3 && variant !== "rose") {
      panel("box", "#9a5237", 0, -0.671, 0.324, 0.94, 0.213, 0.242, 0, 2);
      panel("box", oak, 0, -0.579, 0.33, 1.028, 0.052, 0.271, 0, 2);
      for (let j = -3; j <= 3; j++) {
        let h = -0.491 + 0.046 * cos(j * 5);
        panel("ball", j % 2 ? "#597239" : "#7d973b", j * 0.137, h, 0.337, 0.239, 0.187, 0.216);
        panel("ball", j % 2 ? "#ed7180" : "#f4b3a5", j * 0.136, h + 0.068, 0.371 + 0.045 * sin(j), 0.141, 0.145, 0.125);
      }
    }
  }
  // Fill the timber gable, finish the eaves and end-grain, and break the
  // ridge into short caps. These pieces stay in the batched building shell.
  // Slightly overlaid tile courses catch light along their lower edges.

  function courses6(x, z, w, d, h, r, col, span, rise) {
    let length = hypot(span, rise), angle2 = atan2(rise, span), rows = ceil(length / 0.44);
    for (let sign of [-1, 1]) for (let i = 1; i <= rows; i++) {
      let t = (i - 0.06) / rows, y = h + r + 0.04 - t * rise + cos(angle2) * 0.128, X = x + sign * (t * span + sin(angle2) * 0.128);
      box(shade(col, i % 2 ? -0.115 : -0.079), X, y, z, 0.078, 0.063, d + 0.633, 0, 1, -sign * angle2);
      let N2 = ceil((d + 0.62) / 0.65);
      for (let k = 0; k < N2; k++) {
        if ((i * 17 + k * 23) % 7 > 1) continue;
        let l = (d + 0.62) / N2;
        box(shade(col, (i + 2 * k) % 5 === 2 ? 0.115 : -0.05), X - sign * span * 0.41 / rows, y + rise * 0.41 / rows, z + (k + 0.5 - N2 * 0.5) * l, length * 0.86 / rows, 0.021, l - 0.012, 0, 1, -sign * angle2);
      }
    }
  }

  function eaves(x, z, w, d, h, r, f, span, rise) {
    if (crafted(cur)) courses6(x, z, w, d, h, r, f, span, rise);
    for (let side of [-1, 1]) {
      let end = z + side * (d / 2 + 0.039);
      for (let j of [-1, 1]) {
        beam(x + j * 0.255 * w, h + 0.21 * r, end, 0.084, 0.46 * r, 0.092);
        beam(x + j * 0.34 * w, h + 0.162 * r, end, 0.096, hypot(w * 0.175, r * 0.357), 0.105, 0, j * atan2(w * 0.175, r * 0.357));
        beam(x + j * 0.141 * w, h + 0.35 * r, end, 0.082, hypot(w * 0.262, r * 0.6), 0.113, 0, j * atan2(w * 0.262, r * 0.6));
      }
      beam(x, h + 0.455 * r, end, w * 0.55, 0.106, 0.147);
      beam(x + side * (span - 0.048), h + r - rise - 0.042, z, 0.151, 0.163, d + 0.774);
      for (let j = 0; j <= floor(d / 0.6); j++) {
        let b = z - d * 0.5 + d * j / floor(d / 0.6);
        beam(x + side * (span - 0.19), h + r - rise - 0.1, b, 0.334, 0.138, 0.127);
      }
    }
    let count2 = ceil((d + 0.76) / 0.53), len = (d + 0.76) / count2;
    for (let i = 0; i < count2; i++) {
      let b = z - d * 0.5 - 0.38 + (i + 0.5) * len;
      part("ridge", shade(f, i % 2 ? 0.026 : -0.029), x, h + r + 0.128, b, 0.358, len + 0.027, 0.358, 0, pi / 2, 0, 1);
    }
  }

  function baseDetail(x, z, w, d, h, base, levels, beams) {
    box(stone, x, base + 0.282, z, w + 0.16, 0.137, d + 0.16, 0, 0);
    for (let j of [-1, 1]) for (let k of [-1, 1]) {
      let u = x + j * w * 0.5, v2 = z + k * d * 0.5;
      if (beams) {
        box("#79503b", u, base + 0.322, v2, 0.258, 0.291, 0.258, 0, 2);
        for (let t = 1; t <= levels; t++) box("#895b3f", u, base + t * h / levels - 0.191, v2, 0.275, 0.298, 0.275, 0, 2);
      } else {
        let n = ceil(h / 0.47);
        for (let t = 0; t < n; t++) {
          box(t % 2 ? stone : sand, u - j * 0.084, base + (t + 0.5) * h / n, v2 - k * 0.084, t % 2 ? 0.454 : 0.361, h / n - 0.022, t % 2 ? 0.361 : 0.454, 0, 0);
        }
      }
    }
  }

  function block(x, z, w, d, h, f = wall, levels = 1, entry = true, base = 0, beams = true) {
    box(f, x, base + (h - 0.72) / 2, z, w, h + 0.72, d, 0, f == wall ? 3 : 0);
    box(sand, x, base - 0.1, z, w + 0.085, 0.81, d + 0.085, 0, 0);
    baseDetail(x, z, w, d, h, base, levels, beams);
    for (let j = 1; j <= levels; j++) box(beams ? wood : trim, x, base + h * j / levels - 0.12, z, w + 0.13, 0.18, d + 0.13, 0, beams ? 2 : -1);
    if (beams) for (let s of [-1, 1]) for (let t of [-1, 1]) beam(x + s * w / 2, base + h / 2, z + t * d / 2, 0.17, h, 0.17);
    for (let i = 0; i < 4; i++) {
      let a = i * pi / 2, span = i % 2 ? d : w, offset = (i % 2 ? w : d) * 0.5, id = face(x + sin(a) * offset, z + cos(a) * offset, a, span, h, base);
      for (let j = 0; j < levels; j++) {
        let count2 = max(1, floor(span / 1.63)), door = entry && i == 0 && j == 0;
        if (door && count2 % 2 == 0) count2--;
        for (let l = 0; l < count2; l++) {
          let u = (l + 0.5 - count2 / 2) * span / count2, b = door && abs(u) < 0.1;
          opening(id, u, base + (b ? 1.07 : (j + 0.53) * h / levels), b);
        }
      }
    }
  }
  const wall = "#ffe4ac";

  function roof(x, z, w, d, h, f, r = w * 0.53) {
    for (let sign of [-1, 1]) {
      let which = face(x, z, sign * pi / 2, d, r, h);
      Object.assign(faces[which], { roof: true, rise: r, half: w * 0.5 });
    }
    let rise = r * (1 + 0.56 / w), span = w / 2 + 0.28, angle2 = Math.atan2(rise, span), len = hypot(rise, span);
    // The triangular prism has a ridge along Z.
    part("gable", cream, x, h + r / 3, z, w / 0.866025, d, r / 0.75, 0, -pi / 2, 0, 3);
    for (let j of [-1, 1]) {
      box(f, x + j * span / 2, h + r - rise / 2 + 0.04, z, len + 0.08, 0.23, d + 0.62, 0, 1, -j * angle2);
      for (let t of [-1, 1]) beam(x + span * j / 2, h + r - rise / 2 - 0.05, z + (d * 0.5 + 0.31) * t, len + 0.14, 0.18, 0.16, 0, -j * angle2);
      beam(x, h + r * 0.48, z + d * j / 2, 0.135, r, 0.13);
    }
    eaves(x, z, w, d, h, r, f, span, rise);
  }

  function spire(x, z, h, w, r, f) {
    part("cone", f, x, h + r / 2, z, w, r, w, 0, 0, 0, 1);
    tube(shade(f, -0.22), x, h, z, w, 0.16);
    orb(gold, x, h + r, z, 0.26);
  }

  function tower(x, z, r, h, f, open = false, door = true, spireH = r * 2.7) {
    tube(stone, x, (h - 0.7) / 2, z, r * 2, h + 0.7, 0);
    tube(sand, x, 0.055, z, 2 * r + 0.24, 0.4, 0);
    tube(stone, x, 0.425, z, 2 * r + 0.08, 0.16, 0);
    tube(sand, x, h - 0.205, z, 2 * r + 0.195, 0.19, 0);
    if (r >= 1.55 && h >= 5.65) {
      for (let i = 0; i < 20; i++) {
        let a = i * T / 20;
        box(i % 2 ? stone : sand, x + sin(a) * r, h - 0.584, z + cos(a) * r, 0.166, 0.273, 0.253, a, 0);
      }
    }
    for (let y of [0.22, h - 0.38, h - 0.02]) tube(y < 1 ? sand : trim, x, y, z, 2 * r + 0.28, 0.23, 0);
    let id = face(x, z, 0, r * T, h - 0.5, 0, r);
    let count2 = max(3, floor(T * r / 1.62));
    for (let i = 0; i < count2; i++) {
      let u = i / count2 * T * r;
      if (cur?.k === 1 && h <= 5.65 && !i && door) opening(id, u, 1.07, true);
      else opening(id, u, max(0.94, h - 1.66));
      if (h > 5.65 && i % 2 == 0) opening(id, u, !i && door ? 1.06 : 1.71, !i && door);
    }
    if (open) {
      for (let i = 0; i < 12; i++) {
        let a = i * T / 12;
        box(stone, x + sin(a) * r, h + 0.39, z + cos(a) * r, 0.53, 0.75, 0.53, a, 0);
      }
      flag(x, h, z);
    } else {
      spire(x, z, h + 0.16, r * 2 + 0.92, spireH, f);
      if (h >= 6.5) flag(x, h + spireH + 0.12, z);
    }
  }

  function cottage(x, z, w, d, h, f, levels = 1, paint = wall) {
    block(x, z, w, d, h, paint, levels);
    roof(x, z, w, d, h, f);
    let cx = x + w * 0.28, cz = z - d * 0.26;
    box(sand, cx, h + w * 0.34, cz, 0.62, w * 0.61, 0.64, 0, 0);
    box(wood, cx, h + w * 0.648, cz, 0.81, 0.19, 0.85);
    box(stone, cx, h + w * 0.648 - 0.166, cz, 0.728, 0.131, 0.749, 0, 0);
    box("#492f25", cx, h + w * 0.648 + 0.114, cz, 0.54, 0.069, 0.53);
    for (let j of [-1, 1]) {
      tube("#ad613c", cx + 0.152 * j, h + w * 0.648 + 0.192, cz, 0.21, 0.31, 0);
      tube("#894428", cx + 0.152 * j, h + w * 0.648 + 0.351, cz, 0.266, 0.087, 0);
    }
    ivy(x - w * 0.46, 0.17, z + d / 2 + 0.08, 1.18);
  }

  function awning(x, y, z, w, f) {
    for (let i = 0; i < 11; i++) {
      let cx = x + (i - 5) * w / 11, col = i % 2 ? trim : f;
      box(col, cx, y, z, w / 11, 0.095, 1.77, 0, -1, 0, 0.29);
      box(col, cx, y - 0.33, z + 0.83, w / 11, 0.23, 0.12);
    }
    for (let j of [-1, 1]) beam(x + j * (w / 2 - 0.12), y / 2 - 0.21, z + 0.7, 0.105, y - 0.25, 0.105);
  }

  function market(x, z, f) {
    awning(x, 2.46, z, 4.5, f);
    box(wood, x, 0.47, z + 0.14, 4.22, 0.93, 1.47, 0, 2);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) orb(["#d94128", "#89b223", "#f7ad3d"][i % 3], x + (i - 2.5) * 0.64, 0.99 + rand() * 0.15, z + 0.33 * j - 0.35, 0.51, 0.44, 0.45);
  }

  function fort(x, z, w, h, f, castle = false) {
    block(x, z, w, w, h, stone, round(h / 3), true, 0, false);
    for (let j of [-1, 1]) for (let i of [-1, 1]) box(sand, x + j * (w / 2 - 0.12), h / 2, z + i * (w / 2 - 0.12), 0.5, h, 0.5, 0, 0);
    box(trim, x, h, z, w + 0.51, 0.32, w + 0.51);
    if (castle) {
      part("hip", f, x, h + w * 0.44, z, w + 0.87, w * 0.9, w + 0.87, 0, 0, 0, 1);
      flag(x, h + w * 0.9, z);
    } else {
      for (let j of [-1, 1]) for (let i = -2; i <= 2; i++) {
        box(stone, x + w * i * 0.21, h + 0.49, z + w * j * 0.47, 0.67, 0.84, 0.57);
        box(stone, x + w * j * 0.47, h + 0.49, z + w * i * 0.21, 0.57, 0.84, 0.67);
      }
      flag(x, h, z);
    }
  }

  function banner(x, y, z) {
    beam(x, y, z, 1.27, 0.105, 0.15);
    box("#a1253e", x, y - 1.28, z, 0.98, 2.49, 0.08);
    box(gold, x, y - 1.11, z, 0.55, 0.55, 0.12, 0, -1, pi / 4);
  }

  function palace(f) {
    block(0, 0, 11, 5.6, 6.5, stone, 2, true, 0, false);
    part("hip", f, 0, 8.43, 0, 12, 4.1, 6.72, 0, 0, 0, 1);
    fort(0, -0.72, 4.86, 10.26, f, true);
    for (let s of [-1, 1]) {
      tower(5.23 * s, 2, 1.48, 7.55, f, false, false, 4.27);
      tower(4.57 * s, -2.35, 1.15, 9.1, f, false, false, 4.95);
      banner(s * 2.39, 5.97, 3.02);
      box(sand, s * 1.11, 1.81, 3.15, 0.37, 3.68, 0.99, 0, 0);
    }
    box(trim, 0, 3.47, 3.4, 3.22, 0.31, 1.36);
    for (let i = 0; i < 3; i++) box(stone, 0, 0.19 - i * 0.11, 3.18 + i * 0.48, 3.08 + i * 0.45, 0.27, 0.86);
  }

  function gate(f) {
    for (let s of [-1, 1]) {
      tower(2.88 * s, 0, 1.45, 5.92, f, false, false, 3.14);
      banner(s * 2.75, 3.83, 1.5);
    }
    box(stone, 0, 4.55, 0, 4.96, 2.12, 2.29, 0, 0);
    roof(0, 0, 4.86, 2.32, 5.56, f, 1.51);
    for (let i = 0; i < 9; i++) box(wood, (i - 4) * 0.34, 3.5, 0, 0.118, 0.82, 0.16);
    box(wood, 0, 3.57, 0, 3.43, 0.18, 0.2);
    opening(face(0, 1.16, 0, 3.33, 2.12, 3.49), 0, 4.55);
  }
  const breeze = { value: 0 }, gust = { value: 1 }, frost = { value: 0 };
  const seasonPal = [
    ["#db8b42", "#ffc77b", "#b45833", "#ed9b48", "#e48266", "#c69454", "#d3a66b", "#e7ba82", "#8d8248", "#e1bf78"],
    ["#90ac58", "#c5cc73", "#61836b", "#edb6a6", "#ffced5", "#84aa89", "#8d9e62", "#b4c37a", "#789747", "#bfc970"],
    ["#6f9b3f", "#a0ba42", "#347542", "#bcbd48", "#c4af70", "#4d964f", "#85ac5b", "#8eb353", "#507a44", "#bfc757"],
    ["#bacdda", "#f2fbff", "#a6bbd9", "#e4eaf1", "#e6dce7", "#abbbc8", "#d0dfe9", "#d4ebf7", "#abc3d8", "#f6f4fc"]
  ];

  function setSeason() {
    frost.value = weather == 3 ? 1 : 0;
    baseGrass.set(seasonPal[weather][8]);
    lightGrass.set(seasonPal[weather][9]);
    for (let ch of chunks) {
      dispose(ch.m);
      ch.m = null;
    }
    land.length = 0;
    rebuild();
    updateChunks();
    shadow = true;
  }

  function blade(f, x, y, z, w, h, a, lean = 0, pat = 6) {
    let u = cos(a), b = sin(a), k = buf.p.length / 3, c = new C(f), s = h * 0.5;
    buf.p.push(x - w * u, y, z - b * w, x + w * u, y, z + b * w, x + lean * u, y + h, z + b * lean + 0.01);
    buf.idx.push(k, k + 2, k + 1);
    buf.ids.push(tag);
    buf.pat.push(pat, pat, pat);
    buf.uv.push(0, 0, 1, 0, 0.5, 1);
    for (let v2 of [0.68, 0.73, 1.3]) buf.c.push(c.r * v2, c.g * v2, c.b * v2);
  }

  function spray(f, x, y, z, s, n, stretch = 1) {
    let col = new C();
    for (let j = 0; j < n; j++) {
      let a = rand() * T, t = rand() * 2 - 1, r = sqrt(1 - t * t) * s * (0.94 + rand() * 0.119);
      let u = sin(a) * r, v2 = cos(a) * r, h = t * s * stretch;
      let dx = x + u, dy = y + h, dz = z + v2;
      let k = buf.p.length / 3, sz = (0.083 + rand() * 0.056) * s, l = sz * (0.97 + rand() * 0.43), m = sz * 0.74;
      let al = a + rand() * 2.95 - 1.475, xx = sin(al), zz = cos(al), e = rand() * 0.21 - 0.08;
      buf.p.push(dx - l * 0.28 * xx, dy - 0.05, dz - l * 0.28 * zz, dx + 0.3 * l * xx - m * zz, dy + e * 0.5, dz + 0.3 * l * zz + m * xx, dx + l * xx, dy + l * (t * 0.74 + e), dz + l * zz, dx + 0.3 * l * xx + m * zz, dy - 0.04, dz + 0.3 * l * zz - m * xx);
      buf.idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
      buf.ids.push(tag, tag);
      buf.pat.push(5, 5, 5, 5);
      buf.uv.push(0, 0, 0, 0.44, 0.5, 1, 1, 0.43);
      col.copy(f).multiplyScalar(0.83 + t * 0.37 + rand() * 0.56);
      for (let d of [0.78, 0.99, 1.19, 0.88]) buf.c.push(col.r * d, col.g * d, col.b * d);
    }
  }

  function plant(x, y, z, s, h, simple = false) {
    let f = seasonPal[weather][h % 8], bark = "#74492f";
    part("trunk", bark, x, y + 1.36 * s, z, 0.412 * s, 3.18 * s, 0.412 * s, 0, 0, -0.044, 2);
    let n = simple ? 7 : 12;
    const lush = quality > 0 && (!simple || max(abs(x), abs(z)) < 42);
    for (let j = 0; j < n; j++) {
      let a = j * 2.397, b = j / n, r = (1.4 - b * 0.9) * s, u = x + r * sin(a), v2 = z + r * cos(a), height2 = y + s * (2.71 + b * 2 + 0.28 * rand()), rad = s * (0.914 + rand() * 0.516);
      let color = shade(f, b * 0.53 - 0.32 + 0.103 * sin(j * 7.1));
      if (j < 4) part("trunk", bark, (x + u) / 2, y + 2.13 * s, (z + v2) / 2, 0.184 * s, 2.36 * s, 0.179 * s, a, 0.62, 0, 2);
      part("canopy", color, u, height2, v2, rad * 1.96, rad * 1.99, rad * 1.98, a, 0, 0, 5);
      if (lush) spray(color, u, height2, v2, rad, simple ? quality === 2 ? 64 : 39 : quality === 2 ? 168 : 84, 1.03);
    }
  }

  function pine(x, y, z, s) {
    part("trunk", wood, x, y + 1.22 * s, z, s * 0.367, s * 2.87, s * 0.367, 0, 0, 0, 2);
    let f = weather == 3 ? "#dbe6ef" : weather == 0 ? "#81824a" : "#356951";
    for (let i = 0; i < 7; i++) {
      let w = s * (3.69 - 0.387 * i), a = 2.433 * i, b = y + (1.77 + i * 0.625) * s;
      part("firs", shade(f, i * 0.097), x, b, z, w, (2.42 - i * 0.074) * s, w, a, 0, 0, 5);
    }
  }

  function ivy(x, y, z, s = 1) {
    for (let i = 0; i < 17; i++) {
      let t = i / 17, a = i * 2.38, r = s * (0.35 - t * 0.18), dx = x + 0.155 * s * sin(t * 10) + 0.079 * s * cos(a), dy = y + t * 1.84 * s;
      part("canopy", i % 2 ? "#667e3e" : "#537439", dx, dy, z, r * 0.92, r, r, 0, 0, 0, 6);
      for (let j = 0; j < 3; j++) {
        let q = j * T / 3 + a;
        part("bud", j % 2 ? "#869c45" : "#537534", dx + cos(q) * r * 0.61, dy + sin(q) * r * 0.52, z + sin(a) * r * 0.2, r * 0.54, r * 0.94, r * 0.39, a, 0.56, q, 6);
      }
      if (i % 4 === 1) for (let j = 0; j < 5; j++) {
        let t2 = j * T / 5;
        part("ball", j === 0 ? "#ffd1a0" : "#ee7884", dx + cos(t2) * r * 0.23, dy + sin(t2) * r * 0.24, z + r * 0.45, r * 0.39, r * 0.41, r * 0.48, t2, 0, 0.7);
      }
    }
  }

  function tufts(x, y, z, r, count2 = 12) {
    for (let i = 0; i < count2; i++) {
      let a = rand() * T, w = rand() * r;
      blade(shade(seasonPal[weather][9], rand() * 0.55 - 0.21), x + w * cos(a), y - 0.06, z + w * sin(a), 0.018 + rand() * 0.028, 0.13 + rand() * 0.349, a, rand() * 0.237);
    }
  }

  function blossoms(x, y, z, f, s = 1) {
    for (let i = 0; i < 9; i++) {
      let a = rand() * T, r = rand() * 0.53 * s, u = x + r * sin(a), v2 = z + r * cos(a), h = (0.43 + rand() * 0.82) * s;
      blade("#60813b", u, y, v2, 0.041, h, a, 0.03, 6);
      for (let j = 0; j < 5; j++) part("ball", shade(f, rand() * 0.32), u + 0.044 * sin(j * 2), y + h * (0.57 + j * 0.115), v2 + 0.052 * cos(j * 2), s * (0.23 - j * 0.022), s * 0.21, s * (0.23 - j * 0.022), j, 0, 0, 6);
    }
  }

  function flowers(ch) {
    dispose(ch.flow);
    ch.flow = null;
    let { x, z } = ch;
    reset();
    seed = 112587 + x * 13 + z * 453;
    let anchors = [];
    let count2 = quality === 2 ? 1140 : 780;
    for (let i = 0; i < count2; i++) {
      let a = x + rand() * 24 - 12, b = z + rand() * 24 - 12, y = grassY(a, b);
      anchors.push({ start: buf.p.length / 3, x: a, z: b, y });
      tufts(a, y, b, 0.55, quality == 2 ? 12 : 7);
      if (i % 43 === 0 && weather != 3) blossoms(a, y, b, ["#bd73ac", "#f9b88c", "#af83ec", "#e6bca3"][i % 4], 0.63);
    }
    ch.flow = flush(false);
    ch.flow.userData.anchors = anchors;
    ch.flow.userData.meadow = true;
    ch.flow.receiveShadow = true;
    scene.add(ch.flow);
  }

  function flurry() {
    const p = [], c = [];
    for (let j = 0; j < 550; j++) {
      p.push(rand() * 50 - 25, rand() * 19, rand() * 50 - 25);
      c.push(rand(), rand(), rand());
    }
    let g = new A.BufferGeometry();
    g.setAttribute("position", new A.Float32BufferAttribute(p, 3));
    g.setAttribute("tint", new A.Float32BufferAttribute(c, 3));
    let m = new A.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { tick: breeze, amount: gust, white: frost, night, season: { value: weather } },
      vertexShader: `attribute vec3 tint;uniform float tick,amount,white;varying vec3 seed;
 void main(){seed=tint;float t=tick*(.75+tint.x*.62);vec3 p=position;
 p.x=mod(p.x+25.+amount*(t*.8+sin(t+p.z)),50.)-25.;
 p.z+=amount*cos(t*.58+tint.z*10.)*.94;
 p.y=mod(p.y-t*(.55+tint.y*.53),19.)-.5;
 vec4 a=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*a;
 gl_PointSize=clamp((90.+tint.y*118.)*(1.-white*.55)/max(2.,-a.z),1.,16.);}`,
      fragmentShader: `uniform float tick,night,white,season;varying vec3 seed;void main(){
 vec2 p=gl_PointCoord-.5;float a=tick*1.53+seed.z*21.;
 p=mat2(cos(a),sin(a),-sin(a),cos(a))*p;
 p.x*=mix(1.66+.7*sin(a),1.,white);
 float alpha=1.-smoothstep(.2,.49,length(p));if(alpha<.01)discard;
 vec3 f=season<.5?mix(vec3(.86,.47,.15),vec3(1.,.88,.44),seed.x):season<1.5?vec3(1.,.77,.82):vec3(.85,.94,.55);
 gl_FragColor=vec4(mix(f,vec3(.92,.96,1.),white)*(1.-.45*night),alpha*.86);}`
    });
    const points = new A.Points(g, m);
    points.frustumCulled = false;
    scene.add(points);
    return points;
  }

  function pet(k) {
    if (k == 38) {
      part("leaf", "#fff5d8", 0, 0.55, 0, 1.12, 0.98, 1.39);
      orb("#71503c", 0, 0.66, 0.65, 0.63, 0.64, 0.6);
      for (let s of [-1, 1]) {
        orb("#9a7760", s * 0.32, 0.73, 0.63, 0.28, 0.15, 0.28);
        orb("#211a1a", s * 0.124, 0.71, 0.91, 0.076);
        for (let t of [-1, 1]) tube("#5c432d", s * 0.29, 0.21, t * 0.39, 0.13, 0.42);
      }
    } else {
      part("leaf", "#fff1cb", 0, 0.28, 0, 0.72, 0.57, 1);
      part("leaf", "#f5e1a7", 0, 0.72, 0.34, 0.52, 0.54, 0.55);
      orb("#ff9532", 0, 0.68, 0.63, 0.34, 0.14, 0.31);
      for (let s of [-1, 1]) orb("#33251e", s * 0.2, 0.79, 0.48, 0.07);
    }
  }
  // Draw a thin copy of just the triangles touched by a path. Its diagonals
  // match the terrain, even across chunk boundaries. UV.x stores distance.
  // World-space water mask. Cursor tests, drawing, the minimap and the renderer share the same samples.
  const isWaterTool = (k) => k === 35 || k === 52;
  const footprints = {
    0: [2.54, 2.01],
    1: [1.86, 1.86, 1],
    10: [2.25, 3.7],
    11: [3.56, 3.97],
    12: [2.27, 2.27, 1],
    13: [2.23, 1.02],
    14: [3.1, 3.69],
    15: [6.9, 4.05],
    16: [4.55, 1.83],
    17: [3, 3],
    18: [2.4, 2.4, 1],
    19: [4.1, 5.1],
    20: [2.45, 2.45],
    21: [3.78, 3.69],
    23: [2.21, 2.21, 1],
    27: [2.51, 2.51, 1],
    28: [2.88, 4.18],
    45: [3.42, 5.71],
    46: [2.51, 2.12],
    47: [2.14, 2.14, 1],
    54: [0.53, 0.74, 1],
    4: [0.36, 0.36, 1],
    22: [0.36, 0.36, 1],
    25: [0.16, 0.16, 1],
    26: [0.17, 0.17, 1],
    24: [1.13, 0.69],
    48: [0.95, 0.64],
    39: [1, 0.79]
  };

  function parcel(o) {
    let dim = footprints[o.k];
    if (!dim) return null;
    let w = dim[0] * o.s * (o.sx || 1) * (o.wx || 1), d = dim[1] * o.s * ((o.k === 1 ? o.wx : o.wz) || 1), c = cos(o.a), s = sin(o.a);
    let bx = abs(c) * w + abs(s) * d, bz = abs(s) * w + abs(c) * d;
    return { x: o.x, z: o.z, w, d, bx, bz, distance(x, z) {
      let dx = x - o.x, dz = z - o.z, u = abs(dx * c - dz * s), v2 = abs(dx * s + dz * c);
      return dim[2] ? (sqrt((u / w) ** 2 + (v2 / d) ** 2) - 1) * min(w, d) : max(u - w, v2 - d);
    } };
  }
  const ws = 2048, waterCells = new Map(), grassCuts = new Set(), sampleCache = new WeakMap();
  let waterMesh = null, waterOwner = null, waterRadius = 3, waterPads = [], hasWater = false;

  function trailSamples(o) {
    let cached = sampleCache.get(o);
    if (cached?.size === o.p.length) return cached.pts;
    let v2 = o.p.map(([x, z]) => new V(x, 0, z)), c = new A.CatmullRomCurve3(v2, !!o.loop);
    c.arcLengthDivisions = clamp(v2.length * 5, 200, 16e3);
    let length = v2.length > 1 ? c.getLength() : 0;
    let pts = length < 0.01 ? [v2[0]] : c.getSpacedPoints(clamp(ceil(length / 0.32), 2, 2e4));
    sampleCache.set(o, { size: o.p.length, pts });
    return pts;
  }

  function waterRadiusOf(o) {
    return o.rad || 2.97;
  }

  function waterSample(x, z, attr = "wet") {
    if (!waterCells.size) return -1;
    x *= 2;
    z *= 2;
    let u = floor(x), v2 = floor(z), a = x - u, b = z - v2, i = v2 * ws + u;
    let k = waterCells.get(i + 1)?.[attr] ?? -1, l = waterCells.get(i + ws)?.[attr] ?? -1;
    return a + b <= 1 ? (1 - a - b) * (waterCells.get(i)?.[attr] ?? -1) + a * k + b * l : (a + b - 1) * (waterCells.get(i + ws + 1)?.[attr] ?? -1) + (1 - a) * l + (1 - b) * k;
  }

  function waterAt(x, z) {
    return waterSample(x, z) > 1e-3;
  }

  function waterSource(x, z) {
    let i = floor(x * 2), j = floor(z * 2), best = null;
    for (let k of [0, 1, ws, ws + 1]) {
      let q = waterCells.get(j * ws + i + k);
      if (q && (!best || q.wet > best.wet)) best = q;
    }
    return best?.owner || waterOwner;
  }

  function overWater(o) {
    if (!hasWater || o.k === 44) return false;
    if (o.k === 38) return waterAt(o.x, o.z);
    let box2 = parcel(o);
    if (!box2) return false;
    for (let v2 = ceil(2 * (o.z - box2.bz - 0.5)); v2 <= 2 * (o.z + box2.bz + 0.5); v2++) for (let u = ceil(2 * (o.x - box2.bx - 0.5)); u <= 2 * (o.x + box2.bx + 0.5); u++) {
      let q = waterCells.get(v2 * ws + u);
      if (q?.wet > 0 && box2.distance(u * 0.5, v2 * 0.5) < 0.39) return true;
    }
    return false;
  }

  function dryClearance(x, z) {
    for (let o of state) {
      if (!footprints[o.k]) continue;
      let b = parcel(o);
      if (abs(x - o.x) <= b.bx + 0.39 && abs(z - o.z) <= b.bz + 0.39 && b.distance(x, z) < 0.39) return false;
    }
    return true;
  }
  // Sealed splines and optional interior fill. Imported brush strokes from
  // earlier games have no shape flag, so a saved moat remains a moat.
  let waterShape = "pond", wetCount = 0;

  function loopCandidate(o) {
    if (o.p.length < 5 || o.shape === "round" || !o.shape) return false;
    let [x, z] = o.p[0], [a, b] = o.p.at(-1);
    if (hypot(a - x, b - z) > max(1.4, min(3.75, waterRadiusOf(o) * 1.65))) return false;
    let area = 0;
    for (let i = 1; i < o.p.length; i++) {
      let u = o.p[i - 1], v2 = o.p[i];
      area += (u[0] - x) * (v2[1] - z) - (u[1] - z) * (v2[0] - x);
    }
    return abs(area) > 3;
  }

  function sealWater(o) {
    if (o.shape === "round") {
      let [x, z] = o.p[0];
      o.p = [[x, z], [x + 1e-3, z]];
    } else if (loopCandidate(o)) {
      o.loop = true;
      if (hypot(o.p[0][0] - o.p.at(-1)[0], o.p[0][1] - o.p.at(-1)[1]) < 0.28) o.p.pop();
    }
    sampleCache.delete(o);
    if (o.k === 35) {
      let low = Infinity, high = -Infinity;
      for (let [x, z] of o.p) {
        let h = height(x, z);
        low = min(low, h);
        high = max(high, h);
      }
      o.water = max(height(...o.p[0]) + 0.184, min(high + 0.115, low + 0.395));
    }
  }

  function writeWet(i, j, d, kind, o) {
    let key2 = j * ws + i, q = waterCells.get(key2);
    if (staging) {
      if (d > (staging.get(key2) ?? -100)) staging.set(key2, d);
      return;
    }
    if (kind !== 35 && kind !== 52) {
      let a = lattice(i, j);
      hardLimit[a] = min(hardLimit[a], -d);
    }
    if (kind === 3) {
      let a = lattice(i, j) * 2, ink2 = clamp(round(128 + (d - 0.29) * 148), 1, 255);
      if (ink2 >= trailField[a]) {
        trailField[a] = ink2;
        roadOwners.set(key2, o.streetSource || o);
      }
    }
    if (kind === 35) {
      if (!q) waterCells.set(key2, { x: i * 0.5, z: j * 0.5, d, owner: o, level: o.water });
      else if (d > q.d) {
        q.d = d;
        q.level = o.water;
        q.owner = o;
      }
    } else {
      if (q && q.d > -d) q.d = -d;
      if (kind !== 52 && d > -0.12) grassCuts.add(key2);
    }
  }

  function fillLoop(o, pts, kind, r) {
    // Even-odd scan conversion of the same closed curve as the brush.
    const rows = new Map();
    for (let t = 1; t < pts.length; t++) {
      let a = pts[t - 1], b = pts[t];
      if (a.z === b.z) continue;
      for (let j = max(-384, ceil(2 * min(a.z, b.z))); j <= 384 && j < 2 * max(a.z, b.z); j++) {
        let xs = rows.get(j);
        if (!xs) rows.set(j, xs = []);
        xs.push(a.x + (j * 0.5 - a.z) / (b.z - a.z) * (b.x - a.x));
      }
    }
    for (let [j, xs] of rows) {
      xs.sort((a, b) => a - b);
      for (let t = 0; t + 1 < xs.length; t += 2) for (let i = max(-384, ceil(2 * xs[t])); i <= 384 && i <= 2 * xs[t + 1]; i++)
        writeWet(i, j, max(2.2, r + 0.1), kind, o);
    }
  }

  function rasterLine(o, r, kind) {
    const disk = o.shape === "round", reach = r + (kind === 35 ? 1.02 : 0.56);
    let pts = disk ? [{ x: o.p[0][0], z: o.p[0][1] }] : trailSamples(o);
    if (!disk && o.loop && o.shape === "pond") fillLoop(o, pts, kind, r);
    // Splat capsules along the spline. This handles fast drags and the closing segment.
    for (let t = 0; t < pts.length; t++) {
      let p = pts[t], b = pts[t + 1] || p;
      if (kind === 3 || kind === 35 || kind === 52) {
        noteBounds(p.x - reach, p.z - reach);
        noteBounds(p.x + reach, p.z + reach);
      }
      let dx = b.x - p.x, dz = b.z - p.z, l2 = dx * dx + dz * dz;
      let loI = max(-384, ceil(2 * (min(p.x, b.x) - reach))), hiI = min(384, floor(2 * (max(p.x, b.x) + reach)));
      let loJ = max(-384, ceil(2 * (min(p.z, b.z) - reach))), hiJ = min(384, floor(2 * (max(p.z, b.z) + reach)));
      for (let j = loJ; j <= hiJ; j++) for (let i = loI; i <= hiI; i++) {
        let u = i * 0.5 - p.x, v2 = j * 0.5 - p.z, a = l2 ? clamp((u * dx + v2 * dz) / l2, 0, 1) : 0;
        let dist2 = (u - dx * a) ** 2 + (v2 - dz * a) ** 2;
        if (dist2 <= reach * reach) writeWet(i, j, r - sqrt(dist2), kind, o);
      }
    }
  }

  function wetNode(q) {
    let y = height(q.x, q.z), dep = q.level - y;
    q.wet = clamp(min(q.d, (dep - 7e-3) * 6.8), -1.785714, 1.696428);
    let u = clamp((q.wet + 0.19) / 1.35, 0, 1), k = lattice(q.x * 2, q.z * 2);
    q.cut = 1.34 * u * u * (3 - 2 * u);
    let flat = clamp(q.cut * 1.8, 0, 1);
    q.top = mix(y + 0.012 - min(0.158, q.cut * 0.42), clamp(q.level - 0.296, y - 0.38, y + 0.012), flat * flat * (3 - 2 * flat));
    basin[k] = q.cut;
    trailField[2 * k + 1] = round(q.cut * 190);
    return 1 - q.wet * 0.56;
  }

  function updateWetLand(b) {
    if (!waterMesh) return;
    let g = waterMesh.geometry, pos = g.attributes.position, uv = g.attributes.uv, dirty2 = false;
    for (let j = max(-384, b[1] * 2 - 2); j <= min(384, b[3] * 2 + 2); j++) for (let i = max(-384, b[0] * 2 - 2); i <= min(384, b[2] * 2 + 2); i++) {
      let q = waterCells.get(j * ws + i);
      if (!q) continue;
      let was = q.wet > 0;
      uv.setX(q.idx, wetNode(q));
      wetCount += Number(q.wet > 0) - Number(was);
      pos.setY(q.idx, q.top);
      dirty2 = true;
    }
    if (!dirty2) return;
    for (let pad of waterPads) {
      if (!regionHits(pad.x, pad.z, 1.5, b)) continue;
      let y = waterSample(pad.x, pad.z) > 0.46 ? waterSample(pad.x, pad.z, "top") : -20;
      for (let i = pad.start; i < pad.end; i++) pos.setY(i, pos.getY(i) + y - pad.y);
      pad.y = y;
    }
    pos.needsUpdate = uv.needsUpdate = true;
    g.boundingSphere = null;
    hasWater = wetCount > 0;
  }

  function rebuildWater(live = false) {
    dispose(previewWet?.pads);
    previewWet = null;
    hardLimit.fill(8);
    let prev = maskBox;
    maskBox = null;
    basin.fill(0);
    trailField.fill(0);
    roadOwners.clear();
    wetCount = 0;
    dispose(waterMesh);
    waterMesh = null;
    waterOwner = null;
    waterCells.clear();
    waterPads = [];
    grassCuts.clear();
    hasWater = false;
    for (let o of state) {
      if (!isWaterTool(o.k)) continue;
      if (o.k === 35) {
        waterOwner ??= o;
        if (!Number.isFinite(o.water)) o.water = height(...o.p[0]) + 0.16;
      }
      rasterLine(o, waterRadiusOf(o), o.k);
    }
    for (let o of state) {
      if (o.k === 3 || o.k === 50 || o.k === 2 || o.k === 34) {
        rasterLine(o, { 2: max(0.88, 0.49 * (o.thick || 1) + 0.48), 3: (o.width || 2.16) * 0.5 + 0.29, 34: 0.52, 50: 1.49 }[o.k], o.k);
        continue;
      }
      let box2 = parcel(o);
      if (!box2) continue;
      for (let j = ceil(2 * (o.z - box2.bz - 1)); j <= 2 * (o.z + box2.bz + 1); j++) for (let i = ceil(2 * (o.x - box2.bx - 1)); i <= 2 * (o.x + box2.bx + 1); i++) {
        let k = j * ws + i, q = waterCells.get(k), d = box2.distance(i * 0.5, j * 0.5);
        if (q) q.d = min(q.d, d - (shelter.includes(o.k) ? 0.83 : 0.54));
        if (d < 0.15 && shelter.includes(o.k)) grassCuts.add(k);
      }
    }
    squareRoads();
    if (!waterCells.size) {
      redrawBanks(prev);
      return;
    }
    reset();
    for (let q of waterCells.values()) {
      let u = wetNode(q);
      if (q.wet > 0) {
        wetCount++;
        hasWater = true;
      }
      q.idx = buf.p.length / 3;
      buf.p.push(q.x, q.top, q.z);
      buf.uv.push(u, 0);
      buf.c.push(1, 1, 1);
      buf.pat.push(7);
    }
    redrawBanks(prev);
    for (let [k, v2] of waterCells) {
      let a = v2.idx, b = waterCells.get(k + 1)?.idx, c = waterCells.get(k + ws)?.idx, e = waterCells.get(k + ws + 1)?.idx;
      if (b == null || c == null) continue;
      buf.idx.push(a, c, b);
      buf.ids.push(-1);
      if (e != null) {
        buf.idx.push(b, c, e);
        buf.ids.push(-1);
      }
    }
    // Pads share the same depth checks and disappear when the stream is filled in.
    let old = seed;
    seed = 9027;
    for (let q of waterCells.values()) {
      if (live) break;
      if (rand() > 0.022 || q.wet < 0.48 || q.d > 1.69) continue;
      let x = q.x, z = q.z, y = q.top, start2 = buf.p.length / 3, w = 0.26 + rand() * 0.39;
      let a = rand() * T;
      part("pad", rand() > 0.5 ? "#94a94e" : "#6b974c", x, y + 0.027, z, w, 0.036, w, a);
      for (let j = -2; j <= 2; j++) {
        let u = a + pi + j * 1.05;
        box("#b0c662", x + w * 0.197 * sin(u), y + 0.048, z + w * 0.197 * cos(u), 0.011, 3e-3, 0.38 * w, u);
      }
      if (rand() < 0.22) {
        for (let b = 0; b < 6; b++) orb("#ffc4c8", x + 0.083 * sin(b), y + 0.11, z + 0.083 * cos(b), 0.133, 0.122, 0.11);
        orb(gold, x, y + 0.155, z, 0.131);
      }
      waterPads.push({ x, z, y, start: start2, end: buf.p.length / 3 });
    }
    seed = old;
    waterMesh = flush(false);
    waterMesh.material = poolMat;
    waterMesh.renderOrder = 3;
    waterMesh.name = "Sungai";
    scene.add(waterMesh);
  }

  function bridge(f) {
    const brick = "#ce8c69", blush = "#f1c197", rail = "#854c33", side = 1.49;
    for (let z of [-5.1, -1.7, 1.7, 5.1]) {
      box(stone, 0, -0.22, z, 3.05, 2.16, 0.65, 0, 0);
      box(brick, 0, -0.39, z, 3.35, 1.02, 0.84, 0, 0);
      box(blush, 0, 0.68, z, 3.25, 0.19, 0.83);
    }
    for (let z of [-3.4, 0, 3.4]) {
      for (let j = 0; j < 15; j++) {
        let b = pi * (j + 0.5) / 15, u = 1.42 * sin(b), v2 = 1.42 * cos(b);
        box(shade(brick, rand() * 0.17), 0, 1.489 + u * 0.5, z + v2, 2.98, 1.66 - u, 0.29);
        box(j % 2 ? blush : stone, 0, 0.696 + u, z + v2, 3.2, j == 7 ? 0.46 : 0.34, 0.352, 0, 0, 0, b);
      }
    }
    box(stone, 0, 2.35, 0, 3.42, 0.42, 10.94, 0, 0);
    for (let j = -11; j <= 11; j++) for (let n = -2; n <= 2; n++) {
      box(shade(blush, rand() * 0.18 - 0.13), n * 0.63, 2.58, j * 0.47, 0.618, 0.087, 0.461);
    }
    for (let sign of [-1, 1]) {
      for (let j = 0; j < 11; j++) {
        let z = sign * (5.62 + j * 0.34), y = 2.53 - 0.232 * j;
        box(stone, 0, (y - 0.5) / 2, z, 3.33, y + 0.5, 0.353, 0, 0);
        box(blush, 0, y, z, 3.41, 0.119, 0.371);
        for (let t of [-1, 1]) box(brick, t * side, y + 0.12, z, 0.33, 0.49, 0.35, 0, 0);
      }
      for (let j = -6; j <= 6; j++) {
        let x = sign * side, z = j * 0.863;
        box(rail, x, 3.042, z, 0.135, 1.04, 0.135, 0, 2);
        if (j % 3 === 0) {
          box(stone, x, 2.84, z, 0.344, 0.61, 0.356, 0, 0);
          box(blush, x, 3.18, z, 0.396, 0.117, 0.399);
        }
        if (abs(j) === 6) {
          box(rail, x, 3.56, z, 0.146, 1.14, 0.14, 0, 2);
          part("lit", "#ffe190", x, 4.22, z, 0.38, 0.56, 0.38);
          part("hip", f, x, 4.62, z, 0.58, 0.38, 0.58);
          box(gold, x, 3.93, z, 0.49, 0.076, 0.49);
        }
      }
      for (let h of [2.83, 3.47]) box(rail, sign * side, h, 0, 0.153, 0.135, 10.48, 0, 2);
      box(blush, sign * 1.667, 2.45, 0, 0.132, 0.18, 10.96);
      for (let i of [-1, 1]) ivy(sign * 1.54, 0.36, 5.18 * i, 0.91);
    }
  }

  function rotunda(f) {
    for (let [h, w, d, c] of [[0.45, 6.4, 1.93, stone], [0.14, 6.72, 0.29, sand], [1.37, 6.7, 0.29, trim], [1.55, 6.43, 0.16, "#e7b587"]]) tube(c, 0, h, 0, w, d, 0);
    for (let j = 0; j < 28; j++) {
      let a = T * j / 28, x = 3.04 * sin(a), z = 3.04 * cos(a);
      if (cos(a) < 0.91) {
        box(stone, x, 1.81, z, 0.696, 0.48, 0.38, a, 0);
        if (j % 2 == 0) box(trim, x, 2.17, z, 0.375, 0.275, 0.39, a);
      }
    }
    for (let j = 0; j < 8; j++) {
      let a = T * (j + 0.5) / 8, x = 2.21 * sin(a), z = 2.21 * cos(a);
      tube(trim, x, 3.14, z, 0.324, 3.23, 0);
      for (let h of [1.82, 4.53]) {
        tube(sand, x, h, z, 0.568, 0.37, 0);
        tube(trim, x, h + 0.15, z, 0.612, 0.13);
      }
      if (j == 1 || j == 5) ivy(x, 1.65, z, 1.47);
    }
    tube(trim, 0, 4.77, 0, 5.56, 0.264);
    spire(0, 0, 4.94, 5.99, 2.01, f);
    tube(trim, 0, 6.87, 0, 0.95, 0.41);
    spire(0, 0, 7.04, 1.17, 1.57, f);
    for (let j = 0; j < 8; j++) {
      let a = 0.088 * j, z = 3.18 + 0.298 * j, x = 0.046 * j * j, y = 1.51 - j * 0.19;
      box(stone, x, (y - 0.41) / 2, z, 2.26, y + 0.41, 0.59, a, 0);
      box(trim, x, y, z, 2.39, 0.097, 0.54, a);
    }
  }

  function roseHouse(f) {
    block(0, 0, 4.85, 4.05, 5.94, wall, 2, true, 0, false);
    roof(0, 0, 4.85, 4.05, 5.94, f, 3.24);
    for (let k of [-1, 1]) {
      for (let j of [-1, 1]) box(trim, 2.398 * k, 2.97, 1.989 * j, 0.212, 5.96, 0.24);
      for (let z of [-2.094, 2.094]) {
        box(trim, k * 0.84, 3.14, z, 0.116, 5.46, 0.16);
        box(trim, 1.27 * k, 7.25, z, 3.78, 0.148, 0.25, 0, -1, -0.91 * k);
        box(trim, 0.62 * k, 7.12, z, 0.11, 1.89, 0.15);
      }
      box(wood, 2.51 * k, 3.04, 0, 0.148, 0.19, 4.32, 0, 2);
      ivy(k * 2.22, 0.05, 2.15, 1.65);
    }
    opening(face(0, 2.084, 0, 1.7, 2.17, 5.96), 0, 6.99);
    for (let j = 0; j < 13; j++) {
      let x = (j - 6) * 0.316;
      orb(j % 4 === 1 ? "#f794ab" : "#72874b", x, 3.13 - 0.26 * cos(x * 3), 2.179, 0.404, 0.343, 0.331);
    }
    box(stone, 1.43, 6.64, -1.03, 0.64, 3.59, 0.67, 0, 0);
    box(trim, 1.43, 8.34, -1.03, 0.84, 0.23, 0.81);
  }

  function lilyTower(f) {
    tower(0, 0, 1.94, 8.19, f, false, true, 4.62);
    for (let h of [3.03, 5.16]) tube(trim, 0, h, 0, 4.09, 0.169);
    for (let i = 0; i < 8; i++) {
      let a = (i + 0.5) * T / 8, x = 1.917 * sin(a), z = 1.917 * cos(a);
      box(trim, x, 4.14, z, 0.139, 7.56, 0.186, a);
      for (let j of [-1, 1]) box(trim, x + j * 0.296 * cos(a), 7.45, z - j * 0.296 * sin(a), 0.85, 0.123, 0.211, a, -1, 0.84 * j);
    }
    tube(cream, 0, 5.524, 0, 4.55, 0.236, 0);
    for (let j = 0; j < 24; j++) {
      let a = j * T / 24;
      box(trim, 2.165 * sin(a), 5.889, 2.165 * cos(a), 0.066, 0.67, 0.085, a);
      box(trim, 2.165 * sin(a), 6.228, 2.165 * cos(a), 0.589, 0.1, 0.137, a);
    }
    for (let j of [-1, 1]) ivy(1.22 * j, 0.19, 1.66, 1.33);
  }

  function lupines(f) {
    for (let j = 0; j < (quality === 0 ? 5 : 10); j++) {
      let x = rand() * 1.93 - 0.95, z = rand() * 1.24 - 0.612, h = 0.811 + rand() * 1.37, lean = (rand() - 0.5) * 0.263;
      blade("#5f8043", x, 0, z, 0.036, h, 0, lean, 6);
      let color = new C(j % 4 ? f : "#fbe2eb");
      for (let d = 0; d < 9; d++) {
        let y = 0.45 + 0.068 * d, w = 0.278 - 0.0167 * d, a = d * 2.4;
        part("ball", color.clone().lerp(new C("#fff1ee"), d * 0.071), x + lean * y + 0.064 * cos(a), y * h, z + 0.05 * sin(a), w, 0.207, w, a, 0, 0, 6);
      }
      for (let k = 0; k < 5; k++) blade(k % 2 ? "#51723e" : "#83a244", x, 0, z, 0.126, h * (0.22 + rand() * 0.24), k * 2.4, 0.59);
    }
  }
  // Every measure in this builder is local, in metres before uniform scaling.

  function plan6(o) {
    let round2 = o.k === 1, [w, d, h] = round2 ? [3.36, 3.36, 6.88] : o.k === 10 ? [4.37, 4.06, 6] : o.k === 11 ? [7, 4.9, 5.75] : [4.96, 3.82, 3.15];
    w *= o.wx || 1;
    d *= round2 ? o.wx || 1 : o.wz || 1;
    let r = o.rise ?? (round2 ? 4.536 : 2.629);
    if (o.rise == null) r = round2 ? 1.35 * w : 0.53 * w;
    return { w, d, h: o.high || h, r, l: o.lift || 0, round: round2, style: o.style || 0 };
  }

  function crafted(o) {
    return [0, 1, 10, 11].includes(o?.k);
  }

  function check6(o) {
    let vals = { wx: [0.57, 2.5], wz: [0.65, 2.6], high: [2.5, 14], rise: [0.45, 10], lift: [0, 9], style: [0, 3], wh: [0.25, 10], thick: [0.48, 2.3], cap: [0, 3] };
    for (let k in vals) if (o[k] != null && (!Number.isFinite(o[k]) || o[k] < vals[k][0] || o[k] > vals[k][1])) return false;
    return (o.style == null || Number.isInteger(o.style)) && (o.cap == null || Number.isInteger(o.cap)) && (!o.heights || Array.isArray(o.heights) && o.heights.length <= 5e4 && o.heights.every((x) => x == null || Number.isFinite(x) && x >= 0.1 && x <= 12));
  }
  // Open spans are formed by a series of stone wedges with a deeper keystone.

  function arcade6(w, d, top, circular) {
    let ring2 = [], ledge = top - 0.23;
    if (circular) {
      let count2 = max(5, ceil(w * pi / 2.6));
      for (let j = 0; j < count2; j++) ring2.push([sin(j * T / count2) * (w / 2 - 0.16), cos(j * T / count2) * (w / 2 - 0.16)]);
    } else {
      let corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (let j = 0; j < 4; j++) {
        let [x, z] = corners[j], [a, b] = corners[(j + 1) % 4], n = ceil((j % 2 ? d : w) / 3.7);
        for (let k = 0; k < n; k++) ring2.push([mix(x, a, k / n) * (w / 2 - 0.19), mix(z, b, k / n) * (d / 2 - 0.19)]);
      }
    }
    if (circular) {
      tube(stone, 0, ledge, 0, w + 0.22, 0.57, 0);
      tube(trim, 0, top + 0.012, 0, w + 0.37, 0.13);
    } else {
      box(stone, 0, ledge, 0, w + 0.18, 0.57, d + 0.18, 0, 0);
      box(trim, 0, top, 0, w + 0.35, 0.13, d + 0.35);
    }
    for (let j = 0; j < ring2.length; j++) {
      let [x, z] = ring2[j], [u, v2] = ring2[(j + 1) % ring2.length], a = atan2(u - x, v2 - z), span = hypot(u - x, v2 - z);
      let rad = (span - 0.33) * 0.5, up = min(rad, top * 0.42), y = top - up - 0.58;
      box(stone, x, top * 0.5 - 0.34, z, 0.405, top + 0.57, 0.405, a, 0);
      box(sand, x, 0.09, z, 0.59, 0.44, 0.59, a, 0);
      if (top < 1.2) continue;
      box(trim, x, y, z, 0.536, 0.22, 0.536, a);
      box(sand, x, y - 0.15, z, 0.472, 0.12, 0.472, a, 0);
      for (let k = 0; k < 11; k++) {
        let t = pi * (k + 0.5) / 11, U = rad * cos(t), Y = y + up * sin(t);
        let X = (x + u) / 2 + sin(a) * U, Z = (z + v2) / 2 + cos(a) * U;
        box(stone, X, (Y + ledge) / 2, Z, 0.38, ledge - Y, 0.028 + pi / 11 * rad * sin(t), a, 0);
        box(k === 5 ? trim : sand, X, Y, Z, 0.474, k === 5 ? 0.36 : 0.257, 0.056 + pi / 11 * hypot(rad * sin(t), up * cos(t)), a, 0, 0, atan2(up * cos(t), rad * sin(t)));
      }
    }
  }

  function battlement6(w, d, h, circle, rail) {
    if (circle) tube(trim, 0, h + 0.048, 0, w + 0.25, 0.2);
    else box(trim, 0, h + 0.048, 0, w + 0.25, 0.2, d + 0.25);
    let N2 = circle ? max(6, round(w * pi / (rail ? 0.44 : 1.04))) : 4;
    for (let i = 0; i < N2; i++) {
      let a = T * i / N2, along = i % 2 ? d : w, out = (i % 2 ? w : d) / 2;
      let n = circle ? 1 : ceil(along / (rail ? 0.45 : 1.08));
      for (let k = 0; k < n; k++) {
        let t = (k / n - 0.5) * along;
        if (circle) t = 0;
        let x = t * cos(a) + out * sin(a), z = -t * sin(a) + out * cos(a);
        box(stone, x, h + 0.43, z, rail ? 0.115 : 0.49, 0.62, rail ? 0.134 : 0.39, a, 0);
        if (rail) {
          let l = circle ? w * Math.tan(pi / N2) : along / n;
          box(sand, x + cos(a) * l * 0.5, h + 0.765, z - sin(a) * l * 0.5, l + 0.068, 0.14, 0.197, circle ? a + pi / N2 : a, 0);
        } else box(sand, x, h + 0.78, z, 0.54, 0.112, 0.435, a, 0);
      }
    }
  }

  function estate(o, f) {
    let { w, d, h, r, l, round: circ, style } = plan6(o), levels = clamp(Math.round(h / 3.18), 1, 5);
    let tall = style <= 1;
    if (circ) {
      if (style === 3) {
        // The lantern pavilion has no invisible wall in the middle.
        tube(sand, 0, -0.22, 0, w + 0.08, 0.55, 0);
        for (let i = 0; i < 8; i++) {
          let a = i * pi / 4, x = sin(a) * (w / 2 - 0.14), z = cos(a) * (w / 2 - 0.14);
          tube(stone, x, h / 2, z, 0.236, h, 0);
          tube(trim, x, h - 0.22, z, 0.38, 0.34);
          tube(sand, x, 0.26, z, 0.41, 0.45, 0);
          if (i % 2 === 1) ivy(x - 0.04, 0.16, z + 0.06, min(h * 0.38, 1.4));
        }
        tube(trim, 0, h - 0.14, 0, w + 0.13, 0.29);
        spire(0, 0, h, w + 0.68, r, f);
      } else {
        tower(0, 0, w / 2, h, f, style === 2, true, r);
        if (style === 1) {
          tube(trim, 0, h - 0.99, 0, w + 0.66, 0.18);
          battlement6(w + 0.49, w + 0.49, h - 0.95, true, true);
          for (let i = 0; i < 12; i++) {
            let a = T * i / 12;
            box(sand, sin(a) * w * 0.5, h - 1.28, cos(a) * w * 0.5, 0.21, 0.47, 0.54, a, 0);
          }
        }
        if (h >= 8.5) for (let j = 1; j < levels - 1; j++) {
          let count2 = max(3, floor(pi * w / 2.06));
          for (let i = 0; i < count2; i++) opening(0, (i + 0.5) * pi * w / count2, (j + 0.5) * h / levels);
          tube(sand, 0, h * j / levels, 0, w + 0.15, 0.117, 0);
        }
      }
    } else {
      let paint = o.k === 10 ? "#f4c18c" : wall;
      block(0, 0, w, d, h, paint, levels, true, 0, !o.stonework);
      if (style === 0) {
        roof(0, 0, w, d, h, f, r);
        if (o.stepped) {
          let n = clamp(ceil(max(w / 1.19, r / 0.54)), 3, 12), len = (w + 0.64) / (2 * n + 1);
          for (let j = -n; j <= n; j++) for (let side of [-1, 1]) {
            let a = r * (1 - abs(j) * len / (w / 2)), top = max(0.18, a + 0.59);
            let x = j * len, z = side * (d / 2 + 0.32);
            box(stone, x, h + top * 0.5 - 0.06, z, len + 0.012, top + 0.18, 0.265, 0, 0);
            box(trim, x, h + top + 0.059, z, len + 0.045, 0.141, 0.373);
            if (!j) box(sand, x, h + top + 0.196, z, len * 0.69, 0.153, 0.26, 0, 0);
          }
        }
      }
      if (style === 1) {
        part("hip", f, 0, h + r / 2, 0, w + 0.56, r, d + 0.56, 0, 0, 0, 1);
        box(shade(f, -0.16), 0, h, 0, w + 0.58, 0.158, d + 0.58);
        orb(gold, 0, h + r, 0, 0.238);
      }
      if (!tall) battlement6(w, d, h, false, style === 3);
      if (tall) {
        let cx = w * 0.28, cz = -d * 0.26, top = h + r * 0.78 + 0.86;
        box(sand, cx, (h + top) / 2 - 0.17, cz, 0.62, top - h + 0.48, 0.64, 0, 0);
        box(wood, cx, top, cz, 0.81, 0.19, 0.85);
        box(stone, cx, top - 0.166, cz, 0.728, 0.131, 0.749, 0, 0);
        box("#492f25", cx, top + 0.114, cz, 0.54, 0.069, 0.53);
        for (let j of [-1, 1]) {
          tube("#ad613c", cx + 0.152 * j, top + 0.192, cz, 0.21, 0.31, 0);
          tube("#894428", cx + 0.152 * j, top + 0.351, cz, 0.266, 0.087, 0);
        }
      }
      ivy(-w * 0.46, 0.17, d / 2 + 0.08, 1.18);
      if (o.k === 10) awning(0, 2.67, 2.83, 4.65, f);
      if (o.k === 11) {
        for (let s of [-1, 1]) {
          beam(s * 3, 1.45, 3.6, 0.21, 3.09, 0.21);
          beam(s * 3, 3.55, 3.6, 0.14, 1.06, 0.14);
        }
        box(wood, 0, 3, 3, 6.44, 0.21, 1.65, 0, 2);
        beam(0, 4, 3.66, 6.4, 0.15, 0.14);
        for (let i = -9; i <= 9; i++) beam(i * 0.31, 3.49, 3.66, 0.08, 1, 0.08);
      }
    }
    if (l > 1e-3) {
      for (let i = 1; i < buf.p.length; i += 3) buf.p[i] += l;
      for (let v2 of faces) v2.low += l;
      for (let fix of defaults) fix.y += l;
      arcade6(w, d, l, circ);
    }
  }
  const lacquer7 = "#bf4035", jade7 = "#397069", night7 = "#35334b", bone7 = "#fff0c7", dark7 = "#513240", chest7 = "#985139", brass7 = "#dfa04c";

  function round7(f, x, y, z, w, h = w, d = w, a = 0, l = 0) {
    part("knob", f, x, y, z, w, h, d, a, 0, l);
  }

  function strut7(f, x, y, z, X, Y, Z, s = 0.1, tex = 2) {
    let u = X - x, v2 = Y - y, b = Z - z;
    box(f, (x + X) / 2, (y + Y) / 2, (z + Z) / 2, s, hypot(u, v2, b), s, atan2(u, b), tex, 0, atan2(hypot(u, b), v2));
  }

  function disk7(f, x, y, z, w, t = 0.09, a = 0) {
    part("tube", f, x, y, z, w, t, w, a, pi / 2);
  }

  function rim7(f, x, y, z, r, s = 0.07, a = 0, n = 22) {
    for (let i = 0; i < n; i++) {
      let j = (i + 0.5) * T / n;
      box(f, x + r * cos(j) * cos(a), y + r * sin(j), z - r * cos(j) * sin(a), s, 2.05 * r * Math.tan(pi / n), s, a, -1, j);
    }
  }

  function cross7(x, y, z, s) {
    box(brass7, x, y, z, 0.13 * s, 1.15 * s, 0.13 * s);
    box(brass7, x, y + 0.16 * s, z, 0.76 * s, 0.13 * s, 0.13 * s);
  }

  function dais7(w, d, h = 0.16, x = 0, z = 0) {
    box(sand, x, h * 0.5 - 0.32, z, w, h + 0.64, d, 0, 0);
    box("#edd3a2", x, h, z, w + 0.1, 0.13, d + 0.1, 0, 0);
  }

  function steps7(x, z, w, n = 3, h = 0.19, y = 0) {
    for (let i = 0; i < n; i++) box(i % 2 ? stone : "#dfbf96", x, y + (i + 1) * h * 0.5, z - i * 0.285, w - i * 0.13, h * (i + 1), 0.48, 0, 0);
  }

  function pillars7(x, z, w, base, h, n, f = trim) {
    for (let i = 0; i < n; i++) {
      let X = x + w * (i / (n - 1) - 0.5);
      tube(f, X, base + h / 2, z, 0.29, h, 0);
      for (let s of [0, h - 0.21]) {
        tube(sand, X, base + s + 0.1, z, 0.443, 0.23, 0);
        box(trim, X, base + s + 0.11, z, 0.49, 0.094, 0.49);
      }
    }
    box(f, x, base + h, z, w + 0.54, 0.24, 0.48);
  }

  function rail7(x, y, z, w, f = wood, a = 0) {
    let n = ceil(w / 0.46);
    for (let j = 0; j <= n; j++) {
      let t = (j / n - 0.5) * w, l = j % 4 === 0 || j === n;
      box(f, x + t * cos(a), y + 0.401, z - t * sin(a), l ? 0.14 : 0.068, l ? 0.92 : 0.754, l ? 0.14 : 0.068, a, 2);
    }
    for (let h of [0.18, 0.759]) box(f, x, y + h, z, w + 0.18, 0.114, 0.142, a, 2);
  }

  function lantern7(x, y, z, s = 1, red = true) {
    let col = red ? "#da4132" : "#efc16e";
    for (let j of [-1, 1]) {
      tube(dark7, x, y + j * s * 0.31, z, 0.292 * s, 0.093 * s);
      tube(col, x, y + j * s * 0.232, z, 0.412 * s, 0.11 * s);
    }
    part("lit", "#ffd77a", x, y, z, 0.34 * s, 0.48 * s, 0.34 * s);
    for (let j = 0; j < 6; j++) {
      let a = T * j / 6;
      part("bud", col, x + 0.208 * s * sin(a), y, z + 0.208 * s * cos(a), 0.14 * s, 0.64 * s, 0.16 * s, a);
    }
    tube(brass7, x, y - 0.443 * s, z, 0.052 * s, 0.22 * s);
  }

  function pot7(x, y, z, s = 1, f = "#ed7485") {
    tube("#ad533e", x, y + 0.23 * s, z, 0.47 * s, 0.48 * s);
    tube("#e09660", x, y + 0.42 * s, z, 0.58 * s, 0.12 * s);
    for (let i = 0; i < 8; i++) {
      let t = i * 2.4, r = 0.228 * s;
      part("leaf", i % 2 ? "#57723d" : "#79964e", x + r * cos(t), y + s * 0.58, z + r * sin(t), s * 0.24, s * 0.5, s * 0.27, -t, 0, -0.79, 6);
      orb(i % 3 ? f : bone7, x + 0.23 * s * sin(t), y + (0.708 + i * 0.025) * s, z + 0.26 * s * cos(t), s * 0.223);
    }
  }

  function vase7(x, y, z, s = 1, f = jade7) {
    round7(f, x, y + 0.28 * s, z, 0.45 * s, 0.54 * s, 0.45 * s);
    tube(f, x, y + 0.547 * s, z, 0.212 * s, 0.297 * s);
    tube(brass7, x, y + 0.683 * s, z, 0.24 * s, 0.083 * s);
  }

  function barrel7(x, y, z, s = 1) {
    tube("#a66840", x, y + 0.45 * s, z, 0.774 * s, 0.9 * s, 2);
    for (let l of [0.11, 0.68, 0.84]) tube("#534047", x, y + l * s, z, 0.812 * s, 0.068 * s);
  }

  function stack7(x, y, z, s = 1) {
    box(stone, x, y - 0.71 * s, z, 0.68 * s, 1.7 * s, 0.65 * s, 0, 0);
    box(chest7, x, y + 0.049 * s, z, 0.88 * s, 0.21 * s, 0.83 * s, 0, 0);
    box(night7, x, y + 0.16 * s, z, 0.6 * s, 0.094 * s, 0.54 * s);
  }

  function canopy7(x, y, z, w, d, col, striped = true) {
    let n = ceil(w / 0.42);
    for (let j = 0; j < n; j++) {
      let X = x + ((j + 0.5) / n - 0.5) * w, f = j % 2 && striped ? bone7 : col;
      box(f, X, y, z, w / n + 6e-3, 0.082, d, 0, -1, 0, 0.256);
      box(f, X, y - d * 0.13 - 0.065, z + d * 0.48, w / n, 0.24, 0.085);
      round7(f, X, y - d * 0.13 - 0.158, z + d * 0.48, w / n, 0.197, 0.082);
    }
    for (let sign of [-1, 1]) {
      let X = x + sign * (w * 0.5 - 0.13);
      beam(X, y * 0.5 - 0.075, z + d * 0.48, 0.12, y - 0.21, 0.12);
      orb(brass7, X, y - d * 0.13 + 0.109, z + d * 0.48, 0.21);
    }
  }

  function lightWindow7(x, y, z, w, h, col = "#899fac", a = 0) {
    function pane(f, u, b, v2, d, r, pattern) {
      part(pattern ? "glass" : "box", f, x + u * cos(a) + v2 * sin(a), y + b, z - u * sin(a) + v2 * cos(a), d, r, 0.07, a, 0, 0, pattern ? 4.24 : 2);
    }
    pane(wood, 0, 0, 0, w + 0.14, h + 0.18);
    pane(col, 0, 0, 0.061, w, h, true);
    for (let i = -1; i <= 1; i++) pane(wood, i * w * 0.33, 0, 0.08, 0.04, h);
    pane(wood, 0, 0.04, 0.085, w, 0.055);
  }

  function rose7(x, y, z, r) {
    disk7(night7, x, y, z, 2.24 * r);
    disk7("#34435b", x, y, z + 0.065, 2 * r);
    for (let j = 0; j < 12; j++) {
      let a = j * T / 12;
      part("vault", j % 2 ? "#b878a3" : "#58aebe", x + 0.585 * r * sin(a), y + 0.585 * r * cos(a), z + 0.127, r * 0.245, r * 0.685, 0.06, 0, 0, -a, 4.46);
    }
    rim7(trim, x, y, z + 0.119, r, 0.159 * r);
    rim7(brass7, x, y, z + 0.142, 0.79 * r, 0.046);
    disk7(brass7, x, y, z + 0.16, 0.55 * r);
    disk7("#f2d595", x, y, z + 0.22, 0.36 * r);
  }

  function gable7(x, z, w, d, h, f, r = w * 0.55) {
    roof(x, z, w, d, h, f, r);
    for (let j of [-1, 1]) box(shade(f, -0.25), x + j * (w * 0.5 + 0.24), h - 0.12, z, 0.163, 0.154, d + 0.81, 0, 1);
  }

  function hip7(x, y, z, w, d, r, f) {
    part("hip", f, x, y + r / 2, z, w, r, d, 0, 0, 0, 1);
    box(shade(f, -0.27), x, y - 0.045, z, w + 0.06, 0.17, d + 0.06);
    for (let i of [-1, 1]) for (let j of [-1, 1]) strut7(shade(f, 0.13), x + i * w / 2, y, z + j * d / 2, x, y + r, z, 0.12, 1);
  }

  function pennant7(x, y, z, s = 1, f = "#ce3d59") {
    tube(brass7, x, y + 0.904 * s, z, 0.065, 1.92 * s);
    for (let i = 0; i < 7; i++) {
      let t = i / 7;
      box(f, x + (i + 0.5) * 0.194 * s, y + (1.51 + 0.111 * sin(t * 6)) * s, z + 0.11 * sin(t * 5), 0.219 * s, (0.632 - 0.428 * t) * s, 0.065, 0, 6);
    }
    orb(gold, x, y + 1.87 * s, z, 0.185 * s);
  }

  function lak7() {
    return "#ce3d59";
  }
  // The pagoda roof consists of a sweep of nested rectangular rings, rising at each corner.

  function eave7(x, y, z, w, d, r, f) {
    let rows = 5, cols = 10, base = buf.p.length / 3;
    let pt = (side, j, i) => {
      let t = i / rows, u = j / cols * 2 - 1, ex = 1 - 0.78 * t, a = (side % 2 === 0 ? u : 1) * (side > 1 ? -1 : 1), b = (side % 2 === 0 ? 1 : -u) * (side > 1 ? -1 : 1);
      return [x + w * a * ex / 2, y + r * (t * t * 0.72 + t * 0.28) + 0.112 * r * Math.pow(u, 4) * (1 - t), z + d * b * ex / 2];
    };
    for (let side = 0; side < 4; side++) {
      let c = new C(f);
      for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
        let q = pt(side, j, i), col = c.clone().multiplyScalar((0.81 + i * 0.05) * (j % 2 ? 0.94 : 1.09)), k = buf.p.length / 3;
        buf.p.push(...q);
        buf.uv.push(j / cols * 1.51, -i / rows);
        buf.pat.push(1);
        buf.c.push(col.r, col.g, col.b);
        if (i < rows && j < cols) {
          buf.idx.push(k, k + 1, k + cols + 1, k + 1, k + cols + 2, k + cols + 1);
          buf.ids.push(-1, -1);
        }
      }
      for (let j = 0; j < cols; j++) {
        let p = pt(side, j, 0), q = pt(side, j + 1, 0);
        strut7(shade(f, -0.36), ...p, ...q, 0.19, 1);
        p[1] -= 0.107;
        q[1] -= 0.107;
        strut7(brass7, ...p, ...q, 0.077);
      }
      for (let i = 0; i < rows; i++) strut7(shade(f, 0.36), ...pt(side, 0, i), ...pt(side, 0, i + 1), 0.167, 1);
      let [a, b, c1] = pt(side, 0, 0);
      orb(gold, a, b + 0.1, c1, 0.235);
    }
    box(shade(f, -0.21), x, y + r, z, w * 0.231, 0.18, d * 0.231, 0, 1);
  }

  function crest7(x, y, z, s = 1) {
    box("#a9274f", x, y, z, 0.91 * s, 1.33 * s, 0.085);
    part("bud", "#a9274f", x, y - 0.64 * s, z, 1.21 * s, 0.77 * s, 0.073);
    box(gold, x, y + 0.03 * s, z + 0.075, 0.4 * s, 0.4 * s, 0.082, 0, -1, pi / 4);
    beam(x, y + 0.712 * s, z, 1.24 * s, 0.096, 0.15);
  }

  function shrine7(x, z, w, d, h, f, y = 0, entry = true) {
    block(x, z, w, d, h, wall, 1, entry, y);
    for (let s of [-1, 1]) for (let u of [-1, 1]) {
      box(lacquer7, x + w * 0.5 * s, y + h * 0.5, z + d * 0.5 * u, 0.275, h, 0.275, 0, 2);
      box(brass7, x + w * 0.5 * s, y + 0.269, z + d * 0.5 * u, 0.3, 0.165, 0.3);
    }
    box(lacquer7, x, y + h - 0.23, z, w + 0.57, 0.321, d + 0.58, 0, 2);
    box(wood, x, y + h - 0.081, z, w + 0.98, 0.16, d + 0.88);
    eave7(x, y + h, z, w + 1.66, d + 1.58, h * 0.62, f);
    for (let s of [-1, 1]) lantern7(x + s * (w * 0.5 - 0.28), y + h - 0.71, z + d * 0.5 + 0.49, 0.943);
  }

  function belfry7(x, z, w, h, f) {
    for (let i of [-1, 1]) for (let j of [-1, 1]) box(stone, x + i * w * 0.417, h + 1.32, z + j * w * 0.417, 0.32, 2.61, 0.32, 0, 0);
    tube(brass7, x, h + 1.25, z, 0.966, 0.94);
    tube(brass7, x, h + 0.81, z, 1.19, 0.159);
    orb(dark7, x, h + 0.69, z, 0.29);
    beam(x, h + 2, z, 0.104, 1.04, 0.121);
    box(trim, x, h + 2.41, z, w + 0.08, 0.23, w + 0.08);
    hip7(x, h + 2.48, z, w + 0.45, w + 0.45, 3.753, f);
    cross7(x, h + 6.73, z, 1.28);
  }

  function dome7(x, y, z, w, f) {
    part("knob", f, x, y, z, w, w * 0.78, w, 0, 0, 0, 1);
    for (let i = 0; i < 6; i++) {
      let a = pi * i / 6;
      for (let j = 0; j < 11; j++) {
        let point = (t) => [x + 0.5 * w * cos(t) * cos(a), y + 0.39 * w * sin(t), z - 0.5 * w * cos(t) * sin(a)];
        strut7(brass7, ...point(j * pi / 11), ...point((j + 1) * pi / 11), 0.105);
      }
    }
    for (let j of [0, 0.19]) tube(brass7, x, y + j, z, w + 0.31, 0.106);
  }

  function landmark7(k, f) {
    if (k === 56) {
      dais7(17.16, 11.28, 0.41);
      // The keep and front gate are offset, with two lower curtain walls between spires.
      block(0, -1.31, 8.9, 5.75, 9.35, stone, 3, false, 0.4, false);
      hip7(0, 9.74, -1.31, 9.76, 6.55, 4.71, f);
      tower(0, -2.7, 1.875, 14.07, f, false, false, 4.99);
      for (let j of [-1, 1]) {
        block(j * 5.43, 1.56, 4.3, 5.9, 4.38, stone, 1, false, 0.37, false);
        hip7(j * 5.43, 4.77, 1.56, 4.92, 6.49, 2.62, f);
        tower(j * 6.74, -3.55, 1.86, 9.61, f, false, false, 5.38);
        tower(j * 6.99, 3.8, 1.782, 7.24, f, false, false, 4.03);
        tower(j * 3.048, 4.074, 1.17, 8.23, f, false, false, 3.82);
        crest7(j * 2.98, 5.05, 5.31, 1.16);
        for (let i = 0; i < 5; i++) box(trim, j * (4.43 + 0.43 * i), 4.54, 4.54, 0.28, 0.51, 0.35);
        pennant7(j * 6.74, 15, -3.55, 1.062);
        pot7(j * 2.01, 0.46, 5.65, 1.24);
      }
      block(0, 3.369, 4.52, 3.87, 5.41, stone, 2, true, 0.4, false);
      gable7(0, 3.37, 4.74, 3.96, 5.81, f, 2.47);
      rose7(0, 6.61, 5.451, 0.52);
      steps7(0, 6.56, 4.66, 4, 0.132);
    }
    if (k === 57) {
      dais7(11.62, 10.76, 0.72);
      for (let i = 0; i < 4; i++) {
        let w = 10 - i * 1.83, d = 8.51 - i * 1.562, y = 0.784 + i * 4.01;
        box(wood, 0, y, 0, w + 1.86, 0.225, d + 1.86, 0, 2);
        shrine7(0, 0, w, d, 3.23, f, y, !i);
        for (let j of [-1, 1]) {
          rail7(j * (w / 2 + 0.705), y, 0, d + 1.49, lacquer7, pi / 2);
          if (i) rail7(0, y, j * (d / 2 + 0.72), w + 1.44, lacquer7);
          else rail7(j * 3.69, y, 4.97, 4.02, lacquer7);
        }
      }
      tube(brass7, 0, 19.05, 0, 0.166, 3.01);
      for (let i = 0; i < 6; i++) tube(gold, 0, 18.27 + i * 0.317, 0, 0.86 - i * 0.106, 0.115);
      orb(brass7, 0, 20.54, 0, 0.447);
      steps7(0, 6.55, 3.9, 5, 0.172);
    }
    if (k === 58) {
      dais7(13.99, 7.95, 0.39);
      block(0, -0.19, 9.68, 6.03, 6.38, wall, 2, true, 0.45, false);
      box(trim, 0, 3.62, -0.19, 10.02, 0.271, 6.45);
      hip7(0, 6.83, -0.19, 10.32, 6.879, 3.4, f);
      for (let i of [-1, 1]) {
        block(i * 5.094, 0.35, 3.83, 6.96, 7.11, stone, 2, false, 0.45, false);
        hip7(5.094 * i, 7.56, 0.35, 4.657, 7.82, 3.56, f);
        stack7(i * 5.09, 10.436, -0.74, 1.22);
        for (let l of [0, 1]) {
          let x = i * (4.12 + l * 1.97);
          box(trim, x, 4.12, 3.883, 0.172, 7.33, 0.25);
          pot7(x, 0.479, 4.2, 1.29, "#bc558c");
        }
        rail7(i * 5.06, 3.96, 4.046, 3.891, dark7);
        box(trim, i * 5.06, 3.913, 3.99, 4.25, 0.223, 0.81);
        box(cream, i * 2.02, 7.373, 2.27, 1.37, 1.62, 1.398);
        hip7(i * 2.02, 8.18, 2.27, 1.72, 1.59, 1.11, f);
        lightWindow7(i * 2.02, 7.505, 3.002, 0.86, 0.92);
      }
      pillars7(0, 4.01, 5.12, 0.37, 6.485, 4);
      box(trim, 0, 6.89, 3.418, 5.88, 0.313, 2.04);
      gable7(0, 3.306, 5.59, 1.854, 7, f, 1.72);
      rose7(0, 7.616, 4.321, 0.357);
      rail7(0, 3.64, 4.11, 5.21, dark7);
      steps7(0, 4.823, 4.27, 3, 0.166);
    }
    if (k === 59) {
      dais7(12.76, 11.79, 0.37);
      block(0, -2.832, 11.34, 4.69, 6.24, wall, 2, true, 0.42, false);
      hip7(0, 6.66, -2.832, 12.31, 5.579, 2.86, f);
      block(-3.796, 0.465, 3.93, 5.44, 6.97, wall, 2, false, 0.42, false);
      hip7(-3.796, 7.39, 0.465, 4.72, 6.13, 2.66, f);
      box(trim, 1.93, 3.736, 0.251, 7.604, 0.22, 2.52);
      pillars7(1.91, 1.396, 7.395, 0.455, 3.168, 5);
      rail7(1.94, 3.85, 1.435, 7.576);
      box("#87c6bf", 1.96, 0.454, 3.711, 6.87, 0.065, 3.31);
      for (let i = 0; i < 9; i++) box("#bbe6d7", -0.83 + i * 0.72, 0.49, 2.81 + sin(i * 5) * 0.723, 0.63, 0.022, 0.073, i * 0.26);
      for (let i of [-1, 1]) {
        box(trim, 1.96, 0.57, 3.711 + 1.78 * i, 7.18, 0.229, 0.24);
        box(trim, 1.96 + i * 3.54, 0.57, 3.711, 0.26, 0.229, 3.62);
        pot7(-3.83 + i * 1.55, 0.45, 4.018, 1.388);
        for (let j of [-1, 1]) beam(-3.77 + i * 1.626, 1.912, 4.528 + j * 0.96, 0.141, 3.1, 0.141);
      }
      for (let i = 0; i < 9; i++) beam(-5.65 + 0.47 * i, 3.54, 4.48, 0.179, 0.17, 2.67);
      ivy(-5.43, 1.156, 5.498, 1.47);
    }
    if (k === 60) {
      dais7(8.8, 10.818, 0.348);
      block(0, -0.423, 4.803, 9.606, 7.368, stone, 2, false, 0.369, false);
      gable7(0, -0.423, 4.955, 9.869, 7.737, f, 4.148);
      for (let j of [-1, 1]) {
        block(j * 3.24, -0.667, 1.98, 8.801, 4.41, stone, 1, false, 0.37, false);
        gable7(j * 3.24, -0.667, 2.14, 8.93, 4.78, f, 1.666);
        for (let i = 0; i < 5; i++) box(sand, j * 4.202, 2.916, i * 2.08 - 4.91, 0.625, 5.068, 0.453, 0, 0);
        box(trim, j * 1.951, 4.19, 4.472, 0.349, 7.76, 0.469);
        lantern7(j * 1.67, 2.341, 5.983, 1.2, false);
      }
      rose7(0, 8.484, 4.619, 1.134);
      cross7(0, 12.54, 4.62, 1.242);
      block(0, 4.752, 3.65, 2.4, 3.421, stone, 1, true, 0.359, false);
      gable7(0, 4.752, 3.72, 2.412, 3.78, f, 2.117);
      steps7(0, 6.55, 3.81, 3, 0.144);
      block(-2.63, -2.995, 3.16, 3.221, 10.798, stone, 3, false, 0, false);
      belfry7(-2.63, -2.995, 3.17, 10.797, f);
      for (let i = 0; i < defaults.length; i++) if (!defaults[i].door) defaults[i].design = "rose";
    }
    if (k === 61) {
      tower(0, 0, 3.29, 6.11, f, true);
      dome7(0, 6.624, 0, 7.297, f);
      for (let j of [-1, 1]) {
        rim7(brass7, 0, 9.697, 0, 1.48, 0.08, j * 0.61);
        crest7(j * 2.133, 4.3, 2.72);
      }
      orb(gold, 0, 9.895, 0, 0.71);
      part("tube", "#c38a53", 1.03, 8.657, 1.94, 0.816, 4.686, 0.816, 0.487, 0.965);
      part("tube", night7, 1.635, 9.316, 3.112, 0.965, 0.64, 0.965, 0.487, 0.965);
      steps7(0, 4, 2.71, 2, 0.146);
    }
    if (k === 77) {
      block(0, 0, 8.89, 6.282, 5.783, wall, 2);
      gable7(0, 0, 9.06, 6.4, 5.78, f, 3.98);
      box(wood, 0, 3.12, 3.516, 9.544, 0.283, 1.12, 0, 2);
      rail7(0, 3.239, 4.105, 9.378);
      for (let i of [-1, 1]) {
        crest7(3.37 * i, 2.113, 3.64, 1.42);
        beam(i * 2.17, 1.52, 3.99, 0.245, 3.19, 0.245);
        strut7("#eee0bd", i * 1.263, 6.518, 3.624, -i * 1.27, 8.48, 3.624, 0.173, 0);
        box(brass7, i * 1.116, 6.687, 3.67, 0.822, 0.135, 0.13, 0, -1, i * 0.853);
        lantern7(i * 1.842, 2.41, 3.993, 1.13, false);
        barrel7(4.11 * i, 0.07, 3.99);
      }
      crest7(0, 7.44, 3.774, 1.17);
      stack7(-3.57, 8.544, -1.541, 1.478);
    }
    if (k === 78) {
      block(0, -0.5, 7.73, 6.2, 7.58, stone, 2, true, 0, false);
      hip7(0, 7.58, -0.5, 8.619, 7.18, 3.82, f);
      tower(-2.819, 1.762, 1.52, 9.27, f, false, false, 5.81);
      for (let j = 0; j < 5; j++) {
        let y = 0.347 + 0.486 * j;
        beam(2.89, y, 2.96, 2.315, 0.11, 0.667);
        for (let i = 0; i < 10; i++) box([jade7, brass7, lacquer7, dark7, "#528598"][(i * 2 + j) % 5], 1.91 + 0.212 * i, y + 0.223, 3, 0.203, 0.392 - 0.078 * sin(i * 5), 0.326, 0, 2);
      }
      canopy7(2.702, 3.34, 3.237, 2.75, 1.63, f, false);
      for (let j of [-1, 1]) {
        box(bone7, j * 0.61, 8.562, 2.36, 1.213, 1.272, 0.28, j * 0.222, -1, 0.17 * j);
        box("#9b594b", j * 0.63, 8.554, 2.18, 1.311, 1.39, 0.152, j * 0.222, -1, 0.17 * j);
      }
      for (let w of defaults) if (!w.door && w.y > 3) w.design = "rose";
    }
    if (k === 79) {
      block(0, 0, 10.426, 5.835, 5.94, stone, 2, true, 0, false);
      hip7(0, 5.94, 0, 11.416, 6.75, 3.171, f);
      block(0, 1.971, 3.518, 3.608, 9.175, wall, 3, true, 0, false);
      box(trim, 0, 9.2, 1.971, 4.11, 0.243, 4.09);
      hip7(0, 9.277, 1.971, 4.51, 4.514, 3.813, f);
      disk7(dark7, 0, 7.674, 4.074, 2.618, 0.35);
      disk7(bone7, 0, 7.674, 4.29, 2.296, 0.114);
      for (let i = 0; i < 12; i++) {
        let a = i * pi / 6;
        box(dark7, 0.894 * sin(a), 7.674 + 0.894 * cos(a), 4.364, 0.074, 0.206, 0.073, 0, -1, -a);
      }
      orb(brass7, 0, 7.674, 4.483, 0.17);
      for (let j of [-1, 1]) {
        crest7(j * 3.579, 4.23, 3.348, 1.575);
        pot7(j * 2.241, 0.12, 3.652, 1.37);
      }
      pennant7(0, 13.015, 2, 1);
    }
  }

  function booth7(x, z, w, f, item = 0) {
    box(wood, x, 0.47, z, w, 0.879, 0.973, 0, 2);
    box("#b37642", x, 0.96, z, w + 0.179, 0.165, 1.211, 0, 2);
    for (let i = 0; i < 10; i++) beam(x + (i - 4.5) * (w / 10), 0.524, z + 0.509, 0.082, 0.815, 0.067);
    canopy7(x, 2.572, z - 0.494, w + 0.26, 2.33, f);
    for (let s of [-1, 1]) beam(x + s * w / 2, 1.293, z - 1.343, 0.119, 2.94, 0.128);
    if (item === 2) for (let i = -2; i <= 2; i++) vase7(x + i * 0.594, 1.037, z, 0.8 + 0.49 * abs(cos(i * 8)), [jade7, "#9553a2", "#df7b44", "#af4565", "#4f7fa5"][i + 2]);
    else if (item === 3) for (let i = -2; i <= 2; i++) pot7(x + i * 0.521, 1.02, z, 0.77, ["#e66c6f", "#c292d8", "#ed9e36"][abs(i)]);
    else if (item === 4) for (let i = -4; i <= 4; i++) {
      beam(x + i * 0.407, 1.233, z, 0.034, 0.736, 0.033);
      for (let j = 0; j < 3; j++) orb([bone7, "#f2949f", "#85ae52"][j], x + i * 0.407, 1.233 + 0.168 * j, z, 0.21);
    }
    else for (let i = -3; i <= 3; i++) for (let j = 0; j < 3; j++) {
      let X = x + i * w / 7.68, Z = z + (j - 1) * 0.349;
      if (item === 1) {
        round7("#c77532", X, 1.14, Z, 0.369, 0.239, 0.342);
        for (let l of [-1, 1]) box("#fad086", X + l * 0.075, 1.239, Z, 0.052, 0.033, 0.167, 0.39);
      } else orb(["#cc372d", "#6cab43", "#e9ac34"][i < 0 ? 0 : i < 2 ? 1 : 2], X, 1.154, Z, 0.339, 0.309, 0.311);
    }
    lantern7(x - w * 0.374, 2.024, z + 0.666, 0.692, true);
  }

  function shop7(k, f) {
    if (k === 62) {
      dais7(12.93, 8.97, 8e-3);
      for (let j = -1; j <= 1; j++) booth7(4.244 * j, -1.26, 3.726, [f, jade7, "#da963d"][j + 1], j + 1);
      for (let j of [-1, 1]) {
        let x = j * 6.042;
        beam(x, 2.046, 1.8, 0.124, 4.25, 0.13);
        barrel7(x, 0.173, 2.099);
        pot7(x, 0.086, 0.923, 1.12);
        barrel7(5.97 * j, 0, -3.573, 1.159);
      }
      for (let i = 0; i < 21; i++) {
        let x = i * 0.576 - 6.048, y = 3.51 + 0.62 * (x / 6) ** 2;
        strut7(wood, x, y, 1.8, x + 0.59, 3.51 + 0.62 * ((x + 0.59) / 6) ** 2, 1.8, 0.045);
        if (i % 3 === 1) lantern7(x, y - 0.351, 1.81, 0.869, i % 2 === 0);
        else part("bud", i % 2 ? jade7 : brass7, x, y - 0.21, 1.8, 0.584, 0.667, 0.088);
      }
      return;
    }
    if (k === 82) {
      booth7(0, 0, 4.037, f, 4);
      for (let j of [-1, 1]) {
        let x = 2.142 * j;
        rim7(wood, x, 0.681, 0.023, 0.623, 0.117, pi / 2, 16);
        disk7(chest7, x, 0.681, 0, 0.27, 0.26, pi / 2);
        for (let l = 0; l < 5; l++) strut7(wood, x, 0.681, 0.023, x, 0.681 + 0.602 * sin(l * T / 5), 0.6 * cos(l * T / 5), 0.071);
      }
      for (let j = -1; j <= 1; j++) {
        tube(wood, j * 1.19, 0.276, 1.53, 0.24, 0.55);
        tube(lacquer7, j * 1.19, 0.602, 1.53, 0.605, 0.119);
      }
      return;
    }
    const height2 = k === 66 ? 6.68 : k === 65 ? 3.66 : 5.815;
    let w = k === 67 ? 4.848 : k === 65 ? 4.982 : 5.585;
    block(0, -0.913, w, 4.166, height2, wall, k === 65 ? 1 : 2);
    if (k === 66) hip7(0, height2, -0.92, 6.491, 5.133, 3.217, f);
    else gable7(0, -0.913, w, 4.167, height2, f, k === 65 ? 2.33 : 2.925);
    if (k === 65) {
      stack7(-1.741, 6.07, -1.55, 1.717);
      box(stone, -2.545, 1.372, 1.956, 2.108, 2.999, 1.846, 0, 0);
      part("oak", night7, -2.57, 1.082, 2.912, 1.4, 1.752, 0.073);
      for (let j = -2; j <= 2; j++) part("cone", j % 2 ? "#ffd468" : "#ef7226", -2.566 + j * 0.214, 0.634, 3.002, 0.404, 1.21 - 0.21 * abs(j), 0.367);
      part("lit", "#ff943a", -2.58, 0.44, 3.056, 1.241, 0.397, 0.212);
      tube(chest7, 0.56, 0.39, 2.694, 0.893, 0.75, 2);
      box(night7, 0.56, 0.95, 2.685, 0.754, 0.523, 0.559);
      box("#645c66", 0.56, 1.29, 2.68, 1.436, 0.203, 0.721);
      canopy7(2.199, 3.086, 1.99, 3.22, 2.71, f, false);
      for (let j = 0; j < 3; j++) {
        barrel7(3.28, 0, j * 1.1 - 1.266);
        box("#a4b2b8", 2.786 + j * 0.32, 1.019, 2.86, 0.19, 1.46, 0.116);
        box(brass7, 2.786 + j * 0.32, 1.613, 2.86, 0.391, 0.097, 0.118);
      }
    } else {
      let col = k === 63 ? lacquer7 : k === 64 ? "#da8535" : f;
      canopy7(0, 3.13, 2.106, w + 0.32, 2.311, col, k !== 63);
      if (k === 63) {
        for (let j = -3; j <= 3; j++) {
          box(lacquer7, j * 0.804, 2.452, 3.24, 0.79, 0.789, 0.05);
          disk7(bone7, j * 0.804, 2.451, 3.276, 0.33, 0.026);
        }
        for (let j of [-1, 1]) lantern7(j * 2.572, 2.144, 3.321, 1.45);
        part("cone", "#f2e9d6", 0, 6.56, 1.551, 2.335, 1.562, 2.31, 0, pi);
        tube("#c34e33", 0, 7.263, 1.551, 2.395, 0.143);
        for (let j = 0; j < 6; j++) round7("#e7bc69", 0.632 * sin(j * 6.85), 7.39, 1.55 + 0.485 * cos(j * 0.893), 0.751, 0.409, 0.522);
        for (let j of [0, 1]) strut7(wood, 0.36, 7.37, 1.68, 1.41 + j * 0.316, 9.141, 1.613, 0.094);
        box(wood, 0, 0.62, 1.981, 4.91, 1.182, 0.739, 0, 2);
        for (let j = -2; j <= 2; j++) {
          tube(cream, j * 0.996, 1.315, 1.93, 0.42, 0.232);
          tube(lacquer7, j * 0.996, 0.489, 2.878, 0.536, 0.139);
          tube(wood, j * 0.996, 0.24, 2.875, 0.172, 0.458);
        }
      }
      if (k === 64) {
        stack7(-1.78, 8.206, -2.106, 1.422);
        for (let i of [-1, 1]) rim7("#dd883a", i * 0.451, 6.823, 1.728, 0.641, 0.274, 0.021, 13);
        for (let i of [-1, 1]) strut7("#cc752e", i * 0.694, 6.338, 1.711, -i * 0.541, 7.19, 1.819, 0.227);
        booth7(-1.74, 2.458, 2.152, col, 1);
        barrel7(2.218, 0.07, 2.784);
      }
      if (k === 66) {
        tower(-2.114, -2.071, 1.034, 6.573, f, false, false, 4.204);
        round7("#76cbbb", 0, 7.687, 1.116, 1.963, 2.132, 1.841);
        tube("#76b7bc", 0, 8.775, 1.116, 0.779, 1.163);
        tube(brass7, 0, 9.28, 1.116, 0.98, 0.268);
        tube(wood, 0, 9.477, 1.116, 0.728, 0.327);
        for (let j of [-1, 1]) {
          barrel7(j * 1.694, 0.044, 2.73, 1.457);
          for (let a = -1; a <= 1; a++) vase7(j * 1.694 + a * 0.307, 1.361, 2.731, 0.676 + 0.26 * (a === 0), ["#87b6bb", "#ab74b6", "#f4ab53"][a + 1]);
          part("bud", "#937ac7", j * 2.474, 1.69, 2.143, 0.629, 2.096, 0.81);
        }
      }
      if (k === 67) {
        for (let j of [-1, 1]) {
          for (let i = 0; i < 4; i++) {
            beam(3.223 * j, 1.04 + i * 0.207, 2.726 - i * 1.218, 1.723, 0.134, 1.138);
            for (let t of [-1, 1]) pot7(j * 3.219 + t * 0.366, 1.12 + i * 0.207, 2.72 - i * 1.218, 1.174, ["#da779c", "#da9563", "#a088da", "#c9396e"][i]);
          }
          for (let t = 0; t < 3; t++) pot7((1.197 + t * 0.684) * j, 0.084, 2.826, 0.957, "#da5884");
          ivy(2.421 * j, 0.208, 1.231, 1.7);
        }
        for (let i = 0; i < 8; i++) orb("#fb9d97", 0.633 * sin(i * pi / 4), 6.792 + 0.613 * cos(i * pi / 4), 1.749, 0.683, 0.678, 0.41);
        orb(gold, 0, 6.792, 1.835, 0.826);
      }
    }
  }

  function garden7(k, f) {
    if (k === 68) {
      dais7(10.584, 6.19, 0.096, 0, -1.944);
      box("#a25c39", 0, 1.848, -4.491, 10.034, 3.943, 0.236, 0, 2);
      for (let i = -2; i <= 2; i++) {
        for (let t of [-1, 1]) {
          let z = t * 2.688 - 1.941;
          beam(i * 2.494, 1.941, z, 0.264, 3.942, 0.237);
          if (t > 0) {
            strut7(wood, i * 2.494, 2.75, z, i * 2.494 - 0.712 * (i > 0 ? 1 : -1), 3.71, z, 0.206);
            lantern7(i * 2.494, 2.48, z + 0.21, 0.817, false);
          }
        }
        box(chest7, i * 2.499, 0.823, -1.97, 0.157, 1.631, 5.478, 0, 2);
      }
      for (let t of [-1, 1]) {
        for (let j = 0; j < 7; j++) box("#a06236", t * (2.65 + j * 0.337), 0.822, 0.842, 0.311, 1.37, 0.097, 0, 2);
        strut7(wood, t * 2.7, 0.266, 0.912, t * 4.87, 1.401, 0.912, 0.146);
        rail7(5.184 * t, 0, 2.921, 4.055, wood, pi / 2);
        rail7(t * 3.654, 0, 4.976, 3.051);
        for (let i = 0; i < 4; i++) hay7(t * (3.35 + i % 2), 0.05 + floor(i / 2) * 0.626, 1.623);
      }
      box(wood, 0, 3.644, -1.938, 10.461, 0.393, 5.716, 0, 2);
      hip7(0, 3.913, -1.938, 11.292, 6.524, 2.91, f);
      block(0, -0.75, 3.372, 2.853, 1.72, wall, 0, false, 3.85);
      gable7(0, -0.75, 3.561, 2.933, 5.57, f, 1.655);
      box(wood, 0, 4.63, 0.728, 1.643, 1.796, 0.075, 0, 2);
      for (let t of [-1, 1]) strut7(trim, t * 0.796, 3.891, 0.783, -t * 0.796, 5.381, 0.783, 0.101);
      barrel7(4.227, 0.085, 3.861);
    }
    if (k === 69) {
      block(-1.01, -0.37, 6.628, 6.691, 5.957, wall, 2);
      gable7(-1.01, -0.37, 6.667, 6.694, 5.98, f, 3.296);
      stack7(-2.671, 8.785, -2.123, 1.316);
      box("#5a4038", 3.998, 0.17, 0, 2.361, 0.577, 6.915, 0, 2);
      box("#73bec4", 3.998, 0.514, 0, 2.188, 0.113, 6.793);
      for (let j of [-1, 1]) {
        beam(3.971 + j * 1.103, 0.614, 0, 0.15, 0.367, 7.193);
        barrel7(-3.159 + j * 0.46, 0, 3.676);
      }
      part("tube", wood, 3.429, 2.826, 0, 0.464, 4.037, 0.469, pi / 2, pi / 2, 0, 2);
      strut7(wood, 5.179, 0.013, -1.442, 5.179, 2.846, 0, 0.253);
      strut7(wood, 5.179, 0.013, 1.442, 5.179, 2.846, 0, 0.253);
    }
    if (k === 70) {
      dais7(7.958, 7.713, 0.214);
      let x = 3.735, z = 3.647;
      for (let j of [-1, 1]) {
        for (let n = -3; n <= 3; n++) {
          let u = n * 1.037;
          if (n || j === -1) lightWindow7(u, 1.962, z * j, 0.948, 3.111, "#91c3b7", j < 0 ? pi : 0);
          lightWindow7(x * j, 1.962, u, 0.943, 3.111, "#8dc7b5", j * pi / 2);
          strut7(jade7, x * j, 3.67, u, 0, 5.79, u, 0.11);
        }
        strut7(jade7, x * j, 3.67, 3.714, 0, 5.79, 3.714, 0.14);
        box("#9bc7bd", x * j * 0.5, 4.621, 0, 4.336, 0.092, 7.736, 0, -1, -j * 0.515);
        beam(0, 5.763, 0, 0.147, 0.18, 7.873);
        for (let n = 0; n < 4; n++) pot7((1.173 + 0.683 * n) * j, 0.286, 3.961, 0.82, n % 2 ? "#f3c768" : "#e57e9d");
      }
      part("gable", "#9acac1", 0, 4.327, 0, 7.443 / 0.866, 7.347, 2.063 / 0.75, 0, -pi / 2);
      let id = face(0, z, 0, 1.73, 3.445, 0.265);
      opening(id, 0, 1.335, true);
      for (let j of [-1, 1]) {
        box(f, j * 3.672, 3.553, 0, 0.193, 0.209, 7.704);
        ivy(j * 3.325, 0.1, 3.73, 1.99);
      }
      box(f, 0, 3.591, 3.711, 7.652, 0.215, 0.208);
    }
    if (k === 71) {
      block(-1.132, -1.94, 5.626, 4.627, 3.963, wall, 1);
      gable7(-1.13, -1.94, 5.71, 4.626, 3.98, f, 2.522);
      for (let j of [-1, 1]) {
        strut7(trim, -1.13 + j * 1.299, 4.202, 0.477, -1.13 - j * 1.299, 4.997, 0.477, 0.153);
      }
      tube(stone, 3.095, 2.213, -2.286, 2.687, 5.146, 0);
      spire(3.095, -2.286, 4.74, 3.03, 1.628, night7);
      for (let j = 0; j < 3; j++) tube(wood, 3.095, 1.565 * j + 1.069, -2.286, 2.782, 0.12);
      for (let j of [-1, 1]) for (let i = 0; i < 3; i++) {
        box("#79452c", j * 2.794, 0.061, 1.439 + i * 1.207, 3.18, 0.288, 0.964, 0, 3);
        for (let t = 0; t < 3; t++) {
          let x = j * (1.821 + t * 0.966), z = 1.483 + i * 1.218;
          for (let a = 0; a < 5; a++) orb(i === 1 ? "#f5b248" : "#e0782d", x + 0.183 * sin(T * a / 5), 0.473, z + 0.195 * cos(T * a / 5), 0.487, 0.504, 0.509);
          tube("#536b32", x, 0.74, z, 0.073, 0.191);
        }
      }
    }
    if (k === 72) {
      block(-1.142, -1.721, 4.909, 3.61, 3.416, wall, 1);
      hip7(-1.142, 3.41, -1.721, 5.704, 4.319, 2.306, f);
      for (let i = 0; i < 5; i++) {
        let x = i < 3 ? 2.98 : -3.18, z = (i < 3 ? i : i - 3) * 2.064 - (i < 3 ? 2.869 : -1.038);
        for (let h = 0; h < 4; h++) box(h % 2 ? "#de9e48" : "#efc675", x, 0.356 + 0.355 * h, z, 1.35, 0.311, 1.211, 0, 2);
        hip7(x, 1.572, z, 1.659, 1.574, 0.69, f);
        box(night7, x, 0.495, z + 0.617, 0.698, 0.11, 0.11);
      }
      for (let j = 0; j < 6; j++) {
        pot7(-1.844 + j * 0.771, 0.076, 3.459, 0.923, "#eeb837");
        vase7(-2.671 + 0.578 * j, 0.085, 0.746, 0.96, "#c68426");
      }
      round7("#e5a12f", -0.558, 4.08, 0.179, 1.51, 1.234, 1.18);
      for (let s of [-1, 1]) orb(bone7, -0.558 + s * 0.43, 4.605, 0.18, 0.606, 0.78, 0.3);
      for (let j = -1; j <= 1; j++) box(wood, -0.558 + j * 0.341, 4.094, 0.763, 0.14, 0.828, 0.067);
    }
  }

  function hay7(x, y, z) {
    box("#dca74c", x, y + 0.317, z, 0.937, 0.609, 0.774, 0, 3);
    for (let t of [-1, 1]) box("#a96833", x + t * 0.26, y + 0.322, z, 0.051, 0.642, 0.803);
  }

  function homes7(k, f) {
    if (k === 73) {
      tube(wall, 0, 1.375, 0, 4.418, 3.711, 3);
      let id = face(0, 0, 0, pi * 4.4, 3.351, 0, 2.2);
      for (let j = 0; j < 6; j++) opening(id, j * pi * 4.4 / 6, j === 0 ? 1.076 : 1.604, j === 0);
      tube(bone7, 0, 3.195, 0, 6.449, 0.289);
      round7(f, 0, 3.641, 0, 6.724, 3.993, 6.726);
      tube(bone7, 0, 3.091, 0, 6.341, 0.132);
      for (let j = 0; j < 18; j++) {
        let a = j * 2.4, l = 0.26 + j % 6 * 0.227;
        round7(bone7, 3.335 * cos(a) * sin(l), 3.671 + 1.99 * cos(l), 3.335 * sin(a) * sin(l), 0.721, 0.223, 0.721, -a, 0.75 * l);
      }
      stack7(-1.92, 6.04, -0.392, 1.026);
      pot7(-1.512, 0.033, 2.091, 1.32);
      lantern7(1.271, 2.468, 2.401, 1.227);
    }
    if (k === 74 || k === 75) {
      let inn = k === 75, w = inn ? 10.383 : 5.864, z = inn ? -2.28 : -0.774;
      let d = inn ? 5.148 : 4.388;
      dais7(w + 0.754, d + 1.109, 0.364, 0, z + 0.194);
      for (let i = 0; i < 2; i++) {
        let h = 0.377 + 3.34 * i;
        shrine7(0, z, w - i * 1.3, d - i * 0.67, 3.152, f, h, i === 0);
        if (i) rail7(0, h + 0.122, z + d / 2 + 0.326, w - 0.211, dark7);
      }
      for (let j of [-1, 1]) {
        let x = j * (w * 0.5 - 0.244);
        for (let i = 0; i < 5; i++) beam(x + 0.099 * i * j, 2.071, z + d / 2 + 0.129, 0.044, 2.406, 0.094);
      }
      if (inn) {
        dais7(10.986, 4.564, 0.124, 0, 3.443);
        box("#6cc2bb", 2.458, 0.408, 3.738, 4.553, 0.21, 2.661);
        for (let j = 0; j < 21; j++) {
          let a = T * j / 21;
          part("leaf", j % 2 ? "#938574" : "#aba68f", 2.458 + 2.528 * Math.sign(sin(a)) * abs(sin(a)) ** 0.5, 0.464, 3.728 + 1.677 * Math.sign(cos(a)) * abs(cos(a)) ** 0.5, 0.979, 0.867, 0.954);
        }
        for (let j = 0; j < 9; j++) tube("#8e9453", -5.32, 1.392, 1.231 + j * 0.498, 0.167, 3.06 + sin(j) * 0.62);
        beam(-5.328, 1.822, 3.164, 0.142, 0.182, 4.32);
        barrel7(-3.879, 0.267, 4.658);
        barrel7(-3.87, 0.273, 3.578);
        steps7(-1.22, 1.805, 2.831, 3, 0.177);
        for (let j = 0; j < 4; j++) {
          box(jade7, (j - 1.5) * 0.718, 2.706, 1.291, 0.689, 1.33, 0.047);
          disk7(bone7, (j - 1.5) * 0.718, 2.73, 1.332, 0.337, 0.023);
        }
      } else {
        steps7(0, 2.527, 2.924, 3, 0.163);
        pot7(1.595, 0, 2.651);
        for (let j = 0; j < 6; j++) {
          let a = j * 2.3, x = -2.487 + 0.752 * sin(a), y = 2.554 + 0.699 * cos(a), u = 2.603 + 0.642 * cos(a);
          strut7(wood, -2.491, 0, 2.492, x, y, u, 0.121);
          part("canopy", j % 2 ? "#ffa7b3" : "#f689ab", x, y, u, 1.561, 1.54, 1.464, 0, 0, 0, 5);
        }
      }
    }
    if (k === 76) {
      part("trunk", wood, 0, 3.677, 0, 2.419, 8.628, 2.391, 0, 0, 0.088, 2);
      for (let i = 0; i < 9; i++) {
        let a = i * 2.4, x = 2.452 * sin(a), z = 2.38 * cos(a);
        strut7(wood, 0, 1.506, 0, x, 4.382, z, 0.422);
        if (z < 1.68) strut7(wood, 0, 3.207, 0, x, 8.36, z, 0.357);
        part("canopy", i % 2 ? "#87b858" : "#619452", x, 9.18 + 1.19 * cos(2 * a), z, 3.38, 3.57, 3.418, a, 0, 0, 5);
      }
      tube(wood, 0, 4.437, 0, 7.648, 0.441, 2);
      block(0, -0.357, 4.41, 3.817, 3.21, wall, 1, true, 4.713);
      gable7(0, -0.37, 4.411, 3.91, 7.92, f, 2.56);
      for (let j of [-1, 1]) {
        strut7(chest7, j * 0.487, 0, 4.042, j * 0.487, 4.636, 3.333, 0.103);
        rail7(j * 1.605, 4.676, 2.676, 1.969);
      }
      for (let i = 0; i < 12; i++) beam(0, i * 0.392, 4.043 - i * 0.06, 1.039, 0.116, 0.139);
    }
    if (k === 80) {
      for (let j of [-1, 1]) {
        box(lacquer7, j * 3.51, 2.691, 0, 0.539, 5.688, 0.582, 0, 2);
        for (let a of [-1, 1]) box(sand, j * 3.51, 0.258, a * 0.22, 0.913, 0.698, 1.188, 0, 0);
        for (let a = 0; a < 3; a++) lantern7(j * (1.014 + a * 0.872), 3.469 + 0.121 * a, 0, 1.281, a !== 1);
      }
      box(lacquer7, 0, 4.301, 0, 8.86, 0.38, 0.445, 0, 2);
      box(lacquer7, 0, 5.437, 0, 9.271, 0.51, 0.797, 0, 2);
      eave7(0, 5.801, 0, 9.392, 3.2, 1.481, f);
      box(brass7, 0, 4.788, 0.429, 1.208, 1.543, 0.117);
      box(jade7, 0, 4.788, 0.521, 0.965, 1.307, 0.091);
      box(gold, 0, 4.829, 0.601, 0.468, 0.468, 0.099, 0, -1, pi / 4);
    }
    if (k === 81) {
      dais7(6.28, 5.96, 0.53);
      for (let j of [-1, 1]) {
        for (let a of [-1, 1]) {
          beam(j * 2.605, 2.191, a * 2.416, 0.237, 3.568, 0.237);
          lantern7(j * 2.36, 3.254, 2.469, 0.97);
        }
        rail7(j * 2.514, 0.569, 0, 4.87, jade7, pi / 2);
        for (let b of [-1, 1]) box(lacquer7, j * 1.36, 0.741, b * 0.942, 1.075, 0.224, 0.841);
      }
      box(wood, 0, 4.03, 0, 5.778, 0.339, 5.78);
      eave7(0, 4.206, 0, 6.878, 6.89, 2.72, f);
      tube(wood, 0, 0.83, 0, 1.31, 0.595);
      tube(chest7, 0, 1.203, 0, 2.215, 0.126);
      vase7(0, 1.226, 0, 0.768, jade7);
      for (let i = 0; i < 4; i++) tube(bone7, 0.732 * sin(pi * i / 2), 1.364, 0.732 * cos(pi * i / 2), 0.246, 0.26);
      steps7(0, 3.239, 2.274, 3, 0.193);
    }
    if (k === 83) {
      dais7(8.587, 6.43, 0.882, 0, -0.983);
      shrine7(0, -1.011, 6.4, 5.189, 4.05, f, 0.971);
      eave7(0, 6.535, -1.01, 4.476, 3.651, 1.431, f);
      steps7(0, 4.537, 4.552, 7, 0.144);
      for (let i = 0; i <= 20; i++) {
        let x = i * 0.265 - 2.65, y = 3.685 + 0.11 * x * x;
        orb("#dbba69", x, y, 2.18, 0.322, 0.221, 0.218);
        if (i % 4 === 2) box(trim, x, y - 0.29, 2.209, 0.197, 0.626, 0.051, 0, -1, x * 0.122);
      }
      for (let j of [-1, 1]) {
        let x = j * 3.29;
        box(sand, x, 0.435, 3.482, 1.28, 1.393, 1.318, 0, 0);
        round7(cream, x, 1.72, 3.48, 0.764, 1.336, 0.847);
        round7(cream, x, 2.32, 3.625, 0.948, 0.809, 0.79);
        tube(lacquer7, x, 2.001, 3.57, 0.918, 0.176);
        for (let t of [-1, 1]) {
          part("cone", bone7, x + t * 0.293, 2.79, 3.61, 0.304, 0.615, 0.337);
          orb(night7, x + t * 0.192, 2.36, 3.977, 0.088);
        }
        orb(chest7, x, 2.214, 4.041, 0.127);
        round7(cream, x + j * 0.423, 1.816, 3.225, 0.427, 1.352, 0.69, 0, -j * 0.742);
      }
    }
  }

  function newModel7(k, f) {
    if (k < 62 || k >= 77 && k <= 79) landmark7(k, f);
    else if (k < 68 || k === 82) shop7(k, f);
    else if (k < 73) garden7(k, f);
    else homes7(k, f);
  }

  function model(o) {
    const f = roofs[o.h], k = o.k;
    if (design7(k)) {
      newModel7(k, f);
      return;
    }
    switch (k) {
      case 44:
        bridge(f);
        break;
      case 45:
        rotunda(f);
        break;
      case 46:
        roseHouse(f);
        break;
      case 47:
        lilyTower(f);
        break;
      case 48:
        lupines(["#9678cf", "#e48eac", "#805ab4", "#d5a2db"][o.h % 4]);
        break;
      case 38:
      case 40:
        pet(k);
        break;
      case 39:
        for (let i = 0; i < 28; i++) tufts(rand() * 2.3 - 1.15, 0, rand() * 1.78 - 0.89, 0.38, 15);
        break;
      case 0:
      case 1:
      case 10:
      case 11:
        estate(o, f);
        break;
      case 4:
        plant(0, 0, 0, 1, o.h);
        break;
      case 5:
        if (o.crag) {
          let hue = shade("#ae9581", rand() * 0.28 - 0.09);
          part("leaf", hue, 0, -0.24, 0, 1.76, 1.67, 1.11, rand() * 0.4, 0.045, 0.16, 3);
          part("leaf", shade(hue, -0.15), 0.26, -0.53, 0.36, 0.92, 0.87, 0.868, 0.32, 0.13, 0.16, 3);
          if (rand() > 0.37) for (let i = 0; i < 6; i++) orb(i % 2 ? "#94a758" : "#728d4b", 0.23 * sin(i), 0.21 + sin(i * 0.22) * 0.224, 0.3 + 0.2 * cos(i), 0.398, 0.31, 0.39);
          break;
        }
        part("leaf", "#999488", 0, 0.31, 0, 1.87, 1.54, 1.6, 0.7, 0.31);
        break;
      case 12:
        tower(0, 0, 1.99, 6.4, f, false, true, 3.1);
        wind = [0, 4.7, 2.6];
        tube(sand, 0, 0.33, 0, 4.55, 0.73, 0);
        break;
      case 13:
        market(0, 0, f);
        break;
      case 14:
        block(0, 0, 6, 4, 3.18, "#b66943", 1);
        roof(0, 0, 6, 4, 3.18, f, 2.14);
        awning(0, 2.67, 2.86, 5.94, "#b98852");
        break;
      case 15:
        palace(f);
        break;
      case 16:
        gate(f);
        break;
      case 17:
        fort(0, 0, 5.7, 8.72, f);
        break;
      case 18:
        tower(0, 0, 2.21, 6.1, f, true);
        break;
      case 19:
        block(0, 0, 5.83, 8.68, 5.65, stone, 2, true, 0, false);
        roof(0, 0, 5.83, 8.68, 5.65, f, 4.22);
        for (let s of [-1, 1]) {
          tower(2.93 * s, 3.88, 1.08, 8.3, f, false, false, 4.11);
          for (let j = -3; j <= 3; j += 2) box(sand, s * 2.98, 2.16, j, 0.67, 5.5, 0.37, 0, 0);
        }
        orb(gold, 0, 6.97, 4.43, 1.63, 1.63, 0.16);
        orb("#487377", 0, 6.97, 4.54, 1.29, 1.29, 0.15);
        break;
      case 20:
        fort(0, 0, 4.4, 10.2, f, true);
        for (let i = 0; i < 4; i++) {
          let a = i * pi / 2;
          for (let j = 0; j < 2; j++) part("tube", j ? trim : wood, (2.31 + j * 0.1) * sin(a), 8.26, (2.31 + j * 0.1) * cos(a), 2.42 - j * 0.29, 0.19, 2.42 - j * 0.29, a, pi / 2);
          for (let j of [-0.48, 1.3]) box(wood, 2.55 * sin(a) + 0.34 * sin(-j) * cos(a), 8.26 + 0.34 * cos(j), 2.55 * cos(a) - 0.34 * sin(-j) * sin(a), 0.102, 0.88, 0.11, a, -1, j);
        }
        break;
      case 21:
        fort(0, 0, 5.24, 6.65, f, true);
        for (let i of [-1, 1]) {
          tower(i * 2.63, 2.53, 1, 7.55, f, false, false);
          tower(i * 2.63, -2.53, 1, 6.42, f, true, false);
        }
        break;
      case 22:
        pine(0, 0, 0, 1);
        break;
      case 23:
        springWell();
        break;
      case 24:
        for (let a = -1; a <= 1; a++) blossoms(a * 0.65, 0, 0, o.h % 2 ? "#f2959a" : "#b77cca", 1.1);
        for (let i = 0; i < 32; i++) {
          let x = rand() * 2.56 - 1.28, z = rand() * 1.35 - 0.68;
          orb(green, x, 0.24, z, 0.59);
          orb(i % 3 ? ["#ed6b90", "#ffd549", "#c383ea", "#fff7ec"][o.h % 4] : cream, x, 0.49 + rand() * 0.23, z, 0.28);
        }
        break;
      case 25:
        beam(0, 1.21, 0, 0.14, 2.66, 0.14);
        part("lit", "#ffd084", 0, 2.72, 0, 0.46, 0.61, 0.46);
        part("hip", wood, 0, 3.21, 0, 0.78, 0.42, 0.78);
        box(gold, 0, 2.4, 0, 0.62, 0.14, 0.62);
        break;
      case 26:
        beam(0, 1.89, 0, 0.16, 3.92, 0.16);
        banner(0, 3.63, 0.16);
        orb(gold, 0, 3.94, 0, 0.29);
        break;
      case 27:
        for (let i = 0; i < 6; i++) {
          let a = i * T / 6;
          beam(sin(a) * 2, 1.54, cos(a) * 2, 0.22, 3.17, 0.22);
        }
        tube(stone, 0, 0.09, 0, 4.96, 0.37, 0);
        spire(0, 0, 3.24, 5.48, 2.89, f);
        break;
      case 28:
        block(0, 0, 5.6, 5.6, 5.8, wall, 2);
        part("hip", f, 0, 7.32, 0, 6.43, 3.12, 6.43, 0, 0, 0, 1);
        for (let j of [-1, 1]) {
          beam(j * 2.6, 1.62, 4.04, 0.24, 3.34, 0.24);
          ivy(j * 2.6, 0, 4.14);
        }
        box(f, 0, 3.22, 3.58, 6, 0.24, 1.94, 0, 1, 0, 0.16);
        break;
    }
  }

  function sails() {
    reset();
    orb(wood, 0, 0, 0, 0.72);
    for (let i = 0; i < 4; i++) {
      let a = i * pi / 2;
      beam(-1.68 * sin(a), 1.68 * cos(a), 0, 0.14, 3.48, 0.14, 0, a);
      box(trim, -2.18 * sin(a) + 0.34 * cos(a), 2.18 * cos(a) + 0.34 * sin(a), 0, 0.61, 2.33, 0.09, 0, 3, a);
      for (let j = 0; j < 3; j++) {
        let y = 1.16 + j * 1.04;
        beam(-y * sin(a) + 0.32 * cos(a), y * cos(a) + 0.32 * sin(a), 0.065, 0.78, 0.063, 0.052, 0, a);
      }
    }
    return flush(false);
  }
  // One world-space elevation shared by the terrain, buildings and brushes.
  const N = 385, half = 192, initial = new Float32Array(N * N), field = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) {
    let x = i % N - half, z = floor(i / N) - half;
    let far = clamp((max(abs(x), abs(z)) - 54) / 42, 0, 1);
    let land8 = noise8(x * 0.031 + 21, z * 0.031) * 3.2 + noise8(x * 0.062, z * 0.062) * 1.53 + noise8(x * 0.16, z * 0.16) * 0.37;
    let folds = clamp((max(abs(x), abs(z)) - 63) / 48, 0, 1);
    let shoulder = clamp((hypot(x, z) - 18) / 31, 0, 1);
    let valley = 0.082 * sin(x * 0.58) * cos(z * 0.46) + clamp((hypot(x, z) - 15) / 42, 0, 1) * (1.56 * sin(x * 0.082) * cos(z * 0.064) + 0.57 * cos(z * 0.126 + x * 0.08));
    initial[i] = clamp(valley + shoulder * (1 - far) * (0.46 * land8 + 0.17 * noise8(x * 0.21, z * 0.21)) + far * land8 + folds * (1.3 + 1.64 * noise8(x * 0.022, z * 0.022)), -3.9, 6.95);
  }
  field.set(initial);
  const originalMap = initial.slice();
  const isBrush = (k) => k === 6 || k === 7 || k === 41 || k === 42 || k === 43 || k === 49;
  // The save grid remains in metres. Sample a separable cubic B-spline at half
  // metre intervals. Rendering, picking, props and the shoreline read one surface.
  const F = 2 * N - 1, surfaceY = new Float32Array(F * F), rowY = new Float32Array(F * N);
  // Two continuous fields over the terrain lattice. R is the union of road
  // capsules and plazas, G stores bank depth. No decal or intersecting meshes.
  let roadWidth = 2.4;
  const trailField = new Uint8Array(F * F * 2), basin = new Float32Array(F * F), roadOwners = new Map();
  const roadAtlas = new A.DataTexture(trailField, F, F, A.RGFormat);
  roadAtlas.magFilter = roadAtlas.minFilter = A.LinearFilter;
  roadAtlas.needsUpdate = true;
  const lattice = (i, j) => (j + 384) * F + i + 384, landY = (k) => surfaceY[k] - basin[k];
  let maskBox = null;

  function noteBounds(x, z) {
    if (!maskBox) maskBox = [x, z, x, z];
    else {
      maskBox[0] = min(maskBox[0], x);
      maskBox[1] = min(maskBox[1], z);
      maskBox[2] = max(maskBox[2], x);
      maskBox[3] = max(maskBox[3], z);
    }
  }

  function redrawBanks(prev) {
    let b = maskBox?.slice();
    if (prev) b = b ? [min(b[0], prev[0]), min(b[1], prev[1]), max(b[2], prev[2]), max(b[3], prev[3])] : prev.slice();
    roadAtlas.needsUpdate = true;
    if (!b) return;
    b = [floor(b[0]) - 1, floor(b[1]) - 1, ceil(b[2]) + 1, ceil(b[3]) + 1];
    for (let ch of chunks) {
      if (!ch.m || !regionHits(ch.x, ch.z, 13, b)) continue;
      ground(ch, b);
      if (ch.flow) refreshGrass(ch.flow);
    }
  }

  function squareRoads(single = null) {
    // Widen the path to a shared round plaza only if it reaches the fountain.
    const fountains = state.filter((o) => o.k === 23);
    for (let f of fountains) {
      let nearest = null, dist2 = Infinity;
      for (let o of single ? [single] : state) if (o.k === 3) for (let p of trailSamples(o)) {
        let d = hypot(p.x - f.x, p.z - f.z) - (o.width || 2.16) * 0.5;
        if (d < dist2) {
          dist2 = d;
          nearest = o;
        }
      }
      if (nearest && dist2 <= 3.53 * f.s) rasterLine({ p: [[f.x, f.z]], shape: "round", streetSource: nearest }, 3.86 * f.s + 0.31, 3);
    }
  }

  function pathHit(p) {
    if (!p) return {};
    let i = round(2 * p[0]), j = round(2 * p[1]), o = roadOwners.get(j * ws + i);
    return o && trailField[lattice(i, j) * 2] >= 90 ? { o, i: -1, point: new V(p[0], height(...p), p[1]) } : {};
  }
  // A lower-resolution reflected view with the real water plane as its near clip.
  // Cache its projection along with the pixels so the reflection stays in world space.
  const mirrorCam8 = new A.PerspectiveCamera(), clip8 = new A.Plane(), cm8 = new A.Matrix4();
  const mirror8 = { lake8: { value: null }, lakeVP8: { value: new A.Matrix4() }, lakeY8: { value: 0 }, lakeOn8: { value: 0 } };
  let target8 = null, hot8 = null, lastMirror8 = -1e3, lastMirrorHour8 = -1, forceMirror8 = true, mirrorPasses8 = 0;
  let mirrorEye8 = new V(), mirrorForward8 = new V(), mirrorBox8 = new A.Frustum();

  function plane8() {
    if (hot8 !== waterMesh) {
      hot8 = waterMesh;
      forceMirror8 = true;
      let weight = new Map(), winner = -1, layer = null;
      for (let q of waterCells.values()) if (q.wet > 0.19) {
        let l = round(q.top * 5), w = (weight.get(l) || 0) + 1;
        weight.set(l, w);
        if (w > winner) {
          winner = w;
          layer = l;
        }
      }
      let sum = 0, n = 0;
      for (let q of waterCells.values()) if (q.wet > 0.19 && round(q.top * 5) === layer) {
        sum += q.top;
        n++;
      }
      mirror8.lakeY8.value = n ? sum / n : waterMesh.position.y;
    }
    return mirror8.lakeY8.value;
  }

  function reflectWater8(force2) {
    mirror8.lakeOn8.value = 0;
    if (!reflect8 || !hasWater || !waterMesh?.visible || quality === 0 || stroke || drag?.mode === "place" || dist > 142 || loadLevel() === 3 && !photo) return;
    cm8.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    if (!mirrorBox8.setFromProjectionMatrix(cm8).intersectsObject(waterMesh)) return;
    let h = plane8(), elapsed8 = performance.now() - lastMirror8;
    if (cam.position.y < h + 0.08) return;
    let normalView = cam.getWorldDirection(new V());
    let moving = mirrorEye8.distanceToSquared(cam.position) > 1e-4 || normalView.dot(mirrorForward8) < 0.999999;
    let full = quality === 2 || photo, inner = loadLevel() > 0 && !full;
    let size = full ? 934 : inner ? 324 : 560;
    let w = min(size, R.domElement.width), y = max(92, round(w / cam.aspect));
    if (!target8 || target8.width !== w || target8.height !== y) {
      if (target8) target8.dispose();
      target8 = new A.WebGLRenderTarget(w, y, { depthBuffer: true, stencilBuffer: false, minFilter: A.LinearFilter, magFilter: A.LinearFilter });
      mirror8.lake8.value = target8.texture;
      forceMirror8 = true;
    }
    mirror8.lakeOn8.value = 1;
    if (!force2 && !forceMirror8 && elapsed8 < (moving ? full ? 17 : inner ? 104 : 54 : full ? 130 : inner ? 700 : 320) && abs(clock - lastMirrorHour8) < 0.17) return;
    forceMirror8 = false;
    mirrorPasses8++;
    let eye = cam.position.clone();
    eye.y = 2 * h - eye.y;
    let dir = normalView.clone();
    dir.y *= -1;
    let up = new V(0, 1, 0).applyQuaternion(cam.quaternion);
    up.y *= -1;
    let virtual = mirrorCam8;
    virtual.position.copy(eye);
    virtual.up.copy(up);
    virtual.lookAt(eye.clone().add(dir));
    virtual.near = cam.near;
    virtual.far = cam.far;
    virtual.projectionMatrix.copy(cam.projectionMatrix);
    virtual.updateMatrixWorld(true);
    mirror8.lakeVP8.value.multiplyMatrices(virtual.projectionMatrix, virtual.matrixWorldInverse);
    clip8.setComponents(0, 1, 0, -h + 0.025).applyMatrix4(virtual.matrixWorldInverse);
    let cp = new A.Vector4(clip8.normal.x, clip8.normal.y, clip8.normal.z, clip8.constant);
    let z = virtual.projectionMatrix.elements;
    let q = new A.Vector4((Math.sign(cp.x) + z[8]) / z[0], (Math.sign(cp.y) + z[9]) / z[5], -1, (1 + z[10]) / z[14]);
    cp.multiplyScalar(2 / cp.dot(q));
    z[2] = cp.x;
    z[6] = cp.y;
    z[10] = cp.z + 1;
    z[14] = cp.w;
    virtual.projectionMatrixInverse.copy(virtual.projectionMatrix).invert();
    let skip = [waterMesh, ring, marker, brushLine, boundary, frameBeam, previewLine, planning, snowfall].filter((m) => m?.visible);
    let prevTarget = R.getRenderTarget(), dirtyShadow = R.shadowMap.needsUpdate;
    try {
      for (let m of skip) m.visible = false;
      skyBall.position.copy(eye);
      R.shadowMap.needsUpdate = false;
      R.setRenderTarget(target8);
      R.render(scene, virtual);
      mirrorEye8.copy(cam.position);
      mirrorForward8.copy(normalView);
      lastMirrorHour8 = clock;
    } finally {
      R.setRenderTarget(prevTarget);
      R.shadowMap.needsUpdate = dirtyShadow;
      for (let m of skip) m.visible = true;
      skyBall.position.copy(cam.position);
      lastMirror8 = performance.now();
    }
  }

  function draw8(force2 = false) {
    reflectWater8(force2);
    R.render(scene, cam);
  }

  function waterShade8(s) {
    Object.assign(s.uniforms, mirror8);
    s.fragmentShader = "uniform sampler2D lake8;uniform mat4 lakeVP8;uniform float lakeY8,lakeOn8;\n" + s.fragmentShader.replace("#include <opaque_fragment>", `
 if(tile.z>6.5&&tile.z<7.5){
  vec3 eye8=normalize(cameraPosition-wp);
  vec2 drift=vec2(tick*.013,tick*.0071);
  vec2 n1=texture2D(grainMap8,wp.xz*vec2(.048,.133)+drift).rg-.5;
  vec2 n2=texture2D(grainMap8,wp.zx*vec2(.073,.023)-drift*.62).rg-.5;
  vec2 ripple=(n1+n2*.61)*(.76+.24*sin(wp.z*3.32+tick*.65));
  vec3 N=normalize(vec3(ripple.x*.24,1.,ripple.y*.19));
  float graze=pow(1.-clamp(dot(eye8,N),0.,1.),3.2);
  float shine=pow(max(dot(N,normalize(solar8+eye8)),0.),274.)*day8;
  vec4 cp8=lakeVP8*vec4(wp.x,lakeY8,wp.z,1.);
  vec2 scr8=cp8.xy/max(.0001,cp8.w)*.5+.5+ripple*vec2(.021,.056)*(1.-white);
  float ok8=lakeOn8*(1.-smoothstep(.11,.52,abs(wp.y-lakeY8)))*step(0.,cp8.w);
  ok8*=1.-smoothstep(.464,.504,max(abs(scr8.x-.5),abs(scr8.y-.5)));
  vec3 surf8=mix(fogColor8,horizon8,graze*.69);
  if(ok8>.001)surf8=mix(surf8,texture2D(lake8,scr8).rgb,ok8);
  float rim8=smoothstep(.77,1.,tile.x);
  float fres8=clamp(.204+.655*graze+.063*ripple.x,.07,.88)*(1.-.75*rim8)*(1.-.97*white);
  outgoingLight=mix(outgoingLight,surf8*vec3(.892,.988,1.),fres8)+vec3(1.,.834,.605)*shine*.82;
  diffuseColor.a=clamp(.50+graze*.38+.072*rim8+.37*white+.09*ok8,.41,.96);
 }
 #include <opaque_fragment>`);
  }
  const poolMat = mat.clone();
  poolMat.transparent = true;
  poolMat.depthWrite = false;
  poolMat.side = A.FrontSide;
  poolMat.onBeforeCompile = (s) => {
    mat.onBeforeCompile(s);
    waterShade8(s);
    s.fragmentShader = s.fragmentShader.replace("if(tile.x>1.)discard;", "if(tile.x>1.)discard;diffuseColor.a=.41+.24*smoothstep(.65,1.,tile.x);");
  };
  poolMat.customProgramCacheKey = () => "pool5";
  // A gesture temporarily changes only touched samples. Unchanged paths,
  // building clearances and the height field are reused across frames.
  let staging = null, previewWet = null;
  const hardLimit = new Float32Array(F * F);

  function gestureMesh() {
    let total = waterCells.size;
    if (!total) {
      if (waterMesh) waterMesh.visible = false;
      return;
    }
    if (!waterMesh || waterMesh.geometry.attributes.position.count < total) {
      dispose(waterMesh);
      let n = max(512, 2 ** ceil(Math.log2(total * 1.25))), g2 = new A.BufferGeometry();
      let dynamic = (arr, size) => new A.BufferAttribute(arr, size).setUsage(A.DynamicDrawUsage);
      let up = new Float32Array(3 * n);
      for (let i2 = 1; i2 < up.length; i2 += 3) up[i2] = 1;
      g2.setAttribute("normal", new A.BufferAttribute(up, 3));
      g2.setAttribute("position", dynamic(new Float32Array(n * 3), 3));
      g2.setAttribute("uv", dynamic(new Float32Array(n * 2), 2));
      g2.setAttribute("color", new A.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
      g2.setAttribute("pat", new A.BufferAttribute(new Float32Array(n).fill(7), 1));
      g2.setIndex(dynamic(n < 65536 ? new Uint16Array(n * 6) : new Uint32Array(n * 6), 1));
      waterMesh = new A.Mesh(g2, poolMat);
      waterMesh.receiveShadow = true;
      waterMesh.frustumCulled = false;
      waterMesh.renderOrder = 3;
      scene.add(waterMesh);
    }
    waterMesh.visible = true;
    let g = waterMesh.geometry, pos = g.attributes.position, uv = g.attributes.uv, idx = g.index.array, i = 0, h = 0;
    for (let q of waterCells.values()) {
      q.idx = i;
      pos.setXYZ(i, q.x, q.top, q.z);
      uv.setX(i, 1 - q.wet * 0.56);
      i++;
    }
    for (let q of waterCells.values()) {
      let k = q.z * 2 * ws + q.x * 2, a = q.idx, b = waterCells.get(k + 1)?.idx, c = waterCells.get(k + ws)?.idx;
      if (b == null || c == null) continue;
      idx[h++] = a;
      idx[h++] = c;
      idx[h++] = b;
      let e = waterCells.get(k + ws + 1)?.idx;
      if (e != null) {
        idx[h++] = b;
        idx[h++] = c;
        idx[h++] = e;
      }
    }
    g.setDrawRange(0, h);
    g.index.needsUpdate = pos.needsUpdate = uv.needsUpdate = true;
  }

  function liveStroke(o) {
    if (!previewWet) {
      previewWet = { base: maskBox, prev: null, undo: new Map(), count: wetCount };
      // Reuse the existing lilies independently while redrawing the surface.
      if (waterMesh && waterPads.length) {
        let g = waterMesh.geometry, start2 = waterPads[0].start, idx = g.index.array;
        let i = idx.length - 1;
        while (i >= 0 && idx[i] >= start2) i--;
        g.setDrawRange(i + 1, idx.length - i - 1);
        previewWet.pads = waterMesh;
      } else dispose(waterMesh);
      waterMesh = null;
    }
    let cache = previewWet;
    wetCount = cache.count;
    for (let [key2, b] of cache.undo) {
      if (b.q) waterCells.set(key2, b.q);
      else waterCells.delete(key2);
      basin[b.a] = b.drop;
      trailField[b.a * 2 + 1] = b.shore;
      if (o.k === 3) {
        trailField[b.a * 2] = b.ink;
        if (!b.grass) grassCuts.delete(key2);
      }
    }
    cache.undo.clear();
    let tmp = { ...o, p: o.p.slice() };
    if (isWaterTool(o.k)) sealWater(tmp);
    maskBox = null;
    let paint = staging = new Map();
    try {
      rasterLine(tmp, o.k === 3 ? o.width * 0.5 + 0.29 : o.rad, o.k);
      if (o.k === 3) squareRoads(tmp);
    } finally {
      staging = null;
    }
    let parcels = [];
    if (o.k === 35) for (let n of state) {
      let b = parcel(n);
      if (b && regionHits(n.x, n.z, max(b.bx, b.bz) + 1, maskBox)) parcels.push([b, shelter.includes(n.k) ? 0.83 : 0.54]);
    }
    for (let [key2, d] of paint) {
      let j = round(key2 / ws), i = key2 - j * ws, a = lattice(i, j), q = waterCells.get(key2);
      if (!q && o.k === 52) continue;
      cache.undo.set(key2, { a, q, drop: basin[a], shore: trailField[2 * a + 1], ink: trailField[2 * a], grass: grassCuts.has(key2) });
      if (o.k === 3) {
        trailField[2 * a] = max(trailField[2 * a], clamp(round(128 + (d - 0.29) * 148), 1, 255));
        if (d > -0.12) grassCuts.add(key2);
        if (!q) continue;
      }
      let x = i * 0.5, z = j * 0.5, next;
      if (o.k === 35) {
        if (q && q.d >= d) continue;
        d = min(d, hardLimit[a]);
        for (let [b, pad] of parcels) if (abs(b.x - x) <= b.bx + 1 && abs(b.z - z) <= b.bz + 1) d = min(d, b.distance(x, z) - pad);
        next = { x, z, d, level: tmp.water, owner: o };
      } else {
        if (q.d <= -d) continue;
        next = { x, z, d: -d, level: q.level, owner: q.owner };
      }
      wetNode(next);
      wetCount += (next.wet > 0 ? 1 : 0) - (q?.wet > 0 ? 1 : 0);
      waterCells.set(key2, next);
    }
    hasWater = wetCount > 0;
    redrawBanks(cache.prev);
    cache.prev = maskBox.slice();
    if (cache.base) {
      noteBounds(cache.base[0], cache.base[1]);
      noteBounds(cache.base[2], cache.base[3]);
    }
    if (cache.pads) {
      let pos = cache.pads.geometry.attributes.position, updated = false;
      for (let pad of waterPads) {
        let y = waterSample(pad.x, pad.z) > 0.46 ? waterSample(pad.x, pad.z, "top") : -20;
        if (y === pad.y) continue;
        for (let i = pad.start; i < pad.end; i++) pos.setY(i, pos.getY(i) + y - pad.y);
        pad.y = y;
        updated = true;
      }
      if (updated) pos.needsUpdate = true;
    }
    gestureMesh();
    brushLine.visible = previewLine.visible = false;
  }

  function refineField(bounds) {
    let x0 = bounds ? max(0, 2 * (bounds[0] + half - 2)) : 0, x1 = bounds ? min(F - 1, 2 * (bounds[2] + half + 2)) : F - 1;
    let z0 = bounds ? max(0, 2 * (bounds[1] + half - 2)) : 0, z1 = bounds ? min(F - 1, 2 * (bounds[3] + half + 2)) : F - 1;
    for (let j = max(0, (z0 >> 1) - 2); j <= min(N - 1, (z1 >> 1) + 2); j++) {
      for (let i = x0; i <= x1; i++) {
        let x = i >> 1, k = j * N + x, a = field[x ? k - 1 : k], b = field[k], c = field[x < N - 1 ? k + 1 : k];
        rowY[j * F + i] = i % 2 ? (a + 23 * (b + c) + field[j * N + min(x + 2, N - 1)]) / 48 : (a + 4 * b + c) / 6;
      }
    }
    for (let j = z0; j <= z1; j++) {
      let z = j >> 1, a = max(z - 1, 0) * F, b = z * F, c = min(z + 1, N - 1) * F, d = min(z + 2, N - 1) * F;
      for (let i = x0; i <= x1; i++) surfaceY[j * F + i] = j % 2 ? (rowY[a + i] + 23 * (rowY[b + i] + rowY[c + i]) + rowY[d + i]) / 48 : (rowY[a + i] + 4 * rowY[b + i] + rowY[c + i]) / 6;
    }
  }

  function height(x, z) {
    x = clamp((x + half) * 2, 0, F - 1.000001);
    z = clamp((z + half) * 2, 0, F - 1.000001);
    let i = floor(z) * F + floor(x), u = x % 1, w = z % 1;
    return u + w <= 1 ? (1 - u - w) * surfaceY[i] + u * surfaceY[i + 1] + w * surfaceY[i + F] : (u + w - 1) * surfaceY[i + F + 1] + (1 - u) * surfaceY[i + F] + (1 - w) * surfaceY[i + 1];
  }

  function loadTerrain() {
    field.set(initial);
    originalMap.set(initial);
    patches = [];
    for (let o of state) {
      if (!isBrush(o.k)) continue;
      patches.push(o);
      if (o.cells) {
        for (let j = 0; j < o.cells.length; j += 2) field[o.cells[j]] = o.cells[j + 1] * 1e-3;
        if (o.preset) originalMap.set(field);
        continue;
      }
      for (let z = ceil(o.z - 3.8); z <= o.z + 3.8; z++) for (let x = ceil(o.x - 3.8); x <= o.x + 3.8; x++) {
        if (abs(x) > 192 || abs(z) > 192) continue;
        let i = (z + half) * N + x + half, u = max(0, 1 - ((x - o.x) ** 2 + (z - o.z) ** 2) / 14);
        field[i] = clamp(field[i] + u * u * (o.k == 6 ? 0.67 : -0.67), -4, 7);
      }
    }
    refineField();
  }
  let brushRadius = 4.5, force = 1, stroke = null;
  const brushLine = new A.LineLoop(new A.BufferGeometry(), new A.LineBasicMaterial({ color: 16773582, transparent: true, opacity: 0.92, depthTest: false }));
  brushLine.geometry.setAttribute("position", new A.BufferAttribute(new Float32Array(96 * 3), 3));
  brushLine.renderOrder = 20;
  brushLine.frustumCulled = false;
  brushLine.visible = false;
  scene.add(brushLine);

  function traceBrush(x, z, r = brushRadius, tint = 16773582) {
    brushLine.material.color.set(tint);
    const pos = brushLine.geometry.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      let u = x + r * cos(j * T / pos.count), v2 = z + r * sin(j * T / pos.count);
      pos.setXYZ(j, u, height(u, v2) + 0.08, v2);
    }
    pos.needsUpdate = true;
    brushLine.visible = true;
  }
  const clampLand = (h) => clamp(round(h * 1e3) / 1e3, -7, 16);

  function dab(x, z, power) {
    let r = brushRadius, kind = stroke.kind, soft = kind === 42, filtered = soft ? [] : null;
    const x0 = max(-191, ceil(x - r)), x1 = min(191, floor(x + r)), z0 = max(-191, ceil(z - r)), z1 = min(191, floor(z + r));
    for (let b = z0; b <= z1; b++) for (let a = x0; a <= x1; a++) {
      let u = ((a - x) ** 2 + (b - z) ** 2) / (r * r);
      if (u >= 1) continue;
      let k = (b + half) * N + a + half, f = 1 - u;
      let fall = f * f * (1 + 0.58 * u), old = field[k], next;
      if (kind === 49) {
        let t = clamp((1 - sqrt(u)) * 2.34, 0, 1), v2 = stroke.level + force * 2.5;
        next = max(old, mix(stroke.before.get(k) ?? old, v2, t * t * (3 - 2 * t)));
      } else if (kind === 6 || kind === 7) {
        let sign = kind === 6 ? 1 : -1;
        next = old + sign * fall * power;
      } else {
        let target2 = soft ? (field[k + 1] + field[k - 1] + field[k + N] + field[k - N] + field[k + N + 1] + field[k - N - 1] + field[k + N - 1] + field[k - N + 1]) / 8 : kind === 41 ? stroke.level : originalMap[k];
        next = mix(old, target2, min(1, power * 3.8) * fall);
      }
      if (!stroke.before.has(k)) stroke.before.set(k, old);
      if (soft) filtered.push(k, clampLand(next));
      else field[k] = clampLand(next);
    }
    if (soft) for (let i = 0; i < filtered.length; i += 2) field[filtered[i]] = filtered[i + 1];
    stroke.bounds[0] = min(stroke.bounds[0], x0);
    stroke.bounds[1] = min(stroke.bounds[1], z0);
    stroke.bounds[2] = max(stroke.bounds[2], x1);
    stroke.bounds[3] = max(stroke.bounds[3], z1);
    stroke.dirty = true;
  }

  function sculptBegin(e, p) {
    let [x, z] = p;
    stroke = { kind: tool, level: height(x, z), baseX: x, baseZ: z, x, z, before: new Map(), bounds: [193, 193, -193, -193], dirty: false, parts: new Set(), paths: new Set(), moved: false, start: performance.now(), last: performance.now() };
    drag = { mode: "land", o: stroke };
    dab(x, z, 0.45 * force);
    traceBrush(x, z);
  }

  function sculptMove(e) {
    // Keep the reference plane fixed during a stroke, even as the hill rises.
    fromPointer(e);
    let r = ray.ray;
    if (r.direction.y > -0.015) return;
    let p = r.at((stroke.level - r.origin.y) / r.direction.y, new V());
    let x = clamp(p.x, -190, 190), z = clamp(p.z, -190, 190);
    let dx = x - stroke.x, dz = z - stroke.z, d = hypot(dx, dz), spacing = clamp(brushRadius * 0.127, 0.235, 0.89);
    if (d < spacing) return;
    let count2 = floor(d / spacing);
    for (let j = 1; j <= count2; j++) dab(stroke.x + j * spacing * dx / d, stroke.z + j * spacing * dz / d, 0.65 * force * spacing / brushRadius);
    stroke.x += count2 * spacing * dx / d;
    stroke.z += count2 * spacing * dz / d;
    stroke.moved = true;
    stroke.last = performance.now();
  }

  function regionHits(x, z, r, b) {
    return x + r >= b[0] && z + r >= b[1] && x - r <= b[2] && z - r <= b[3];
  }

  function patchRegion(s, last2 = false) {
    refineField(s.bounds);
    let b = [s.bounds[0] - 2, s.bounds[1] - 2, s.bounds[2] + 2, s.bounds[3] + 2];
    updateWetLand(b);
    roadAtlas.needsUpdate = true;
    for (let ch of chunks) {
      if (!ch.m || !regionHits(ch.x, ch.z, 14, b)) continue;
      ground(ch, b);
      for (let m of [ch.flow, ch.decor]) if (m) rebase(m, b);
    }
    for (let [obj, g] of active) {
      if (obj.k === 3) continue;
      if (!obj.p) {
        if (regionHits(obj.x, obj.z, (radius[obj.k] || 1) * obj.s * max(1, (obj.sx || 1) * (obj.wx || 1), obj.wz || 1) + 2, b)) locate(g, obj);
        continue;
      }
      let m = g.userData.shell;
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      let bounds = m.geometry.boundingBox;
      if (bounds.max.x + 2 < b[0] || bounds.max.z + 2 < b[1] || bounds.min.x - 2 > b[2] || bounds.min.z - 2 > b[3]) continue;
      s.paths.add(obj);
      if (obj.k === 2 || obj.k === 34) {
        s.paths.delete(obj);
        rebase(m, b);
        if (obj.k === 2) {
          for (let [i, a] of m.userData.anchors.entries()) {
            if (!regionHits(a.x, a.z, 1, b)) continue;
            g.userData.tops[i][1] += a.y - g.userData.faces[a.id].low;
            g.userData.faces[a.id].low = g.userData.faces[a.id + 1].low = a.y;
          }
          if (obj.fix?.length) detailMesh(g, obj);
        }
      } else if (obj.k == 3) {
        s.paths.delete(obj);
        if (!Number.isFinite(obj.water)) {
          rebase(m, b);
          if (last2) m.geometry.computeVertexNormals();
          else (s.warped ??= new Set()).add(m);
        }
      } else if (!last2) {
        rebase(m, b);
        if (g.userData.details) rebase(g.userData.details, b);
      }
    }
    s.dirty = false;
    s.bounds = [193, 193, -193, -193];
  }

  function sculptFrame(t) {
    if (!stroke) return;
    if (stroke.kind !== 49 && t - stroke.start >= 200 && t - stroke.last > 30) {
      dab(stroke.x, stroke.z, min(0.089, (t - stroke.last) / 1e3) * force * 2.85);
      stroke.last = t;
    }
    if (stroke.dirty) {
      patchRegion(stroke);
      traceBrush(stroke.x, stroke.z);
    }
  }

  function sculptEnd(rollback = false) {
    let s = stroke;
    if (!s) return;
    let cells = [];
    for (let [i, old] of s.before) {
      if (rollback) {
        field[i] = old;
        let x = i % N - half, z = floor(i / N) - half;
        s.bounds[0] = min(s.bounds[0], x);
        s.bounds[1] = min(s.bounds[1], z);
        s.bounds[2] = max(s.bounds[2], x);
        s.bounds[3] = max(s.bounds[3], z);
        s.dirty = true;
      } else if (field[i] !== old) cells.push(i, round(field[i] * 1e3));
    }
    if (s.dirty) patchRegion(s, true);
    if (!rollback && cells.length) {
      record();
      let o = { k: s.kind, x: s.baseX, z: s.baseZ, s: 1, h: 0, a: 0, cells };
      state.push(o);
      patches.push(o);
    }
    if (!rollback && cells.length && patches.length > 90) {
      let batch = patches.filter((o) => o.cells && !o.preset), all = new Map();
      if (batch.length > 75) {
        for (let o of batch) for (let j = 0; j < o.cells.length; j += 2) all.set(o.cells[j], o.cells[j + 1]);
        let grouped = new Set(batch), unified = { ...batch.at(-1), cells: [] };
        for (let [i, y] of all) unified.cells.push(i, y);
        state = state.filter((o) => !grouped.has(o));
        state.push(unified);
        patches = patches.filter((o) => !grouped.has(o));
        patches.push(unified);
      }
    }
    for (let p of s.paths) refresh(p);
    for (let m of s.warped || []) m.geometry.computeVertexNormals();
    stroke = null;
    drag = null;
    brushLine.visible = false;
    save();
  }
  // Cache the rest elevation of local mesh vertices. Only the vertical coordinate changes while sculpting.

  function attachToLand(m) {
    const p = m.geometry.attributes.position, a = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) a[i] = p.getY(i) - height(p.getX(i), p.getZ(i));
    m.userData.rest = a;
  }

  function rebase(m, b) {
    let g = m.geometry, p = g.attributes.position, rest = m.userData.rest;
    const a = m.userData.anchors;
    if (a) {
      let changed = false;
      for (let i = 0; i < a.length; i++) {
        let point = a[i];
        if (!regionHits(point.x, point.z, 1, b)) continue;
        let h = m.userData.meadow ? grassY(point.x, point.z) : height(point.x, point.z), delta = h - point.y;
        if (!delta) continue;
        changed = true;
        point.y = h;
        let to = i + 1 < a.length ? a[i + 1].start : p.count;
        for (let j = point.start * 3 + 1; j < to * 3; j += 3) p.array[j] += delta;
      }
      if (changed) {
        p.needsUpdate = true;
        g.boundingSphere = null;
      }
      return;
    }
    if (!rest) return;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), z = p.getZ(i);
      if (!regionHits(x, z, 1.2, b)) continue;
      p.setY(i, rest[i] + height(x, z));
    }
    p.needsUpdate = true;
    g.computeBoundingSphere();
  }

  function solidFoot(g, o) {
    const b = g.userData.shell.geometry.boundingBox;
    if (!b) return;
    let w = (b.max.x - b.min.x) * 0.44, d = (b.max.z - b.min.z) * 0.43;
    if (o.k == 1 || o.k == 12 || o.k == 18) w = d = o.k === 18 ? 2.21 : o.k === 1 ? 1.68 * (o.wx || 1) : 1.99;
    if (o.k === 47) w = d = 1.94;
    if (o.k === 45) w = d = 3.22;
    let c = cos(o.a), s = sin(o.a), hi = height(o.x, o.z), lo = hi;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      let u = i * w * 0.5 * g.scale.x, v2 = j * d * 0.5 * g.scale.z, y = height(o.x + c * u + s * v2, o.z - s * u + c * v2);
      lo = min(lo, y);
      hi = max(hi, y);
    }
    g.position.y = hi - 0.045;
    const depth = hi - lo;
    let plinth = g.userData.foot;
    if (depth < 0.46) {
      if (plinth) plinth.visible = false;
      return;
    }
    if (!plinth) {
      reset();
      if ([1, 12, 18, 45, 47].includes(o.k)) tube(sand, 0, -0.5, 0, 2, 1, 0);
      else box(sand, 0, -0.5, 0, 2, 1, 2, 0, 0);
      plinth = g.userData.foot = flush();
      g.add(plinth);
    }
    plinth.visible = true;
    plinth.scale.set(w, (depth + 0.72) / g.scale.y, d);
  }
  const groundMat = new A.MeshLambertMaterial({ vertexColors: true }), chunks = [], land = [], baseGrass = new C("#679957"), lightGrass = new C("#c8cd68");
  let plotMark = true;
  const squareUniform = { value: 1 };
  groundMat.onBeforeCompile = (s) => {
    effect8(s, "vec3(earth.x,rock.y,earth.y)");
    Object.assign(s.uniforms, { tiles: { value: atlas }, plot: squareUniform, ice: frost, roads: { value: roadAtlas } });
    s.vertexShader = "varying vec2 earth;varying vec2 rock;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nearth=position.xz;rock=vec2(normal.y,position.y);");
    s.fragmentShader = "uniform sampler2D tiles,roads;uniform float plot,ice;varying vec2 earth;varying vec2 rock;\n" + s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
 vec4 detail8=texture2D(grainMap8,earth*.153);
 vec4 grit8=texture2D(grainMap8,earth*.554);
 vec2 parcel8=texture2D(grainMap8,earth*.0123).rg;
 vec2 valley8=texture2D(grainMap8,earth*.0036+.13).rg;
 float wav=.42*parcel8.x+.58*valley8.x;
 float n=.85+.40*(detail8.r-.5);
 float fine=.85+.43*(grit8.g-.5)+.23*(detail8.g-.5);
 float variation=.85+.47*(parcel8.r-.5);
 vec2 relief8=.67*detail8.ba+.33*grit8.ba;
 mapN8=normalize(vec3(relief8*2.-1.,.81));
 mapUV8=earth*.153;
 power8=.83;
 float moss8=clamp(.29*detail8.r+.33*parcel8.r+.38*valley8.x,0.,1.);
 vec3 herb8=mix(vec3(.49,.71,.61),vec3(1.19,1.06,.72),smoothstep(.245,.727,moss8));
 herb8+=vec3(.16,.06,.024)*smoothstep(.52,.78,parcel8.y+valley8.y*.14);
 diffuseColor.rgb*=mix(herb8,vec3(1.),ice*.87)*(.92+.57*(n-.85)+.65*(fine-.85)+.29*(detail8.g-.5));
 vec2 ledgeUV8=vec2((earth.x+earth.y*.864)*.12,rock.y*.133+earth.y*.024);
 vec4 stone8=texture2D(grainMap8,ledgeUV8);
 float layer=sin(rock.y*4.2+stone8.r*3.6+.48*detail8.r+.43*sin(earth.x+earth.y));
 float outcrop8=1.-smoothstep(.48,.902,rock.x+.119*(n-.85)+.157*(detail8.r-.5));
 vec3 cliff=mix(vec3(.143,.094,.066),vec3(.541,.505,.404),clamp(.27+stone8.r*.59+.109*layer+.26*(fine-.81),.0,1.));
 cliff*=.83+.27*stone8.g+.28*(detail8.g-.5);
 cliff=mix(cliff,vec3(.62,.68,.76),ice*.45);
 diffuseColor.rgb=mix(diffuseColor.rgb,cliff,outcrop8);
 mapN8=normalize(mix(mapN8,vec3((stone8.ba*2.-1.)*1.42,.78),outcrop8));
 mapUV8=mix(mapUV8,ledgeUV8,outcrop8);

 vec2 coord=(earth*2.+384.5)/769.;
 vec2 paint=texture2D(roads,coord).rg;
 power8*=mix(1.,.54,paint.r)*(1.-.66*paint.g);
 float edgeInk=paint.r+clamp((fine-.84)*.22+(variation-.84)*.22,-.053,.053);
 float feather=clamp(.5*fwidth(edgeInk)+.055,.07,.23);
 float coverage=smoothstep(.50-feather,.5+feather,edgeInk);
 float worn=smoothstep(.38,.91,edgeInk);
 vec3 gravel=mix(vec3(.318,.176,.072),vec3(.765,.548,.292),worn);
 gravel*=.16+.37*n+.31*fine+.20*variation+.08*wav+.43*(detail8.g-.5);
 vec2 cell=earth*3.15;
 vec2 seed=floor(cell);
 float grain=fract(sin(dot(seed,vec2(12.97,78.33)))*43758.5453);
 vec2 loc=(fract(cell)-.5)*vec2(1.,1.35);
 loc+=.2*sin(vec2(grain*19.,grain*49.));
 float pebble=1.-smoothstep(.08,.16+min(.7,fwidth(cell.x)),length(loc));
 gravel+=.109*(grain-.45)*pebble*(1.5-worn)*(1.-smoothstep(.1,.43,fwidth(cell.x)));
 diffuseColor.rgb=mix(diffuseColor.rgb,mix(gravel,vec3(.74,.69,.60),.59*ice),coverage);
 vec3 silt=mix(vec3(.43,.285,.14),vec3(.019,.126,.133),smoothstep(.027,.78,paint.g));
 diffuseColor.rgb=mix(diffuseColor.rgb,silt*(.07+fine*.63+n*.49),smoothstep(.005,.096,paint.g));
 vec2 border=abs(earth)-60.;
 float edge=max(border.x,border.y);
 float aa=max(.025,fwidth(edge));
 float line=(1.-smoothstep(.025,.033+aa,abs(edge)))*plot;
 diffuseColor.rgb*=1.-.102*smoothstep(-.4,1.6,edge)*plot;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.83,.79,.54),.48*line);
 totalEmissiveRadiance+=vec3(.53,.45,.32)*line;`);
  };

  function ground(ch, rect) {
    let { x, z, m } = ch;
    if (!m) {
      let g2 = new A.PlaneGeometry(24, 24, 48, 48).rotateX(-pi / 2).translate(x, 0, z);
      let p2 = g2.attributes.position, cols = new Float32Array(3 * p2.count), c = new C();
      let hi = g2.index.array, indices = new Uint16Array(hi.length + 24 * 24 * 6), j = hi.length;
      indices.set(hi);
      for (let z02 = 0; z02 < 48; z02 += 2) for (let x02 = 0; x02 < 48; x02 += 2) {
        let i = z02 * 49 + x02;
        indices[j++] = i;
        indices[j++] = i + 98;
        indices[j++] = i + 2;
        indices[j++] = i + 98;
        indices[j++] = i + 100;
        indices[j++] = i + 2;
      }
      g2.setIndex(new A.BufferAttribute(indices, 1));
      g2.setDrawRange(0, hi.length);
      for (let i = 0; i < p2.count; i++) {
        let u = p2.getX(i), v2 = p2.getZ(i);
        let q = 0.397 + 0.31 * noise8(u * 0.089, v2 * 0.089) + 0.21 * noise8(u * 0.26 + 71, v2 * 0.26) + 0.11 * noise8(u * 0.71, v2 * 0.71);
        c.copy(baseGrass).lerp(lightGrass, q).toArray(cols, 3 * i);
      }
      g2.setAttribute("color", new A.BufferAttribute(cols, 3));
      ch.base = cols.slice();
      ch.m = m = new A.Mesh(g2, groundMat);
      m.receiveShadow = true;
      scene.add(m);
      land.push(m);
      rect = null;
    }
    let g = m.geometry, p = g.attributes.position, norms = g.attributes.normal, ix = 2 * (x + half - 12), iz = 2 * (z + half - 12);
    let x0 = rect ? max(0, (rect[0] - x + 12) * 2 - 1) : 0, x1 = rect ? min(48, (rect[2] - x + 12) * 2 + 1) : 48;
    let z0 = rect ? max(0, (rect[1] - z + 12) * 2 - 1) : 0, z1 = rect ? min(48, (rect[3] - z + 12) * 2 + 1) : 48;
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
      let a = j * 49 + i, k = (iz + j) * F + ix + i;
      p.setY(a, landY(k));
      let u = landY(k - (ix + i > 0 ? 1 : 0)) - landY(k + (ix + i < F - 1 ? 1 : 0)), v2 = landY(k - (iz + j > 0 ? F : 0)) - landY(k + (iz + j < F - 1 ? F : 0));
      let t = 1 / sqrt(1 + u * u + v2 * v2);
      norms.setXYZ(a, u * t, t, v2 * t);
    }
    p.needsUpdate = norms.needsUpdate = true;
    if (!g.boundingSphere) g.boundingSphere = new A.Sphere(new V(x, 4.5, z), 21);
  }

  function dispose(m) {
    if (!m) return;
    m.removeFromParent();
    m.traverse((q) => {
      if (!q.geometry?.userData.shared) q.geometry?.dispose();
    });
  }

  function spot(ch) {
    if (!ch.m) return;
    let at = ch.m.geometry.attributes.color, orig = ch.base;
    at.array.set(orig);
    const cast = (x, z, r, t) => {
      let mid = 2 * (x - ch.x + 12), b = 2 * (z - ch.z + 12);
      r *= 2;
      if (mid < -r || mid > 48 + r || b < -r || b > 48 + r) return;
      for (let i = max(0, floor(mid - r)); i <= min(48, ceil(mid + r)); i++)
        for (let j = max(0, floor(b - r)); j <= min(48, ceil(b + r)); j++) {
          let d = ((mid - i) ** 2 + (b - j) ** 2) / (r * r);
          if (d > 1) continue;
          let k = (j * 49 + i) * 3, alpha = t * (1 - d) * (1 - d);
          at.array[k] *= 1 - alpha;
          at.array[k + 1] *= 1 - alpha;
          at.array[k + 2] *= 1 - alpha * 0.69;
        }
    };
    for (let o of state) {
      if (isBrush(o.k) || o.k === 53) continue;
      if (o.k == 2 || o.k == 34) {
        for (let [x, z] of o.p) cast(x, z, 2.1, 0.36);
      } else if (!o.p && o.k != 6 && o.k != 7 && o.k != 40 && o.k != 38 && o.k != 54 && o.k != 55) cast(o.x, o.z, ((radius[o.k] || 1) * o.s + 1) * 1.4, 0.67);
    }
    at.needsUpdate = true;
  }
  // Chunk positions are permanent. Each specimen owns an independent seed,
  // so cutting one tree, switching seasons or resampling leaves never moves its neighbors.

  function woodlot(ch) {
    if (ch.trees) return ch.trees;
    let { x, z } = ch, out = [], saved2 = seed;
    seed = abs(75911 + x * 323 + z * 113) + 1;
    for (let slot = 0; slot < 6; slot++) {
      let a = x + rand() * 23 - 11.5, b = z + rand() * 23 - 11.5;
      let k = rand() > 0.76 ? 22 : 4, s = 1 + rand() * 0.82, h = k === 22 ? 0 : rand() > 0.86 ? 3 : slot % 3;
      let id = ((x + 180) / 24 * 16 + (z + 180) / 24) * 6 + slot;
      let variant = seed;
      for (let j = 0; j < 6; j++) rand();
      if (max(abs(a), abs(b)) >= 62.5 && !out.some((t) => hypot(t.x - a, t.z - b) < 1.8)) out.push({ ...thing(k, a, b, s, h, 0), treeId: id, variant });
    }
    seed = saved2;
    return ch.trees = out;
  }

  function dress(ch) {
    spot(ch);
    let { x, z } = ch;
    dispose(ch.decor);
    ch.decor = null;
    reset();
    let anchors = [];
    let removed = new Set(), nearby = [];
    for (let o of state) {
      if (o.k === 53) {
        removed.add(o.treeId);
        continue;
      }
      if (isBrush(o.k) || o.k === 52) continue;
      if (o.p) {
        if (o.p.length > 1 && o.p.some(([u, b]) => abs(u - x) < 33 && abs(b - z) < 33)) nearby.push(o);
      } else if (abs(o.x - x) < 72 && abs(o.z - z) < 72) nearby.push(o);
    }
    for (let tree of woodlot(ch)) {
      let { x: a, z: b, h, s, k, treeId, variant } = tree;
      if (removed.has(treeId) || waterAt(a, b) || nearby.some((o) => {
        if (o.p) return !isWaterTool(o.k) && trailSamples(o).some((t) => abs(t.x - a) < 3.3 && abs(t.z - b) < 3.3);
        if (built(o.k)) return clash(silhouette(o), silhouette(tree, 1.6));
        return hypot(o.x - a, o.z - b) < (radius[o.k] || 2) * o.s + 1.75;
      })) continue;
      seed = variant;
      tag = anchors.length;
      anchors.push({ start: buf.p.length / 3, x: a, z: b, y: height(a, b), tree });
      if (k === 22) pine(a, height(a, b) - 0.15, b, s);
      else plant(a, height(a, b) - 0.2, b, s, h, true);
    }
    tag = -1;
    if (buf.p.length) {
      ch.decor = flush();
      ch.decor.userData.anchors = anchors;
      ch.decor.userData.woodlot = ch;
      scene.add(ch.decor);
    }
  }

  function cutTree(tree) {
    if (!tree || state.some((o) => o.k === 53 && o.treeId === tree.treeId)) return;
    let ch = chunks[floor(tree.treeId / 6)];
    if (!ch) return;
    record();
    state.push({ ...thing(53, tree.x, tree.z, 1, 0, 0), treeId: tree.treeId });
    if (ch.ready) dress(ch);
    setSelected(null);
    ring.visible = false;
    save();
  }
  for (let x = -180; x < 192; x += 24) for (let z = -180; z < 192; z += 24) chunks.push({ x, z });

  function updateChunks(limited = false) {
    let d = cam.position.distanceTo(focus), pending = false, started = performance.now(), newGrass = 0;
    for (let ch of chunks) {
      let r = hypot(ch.x - focus.x, ch.z - focus.z);
      if (r < max(85, 1.6 * d + 28) && !ch.m) ground(ch);
      if (ch.m) {
        ch.m.visible = r < max(85, 1.6 * d + 28);
        let low = !hasWater && (dist > 112 || dist > 66 && loadLevel() >= 2);
        ch.m.geometry.setDrawRange(low ? 13824 : 0, low ? 3456 : 13824);
      }
      if (r < max(67, min(141, d * 1.14 + 20)) && !ch.ready) {
        if (limited && performance.now() - started > 5) pending = true;
        else {
          dress(ch);
          ch.ready = true;
          shadow = true;
        }
      }
      if (ch.decor && r > max(95, min(161, d * 1.14 + 50))) {
        dispose(ch.decor);
        ch.decor = null;
        ch.ready = false;
      }
      if (ch.decor) ch.decor.visible = r < max(67, min(141, d * 1.14 + 20));
      let details = r < (loadLevel() >= 2 ? 24 : 32) && dist < (loadLevel() >= 2 ? 50 : 85) && quality > 0;
      if (details && !ch.flow) {
        if (limited && (newGrass || performance.now() - started > 5)) pending = true;
        else {
          flowers(ch);
          newGrass++;
        }
      }
      if (ch.flow && r > 68) {
        dispose(ch.flow);
        ch.flow = null;
      }
      if (ch.flow) ch.flow.visible = details;
    }
    return pending;
  }

  function terrain(p = null, sculpt = true, already = false) {
    if (sculpt) loadTerrain();
    else if (!already && p && needsWetRefresh(p)) rebuildWater();
    let reach = p && !p.p ? max(25, (radius[p.k] || 1) * (p.s || 1) * max((p.sx || 1) * (p.wx || 1), p.wz || 1) + 17) : 25;
    if (p && built(p.k)) {
      let q = silhouette(p);
      reach = max(reach, max(q.x1 - p.x, p.x - q.x0, q.z1 - p.z, p.z - q.z0) + 17);
    }
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    if (p?.p) for (let [x, z] of p.p) {
      x0 = min(x0, x);
      x1 = max(x1, x);
      z0 = min(z0, z);
      z1 = max(z1, z);
    }
    if (p?.shape === "round") {
      x0 -= p.rad;
      x1 += p.rad;
      z0 -= p.rad;
      z1 += p.rad;
    }
    for (let ch of chunks) {
      if (!ch.m && !ch.ready && !ch.flow) continue;
      if (p && (p.p ? ch.x < x0 - 23 || ch.x > x1 + 23 || ch.z < z0 - 23 || ch.z > z1 + 23 : abs(p.x - ch.x) > reach || abs(p.z - ch.z) > reach)) continue;
      if (ch.m && sculpt) ground(ch);
      if (!p || sculpt) {
        dispose(ch.flow);
        ch.flow = null;
      } else if (ch.flow) refreshGrass(ch.flow);
      ch.ready = false;
      dispose(ch.decor);
      ch.decor = null;
    }
    shadow = true;
  }
  // Four nested ridges wrap the whole square. Close ridges meet the editable terrain at its edge.
  let pines8;

  function backdrop() {
    let m = 536, n = 40, xyz = [], co = [], idx = [], c = new C(), oldSeed = seed;
    seed = 866;
    const pineSpots = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i < m; i++) {
      let a = T * i / m, dx = sin(a), dz = -cos(a), edge = 192 / max(abs(dx), abs(dz)), t = j / n;
      let u = dx * 9 + 11, v2 = dz * 9 + 47;
      let p = edge - 1 + (432 - edge) * t;
      let rough = noise8(u * 3.7 + t * 5, v2 * 3.7 - t * 4) * 0.13 + noise8(u * 7 + t * 15, v2 * 7) * 0.047;
      let far = j > 21;
      let peaks = far ? 0.56 + 0.47 * noise8(u + t * 3, v2 - t) + 0.19 * noise8(u * 1.79, v2 * 1.79) : 0.53 + 0.32 * noise8(u * 1.64, v2 * 1.64);
      rough += 0.056 * noise8(u * 18 + t * 29, v2 * 18) + 0.028 * noise8(u * 29, v2 * 29 - t * 16);
      let h = 1 + max(0, j - 1) * 0.26 + (far ? 58 : 28) * max(0, peaks + rough) * (0.19 + 0.81 * sin(t * pi * 2.03) ** 2);
      if (j === 0) h = -7;
      if (j === 1) h = 0.6;
      xyz.push(dx * p, h, dz * p);
      c.set(far ? "#84939c" : "#42786a").lerp(new C("#eef0ee"), clamp((h - 42) / 18 + rough * 1.63, 0, 1)).multiplyScalar(0.83 + rough + 0.18 * rand());
      co.push(c.r, c.g, c.b);
      if (j > 0 && j < 8) for (let k = 0; k < 1; k++) pineSpots.push([dx * p + rand() * 3, h - 2.7, dz * p + rand() * 3, 3 + rand() * 7]);
      if (j) {
        let l = (j - 1) * m + i, r = (j - 1) * m + (i + 1) % m;
        idx.push(l, r, l + m, r, r + m, l + m);
      }
    }
    const rangeGeo = new A.BufferGeometry();
    rangeGeo.setAttribute("position", new A.Float32BufferAttribute(xyz, 3));
    rangeGeo.setAttribute("color", new A.Float32BufferAttribute(co, 3));
    rangeGeo.setIndex(idx);
    rangeGeo.computeVertexNormals();
    let rangeMat = new A.MeshLambertMaterial({ side: A.DoubleSide, vertexColors: true });
    rangeMat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, common8);
      s.vertexShader = "varying vec3 rangePos;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nrangePos=position;");
      s.fragmentShader = env8 + "varying vec3 rangePos;\n" + s.fragmentShader.replace("#include <fog_fragment>", "").replace("#include <opaque_fragment>", `
 float far8=distance(cameraPosition,rangePos);
 float layer8=clamp(.182+far8*.00113-.005*rangePos.y,.16,.871);
 vec3 haze8=mix(fogColor8,horizon8,.35);
 outgoingLight=film8(mix(outgoingLight,haze8,layer8))*(.73+.23*day8);
 #include <opaque_fragment>`);
    };
    let ridges = new A.Mesh(rangeGeo, rangeMat);
    scene.add(ridges);
    let forestMat = new A.MeshLambertMaterial({ color: 16777215, fog: false });
    forestMat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, common8);
      s.fragmentShader = env8 + s.fragmentShader.replace("#include <opaque_fragment>", `
 outgoingLight=film8(mix(outgoingLight,fogColor8,clamp(length(vViewPosition)*.0021,.06,.68)));
 #include <opaque_fragment>`);
    };
    pines8 = new A.InstancedMesh(new A.ConeGeometry(0.225, 1, 6), forestMat, pineSpots.length);
    let dummy2 = new A.Object3D();
    pineSpots.forEach(([x, y, z, h], i) => {
      dummy2.position.set(x, y + h * 0.4, z);
      dummy2.scale.set(h, h, h);
      dummy2.rotation.y = rand() * pi;
      dummy2.updateMatrix();
      pines8.setMatrixAt(i, dummy2.matrix);
      pines8.setColorAt(i, c.set("#294f41").multiplyScalar(0.64 + 0.73 * rand()));
    });
    scene.add(pines8);
    seed = oldSeed;
  }

  function trail(o) {
    let spline = new A.CatmullRomCurve3(o.p.map(([x, z]) => new V(x, 0, z))), len = spline.getLength();
    let flags = o.k === 51, n = max(1, ceil(len / (flags ? 0.5 : 0.37))), p = spline.getSpacedPoints(n);
    function sample(t) {
      return height(t.x, t.z);
    }
    let levels = p.map(sample), start2 = levels[0], end = levels[n];
    if (flags) {
      const gap = max(1, round(6 / max(0.01, len / n)));
      for (let j = 0; j < n; j += gap) {
        let stop = min(j + gap, n), a = p[j], b = p[stop], y0 = levels[j] + 3.46, y1 = levels[stop] + 3.46;
        if (j === 0) {
          tube(wood, a.x, y0 - 1.78, a.z, 0.13, 3.99, 2);
          orb(gold, a.x, y0 + 0.25, a.z, 0.22);
        }
        tube(wood, b.x, y1 - 1.78, b.z, 0.13, 3.99, 2);
        orb(gold, b.x, y1 + 0.25, b.z, 0.22);
        const drop = (i) => mix(y0, y1, i) - 0.47 * sin(i * pi);
        for (let i = j; i < stop; i++) {
          let t = p[i], u = p[i + 1], x = (t.x + u.x) / 2, z = (t.z + u.z) / 2, l = t.distanceTo(u);
          let a2 = atan2(u.x - t.x, u.z - t.z), lo = drop((i - j) / (stop - j)), hi = drop((i + 1 - j) / (stop - j)), y = (lo + hi) * 0.5;
          box(wood, x, y, z, 0.041, 0.041, hypot(l, hi - lo) + 0.03, a2, 2, 0, -atan2(hi - lo, l));
          let k = buf.p.length / 3, c = new C(["#1e5474", "#ffe1ac", "#528c82", "#dbb67a"][i % 4]);
          for (let v2 of [-1, 1]) {
            let s = v2 === 1 ? 0 : 1;
            buf.p.push(mix(t.x, u.x, 0.06), lo, t.z * 0.94 + u.z * 0.06, mix(t.x, u.x, 0.94), hi, t.z * 0.06 + u.z * 0.94, x, y - 0.62, z);
            buf.c.push(...c.toArray(), ...c.toArray(), ...c.toArray());
            buf.uv.push(0, 0, 1, 0, 0.5, 1);
            buf.pat.push(6, 6, 6);
            buf.idx.push(k + s, k + 1 - s, k + 2);
            k += 3;
            buf.ids.push(-1);
          }
        }
      }
      return;
    }
    let profile = levels.slice();
    for (let i = 0; i <= n; i++) profile[i] = max(levels[i], mix(start2, end, i / n));
    for (let i = 1; i <= n; i++) profile[i] = max(profile[i], profile[i - 1] - 0.248);
    for (let i = n - 1; i >= 0; i--) profile[i] = max(profile[i], profile[i + 1] - 0.248);
    for (let j = 0; j < n; j++) {
      let t = p[j], u = p[j + 1], d = t.distanceTo(u), x = (t.x + u.x) * 0.5, z = (t.z + u.z) * 0.5, a = atan2(u.x - t.x, u.z - t.z);
      let y = max(profile[j], profile[j + 1]) + 0.126, base = min(levels[j], levels[j + 1]) - 0.49;
      box(sand, x, (y + base) * 0.5, z, 2.13, y - base, d + 0.13, a, 0);
      box(j % 3 ? stone : trim, x, y, z, 2.23, 0.108, d + 0.074, a);
      for (let k of [-1, 1]) box("#c48d65", x + 1.097 * k * cos(a), y + 0.094, z - 1.097 * k * sin(a), 0.205, 0.27, d + 0.094, a, 0);
    }
  }

  function ribbon(o) {
    if (o.k === 50 || o.k === 51) {
      trail(o);
      return;
    }
    if (o.k == 3) return;
    let road = o.k == 3, fence = o.k == 34, path = new A.CatmullRomCurve3(o.p.map(([x, z]) => new V(x, 0, z))), length = path.getLength(), n = max(1, ceil(length / (road ? 0.61 : fence ? 0.8 : 0.38))), wide = o.s || 1;
    let prev = path.getPointAt(0), cuts = [], openings6 = [], changes6 = Object.entries(o.heights || []).filter((e) => e[1] != null);
    if (!road) {
      for (let r of state) if ((r.k == 3 || r.k == 50) && r.p.length >= 2) {
        let pts = new A.CatmullRomCurve3(r.p.map(([x, z]) => new V(x, 0, z))).getSpacedPoints(max(2, ceil(r.p.length * 1.66)));
        let d = 0;
        for (let i = 0; i < n; i++) {
          let t = path.getPointAt(i / n), q = path.getPointAt((i + 1) / n), u = q.x - t.x, w = q.z - t.z;
          for (let k = 1; k < pts.length; k++) {
            let p = pts[k - 1], m = pts[k], dx = m.x - p.x, dz = m.z - p.z, det = u * dz - w * dx;
            if (abs(det) < 1e-5) continue;
            let a = ((p.x - t.x) * dz - (p.z - t.z) * dx) / det, b = ((p.x - t.x) * w - (p.z - t.z) * u) / det;
            if (a >= 0 && a <= 1 && b >= 0 && b <= 1) {
              let mid = (i + a) / n * length;
              cuts.push(mid);
              openings6.push([mid, max(1.19, (r.width || 2) / 2 + 0.14)]);
            }
          }
        }
      }
    }
    if (o.gate) openings6.push([length * 0.5, min(1.63, length * 0.34)]);
    let tops = [];
    buf.wallParts = [];
    for (let j = 0; j < n; j++) {
      let p = prev, q = prev = path.getPointAt((j + 1) / n), x = (p.x + q.x) / 2, z = (p.z + q.z) / 2, y = height(x, z), a = atan2(q.x - p.x, q.z - p.z), d = p.distanceTo(q), m = (j + 0.5) / n * length;
      buf.wallParts.push({ x, z, y, start: buf.p.length / 3, id: faces.length });
      if (road) {
        part("tube", "#dcbc82", x, y - 0.104, z, 1.94 * wide, 0.33, 1.94 * wide, a, 0, 0, 3);
        continue;
      }
      let gap = fence ? cuts.reduce((best, u) => min(best, abs(m - u)), Infinity) : Infinity;
      if (fence) {
        if (gap >= 1.08) {
          box("#ae7441", x, y + 0.59, z, 0.18, 1.46, 0.2, a, 2);
          for (let l of [0.34, 0.85]) box("#d09b60", x, y + l, z, 0.15, 0.17, d + 0.09, a, 2);
        } else {
          box(wood, x, y + 2.28, z, 0.16, 0.17, d + 0.1, a, 2);
          if (gap > 0.64) box("#ad7546", x, y + 1.1, z, 0.23, 2.42, 0.23, a, 2);
        }
        continue;
      }
      let thick = o.thick || 1, style = o.cap || 0, ht = o.wh ?? 2.56;
      for (let [k, val] of changes6) {
        let weight = clamp(1 - abs(j + 0.5 - k) / 8, 0, 1);
        ht = mix(ht, val, weight * weight * (3 - 2 * weight));
      }
      let center = 0, Rg = 1.19;
      if (style === 3) {
        let step = length / max(1, round(length / 3.88));
        if (step > 1.55) {
          center = (floor(m / step) + 0.5) * step;
          Rg = step * 0.5 - 0.32;
          gap = abs(m - center);
        }
      }
      let roadArch = false;
      for (let [mid, size] of openings6) {
        let d2 = abs(m - mid);
        if (d2 - size < gap - Rg) {
          center = mid;
          Rg = size;
          gap = d2;
          roadArch = true;
        }
      }
      let arch = gap < Rg, base = 0, limb = min(1.54, Rg);
      if (arch) {
        let spring = roadArch ? 1.95 : max(0.55, ht - limb - 0.49);
        base = spring + limb * sqrt(max(0, 1 - (gap / Rg) ** 2));
        ht = max(base + 0.28, ht);
      }
      for (let side of [-1, 1]) {
        let id = face(x + 0.316 * thick * cos(a) * side, z - 0.316 * thick * sin(a) * side, a + side * pi / 2, 1.65, arch ? 0 : ht, y);
        faces[id].path = true;
      }
      let low = arch ? base : -0.46;
      box(stone, x, y + (low + ht) / 2, z, 0.63 * thick, ht - low, d + 0.079, a, 0);
      box(trim, x, y + ht + 0.025, z, 0.76 * thick, 0.155, d + 0.099, a);
      if (style === 0 && j % 4 < 2 && ht > 0.55) {
        box(stone, x, y + ht + 0.23, z, 0.667 * thick, 0.37, d + 0.047, a, 0);
        box(sand, x, y + ht + 0.428, z, 0.71 * thick, 0.079, d + 0.056, a, 0);
      }
      if (style === 2) {
        for (let s of [-1, 1]) box(roofs[o.h ?? 0], x + s * 0.218 * thick * cos(a), y + ht + 0.26, z - s * 0.218 * thick * sin(a), 0.603 * thick, 0.129, d + 0.114, a, 1, -s * 0.599);
        box(shade(roofs[o.h ?? 0], 0.14), x, y + ht + 0.442, z, 0.209, 0.149, d + 0.07, a, 1);
      }
      if (style === 3) {
        box(sand, x, y + ht + 0.777, z, 0.233, 0.165, d + 0.099, a, 0);
        box(stone, x, y + ht + 0.42, z, 0.134, 0.604, 0.134, a, 0);
      }
      if (!arch && j % 14 == 5 && ht > 1.36) ivy(x + 0.39 * thick * cos(a), y + 0.05, z - 0.39 * thick * sin(a), min(1, ht / 1.8));
      if (arch) {
        let u = (m - center) / Rg, ang = Math.atan2(limb * u, Rg * sqrt(max(0.035, 1 - u * u)));
        box(abs(m - center) < 0.19 ? trim : "#d6b381", x, y + base, z, 0.84 * thick, abs(m - center) < 0.19 ? 0.435 : 0.325, min(0.74, d / max(0.31, cos(ang)) + 0.052), a, 0, 0, ang);
      }
      if (!arch && gap < Rg + 0.39) {
        box(sand, x, y + ht * 0.5, z, 0.846 * thick, ht + 0.03, d + 0.065, a, 0);
        box(trim, x, y + ht * 0.58, z, 0.972 * thick, 0.175, d + 0.084, a);
      }
      if (o.garden6 && !arch && j % 3 == 1 && n < 420) {
        let x0 = x + 0.41 * thick * cos(a), z0 = z - 0.41 * thick * sin(a), k = min(1, ht * 0.7);
        for (let i = 0; i < 5; i++) {
          let h = 0.22 + rand() * 0.51, t = i * 2.4, U = x0 + 0.38 * sin(t), V2 = z0 + 0.38 * cos(t);
          part("leaf", i % 2 ? "#70883f" : "#567335", U, y + ht - 0.073, V2, 0.59, 0.58, 0.57, a, 0.07, 0.36, 6);
          blade("#758c39", U, y + ht, V2, 0.043, h, t, 0.02, 6);
          for (let l = 0; l < 4; l++) part("ball", ["#ffa2b2", "#9569c5", "#ffd095", "#d47499"][(j + i) % 4], U, y + ht + h - l * 0.095, V2, 0.11 + l * 0.03, 0.21, 0.12 + l * 0.025, a, 0, 0, 6);
        }
      }
      tops.push([x, y + ht + [0.47, 0.12, 0.53, 0.88][style], z]);
    }
    if (o.k == 2) wallPoints = tops;
  }

  function relink() {
    for (let w of state) if (w.k == 2 || w.k == 34) refresh(w);
  }

  function topper(f, o) {
    let { x, z, a } = pose(f, o.u, o.y), y = o.y, kind = o.kind;
    function panel(type, col, u, b, l, w, h, d, rot = 0, t = -1) {
      part(type, col, x + u * cos(a) + l * sin(a), y + b, z - u * sin(a) + l * cos(a), w, h, d, a, 0, rot, t);
    }
    if (kind == 36) {
      panel("box", wood, 0, 0.24, 0.26, 0.112, 0.09, 0.7);
      panel("box", wood, 0, 0.12, 0.085, 0.15, 0.45, 0.18);
      panel("lit", "#ffdb79", 0, -0.13, 0.52, 0.37, 0.53, 0.35);
      panel("hip", "#423432", 0, 0.21, 0.52, 0.58, 0.29, 0.6);
      for (let i of [-1, 1]) panel("box", "#483537", i * 0.192, -0.13, 0.7, 0.05, 0.6, 0.056);
      panel("box", wood, 0, -0.43, 0.52, 0.52, 0.098, 0.5);
      return;
    }
    if (kind == 37) {
      panel("box", stone, 0, 0.31, -0.08, 0.68, 2.56, 0.73, 0, 0);
      panel("box", wood, 0, 1.62, -0.08, 0.85, 0.18, 0.89);
      panel("box", "#4a3430", 0, 1.72, -0.08, 0.57, 0.055, 0.55);
      return;
    }
    panel("box", wall, 0, 0, -0.11, 1.12, 1.25, 1.2);
    panel("box", wood, 0, -0.05, 0.51, 0.89, 1.1, 0.18);
    panel("lit", "#456276", 0, -0.06, 0.62, 0.72, 0.89, 0.07);
    for (let j of [-1, 1]) panel("box", "#6b4630", j * 0.33, 0.73, -0.14, 0.91, 0.14, 1.68, -j * 0.58, 2);
    panel("box", wood, 0, -0.04, 0.69, 0.058, 1, 0.06);
    panel("box", wood, 0, -0.02, 0.69, 0.78, 0.06, 0.06);
  }

  function wallPick(o, world) {
    let pts = active.get(o)?.userData.tops;
    if (!pts?.length) return 0;
    let near = Infinity, idx = 0;
    pts.forEach(([x, y, z], i) => {
      let d = hypot(x - world.x, z - world.z);
      if (d < near) {
        near = d;
        idx = i;
      }
    });
    return idx;
  }
  const craftBox = $("craft"), axis6 = "M12 1 5 8h4.7v8H5l7 7 7-7h-4.7V8H19Z";
  const grips6 = {
    up: ["Tarik untuk mengatur tinggi", axis6],
    wide: ["Lebar", axis6],
    deep: ["Kedalaman", axis6],
    peak: ["Naikkan atau turunkan atap", "M1 13 12 2l11 11h-6l-5-5-5 5zM3 21l9-9 9 9h-5l-4-4-4 4Z"],
    deck: ["Angkat lantai dan buat kolom", "M1 14h22v3H1zM4 18h3v5H4zm13 0h3v5h-3zM12 0l-8 8h6v5h4V8h6Z"],
    bend: ["Lengkungkan bagian tengah"],
    first: ["Geser ujung pertama"],
    last: ["Geser ujung akhir"],
    twist: ["Putar bebas", "M19 11A7 7 0 1 0 15 18L16 21A10 10 0 1 1 22 11H25L20 17L15 11Z"],
    shift6: ["Geser bangunan", "M12 0 7 5h3v5H5V7L0 12l5 5v-3h5v5H7l5 5 5-5h-3v-5h5v3l5-5-5-5v3h-5V5h3Z"]
  };
  const styleArt6 = [
    "M1 19h26M4 19V8l10-6 10 6v11M1 10l13-8 13 8M11 19v-6h6v6",
    "M2 10l12-8 12 8zm12-8-5 8m5-8 5 8M5 11v8h18v-8M11 18v-5h6v5",
    "M2 19h24V4h-5v4h-4V4h-6v4H7V4H2zM3 11h22M12 19v-4a2 2 0 0 1 4 0v4",
    "M1 5h26M4 6v13h20V6M8 6v5m4-5v5m4-5v5m4-5v5M3 11h22",
    "M2 19V8h24v11ZM1 5h26v3H1zM3 13h22M9 9v4m9 0v5",
    "M1 10l4-6h18l4 6zM3 11v8h22v-8M8 9l2-5m10 5-2-5",
    "M2 19V5h24v14h-3v-5a4 4 0 0 0-8 0v5h-2v-5a4 4 0 0 0-8 0v5ZM2 8h24",
    "M2 9l12-7 12 7zM5 10v9m6-9v9m6-9v9m6-9v9M2 19h24"
  ];
  let shown6 = null, side6 = 1, compact6 = false;

  function label6(o, key2) {
    let { h, l, r, w, d } = plan6(o);
    return { high: h, lift: l, rise: r, wx: w, wz: d, wh: o.wh ?? 2.56, thick: (o.thick || 1) * 0.63 }[key2];
  }

  function update6() {
    let o = selected;
    if (!o || craftBox.hidden) return;
    let w = o.k === 2, c = o.k === 1, sty = w ? o.cap || 0 : o.style || 0;
    $("tone6").style.background = o.paint || stone;
    for (let b2 of $("choices6").children) b2.setAttribute("aria-pressed", +b2.dataset.val === sty);
    for (let i of $("meters6").querySelectorAll("input")) {
      let k = i.dataset.prop, val = label6(o, k);
      i.value = val;
      i.nextSibling.textContent = val.toFixed(1) + " m";
      i.parentElement.hidden = k === "rise" && (sty === 2 || sty === 3 && !c);
    }
    $("steps6").hidden = w || c || sty !== 0;
    $("steps6").setAttribute("aria-pressed", !!o.stepped);
    $("garden6").hidden = !w;
    $("garden6").setAttribute("aria-pressed", !!o.garden6);
    let b = $("gate6");
    b.hidden = c;
    b.textContent = w ? "Gerbang" : o.stonework ? "Batu" : "Kayu";
    b.setAttribute("aria-pressed", !!(w ? o.gate : o.stonework));
    $("reset6").textContent = w ? "Ratakan" : "Otomatis";
    $("reset6").title = w ? "Ratakan semua bagian tembok" : "Atur ulang pintu dan jendela sesuai bentuk bangunan";
  }

  function setup6(o) {
    shown6 = o;
    craftBox.hidden = !(crafted(o) || o?.k === 2);
    $("handles").hidden = !o;
    if (craftBox.hidden) return;
    let w = o.k === 2, c = o.k === 1;
    compact6 = innerWidth < 680 || innerHeight < 450;
    toggleBox6();
    $("workTitle").textContent = w ? "Tembok" : labels[o.k];
    $("choices6").replaceChildren();
    $("meters6").replaceChildren();
    let choices = w ? ["Benteng", "Polos", "Genteng", "Arkade"] : c ? ["Kerucut", "Balkon", "Benteng", "Gazebo"] : ["Pelana", "Limas", "Benteng", "Teras"];
    choices.forEach((name, j) => {
      let b = document.createElement("button"), art = (w ? [2, 4, 5, 6] : c ? [1, 3, 2, 7] : [0, 1, 2, 3])[j];
      b.innerHTML = '<svg viewBox="0 0 28 21"><path d="' + styleArt6[art] + '"/></svg>' + name;
      b.dataset.val = j;
      b.onclick = () => single6({ [w ? "cap" : "style"]: j });
      $("choices6").append(b);
    });
    let ranges = w ? [["wh", "Tinggi", 0.3, 10], ["thick", "Tebal", 0.32, 1.44]] : [["high", "Dinding", o.k === 11 || o.k === 10 ? 4.7 : 2.55, 14], ["rise", "Atap", 0.5, 10], ["lift", "Kolom", 0, 9]];
    if (o.k === 0 || c) ranges.push(["wx", c ? "Diameter" : "Lebar", c ? 2.25 : 2.9, c ? 8.4 : 12.4]);
    if (o.k === 0) ranges.push(["wz", "Dalam", 2.5, 9.9]);
    for (let [key2, title, lo, hi] of ranges) {
      let line = document.createElement("label"), b = document.createElement("input");
      b.dataset.prop = key2;
      b.id = "meter_" + key2;
      b.type = "range";
      b.min = lo;
      b.max = hi;
      b.step = 0.01;
      b.setAttribute("aria-label", title);
      b.onpointerdown = (e) => {
        begin6(key2, e);
        b.setPointerCapture(e.pointerId);
      };
      b.oninput = () => {
        if (!handleDrag) begin6(key2);
        if (!handleDrag) return;
        let value = +b.value, prop = value / (key2 === "wx" ? c ? 3.36 : 4.96 : key2 === "wz" ? 3.82 : key2 === "thick" ? 0.63 : 1);
        queue6(key2 === "wh" ? { wh: prop, heights: [] } : { [key2]: prop });
      };
      b.onchange = b.onlostpointercapture = () => commit6();
      line.append(title, b, document.createElement("output"));
      $("meters6").append(line);
    }
    update6();
  }

  function toggleBox6() {
    craftBox.classList.toggle("folded", compact6);
    $("fold6").textContent = compact6 ? "+" : "−";
  }
  $("fold6").onclick = () => {
    compact6 = !compact6;
    toggleBox6();
  };
  $("tone6").onclick = (e) => {
    paintPart = 1;
    colors(e.clientX, e.clientY, selected);
  };
  $("steps6").onclick = () => single6({ stepped: !selected.stepped });
  $("garden6").onclick = () => single6({ garden6: !selected.garden6 });
  $("gate6").onclick = () => single6(selected.p ? { gate: !selected.gate } : { stonework: !selected.stonework });
  $("reset6").onclick = () => single6(selected.p ? { heights: [] } : { fix: null });
  $("play6").onclick = () => {
    let g = active.get(selected);
    if (g) buildNow6(selected, g);
  };

  function project6(p) {
    let a = p.project(cam);
    return [(1 + a.x) * W * 0.5, (1 - a.y) * H * 0.5];
  }

  function handles() {
    let o = selected, g = active.get(o), container = $("handles");
    if (!g || o.p && o.k !== 2 || photo || drag?.mode === "place" && drag.o !== o) {
      container.hidden = craftBox.hidden = true;
      return;
    }
    container.hidden = false;
    craftBox.hidden = !(crafted(o) || o.k === 2) || !pie.hidden;
    let line = "", use = {}, points = [];
    function proj(x, y, z) {
      let p = project6(new V(x, y, z).applyMatrix4(g.matrixWorld));
      points.push(p);
      return p;
    }
    function path(...pts) {
      line += "M" + pts.map(([x, y]) => round(x) + "," + round(y)).join("L");
    }
    function pos(id, [x, y], angle2 = 0, dx = 0, dy = 0) {
      use[id] = [x + dx, y + dy, angle2];
    }
    if (o.p) {
      let list = g.userData.tops;
      if (!list?.length) return;
      let n = list.length - 1, i = min(n, wallAt), top = (j) => proj(...list[j]);
      let knots = list.filter((_, j) => j % max(1, ceil(n / 160)) === 0 || j === n).map((p) => proj(...p));
      path(...knots);
      let here = top(i), mid = top(round(n / 2));
      pos("up", here, 0, 0, -31);
      for (let [key2, j] of [["first", 0], ["bend", round(n / 2)], ["last", n]]) {
        let [x, y, z] = list[j], base = proj(x, height(x, z) + 0.1, z), tip2 = top(j);
        path(base, tip2);
        pos(key2, tip2);
      }
      pos("shift6", mid, 0, 0, 33);
    } else {
      let m = g.userData.shell.geometry;
      if (!m.boundingBox) m.computeBoundingBox();
      let b = m.boundingBox;
      if (!crafted(o)) {
        pos("up", proj(0, b.max.y, 0), 0, 0, -22);
        pos("wide", proj(b.max.x, b.max.y * 0.42, b.max.z), 90);
      } else {
        let { w, d, h, r, l, round: c, style } = plan6(o), y = l + h, hasRoof = style < 2 || c && style === 3;
        let sx = cos(yaw - o.a) >= 0 ? 1 : -1, sz = cos(yaw - o.a) >= 0 ? 1 : -1;
        let n = c ? 28 : 4, ring2 = (i, Y) => c ? proj(w * 0.5 * sin(i * T / n), Y, d * 0.5 * cos(i * T / n)) : proj(w * 0.5 * [-1, 1, 1, -1][i % 4], Y, d * 0.5 * [-1, -1, 1, 1][i % 4]);
        for (let j of [l, y]) {
          let a = [];
          for (let i = 0; i <= n; i++) a.push(ring2(i, j));
          path(...a);
        }
        for (let j = 0; j < n; j += n / 4) {
          path(ring2(j, l), ring2(j, y));
          if (hasRoof) path(ring2(j, y), proj(0, y + r, c || style === 1 ? 0 : j < 2 ? -d / 2 : d / 2));
        }
        if (hasRoof && !c && style === 0) path(proj(0, y + r, d / 2), proj(0, y + r, -d / 2));
        if (hasRoof) pos("peak", proj(0, y + r, 0), 0, 0, -22);
        let right = points.reduce((a, b2) => b2[0] > a[0] ? b2 : a);
        let x = right[0] + 22, barTop = proj(0, y, 0)[1], barBot = proj(0, l, 0)[1];
        path([x, barTop], [x, barBot]);
        pos("up", [x, barTop], 0, 0, -14);
        pos("deck", [x, barBot], 0, 0, 14);
        pos("shift6", proj(0, l + h * 0.48, 0));
        if (o.k === 0 || c) pos("wide", proj(-sx * w / 2, l + h * 0.5, 0), 90, -19);
        if (o.k === 0) pos("deep", proj(0, l, sz * d / 2), 0, 0, 23);
        pos("twist", proj(0, y + (hasRoof ? r : 0), 0), 0, -48, -19);
      }
    }
    for (let id in grips6) {
      let b = $(id), p = use[id];
      b.hidden = !p;
      if (p) {
        b.style.left = clamp(p[0], 15, W - 15) + "px";
        b.style.top = clamp(p[1], W > 680 && abs(p[0] - W * 0.5) < 95 ? 73 : 19, H - 54) + "px";
        b.firstChild.style.transform = "rotate(" + p[2] + "deg)";
      }
    }
    $("outline").setAttribute("d", line);
    if (!craftBox.hidden && !handleDrag && points.length) {
      let xx = points.map((t) => t[0]), yy = points.map((t) => t[1]), x0 = min(...xx), x1 = max(...xx), y = (min(...yy) + max(...yy)) / 2;
      let scale = W < 681 || H < 486 ? 0.84 : 1, pw = craftBox.offsetWidth * scale, ph = craftBox.offsetHeight * scale;
      if (x0 > W - x1 + 78) side6 = -1;
      else if (x0 < W - x1 + 8) side6 = 1;
      let X = side6 > 0 ? x1 + 61 : x0 - pw - 50, Y = clamp(y - ph / 2, 53, max(53, H - ph - 116));
      craftBox.style.left = clamp(X, 8, W - pw - 8) / scale + "px";
      craftBox.style.top = Y / scale + "px";
    }
  }

  function begin6(key2, e = {}) {
    if (!selected || drag || handleDrag) return;
    finish6();
    hover = null;
    hidePlan();
    let o = selected, data = active.get(o)?.userData;
    if (!data) return;
    let same = JSON.stringify(data.generated) === JSON.stringify(o.fix);
    handleDrag = { key: key2, o, orig: JSON.parse(JSON.stringify(o)), before: snapshot(), faces: data.faces, defaults: same, x: e.clientX, y: e.clientY, cut: wallAt, tops: data.tops?.length };
  }

  function queue6(p) {
    if (handleDrag) handleDrag.queued = p;
  }

  function single6(props) {
    begin6("tap");
    if (!handleDrag) return;
    queue6(props);
    commit6();
  }

  function apply6() {
    let d = handleDrag;
    if (!d?.queued) return;
    let props = d.queued;
    d.queued = null;
    let { orig: a, o } = d, v2 = { ...a, ...props };
    if ((props.p || props.wx || props.wz || props.a != null || props.x != null || props.sx || props.thick) && denied(v2, o, d)) {
      update6();
      return;
    }
    if (v2.p) {
      if (v2.p.length < 2 || v2.p.some(([x, z]) => abs(x) > 191 || abs(z) > 191)) return;
      if (v2.p === a.p && !props.p) v2.p = o.p;
    } else if (abs(v2.x) > 189 || abs(v2.z) > 189) return;
    if (props.wx || props.wz || props.high || props.rise || props.lift != null || props.style != null) {
      if (d.defaults) {
        v2.fix = null;
      }
    }
    let move = "a" in props || "x" in props || "sx" in props || "sy" in props;
    Object.assign(o, v2);
    if (move) {
      locate(active.get(o), o);
      shadow = true;
    } else {
      sampleCache.delete(o);
      refresh(o);
      let g = active.get(o);
      if (!g) return;
      let data = g.userData;
      if (props.p && d.tops) wallAt = round(d.cut * data.tops.length / d.tops);
      // Only generated openings reflow automatically. Explicit user edits retain their facade.
      if (a.fix?.length && props.fix !== null && (!d.defaults || v2.p)) {
        let remapped = [];
        for (let w of a.fix) {
          let id = w.f;
          if (a.p && d.tops) id = 2 * min(data.tops.length - 1, floor((floor(w.f / 2) + 0.5) / d.tops * data.tops.length)) + w.f % 2;
          let f = data.faces[id], s = d.faces[w.f];
          if (!f || !s || !f.h || f.h < (w.door ? 2.25 : 1.06)) continue;
          let edge = w.kind === 36 ? 0.2 : w.door ? 0.69 : 0.52;
          let u = f.path ? 0 : f.r ? w.u * f.w / s.w : clamp(w.u * f.w / s.w, -f.w * 0.5 + edge, f.w * 0.5 - edge);
          let dy = w.door ? 1.07 : f.path ? w.above ?? w.y - s.low : (w.y - s.low) * f.h / s.h;
          dy = clamp(dy, w.door ? 1.07 : 0.63, f.h - (w.door ? 1.18 : 0.63));
          let n = { ...w, f: id, u, y: f.low + dy };
          if (f.path) n.above = dy;
          let p = pose(f, n.u, n.y);
          let collides = remapped.some((q) => {
            if (q.f !== n.f && !f.path) return false;
            if (abs(q.y - n.y) > (q.door ? 1.02 : 0.56) + (n.door ? 1.02 : 0.56)) return false;
            let p2 = pose(data.faces[q.f], q.u, q.y);
            return cos(p.a - p2.a) > 0.2 && hypot(p.x - p2.x, p.z - p2.z) < (q.kind === 36 ? 0.14 : q.door ? 0.57 : 0.4) + (n.kind === 36 ? 0.14 : n.door ? 0.57 : 0.4);
          });
          if (!collides) remapped.push(n);
        }
        if (remapped.length !== a.fix.length) {
          Object.assign(o, a);
          for (let k of Object.keys(o)) if (!(k in a)) delete o[k];
          sampleCache.delete(o);
          refresh(o);
          wallAt = d.cut;
          d.changed = false;
          notify("Ada pintu atau jendela di bagian ini. Geser dahulu atau pilih Otomatis.");
          update6();
          return;
        }
        o.fix = remapped;
        detailMesh(g, o);
      }
    }
    d.changed = true;
    update6();
  }

  function commit6(cancelled = false) {
    let d = handleDrag;
    if (!d) return;
    if (!cancelled) apply6();
    handleDrag = null;
    $("span6").hidden = true;
    if (!d.changed) return;
    if (cancelled) {
      for (let k of Object.keys(d.o)) delete d.o[k];
      Object.assign(d.o, d.orig);
      sampleCache.delete(d.o);
      refresh(d.o);
      wallAt = d.cut;
      update6();
      return;
    }
    record(d.before);
    if (d.o.p || ["wide", "deep", "wx", "wz", "twist", "shift6", "thick"].includes(d.key)) {
      terrain(d.orig, false, true);
      terrain(d.o, false);
    }
    save();
  }

  function move6(e) {
    let d = handleDrag;
    if (!d || !d.grip) return;
    let { orig: o, key: key2 } = d, dx = e.clientX - d.x, dy = e.clientY - d.y, z = dist * 0.67 / H;
    let X = z * (dx * cos(yaw) + dy * sin(yaw) / max(0.25, sin(tilt)));
    let Z = z * (-dx * sin(yaw) + dy * cos(yaw) / max(0.25, sin(tilt)));
    let Y = -dy * z / max(0.37, cos(tilt)), msg;
    if (o.p) {
      if (key2 === "up") {
        let heights = (o.heights || []).slice();
        let h = heights[d.cut] = clamp((heights[d.cut] ?? o.wh ?? 2.56) + Y, 0.25, 10);
        queue6({ heights });
        msg = h.toFixed(2) + " m";
      } else {
        let p = o.p;
        if (p.length < 5 && key2 === "bend") p = new A.CatmullRomCurve3(p.map(([x, z2]) => new V(x, 0, z2))).getSpacedPoints(8).map((v2) => [v2.x, v2.z]);
        p = p.map(([x, y], i) => {
          let t = i / (p.length - 1), k = key2 === "shift6" ? 1 : key2 === "first" ? (1 - t) ** 2 : key2 === "last" ? t * t : 4 * t * (1 - t);
          return [x + X * k, y + Z * k];
        });
        if (key2 === "first" || key2 === "last") {
          let end = key2 === "first" ? 0 : p.length - 1;
          for (let n of state) if (n !== d.o && n.k === 2) {
            for (let q of [n.p[0], n.p.at(-1)]) if (hypot(q[0] - p[end][0], q[1] - p[end][1]) < 0.6) p[end] = q.slice();
          }
        }
        if (p.length > 2 || hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) > 0.5) queue6({ p });
      }
    } else {
      let { w, h, r, l } = plan6(o), sy = o.s * (o.sy || 1), sx = o.s * (o.sx || 1), props;
      let U = (X * cos(o.a) - Z * sin(o.a)) / sx, D = (X * sin(o.a) + Z * cos(o.a)) / o.s;
      let sign = cos(yaw - o.a) >= 0 ? 1 : -1;
      if (key2 === "up") props = crafted(o) ? { high: clamp(h + Y / sy, [10, 11].includes(o.k) ? 4.7 : 2.55, 14) } : { sy: clamp((o.sy || 1) + Y * 0.17, 0.54, 2.72) };
      if (key2 === "deck") props = { lift: clamp(l + Y / sy, 0, 9) };
      if (key2 === "peak") props = { rise: clamp(r + Y / sy, 0.5, 10) };
      if (key2 === "wide") props = crafted(o) ? { wx: clamp((w - 2 * sign * U) / (o.k === 1 ? 3.36 : 4.96), o.k === 1 ? 0.67 : 0.6, 2.5) } : { sx: clamp((o.sx || 1) + U * 0.44, 0.47, 3) };
      if (key2 === "deep") props = { wz: clamp((o.wz || 1) + 2 * sign * D / 3.82, 0.66, 2.58) };
      if (key2 === "twist") {
        props = { a: o.a + dx * 0.016 };
        msg = round(props.a * 180 / pi) + "°";
      }
      if (key2 === "shift6") props = { x: o.x + X, z: o.z + Z };
      if (props) {
        let val = label6({ ...o, ...props }, Object.keys(props)[0]);
        if (val) msg = val.toFixed(2) + " m";
        queue6(props);
      }
    }
    if (msg) {
      let b = $("span6");
      b.hidden = false;
      b.textContent = msg;
      b.style.left = clamp(e.clientX + 49, 38, W - 38) + "px";
      b.style.top = clamp(e.clientY - 29, 18, H - 18) + "px";
    }
  }
  for (let [key2, [name, path]] of Object.entries(grips6)) {
    let b = document.createElement("button");
    b.id = key2;
    b.title = name;
    b.setAttribute("aria-label", name);
    b.className = "grip " + (path ? ["wide", "twist"].includes(key2) ? "side" : key2 === "shift6" ? "knot" : "" : "knot");
    b.innerHTML = '<svg viewBox="0 0 24 24">' + (path ? '<path d="' + path + '"/>' : '<circle cx="12" cy="12" r="5.7"/>') + "</svg>";
    $("handles").append(b);
    b.onpointerdown = (e) => {
      if (handleDrag || drag) return;
      begin6(key2, e);
      if (!handleDrag) return;
      handleDrag.grip = true;
      b.setPointerCapture(e.pointerId);
    };
    b.onpointermove = move6;
    b.onlostpointercapture = b.onpointerup = () => commit6();
    b.onpointercancel = () => commit6(true);
  }

  function love(e) {
    let b = document.createElement("span");
    b.textContent = "♥";
    b.style.cssText = "position:fixed;pointer-events:none;color:#ffba3c;z-index:8;font-size:34px;text-shadow:0 2px 6px #74393466;animation:happy 1.3s forwards;left:" + (e.clientX - 12) + "px;top:" + (e.clientY - 35) + "px";
    document.body.append(b);
    setTimeout(() => b.remove(), 1400);
  }
  // Geometri hewan tersimpan di assets/model.js.
  // Blender vertices and region identifiers, decoded once and reused.
  const creatures = new Map();

  function animalMesh(k) {
    if (creatures.has(k)) return creatures.get(k).clone();
    let b = Uint8Array.from(atob(specimen[k]), (c) => c.charCodeAt(0)), dv = new DataView(b.buffer);
    let n = dv.getUint32(0, true), faces2 = dv.getUint32(4, true), g = new A.BufferGeometry();
    let p = new Float32Array(n * 3), rgb = new Float32Array(n * 3), region = new Float32Array(n), col = new C();
    for (let i = 0; i < n; i++) {
      let j = 8 + i * 10;
      for (let a = 0; a < 3; a++) p[i * 3 + a] = dv.getInt16(j + a * 2, true) / 1e4;
      col.setRGB(b[j + 6] / 255, b[j + 7] / 255, b[j + 8] / 255, A.SRGBColorSpace).toArray(rgb, 3 * i);
      region[i] = b[j + 9];
    }
    g.setAttribute("position", new A.BufferAttribute(p, 3));
    g.setAttribute("color", new A.BufferAttribute(rgb, 3));
    g.setAttribute("limb", new A.BufferAttribute(region, 1));
    g.setIndex(new A.BufferAttribute(new Uint16Array(b.buffer, 8 + n * 10, faces2 * 3), 1));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    g.boundingSphere.radius += 0.26;
    g.userData.shared = true;
    let fish = k === 55;
    let skin = new A.MeshPhongMaterial({ vertexColors: true, side: A.DoubleSide, shininess: fish ? 22 : 13, specular: fish ? 5523253 : 1578002 });
    skin.onBeforeCompile = (s) => {
      s.uniforms.tick = breeze;
      s.vertexShader = "uniform float tick; attribute float limb;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
    float tm=tick+modelMatrix[3].x*.43+modelMatrix[3].z*.31;
   ` + (fish ? `
    float tail=smoothstep(.0,1.37,.53-position.z);
    transformed.x+=sin(tm*5.4+position.z*5.)*(.022+.19*tail*tail);
    if(limb>8.5)transformed.y+=.044*sin(tm*7.+position.z*2.);
   ` : `
    if(limb>=4.&&limb<7.5){
     float dir=(limb==4.||limb==7.)?1.:-1.;
     float foot=1.-smoothstep(.01,.82,position.y);
     transformed.z+=.143*dir*sin(tm*5.7)*foot;
     transformed.y+=.078*max(0.,dir*cos(tm*5.7))*foot;
    }else if(limb==8.){
     transformed.x+=.103*sin(tm*7.2)*smoothstep(.97,1.21,position.y);
    }else if(limb>0.){
     float dip=.043*sin(tm*5.7)+.47*pow(max(0.,sin(tm*.94)),5.);
     vec2 head=position.yz-vec2(1.33,.63);
     transformed.yz=mat2(cos(dip),sin(dip),-sin(dip),cos(dip))*head+vec2(1.33,.63);
     if(limb>=2.)transformed.y+=.056*sin(tm*7.+limb)*smoothstep(.19,.48,abs(position.x));
    }`));
    };
    skin.customProgramCacheKey = () => "animal5" + k;
    let mesh = new A.Mesh(g, skin);
    mesh.castShadow = !fish;
    mesh.receiveShadow = true;
    mesh.name = fish ? "Koi" : "Kambing";
    creatures.set(k, mesh);
    return mesh.clone();
  }

  function animalGroup(o) {
    let g = new A.Group(), shell = animalMesh(o.k);
    g.add(shell);
    g.userData = { item: o, shell, faces: [], heading: o.a, phase: o.x * 3.761 + o.z * 2.17 };
    return g;
  }

  function swimOK(x, z, s = 1) {
    return waterSample(x, z) > 0.47 + 0.44 * s && waterSample(x, z, "cut") > 0.21 + 0.37 * s;
  }

  function walkOK(x, z, o) {
    if (waterSample(x, z) > -0.26 || abs(height(x, z) - height(o.x, o.z)) > 0.7) return false;
    for (let n of state) {
      if (n === o || n.p || n.k === 53 || isBrush(n.k) || abs(n.x - x) > 23 || abs(n.z - z) > 23) continue;
      if (built(n.k) || woody(n.k) || n.k === 5 || n.k === 25) {
        let d = parcel(n);
        if (d ? d.distance(x, z) < 0.73 * o.s : hypot(n.x - x, n.z - z) < 1.21 * n.s + 0.6 * o.s) return false;
      }
    }
    return true;
  }

  function moveAnimal(o, g, dt) {
    let a = g.userData, p = g.position, fish = o.k === 55, s = o.s;
    let t = breeze.value, phase2 = a.phase, heading = a.heading, inside;
    if (fish) {
      if (!swimOK(p.x, p.z, s)) {
        if (!swimOK(o.x, o.z, s)) {
          g.visible = false;
          return;
        }
        p.x = o.x;
        p.z = o.z;
      }
    } else if (!walkOK(p.x, p.z, o)) {
      p.x = o.x;
      p.z = o.z;
    }
    if (!a.born && selected !== o && drag?.o !== o) {
      let dx = o.x - p.x, dz = o.z - p.z, d = hypot(dx, dz), r = fish ? 2.25 : 1.34;
      let goal = d > 0.69 * r ? atan2(dx, dz) : heading + 0.238 * sin(t * 1.31 + phase2) + 0.124;
      let test = (x2, z2) => fish ? swimOK(x2, z2, s) : walkOK(x2, z2, o);
      let look = fish ? 0.4 : 0.34;
      if (!test(p.x + look * sin(heading), p.z + look * cos(heading))) goal = d > 0.1 ? atan2(dx, dz) : heading + 1.78;
      let diff = atan2(sin(goal - heading), cos(goal - heading));
      heading += clamp(diff, -1.17, 1.17) * dt * (fish ? 2.3 : 1.81);
      let step = dt * (fish ? 0.714 + 0.13 * sin(t * 1.3 + phase2) : 0.54 + 0.11 * cos(t * 1.45 + phase2));
      let x = p.x + step * sin(heading), z = p.z + step * cos(heading);
      if (test(x, z)) {
        p.x = x;
        p.z = z;
      }
      a.heading = g.rotation.y = heading;
    }
    p.y = fish ? waterSample(p.x, p.z, "top") - 0.196 * s + 0.017 * sin(t * 2.6 + phase2) : height(p.x, p.z) + 0.015 * abs(sin(t * 5.7 + phase2));
    g.rotation.z = fish ? 0.078 * sin(3 * t + phase2) : 0.02 * sin(t * 5.7 + phase2);
  }
  // Resolve filled water on commit. Undo restores the previous fish positions.

  function settleFish() {
    let removed = 0;
    for (let i = state.length - 1; i >= 0; i--) {
      let o = state[i];
      if (o.k !== 55 || swimOK(o.x, o.z, o.s)) continue;
      let ok = false;
      outer: for (let r = 0.5; r < 4.1; r += 0.5) for (let j = 0; j < 20; j++) {
        let x = o.x + r * sin(j * T / 20), z = o.z + r * cos(j * T / 20);
        if (swimOK(x, z, o.s)) {
          o.x = x;
          o.z = z;
          let g = active.get(o);
          if (g) locate(g, o);
          ok = true;
          break outer;
        }
      }
      if (!ok) {
        removed++;
        state.splice(i, 1);
        dispose(active.get(o));
        active.delete(o);
      }
    }
    if (removed) notify("Kolam mengering. " + removed + " koi ikut terangkat. Tekan Ctrl+Z untuk memulihkan.");
  }
  // Each little resident is one indexed mesh. Only a few limb ranges are bent during walking.

  function villager7(i) {
    reset();
    let coat = ["#cf555b", jade7, "#d6973d", "#516895", "#904663", "#7aa653", "#df826d"][i % 7], skin = ["#ffd5a3", "#d8966a", "#f0b484", "#d19162"][i % 4], hair = [night7, "#763e28", "#b47433", "#5c3745"][i % 4];
    let joints = [];
    for (let sign of [-1, 1]) {
      let start2 = buf.p.length;
      box(night7, sign * 0.105, 0.282, 0, 0.156, 0.461, 0.16);
      box("#733928", sign * 0.105, 0.083, 0.05, 0.174, 0.164, 0.292);
      joints.push([start2, buf.p.length, 0.51, sign]);
      start2 = buf.p.length;
      strut7(coat, sign * 0.192, 0.917, 0, sign * 0.303, 0.62, 0.063, 0.178);
      orb(skin, sign * 0.302, 0.576, 0.081, 0.172, 0.183, 0.171);
      joints.push([start2, buf.p.length, 0.919, -sign * 0.67]);
    }
    part("trunk", coat, 0, 0.715, 0, 0.503, 0.59, 0.447);
    box(wood, 0, 0.641, 0, 0.495, 0.1, 0.411);
    box(brass7, 0, 0.65, 0.221, 0.093, 0.093, 0.04);
    round7(skin, 0, 1.24, 0, 0.578, 0.592, 0.547);
    round7(hair, 0, 1.365, -0.066, 0.639, 0.517, 0.58);
    for (let s of [-1, 1]) {
      orb(hair, s * 0.246, 1.283, -0.022, 0.149, 0.351, 0.325);
      orb("#352229", s * 0.115, 1.267, 0.25, 0.061, 0.101, 0.045);
      orb("#e68d70", s * 0.163, 1.17, 0.208, 0.07, 0.04, 0.052);
    }
    if (i % 3 === 0) {
      tube("#deb466", 0, 1.489, 0, 0.849, 0.059);
      round7("#e8be6f", 0, 1.494, 0, 0.522, 0.363, 0.495);
      tube(coat, 0, 1.535, 0, 0.541, 0.073);
    }
    if (i % 3 === 1) {
      orb(hair, 0.021, 1.426, -0.351, 0.305, 0.293, 0.283);
      box(bone7, 0, 0.689, 0.219, 0.353, 0.471, 0.065);
    }
    if (i % 3 === 2) {
      tube(coat, 0, 1.506, 0, 0.631, 0.129);
      orb(brass7, 0, 1.629, 0, 0.126);
    }
    tube(bone7, 0, 1.023, 0, 0.463, 0.105);
    let m = flush(false);
    m.raycast = () => {
    };
    let attr = m.geometry.attributes.position, rest = attr.array.slice();
    m.userData.bend = (angle2) => {
      for (let [from, to, y, k] of joints) {
        let c = cos(angle2 * k), s = sin(angle2 * k);
        for (let l = from; l < to; l += 3) {
          attr.array[l + 1] = y + (rest[l + 1] - y) * c - rest[l + 2] * s;
          attr.array[l + 2] = (rest[l + 1] - y) * s + rest[l + 2] * c;
        }
      }
      attr.needsUpdate = true;
    };
    return m;
  }

  function animateHouse7(g, o) {
    let k = o.k, events = g.userData.motion7 = [];
    function add(m, fn) {
      events.push(fn);
      m.raycast = () => {
      };
      g.add(m);
      fn(0.7);
    }
    function builtAt(fn) {
      reset();
      fn();
      return flush();
    }
    function npc(i, x, y, z, angle2 = 0, pace = 0) {
      let m = villager7(i);
      add(m, (t) => {
        let a = t * 0.85 + i * 1.34;
        m.position.set(x + sin(a) * pace, y + 0.017 * (1 + sin(a * 10)), z);
        m.rotation.y = pace ? pi / 2 * Math.tanh(5 * cos(a)) : angle2 + 0.21 * sin(a);
        m.userData.bend((pace ? 0.468 : 0.112) * sin(a * 5));
      });
    }
    if (k === 62) {
      for (let i = 0; i < 3; i++) npc(i, 4.242 * (i - 1), 0.087, -2.399);
      npc(3, -2.73, 0.064, 0.427, pi);
      npc(4, 2.186, 0.067, 0.526, 3.43);
      npc(6, -0.299, 0.062, 2.672, 0, 4.41);
    }
    if (k === 82) npc(1, 0.13, 0, -1.261);
    if (k === 63) npc(4, 1.152, 0.032, 1.54);
    if (k === 67) npc(2, -0.26, 0.04, 2.94, 0.87);
    if (k === 65) {
      npc(3, -0.04, 0.016, 2.077, 0.51);
      let hammer = builtAt(() => {
        beam(0.372, 0, 0, 0.861, 0.072, 0.079);
        box("#423842", 0.813, 0, 0, 0.276, 0.412, 0.227);
      });
      add(hammer, (t) => {
        hammer.position.set(0.103, 1.473, 2.418);
        hammer.rotation.y = -0.378;
        hammer.rotation.z = 0.563 + 0.607 * sin(t * 3.7);
      });
    }
    if (k === 68) for (let sign of [-1, 1]) {
      let col = sign === 1 ? "#a56239" : "#d8be93", mane = sign === 1 ? "#452d2b" : "#76503e";
      let body = builtAt(() => {
        round7(col, 0, 1.226, 0, 1.029, 0.975, 1.985);
        round7(col, 0, 1.192, -0.619, 1.041, 1.102, 1.156);
        for (let j of [-1, 1]) for (let s of [-1, 1]) {
          let x = j * 0.301, z2 = s * 0.614;
          round7(col, x, 0.876, z2, 0.35, 0.697, 0.42);
          strut7(col, x, 1, z2, x, 0.328, z2 + s * 0.033, 0.195);
          box("#432f29", x, 0.204, z2 + 0.032, 0.246, 0.289, 0.284);
          box(bone7, x, 0.414, z2, 0.204, 0.194, 0.211);
        }
        round7(chest7, 0, 1.65, -0.02, 1.095, 0.224, 0.899);
        for (let j of [-1, 1]) {
          box("#a23a3f", j * 0.482, 1.447, 0, 0.123, 0.49, 0.811);
          box(gold, j * 0.543, 1.281, 0, 0.057, 0.066, 0.731);
        }
        round7(mane, 0, 0.955, -1.176, 0.237, 1.236, 0.424);
      });
      let h = builtAt(() => {
        strut7(col, 0, -0.15, 0, 0, 0.879, 0.401, 0.568);
        round7(col, 0, 0.471, 0.188, 0.674, 1.053, 0.754);
        round7(mane, 0, 0.592, -0.04, 0.446, 1.046, 0.414);
        round7(col, 0, 1.012, 0.559, 0.718, 0.763, 0.955);
        round7(col, 0, 0.81, 0.938, 0.542, 0.57, 0.712);
        round7("#493336", 0, 0.673, 1.172, 0.564, 0.348, 0.365);
        for (let s of [-1, 1]) {
          part("bud", col, s * 0.225, 1.433, 0.403, 0.214, 0.597, 0.314, 0, -0.147, -s * 0.19);
          round7("#292029", s * 0.28, 1.065, 0.814, 0.124, 0.151, 0.155);
          orb("#fff4db", s * 0.271, 1.088, 0.884, 0.045);
          orb("#1a1825", s * 0.144, 0.706, 1.312, 0.084);
          strut7(wood, s * 0.31, 0.706, 1.029, s * 0.33, 1.267, 0.41, 0.071);
        }
        round7(mane, 0, 1.318, 0.648, 0.581, 0.303, 0.562);
        round7(bone7, 0, 1.092, 0.992, 0.126, 0.415, 0.08);
      });
      let theta = -sign * 0.32, z = sign === 1 ? 0.475 : 1.843;
      add(body, (t) => {
        body.position.set(sign * 1.394, 0.071, z);
        body.rotation.y = theta;
        body.scale.y = 1 + 8e-3 * sin(t * 2 + sign);
      });
      add(h, (t) => {
        h.rotation.order = "YXZ";
        h.position.set(sign * 1.394 + 0.564 * sin(theta), 1.518, z + 0.564 * cos(theta));
        h.rotation.y = theta + 0.155 * sin(0.92 * t + sign);
        h.rotation.x = 0.16 + 0.16 * sin(t * 1.19 + sign) + 0.79 * max(0, cos(0.562 * t + sign)) ** 5;
      });
    }
    if (k === 69) {
      let rotor = builtAt(() => {
        for (let i = 0; i < 16; i++) {
          let a = i * pi / 8;
          box("#824d35", 0, 2.126 * cos(a), 2.126 * sin(a), 1.445, 0.657, 0.145, 0, 2, 0, a);
          for (let j of [-1, 1]) box(wood, j * 0.658, 1.956 * cos(a), 1.956 * sin(a), 0.181, 0.175, 0.821, 0, 2, 0, a);
        }
        for (let i = 0; i < 6; i++) box(wood, 0, 0, 0, 0.246, 4.15, 0.154, 0, 2, 0, i * pi / 6);
      });
      add(rotor, (t) => {
        rotor.position.set(3.864, 2.893, 0.296);
        rotor.rotation.x = -t * 0.43;
      });
    }
    if (k === 79) for (let j of [1, 2]) {
      let l = j === 1 ? 0.64 : 0.95;
      let hand = builtAt(() => box(night7, 0, l * 0.46, 0, j === 1 ? 0.117 : 0.07, l, 0.052));
      add(hand, (t) => {
        hand.position.set(0, 7.674, 4.427 + 0.023 * j);
        hand.rotation.z = -T * clock / (j === 1 ? 12 : 1);
      });
    }
    if (k === 61) {
      let planet = builtAt(() => {
        orb("#f8c341", 1.46, 0, 0, 0.286);
      });
      add(planet, (t) => {
        planet.position.set(0, 9.67, 0);
        planet.rotation.order = "YXZ";
        planet.rotation.y = 0.61;
        planet.rotation.z = t * 0.58;
      });
    }
    for (let [x, y, z] of { 64: [[-1.78, 8.61, -2.106]], 65: [[-1.741, 6.46, -1.55]], 69: [[-2.671, 9.07, -2.123]], 73: [[-1.92, 6.34, -0.39]], 75: [[2.38, 0.71, 3.78], [1.65, 0.75, 3.91]], 77: [[-3.57, 8.86, -1.54]], 58: [[-5.09, 10.64, -0.74], [5.09, 10.64, -0.74]] }[k] || []) smoke(g, x, y, z);
  }
  // Build walkable intervals once on edits. A town resident turns back before a building or a pond.
  let walkers7 = [], living7 = true;

  function paths7() {
    let previous7 = walkers7;
    walkers7 = [];
    if (!living7 || !state.some((o) => design7(o.k))) {
      for (let w of previous7) dispose(w.m);
      return;
    }
    let blocks = state.filter((o) => built(o.k) && o.k !== 80).map(parcel).filter(Boolean), paths2 = [];
    for (let r of state) {
      if (r.k !== 3 || r.p.length < 2) continue;
      let pts = trailSamples(r), start2 = 0;
      for (let i = 0; i <= pts.length; i++) {
        let q = pts[i];
        if (q && !waterAt(q.x, q.z) && !blocks.some((b) => abs(q.x - b.x) < b.bx + 0.281 && abs(q.z - b.z) < b.bz + 0.281 && b.distance(q.x, q.z) < 0.256)) continue;
        if (i - start2 >= 13) paths2.push(pts.slice(start2, i));
        start2 = i + 1;
      }
    }
    paths2.sort((a, b) => b.length - a.length);
    for (let p of paths2.slice(0, 12)) {
      let i = walkers7.length, m = previous7[i]?.m || villager7(i);
      if (!m.parent) scene.add(m);
      m.visible = false;
      walkers7.push({ p, m, i });
    }
    for (let j = walkers7.length; j < previous7.length; j++) dispose(previous7[j].m);
  }

  function walk7(t) {
    let i = 0;
    for (let r of walkers7) {
      let { m, p } = r, period = p.length - 1, q = (t * (3.97 + 0.72 * cos(r.i)) + r.i * 18) % (period * 2), u = q > period ? 2 * period - q : q, j = min(period - 1, floor(u));
      let a = p[j], b = p[j + 1], x = mix(a.x, b.x, u - j), z = mix(a.z, b.z, u - j);
      m.visible = i++ < (loadLevel() > 1 ? 5 : 12) && dist < 120 && hypot(x - focus.x, z - focus.z) < 62 && !waterAt(x, z) && !visit6;
      if (!m.visible) continue;
      let stride = t * 7.22 + r.i;
      m.position.set(x, height(x, z) + 0.072 + 0.046 * abs(sin(stride)), z);
      m.rotation.y = atan2(b.x - a.x, b.z - a.z) + (q > period ? pi : 0);
      m.userData.bend(0.498 * sin(stride));
    }
  }

  function makeObject(o, init = true) {
    if (o.k === 54 || o.k === 55) return animalGroup(o);
    reset();
    seed = 1 + abs(floor((o.x || 3) * 423 + (o.z || 1) * 932));
    cur = o;
    if (o.p) ribbon(o);
    else model(o);
    cur = null;
    let g = new A.Group(), shell = flush(o.k != 3 && o.k != 35);
    g.add(shell);
    if (buf.wallParts) shell.userData.anchors = buf.wallParts;
    else if (o.p && !Number.isFinite(o.water)) attachToLand(shell);
    g.userData = { item: o, faces, shell, tops: wallPoints };
    const generated = defaults;
    g.userData.generated = generated.map((w) => ({ ...w }));
    if (wind) {
      let pos = wind, rotor = sails();
      rotor.position.set(...pos);
      g.userData.rotor = rotor;
      g.add(rotor);
    }
    if (init && o.k === 46) smoke(g, 1.43, 8.45, -1.03);
    if (init && [0, 10, 11].includes(o.k) && !(o.style >= 2)) {
      let { w, h, r, d, l } = plan6(o);
      smoke(g, w * 0.28, l + h + r * 0.78 + 1.21, -d * 0.26);
    }
    if (init && o.fix == null && g.userData.faces.length) o.fix = generated;
    detailMesh(g, o);
    if (init && design7(o.k)) animateHouse7(g, o);
    return g;
  }
  const haloMat = new A.ShaderMaterial({
    uniforms: { night },
    transparent: true,
    depthWrite: false,
    blending: A.AdditiveBlending,
    vertexShader: `attribute float width;void main(){
 vec4 p=modelViewMatrix*vec4(position,1.);
 gl_PointSize=clamp(width*length(modelMatrix[0].xyz)*1000./max(1.,-p.z),1.,190.);
 gl_Position=projectionMatrix*p;}`,
    fragmentShader: `uniform float night;void main(){vec2 uv=gl_PointCoord-.5;float lum=pow(max(0.,1.-length(uv)*2.),2.8);
 gl_FragColor=vec4(1.,.57,.12,lum*night*.57);}`
  });

  function halos(g, o, skip) {
    const data = g.userData;
    dispose(data.halo);
    data.halo = null;
    let pts = [], widths = [];
    if (o.k === 44) for (let x of [-1.49, 1.49]) for (let z of [-5.18, 5.18]) {
      pts.push(x, 4.22, z);
      widths.push(4.41);
    }
    if (o.k == 25) {
      pts.push(0, 2.72, 0, 0, 0.29, 0);
      widths.push(4.2, 5.3);
    }
    o.fix?.forEach((w, i) => {
      if (w.door || w.kind == 37 || i === skip || !data.faces[w.f] || data.faces[w.f].h <= 0) return;
      w = fixedOn(w, data.faces[w.f]);
      let p = pose(data.faces[w.f], w.u, w.y), l = w.kind == 36 ? 0.85 : 0.49;
      pts.push(p.x + l * sin(p.a), w.y, p.z + l * cos(p.a));
      widths.push(w.kind == 36 ? 5.4 : 3.94);
    });
    if (!pts.length) return;
    let buf2 = new A.BufferGeometry();
    buf2.setAttribute("position", new A.Float32BufferAttribute(pts, 3));
    buf2.setAttribute("width", new A.Float32BufferAttribute(widths, 1));
    data.halo = new A.Points(buf2, haloMat);
    data.halo.raycast = () => {
    };
    data.halo.visible = night.value > 0.01;
    g.add(data.halo);
  }

  function fixedOn(w, f) {
    return f?.path && Number.isFinite(w.above) ? { ...w, y: f.low + w.above } : w;
  }
  // Keep the high detail model intact for close inspection. Distant windows
  // render as one batched set of panels with the same editing and picking IDs.

  function lightFacades(o, g) {
    let data = g.userData;
    reset();
    for (let i = 0; i < o.fix.length; i++) {
      let plate = function(kind, color, width, hi, depth, sty = -1, offset = 0) {
        part(kind, color, p.x + depth * u, w.y + offset, p.z + depth * v2, width, hi, 0.05, p.a, 0, 0, sty);
      };
      let w = o.fix[i], f = data.faces[w.f];
      if (!f || f.h <= 0) continue;
      tag = i;
      let p = pose(f, w.u, w.y);
      let u = sin(p.a), v2 = cos(p.a);
      if (w.kind === 37) {
        plate("box", stone, 0.76, 1.73, 0.09, 0, 0.49);
        continue;
      }
      if (w.kind === 36) {
        plate("lit", gold, 0.43, 0.6, 0.48);
        continue;
      }
      if (w.door) {
        plate("oak", sand, 1.48, 2.37, 0.118);
        plate("oak", "#814633", 1.16, 2.1, 0.162);
        continue;
      }
      let arch = w.design === "arch" || w.design === "rose" || !w.design && !f.r && f.h >= 5.5 && w.y > 3;
      plate(arch ? "arch" : "glass", "#543324", 0.965, 1.29, 0.13);
      plate(arch ? "vault" : "glass", "#8aabcc", 0.728, 1.03, 0.17, w.design === "rose" ? 4.4 : 4.23);
      plate("glass", "#52352a", 0.062, 1.08, 0.182);
      plate("glass", "#52352a", 0.762, 0.061, 0.183, -1, 0.074);
      plate("glass", trim, 1.053, 0.11, 0.192, -1, -0.623);
    }
    if (!buf.idx.length) return;
    let m = flush(false);
    m.visible = false;
    data.farMesh = m;
    g.add(m);
  }

  function detailMesh(g, o, skip = -1) {
    if (g.userData.farMesh) {
      dispose(g.userData.farMesh);
      g.userData.farMesh = null;
    }
    if (o.k === 2) o.fix?.forEach((w) => {
      let f = g.userData.faces[w.f];
      if (f && w.above === void 0) w.above = w.y - f.low;
    });
    halos(g, o, skip);
    let d = g.userData;
    dispose(d.details);
    d.details = null;
    if (d.vents) dispose(d.vents);
    if (o.fix?.some((w) => w.kind === 37)) {
      d.vents = new A.Group();
      g.add(d.vents);
      o.fix.forEach((w, i) => {
        let f = d.faces[w.f];
        if (i !== skip && w.kind === 37 && f) {
          let p = pose(f, w.u, w.y);
          smoke(d.vents, p.x, w.y + 1.73, p.z);
        }
      });
    }
    if (!o.fix?.length) return;
    reset();
    o.fix.forEach((w, i) => {
      if (i !== skip && d.faces[w.f]?.h > 0) {
        tag = i;
        fixture(d.faces[w.f], fixedOn(w, d.faces[w.f]));
      }
    });
    if (buf.idx.length) {
      d.details = flush();
      if (o.p) attachToLand(d.details);
      g.add(d.details);
    }
  }

  function locate(g, o) {
    if (!o.p) {
      g.position.set(o.x, o.k === 55 ? waterSample(o.x, o.z, "top") - 0.196 * o.s : height(o.x, o.z), o.z);
      g.rotation.y = o.a || 0;
      g.scale.set(o.s * (o.sx || 1), o.s * (o.sy || 1), o.s);
      if (o.k !== 44 && shelter.includes(o.k)) {
        let m = g.userData.shell.geometry;
        if (!m.boundingBox) m.computeBoundingBox();
        solidFoot(g, o);
      }
    }
    g.updateMatrixWorld(true);
  }

  function refresh(o, anim = false) {
    dispose(active.get(o));
    active.delete(o);
    if (o.k === 53 || isBrush(o.k) || isWaterTool(o.k) || o.p?.length < 2) return;
    if (o.k === 3) {
      let g2 = new A.Group();
      g2.userData = { item: o, faces: [] };
      g2.visible = false;
      active.set(o, g2);
      return;
    }
    let g = makeObject(o);
    locate(g, o);
    if (anim && (o.k === 2 || shelter.includes(o.k))) buildNow6(o, g);
    else if (anim && !o.p) g.userData.born = performance.now();
    active.set(o, g);
    scene.add(g);
    shadow = true;
  }

  function rebuild() {
    active.forEach(dispose);
    active.clear();
    terrain();
    rebuildWater();
    state.forEach((o) => refresh(o));
    setSelected(null);
    count();
  }

  function thing(k, x, z, s = 1, h = ink, a = angle) {
    return { k, x, z, s, h, a };
  }
  const labels = ["Pondok", "Menara", "Tembok", "Jalan", "Pohon", "Batu", "Naikkan tanah", "Turunkan tanah", "Hapus", "Geser", "Ruko", "Wisma", "Kincir", "Pasar", "Lumbung", "Istana", "Gerbang", "Benteng", "Bastion", "Katedral", "Jam", "Kastel", "Cemara", "Air mancur", "Bunga", "Lentera", "Panji", "Paviliun", "Vila", "Pintu", "Jendela", "Pindah", "Atur", "Warna"];
  const radius = [3, 2, 0.6, 1, 1.9, 0.9, 3.7, 3.7, 0.5, 0.5, 3.2, 4, 2.4, 2.3, 3.5, 7, 4.5, 3.3, 2.3, 5, 2.4, 4.1, 1.7, 2.2, 1.4, 0.45, 0.6, 2.6, 3.5];
  const groups = [["Desa", 0, 10, 11, 28, 12, 13, 14], ["Kerajaan", 15, 21, 16, 1, 17, 18, 19, 20], ["Taman", 4, 22, 5, 24, 23, 25, 26, 27], ["Lahan", 2, 3, 6, 7], ["Detail", 31, 29, 30, 33, 8], ["Edit", 32, 9, 33, 8]];
  const shelter = [44, 45, 46, 47, 0, 1, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 27, 28];
  // Convex components in local X,Z. Half spans, circular profile, and offsets.
  // Keep asymmetric porches, stairs and the bridge approaches clear.
  const outlines = {
    0: [[2.91, 2.32]],
    1: [[2.16, 2.16, 1]],
    4: [[0.9, 0.9, 1]],
    5: [[0.87, 0.87, 1]],
    10: [[2.62, 2.45], [2.42, 1, 0, 0, 2.84]],
    11: [[3.94, 2.86], [3.26, 0.84, 0, 0, 3.02]],
    12: [[2.47, 2.47, 1], [3.33, 0.33, 0, 0, 2.62]],
    13: [[2.4, 1.22]],
    14: [[3.42, 2.4], [3.1, 1, 0, 0, 2.86]],
    15: [[6, 3.38], [2.12, 0.79, 0, 0, 3.89]],
    16: [[2.88, 1.57]],
    17: [[3.08, 3.08]],
    18: [[2.53, 2.53, 1]],
    19: [[3.4, 4.75]],
    20: [[2.67, 2.67]],
    21: [[2.99, 2.99]],
    22: [[0.76, 0.76, 1]],
    23: [[2.24, 2.24, 1]],
    25: [[0.22, 0.22, 1]],
    26: [[0.22, 0.22, 1]],
    27: [[2.76, 2.76, 1]],
    28: [[3.23, 3.23], [3.04, 1.02, 0, 0, 3.58]],
    44: [[1.8, 9.23]],
    45: [[3.38, 3.38, 1], [1.55, 1.77, 0, 0.28, 4.12], [1.41, 1.06, 0, 1.98, 5.18]],
    46: [[2.87, 2.45]],
    47: [[2.44, 2.44, 1]]
  };
  for (let side of [-1, 1]) {
    outlines[15].push([1.96, 1.96, 1, 5.23 * side, 2], [1.63, 1.63, 1, 4.57 * side, -2.35]);
    outlines[16].push([1.94, 1.94, 1, 2.88 * side, 0]);
    outlines[19].push([1.56, 1.56, 1, 2.93 * side, 3.88]);
    outlines[21].push([1.47, 1.47, 1, 2.63 * side, 2.53], [1.32, 1.32, 1, 2.63 * side, -2.53]);
  }
  // Kind, plan half-extents, palette and family also drive picking, hydrology and the illustrated catalogue.
  const plans7 = [
    ["Kastel Fajar", 9.4, 6.9, 2, 0, "Tujuh menara, gapura dan panji kerajaan"],
    ["Istana Bangau", 6.95, 6.85, 1, 0, "Empat susun atap dan balkon merah"],
    ["Mansion Anggrek", 7.56, 5.06, 6, 1, "Sayap kembar dan serambi berpilar"],
    ["Vila Telaga", 6.49, 6.19, 8, 1, "Teras, pergola dan kolam pribadi"],
    ["Gereja Lili", 4.85, 6.82, 14, 0, "Kaca mawar, salib dan lonceng"],
    ["Observatorium", 4.36, 4.52, 2, 0, "Kubah tembaga dan cincin bintang"],
    ["Pasar Raya", 6.65, 4.7, 0, 2, "Tiga lapak, pedagang dan pembeli"],
    ["Kedai Ramen", 3.71, 3.88, 7, 2, "Noren, lentera dan mangkuk raksasa"],
    ["Toko Roti", 3.61, 3.75, 0, 2, "Roti hangat dan papan pretzel"],
    ["Pandai Besi", 4.21, 3.95, 14, 2, "Tungku, paron dan palu bergerak"],
    ["Toko Ramuan", 3.73, 3.75, 6, 2, "Botol alkimia, kristal dan cerobong"],
    ["Toko Bunga", 4.29, 3.93, 3, 2, "Kios mawar dan pot warna-warni"],
    ["Kandang Kuda", 5.8, 5.43, 0, 3, "Dua kuda, jerami dan halaman berpagar"],
    ["Penggilingan Air", 5.73, 4.37, 8, 3, "Roda kayu bergerak dan talang air"],
    ["Rumah Kaca", 4.18, 4.33, 1, 3, "Panel kaca dan tanaman berbunga"],
    ["Kebun Labu", 4.79, 4.9, 0, 3, "Gudang merah, silo dan petak labu"],
    ["Kebun Madu", 4.39, 4.19, 4, 3, "Sarang bertingkat dan toples madu"],
    ["Pondok Jamur", 3.49, 3.49, 3, 1, "Atap berbintik dan jendela bundar"],
    ["Rumah Sakura", 4.1, 4.23, 7, 1, "Kisi kayu, teras tatami dan sakura"],
    ["Ryokan Pemandian", 6.38, 5.99, 1, 1, "Penginapan dengan pemandian air panas"],
    ["Rumah Pohon", 4.36, 4.38, 5, 1, "Pondok di atas dahan dan tangga kayu"],
    ["Balai Petualang", 5.25, 4.59, 3, 0, "Lambang perisai dan pedang silang"],
    ["Perpustakaan Sihir", 4.8, 4.45, 6, 0, "Rak buku dan menara penyihir"],
    ["Balai Kota", 5.85, 4.68, 1, 0, "Jam yang mengikuti waktu desa"],
    ["Gerbang Lentera", 4.94, 2.39, 7, 4, "Gapura merah dan lentera kertas"],
    ["Paviliun Teh", 3.6, 3.55, 5, 4, "Pendopo terbuka dan meja upacara"],
    ["Gerobak Festival", 2.85, 2.52, 3, 4, "Sate, roda gerobak dan pelayan"],
    ["Kuil Rubah", 4.58, 4.85, 14, 4, "Tali suci, dua rubah dan tangga batu"]
  ];
  const design7 = (k) => plans7[k - 56];
  const families7 = ["Kerajaan", "Hunian", "Pasar", "Pertanian", "Festival"];

  function register7() {
    plans7.forEach(([name, w, d], i) => {
      let k = 56 + i;
      labels[k] = name;
      radius[k] = max(w, d);
      shelter.push(k);
      footprints[k] = [w, d];
      outlines[k] = [[w, d]];
    });
  }
  register7();
  Object.assign(thumbs, V8_ICONS_1);
  const built = (k) => shelter.includes(k) || k === 23, woody = (k) => k === 4 || k === 22, barrier = (k) => k === 2 || k === 34 || k === 50;
  const outlinesCache = new WeakMap();

  function silhouette(o, factor = 1) {
    const { x, z, a = 0, s = 1, k, sx = 1, wx = 1, wz = 1 } = o;
    let old = outlinesCache.get(o);
    if (old && old.x === x && old.z === z && old.s === s && old.sx === sx && old.wx === wx && old.wz === wz && old.a === a && old.k === k && old.factor === factor) return old;
    const co = cos(a), si = sin(a), parts = [];
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let [w, d, circle, u = 0, v2 = 0] of outlines[k]) {
      let pt = function(i, j) {
        let X = (u + i * w * factor) * s * sx * wx, Z = (v2 + j * d * factor) * s * (k === 1 ? wx : wz);
        let px = x + X * co + Z * si, pz = z - X * si + Z * co;
        x0 = min(x0, px);
        x1 = max(x1, px);
        z0 = min(z0, pz);
        z1 = max(z1, pz);
        p.push([px, pz]);
      };
      let p = [], axes = [];
      if (circle) {
        for (let j = 0; j < 20; j++) pt(1.013 * cos(j * T / 20), 1.013 * sin(j * T / 20));
      } else {
        pt(-1, -1);
        pt(1, -1);
        pt(1, 1);
        pt(-1, 1);
      }
      for (let i = 0; i < p.length / 2; i++) {
        let u2 = p[i], v3 = p[i + 1], nx = v3[1] - u2[1], nz = u2[0] - v3[0], lo = Infinity, hi = -Infinity;
        for (let q of p) {
          let t = q[0] * nx + q[1] * nz;
          lo = min(lo, t);
          hi = max(hi, t);
        }
        axes.push([nx, nz, lo, hi]);
      }
      parts.push({ p, axes });
    }
    let result = { k, x, z, a, s, sx, wx, wz, factor, x0, x1, z0, z1, parts };
    outlinesCache.set(o, result);
    return result;
  }

  function separated(a, b) {
    for (let [u, v2, lo, hi] of a.axes) {
      let below = true, above = true;
      for (let q of b.p) {
        let r = q[0] * u + q[1] * v2;
        if (r > lo + 1e-6) below = false;
        if (r < hi - 1e-6) above = false;
        if (!below && !above) break;
      }
      if (below || above) return true;
    }
    return false;
  }

  function clash(a, b) {
    if (a.x1 <= b.x0 || a.x0 >= b.x1 || a.z1 <= b.z0 || a.z0 >= b.z1) return false;
    for (let p of a.parts) for (let q of b.parts) if (!separated(p, q) && !separated(q, p)) return true;
    return false;
  }
  const trailBounds = new WeakMap();

  function through(wall2, shape) {
    // Sample the actual rendered curve. Its half width is expanded by
    // the inter-sample error, so a fast pointer stroke cannot jump a house.
    let r = wall2.k === 50 ? 1.29 : wall2.k === 2 ? 0.48 * (wall2.thick || 1) : 0.24;
    let pts = wall2.p.length === 1 ? [{ x: wall2.p[0][0], z: wall2.p[0][1] }] : trailSamples(wall2);
    let ext = trailBounds.get(pts);
    if (!ext) {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let { x, z } of pts) {
        x0 = min(x0, x);
        x1 = max(x1, x);
        z0 = min(z0, z);
        z1 = max(z1, z);
      }
      ext = { x0, x1, z0, z1 };
      trailBounds.set(pts, ext);
    }
    if (ext.x1 < shape.x0 - r || ext.x0 > shape.x1 + r || ext.z1 < shape.z0 - r || ext.z0 > shape.z1 + r) return false;
    for (let { x, z } of pts) {
      if (x < shape.x0 - r || x > shape.x1 + r || z < shape.z0 - r || z > shape.z1 + r) continue;
      for (let part2 of shape.parts) {
        if (part2.axes.every(([u, v2, lo, hi]) => {
          let t = x * u + z * v2, p = r * hypot(u, v2);
          return t > lo - p && t < hi + p;
        })) return true;
      }
    }
    return false;
  }

  function interferes(o, n) {
    if (barrier(o.k) && barrier(n.k)) {
      if (o.p.length < 2 || n.p.length < 2) return false;
      let same = (a2, b2) => abs(a2[0] - b2[0]) < 0.19 && abs(a2[1] - b2[1]) < 0.19;
      if (!(same(o.p[0], n.p[0]) && same(o.p.at(-1), n.p.at(-1)) || same(o.p[0], n.p.at(-1)) && same(o.p.at(-1), n.p[0]))) return false;
      let a = trailSamples(o), b = trailSamples(n);
      if (abs(a.length - b.length) > 2) return false;
      let diff = (i, j) => hypot(a[i].x - b[j].x, a[i].z - b[j].z);
      return [0.2, 0.4, 0.6, 0.8].every((t) => min(diff(round(t * (a.length - 1)), round(t * (b.length - 1))), diff(round(t * (a.length - 1)), round((1 - t) * (b.length - 1)))) < 0.36);
    }
    if (barrier(o.k)) return (built(n.k) || woody(n.k)) && through(o, silhouette(n));
    if (barrier(n.k)) return (built(o.k) || woody(o.k)) && through(n, silhouette(o));
    if (!outlines[o.k] || !outlines[n.k]) return false;
    if (!built(o.k) && !built(n.k) && !(woody(o.k) && woody(n.k))) return false;
    return clash(silhouette(o), silhouette(n));
  }

  function blocked(o, skip = null) {
    if (o.k === 55 && !swimOK(o.x, o.z, o.s)) return "Letakkan koi di bagian kolam yang lebih dalam.";
    if (o.k === 54 && !walkOK(o.x, o.z, skip || o)) return "Pilih tanah terbuka untuk kambing.";
    if (overWater(o)) return "Butuh lahan kering. Pakai Keringkan atau pilih Jembatan.";
    if ([24, 39, 48, 38, 40, 54, 55].includes(o.k)) {
      for (let n of state) if (n !== skip && built(n.k)) {
        let d = parcel(n);
        if (d ? d.distance(o.x, o.z) < -0.06 : clash(silhouette(n), silhouette({ ...o, k: 25 }))) return "Tempat ini sudah terisi bangunan.";
      }
    }
    if (!outlines[o.k] && !barrier(o.k)) return "";
    if ((built(o.k) || woody(o.k)) && overCanopy(o)) return "Ada pohon hutan di sini. Hapus dulu atau geser bangunan.";
    for (let n of state) {
      if (n === skip || n === o) continue;
      if (skip && barrier(n.k) && [18, 1, 47].includes(o.k) && o.x === skip.x && o.z === skip.z && o.s <= skip.s && (o.wx || 1) <= (skip.wx || 1) && (o.sx || 1) <= 1 && (skip.sx || 1) === 1 && interferes(skip, n)) continue;
      if (interferes(o, n)) return woody(n.k) ? "Ada pohon di sini. Hapus atau pilih lahan lain." : "Terhalang " + (labels[n.k] || "bangunan").toLowerCase() + ". Cari tempat kosong.";
    }
    return "";
  }

  function denied(candidate, original, gesture) {
    let problem = blocked(candidate, original);
    if (problem) {
      if (!gesture || gesture.warned !== problem) notify(problem);
      if (gesture) gesture.warned = problem;
      return true;
    }
    if (gesture) gesture.warned = null;
    return false;
  }

  function glade() {
    let cells = [], river = [], rim = [];
    function fade(r) {
      let a = clamp(r, 0, 1);
      return a * a * (3 - 2 * a);
    }
    function rift(t) {
      return 0.068 * sin(4 * t) + 0.052 * cos(3 * t + 0.5) - 0.046 * cos(7 * t);
    }
    for (let z = -27; z <= 23; z++) for (let x = -29; x <= 29; x++) {
      let u = x / 15, v2 = (z + 2) / 12.2, t = atan2(u, v2);
      let r = hypot(u, v2) - rift(t), y = 2.47 * fade((1.088 - r) * 6.8);
      let b = (z + 7) / 5.54;
      y += 1.48 * fade((1.02 - hypot((x + 2) / 9.8, b)) * 3.16);
      let i = (z + half) * N + x + half;
      if (y > 0) cells.push(i, round(y * 1e3));
      else if (r < 1.59) cells.push(i, round(initial[i] * 225));
    }
    state.push({ ...thing(6, 0, 0), cells, preset: true });
    for (let j = 0; j <= 52; j++) {
      let a = j * T / 52, t = rift(a);
      river.push([(15 * (1 + t) + 4.93) * sin(a), (12.2 * (1 + t) + 4.97) * cos(a) - 2]);
      rim.push([(15 * (1 + t) + 8.64) * sin(a), (12.2 * (1 + t) + 8.74) * cos(a) - 2]);
    }
    function put(k, x, z, s = 1, h = 1, a = 0, paint, timber) {
      let o = { ...thing(k, x, z, s, h, a), paint, timber };
      state.push(o);
      return o;
    }
    function path(k, ...p) {
      state.push({ k, p });
    }
    state.push({ k: 35, p: river, water: 0.144 });
    const ivory = "#fff1cf", pale = "#fae0b7", indigo = "#697a9d";
    put(44, 0, 15.1, 1, 1, 0, "#dca77b");
    path(3, [0, 23.63], [0.36, 26.3], [4, 29], [9, 30.2], [15, 36]);
    path(3, [0, 10.3], [-0.06, 7.8], [-1.42, 5.9], [-0.81, 3.4], [1.42, 1.12], [1, -2.52], [-1, -4]);
    path(3, [-0.87, 5.19], [-3, 5.16], [-5.4, 4.64], [-7.86, 3.8], [-8.77, 0.71]);
    path(3, [-0.4, 7.35], [2.5, 6.2], [5.17, 6.52], [7.71, 4.24], [8.75, 2.31], [7.8, -0.72], [5.13, -1.83], [1, -1.69]);
    path(50, [0.21, -0.76], [0.36, -1.48], [0.51, -2.14]);
    path(51, [-1.72, 9.33], [0.01, 9.35], [1.72, 9.36]);
    path(51, [-6.41, 3.38], [-4.84, 4.29], [-1.72, 4.18]);
    path(2, [-2.36, 9.44], [-4.6, 8.63], [-7.49, 7.32], [-10, 5.38], [-11.68, 2.2]);
    path(2, [2.36, 9.35], [4.8, 9.24], [8.66, 7.4], [11.24, 5.03], [12.32, 2.11], [12.63, -2]);
    put(47, -3.38, -5.45, 1, 1, 0.05, "#a1c9af", pale);
    put(46, -3.29, 0.85, 0.83, 7, 0.14, "#efa4a2", ivory);
    put(46, 3.6, 1.31, 0.82, 1, -0.26, "#f1c695", ivory);
    put(47, 8.27, 0.66, 0.65, 7, -0.2, "#97aec5", ivory);
    put(45, -9.88, -0.76, 0.79, 1, 0.19, "#f0cda7", ivory);
    put(19, 2.14, -7.54, 0.68, 14, 0.14, "#9eb8a5", ivory);
    put(28, 10.55, -4.49, 0.67, 2, -0.72, "#e4a799", ivory);
    put(0, -10.36, -6.05, 0.73, 12, 0.44, "#f1bd91", pale);
    put(1, -7.17, -9.14, 0.83, 14, 0.05, "#aab6ac", ivory);
    put(10, 6.92, -8.9, 0.694, 7, 0.17, "#efa89f", ivory);
    put(23, 1.01, 4.45, 0.5);
    put(18, -5.38, 8.18, 0.53, 3, 0.08, "#dfa07f");
    put(18, 6.64, 8.24, 0.545, 1, 0.26, "#dfae88");
    put(38, -2.01, 6.87, 0.77);
    put(40, -5.44, 13.63, 0.86);
    put(40, 6.14, 14.56, 0.76);
    for (let z of [8.69, 24.1]) for (let j of [-1, 1]) put(25, j * 2.12, z, 0.95);
    for (let [x, z, s, h] of [[-6, 1.03, 0.9, 4], [-11, 1.79, 0.9, 3], [-5.88, -3.32, 0.98, 2], [-0.25, -5.56, 0.65, 4], [10.32, 2.18, 0.99, 0], [11.11, -7.39, 1.07, 4], [-12.87, -6.3, 1.23, 4], [2.88, -12.16, 1.18, 4], [-2.62, -12.03, 1.25, 0], [7.4, 6.18, 0.72, 3]]) put(4, x, z, s, h);
    for (let i = 0; i < 52; i += 2) {
      let [x, z] = rim[i];
      if (z > 10 && abs(x) < 9) continue;
      put(4, x, z, 1.12 + 0.36 * sin(5.43 * i), [4, 1, 0, 5, 3, 2, 4][i / 2 % 7]);
      if (i % 4 === 2 && z < 10) put(22, x * 1.19, z * 1.21, 1.4, 0);
    }
    for (let i = 0; i < 52; i++) {
      let a = (i + 1) * T / 53, u = rift(a), x = sin(a) * 15 * (1.029 + u), z = cos(a) * 12.2 * (1.029 + u) - 2;
      if (z > 7 && abs(x) < 2.2) continue;
      let rock = put(5, x, z, 1.54 + 0.28 * sin(i * 3.3), 1, a);
      rock.crag = true;
      rock.sy = 1.11 + 0.23 * cos(i * 1.71);
      put(48, x * 0.857, z * 0.84, 0.949 + 0.29 * sin(i * 3.6), i % 4);
    }
    for (let [x, z] of [[-3.66, 3.16], [-6.435, 3.26], [3.41, 4.28], [6.43, 4.61], [-2.56, 8.93], [3.29, 8.12], [-2.4, 23.86], [3.04, 23.93], [0.55, -0.32], [8.57, 1.06], [-8.62, 5.13]]) {
      put(48, x, z, 0.76, 2);
      put(24, x + 0.64, z + 0.47, 0.67, 1);
    }
  }

  function start(mode = "empty") {
    plotMark = mode === "empty";
    $("showPlot").checked = plotMark;
    seedMap(mode);
    // Tree clusters and street furniture are relocated only on a fresh map.
    let placed = state.filter((o) => built(o.k) || barrier(o.k));
    for (let o of state) {
      if (o.crag) {
        let dx = o.x * 8e-3, dz = (o.z + 2) * 8e-3;
        for (let j = 0; j < 15 && placed.some((n) => interferes(o, n)); j++) {
          o.x += dx;
          o.z += dz;
        }
        continue;
      }
      if (!woody(o.k) && o.k !== 25) continue;
      if (placed.some((n) => interferes(o, n))) {
        for (let i = 1; i <= (mode === "lantern7" ? 440 : 108); i++) {
          let d = 0.49 * sqrt(i), a = i * 2.4, t = { ...o, x: o.x + d * cos(a), z: o.z + d * sin(a) };
          if (!placed.some((n) => interferes(t, n))) {
            o.x = t.x;
            o.z = t.z;
            break;
          }
        }
      }
      if (woody(o.k)) placed.push(o);
    }
  }
  // Serambi Awan. Paired banks and a raised hill, with a long diagonal view down to the water.

  function cloud6() {
    let cells = [], put = (k, x, z, s = 1, h = 1, a = 0, props = {}) => state.push({ ...thing(k, x, z, s, h, a), ...props });
    let road = (width, ...p) => state.push({ k: 3, width, p });
    let fade = (t) => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));
    for (let z = -36; z <= 33; z++) for (let x = -42; x <= 42; x++) {
      let i = (half + z) * N + x + half, u = x + 0.63 * sin(z * 0.29), v2 = z + 0.72 * sin(x * 0.42);
      let level = 2.48 * fade((10 - v2) / 2.6) * fade((22 - abs(u)) / 3.7) * fade((v2 + 22) / 3);
      level += 2.47 * fade((-v2 - 2) / 4) * fade((17 - abs(u + 1)) / 5) * fade((v2 + 21) / 5);
      level += 2.45 * fade((v2 - 13) / 3.61) * fade((11 - abs(u)) / 5.3) * fade((32 - v2) / 10);
      cells.push(i, round(level * 1e3));
    }
    state.push({ ...thing(6, 0, 0, 1, 0, 0), cells, preset: true, cloud6: true });
    state.push({ k: 35, p: [[-30, -9], [-23, 1], [-17, 11.5], [-11, 13.2], [-4, 12.36], [0, 12.5], [6, 12.42], [15, 11.91], [21, 8.1], [24, -3], [32, -9]], shape: "moat", rad: 3.19, water: 0.27 });
    let ivory = "#ffeed2", shell = "#efab91", chalk = "#ffe5bd", teal = "#96b9ab", pink = "#df9c9a", plum = "#bab0bf";
    function house(k, x, z, s, h, a, paint, options = {}) {
      put(k, x, z, s, h, a, { paint, timber: ivory, ...options });
    }
    put(44, 0, 12.49, 1.04, 1, 0, { paint: "#dc9477" });
    house(0, -1.61, -10.52, 0.936, 14, 0.035, "#e5b18e", { wx: 1.1, wz: 1.23, high: 8.38, rise: 4.14, stepped: true, stonework: true });
    house(1, -7.04, -10.8, 0.95, 1, 0.24, teal, { style: 1, high: 10.23, rise: 5.48, wx: 1.08 });
    house(1, 3.89, -10.31, 0.98, 1, 0.05, pink, { high: 7.83, rise: 4.41 });
    house(0, 9.14, -9.32, 0.91, 8, -0.32, "#f1bc97", { style: 1, high: 6.3, rise: 3.38 });
    house(10, -11.96, -8.82, 0.82, 0, 0.18, pink, { high: 5.93 });
    house(0, -5.99, -1.52, 0.852, 1, 0.28, "#f0b594", { high: 5.43, lift: 2.45, rise: 2.97, wx: 1.04 });
    house(1, -11.39, -1.03, 0.89, 14, 0.32, plum, { high: 5.7, wx: 1.08, rise: 3.79 });
    house(46, 4.14, -1.46, 0.97, 3, -0.22, pink);
    house(0, 10.34, -1.77, 0.81, 1, -0.36, teal, { high: 5.12, style: 1, rise: 3.6 });
    house(1, 11.36, 4.63, 1, 1, -0.36, "#efae91", { style: 3, high: 3.51, lift: 2.32, wx: 1.46, rise: 2.76 });
    house(1, -11.48, 5.07, 0.88, 1, 0.21, teal, { high: 4.99, style: 1, wx: 1.3, rise: 3.06 });
    put(23, -1.44, 1.11, 0.63, 1);
    state.push({ k: 2, p: [[-16.2, 3.1], [-16.2, -3.1], [-14.76, -6.85]], wh: 3.2, cap: 3, paint: pink });
    state.push({ k: 2, p: [[14.33, 1.25], [15.58, -1.3], [15, -5.61], [13.1, -8.17]], wh: 3.7, cap: 3, paint: pink });
    state.push({ k: 2, p: [[-8.06, 6.55], [-5.78, 6.97], [-4.5, 6.75], [-3.37, 5.62]], wh: 0.68, cap: 1, garden6: true, paint: shell });
    state.push({ k: 2, p: [[3.17, 5.05], [4.43, 6.43], [5.61, 6.78], [8, 6.13]], wh: 0.75, cap: 1, garden6: true, paint: shell });
    state.push({ k: 2, p: [[-7.73, -5.28], [-5.89, -5.43], [-3.78, -5.54]], wh: 0.89, cap: 0, paint: chalk });
    state.push({ k: 2, p: [[1.9, -5.75], [5.02, -5.66], [7.72, -5.21]], wh: 0.91, cap: 0, paint: chalk });
    road(2.62, [0, 7.35], [-0.23, 5.34], [-1.44, 1.11], [-1.45, 0.05], [-1.23, -2.5]);
    road(1.98, [-1.44, 1.11], [-4.23, 2.9], [-7.05, 3.7], [-9.05, 3.28], [-11.1, 1.2]);
    road(2.11, [-1.44, 1.11], [1.4, 2.84], [4.89, 2.12], [6.88, 2.77], [9.87, 4.56]);
    road(2.26, [0, 17.74], [0.91, 20.16], [4, 22.5], [6.2, 26], [5.4, 32]);
    road(2.5, [-1.48, -5], [-1.48, -8]);
    road(1.59, [-11.59, -6.1], [-6.46, -6.89], [-1.48, -6.48], [4.18, -6.86], [8.76, -6.2]);
    state.push({ k: 50, p: [[-1.25, -1.8], [-1.39, -3.9], [-1.46, -6.2]] });
    state.push({ k: 51, p: [[-2.3, 6.8], [0, 6.46], [2.28, 6.9]] });
    for (let side of [-1, 1]) for (let z of [7.64, 17.7]) put(25, side * 2.05, z, 0.85, 1);
    for (let [x, z, h] of [[-8.92, 5.62, 4], [-14, 2, 1], [-15.1, -6.86, 3], [-8.8, -5.87, 4], [8.4, 5.73, 3], [14, 0.1, 4], [12.5, -6.54, 1], [6.33, -13.8, 4], [0.39, -14.62, 3], [-9.75, -14.7, 3], [-5.55, 19, 3], [7.73, 18.8, 4], [-15.4, 17.4, 2], [18.33, 16.62, 4]]) put(4, x, z, 1.06, h);
    for (let i = 0; i < 46; i++) {
      let t = T * i / 46, x = 26.4 * sin(t), z = 23.6 * cos(t) - 2.71;
      if (z > 0 && abs(x) < 18) continue;
      put(4, x, z, 1.21 + 0.42 * cos(i * 6.72), [1, 4, 3, 2, 0][i % 5]);
    }
    for (let j = 0; j < 34; j++) {
      let x = (j % 2 ? 1 : -1) * (3.1 + (j >> 1) * 0.919), z = 8.58 + sin(x * 0.65) * 0.31;
      put(5, x, z, 1.23 + 0.49 * sin(j * 3.7), 1, j, { crag: true, sy: 1.45 });
      put(48, x * 0.952, z - 1.03, 0.98, j % 4);
    }
    for (let [x, z] of [[-5, 4.41], [-6.5, 5.3], [4.47, 4.63], [7.79, 3.82], [4.8, 0.69], [7.6, -2.51], [-10.1, 1.69], [-4.76, 0.99], [1.59, 0.98], [-3.98, -6.6], [3.71, -6.39], [12.2, 1.84], [-8.79, 1.06], [3.7, 17.4], [-4.63, 17.21], [2.91, 19.24]]) {
      put(48, x, z, 0.86, 2);
      put(24, x + 0.47, z + 0.28, 0.756, 1, x);
    }
    put(54, -2.97, 4.62, 0.91, 1, 1.87);
    put(40, 5.21, 12.51, 0.92, 1, -1.1);
  }

  function city7() {
    let cells = [];
    let smooth = (t) => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));
    for (let x = -57; x <= 57; x++) for (let z = -49; z <= 42; z++) {
      let i = (z + half) * N + x + half, alt = smooth((-z - 12) / 5) * 3.4 + smooth((-z - 22) / 5) * 1.78;
      cells.push(i, round(alt * 1e3));
    }
    state.push({ ...thing(6, 0, 0, 1, 0, 0), cells, preset: true, city7: true });
    function put(k, x, z, a = 0, s = 1, h = design7(k)?.[3] ?? 1, paint) {
      let o = thing(k, x, z, s, h, a);
      if (paint) o.paint = paint;
      state.push(o);
      return o;
    }
    let road = (w, ...p) => state.push({ k: 3, p, width: w });
    // Back ridge, with the royal precinct to the west and temple gardens to the east.
    put(56, -3, -28.7, 0.028, 1.08);
    put(57, 19, -25, -0.184, 0.92);
    put(58, -24.1, -24, 0.126);
    put(61, -38.72, -23.84, 0.41);
    put(83, 33, -23, -0.3, 0.94);
    put(60, -15.06, -9.18, 0.236, 0.867);
    put(79, -2.91, -8.161, 0, 0.87);
    put(77, 9.68, -8.82, -0.216, 0.85);
    put(78, -26, -9.8, 0.325, 0.938);
    put(75, 22.338, -8.73, -0.272, 0.866);
    put(74, 33.75, -8.1, -0.42);
    put(59, -38.659, -8.883, 0.21, 0.93);
    // A festival street crosses the stepped avenue.
    put(62, 0, 4.12, 0, 0.986);
    put(64, -11.64, 3.73, 0.319, 0.93);
    put(67, -20.53, 3.64, 0.38, 0.876);
    put(66, 11.26, 3.59, -0.185, 0.881);
    put(63, 19.61, 3.64, -0.27, 0.932);
    put(65, 28.97, 3.69, -0.549, 0.912);
    put(68, -32.537, 4.665, 0.171, 0.941);
    put(70, -43.917, 6.172, 0.27, 0.913);
    put(82, -5.884, 13.27, 0.377, 0.848);
    put(80, 0, 18.72, 0, 1.054);
    put(81, 12.847, 14.803, -0.368, 0.9);
    put(69, 25.353, 16.648, -0.22, 1);
    put(73, -14.118, 16.127, 0.893, 0.835);
    put(76, 39.55, 13.97, -0.625, 1.074);
    put(71, -28.069, 18.464, 0.353);
    put(72, -39.786, 18.375, 0.417);
    put(23, 4.46, 14.197, 0, 0.851);
    road(3.6, [-51, 12.2], [-30, 11.02], [-14.74, 9.76], [-1.14, 10.659], [14.47, 9.832], [31.01, 11.311], [42.28, 8.617]);
    road(3.274, [0.19, 33], [0, 18.78], [0.016, 13.321], [0.126, 6.421]);
    road(2.29, [-8.609, 10], [-8.282, 3.351], [-8.72, -3.733], [-8.86, -11.55], [-8.42, -18.812]);
    road(2.153, [8.368, 10.22], [7.78, 4.63], [7.98, -2.678], [5.126, -6.103], [5.351, -11.8]);
    road(2.138, [-34.327, -2.664], [-21.961, -1.168], [-4.31, -2.68], [2, -2.71], [15.18, -1.831], [32.26, -0.24]);
    road(2.736, [-32.092, -17.267], [-16.618, -16.02], [-4.002, -16.008], [17.232, -16.196], [38.07, -14.84]);
    for (let x of [-9.15, 3.1]) state.push({ k: 50, p: [[x, -13.78], [x, -15.18], [x, -16.98]] });
    for (let z of [9.358, 15.64, 22.118]) for (let i of [-1, 1]) put(25, i * 2.123, z, 0, 0.822);
    for (let x of [-23, -16, -11, -5, 6, 13, 19, 30]) {
      put(25, x, 8.615, 0, 0.912);
      put(48, x + 0.497, 8.42, 0.471, 0.667, 2);
    }
    for (let x of [-8.72, 8.65]) state.push({ k: 51, p: [[x - 2.44, 11.81], [x, 12.24], [x + 2.24, 11.83]] });
    for (let j = 0; j < 2; j++) state.push({ k: 2, p: j ? [[11.1, -17.03], [13.94, -17.931], [19.61, -17.64]] : [[-31.19, -17.28], [-25.82, -17.975], [-20.107, -17.82]], wh: 0.814, cap: 1, garden6: true });
    for (let j = 0; j < 48; j++) {
      let a = j * T / 48;
      put(4, 52.36 * sin(a), 37.4 * cos(a) - 6.35, 0, 1.11 + 0.324 * cos(j * 2.09), [1, 4, 2, 3, 0][j % 5]);
    }
    for (let [x, z] of [[-7.5, 7.1], [7.27, 7.6], [15.54, 1.43], [-17.044, 1.994], [-24.387, 8.319], [-7.49, -6.21], [3.78, -8.37], [15.8, -7.96], [6.85, -21.508], [-15.747, -20.79], [28.713, -9.94], [9.326, 18.901], [-9.498, 17.396], [21.457, 14.125], [-1.804, 24.46], [6.02, 22.588], [-31.612, -10.331]]) {
      put(4, x, z, 0, 0.827 + 0.261 * abs(sin(x)), x > 0 ? 4 : 3);
      put(48, x + 0.864, z - 0.218, 0.61, 0.83, 2);
      put(24, x - 0.661, z + 0.92, 0.71, 0.72, 0);
    }
    for (let x of [-48, -33, -14, 6, 15, 29, 39]) put(22, x, -32.26, 0, 1.528);
    put(54, -23.321, 12.161, 0.59, 0.914);
  }

  function lakeVillage8() {
    let cells = [], fall = (t) => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));
    const put = (k, x, z, s = 1, h = design7(k)?.[3] ?? 1, a = 0, options = {}) => state.push({ ...thing(k, x, z, s, h, a), ...options });
    for (let z = -56; z <= 58; z++) for (let x = -57; x <= 57; x++) {
      let i = (z + half) * N + x + half;
      let t = fall((-z - 5 + 0.44 * sin(x * 0.39)) / 5) * 2.63 + fall((-z - 16) / 8) * (1.98 + 1.2 * sin(x * 0.118));
      let border = fall((abs(x) - 27) / 15) + fall((-z - 25) / 13);
      let y = t + 0.07 + border * (1.42 + 1.37 * noise8(x * 0.078, z * 0.078) + 0.61 * noise8(x * 0.18, z * 0.18));
      y = mix(initial[i], y, fall((56 - max(abs(x), abs(z))) / 9));
      cells.push(i, round(y * 1e3));
    }
    put(6, 0, 0, 1, 0, 0, { cells, preset: true, lake8: true });
    state.push({ k: 35, p: [[-24, 15], [-18, 9], [-11, 9.6], [-6, 7.83], [3, 8.58], [10, 7.38], [16.37, 10.12], [24.46, 10], [27, 19], [21.23, 26], [17, 39], [10, 43], [1, 45], [-12, 44], [-19, 36], [-19, 25]], shape: "pond", loop: true, rad: 1.91, water: 0.31 });
    put(56, -4, -16.93, 0.856, 2, 0.115, { paint: "#e0c4a2" });
    put(61, -19, -13.2, 0.942, 1, 0.25);
    put(60, 12.24, -14.27, 0.922, 14, -0.21, { paint: "#eedac1" });
    put(58, 26.93, -12.61, 0.857, 6, -0.46);
    put(69, -16.21, -0.29, 0.911, 11, 0.267);
    put(0, -7.426, -1.023, 0.913, 0, 0.12, { high: 4.83, rise: 3.38, paint: "#e4ab77" });
    put(74, 7.218, 0.22, 0.887, 14, -0.29);
    put(66, 15.25, -0.25, 1.02, 6, -0.29);
    put(81, 24.72, 1.481, 1.09, 5, -0.654);
    put(80, -0.48, 1.54, 0.535, 7, 0.038);
    put(78, -28.41, -4.4, 0.854, 8, 0.33);
    state.push({ k: 3, width: 2.03, p: [[-25, 3], [-18, 5.5], [-10, 4], [-2, 4.7], [4, 4.21], [12, 4.13], [21, 6.455], [27, 5.45]] });
    state.push({ k: 3, width: 2.12, p: [[-0.5, 5], [-0.79, 0.12], [-1.42, -5.59], [-3, -8.64]] });
    state.push({ k: 50, p: [[-2.18, -5.14], [-2.73, -7.31], [-3.32, -8.42]] });
    for (let i = 0; i < 43; i++) {
      let x = -43 + i % 23 * 3.67, z = -28.21 + sin(i * 5.35) * 4.6 - floor(i / 23) * 9;
      put(i % 3 ? 22 : 4, x, z, 0.93 + 0.56 * abs(sin(i * 7)), i % 5);
    }
    for (let [x, z] of [[-26, 6.669], [-23.327, 1.08], [-10.16, 1.91], [2.188, -3.74], [10.96, 1.49], [20.32, 4.43], [31, 6], [-12, -9.42], [17.914, -6.35], [-23, 25.7], [18, 32.1], [-15, 38], [13.4, 43.752]]) {
      put(4, x, z, 0.857 + abs(cos(x)) * 0.36, x > 0 ? 4 : 3);
      put(48, x + 0.454, z + 0.431, 1, 2, 0.318);
      put(24, x - 0.762, z + 0.971, 0.85, 1, 0.316);
    }
    for (let i = 0; i < 14; i++) {
      let x = -21 + i * 3.3, z = 5.78 + 0.691 * cos(x * 0.27);
      if (i % 2) put(25, x, z, 0.876, 2);
      put(48, x + 0.281, z - 0.098, 0.649, 3);
    }
    for (let i = 0; i < 8; i++) put(55, 6 * sin(i * 1.24), 21.816 + i * 1.871, 1.3, 0, i);
  }

  function seedMap(mode = "fairy") {
    state = [];
    if (mode === "lakeStart8") {
      lakeVillage8();
      return;
    }
    if (mode === "lantern7") {
      city7();
      return;
    }
    if (mode === "cloud") {
      cloud6();
      return;
    }
    if (mode === "garden") {
      let add2 = (...p) => state.push(thing(...p));
      let road = (width, ...p) => state.push({ k: 3, p, width });
      add2(23, -2, -0.72, 0.92, 0, 0);
      road(2.8, [-9, -10], [-6, -6], [-2, -0.72], [-2, 5.7], [-4, 10.43], [-2, 16]);
      road(2.4, [-16, 4], [-9, 2], [-2, -0.72], [2, -4], [6, -6.5], [12, -6.69]);
      road(1.9, [-2, 5], [0.4, 6.2], [3, 7.7], [8.2, 8.37], [12, 6.7], [15, 2.8]);
      const lake = { k: 35, p: [[3.6, 0.7], [5, -1.4], [8, -1.8], [10.4, -0.78], [11.1, 1.76], [9.3, 3.7], [7.4, 4.63], [4.2, 3.23]], shape: "pond", loop: true, rad: 1.49, water: 0.22 };
      state.push(lake);
      for (let [x, z, a, s] of [[4.6, 0.2, 0.7, 1.07], [6.68, 1.2, 1.23, 1.25], [8.23, 3.61, -1, 0.91], [8.59, -0.66, 3.3, 0.88], [9.8, 1.59, 2.33, 1.1]]) add2(55, x, z, s, 0, a);
      add2(54, -5.79, 4.77, 1, 0, 0.95);
      add2(54, -7.75, 5.32, 0.76, 0, -0.32);
      add2(46, -9, -9.19, 0.92, 0, 0.43);
      add2(0, 3, -9.26, 0.91, 8, -0.18);
      add2(12, 11.4, -9.85, 0.83, 3, -0.39);
      state.push({ k: 34, p: [[-12, 3.8], [-11.4, 6.31], [-8.71, 8.4], [-5.5, 8.7]] });
      for (let [x, z] of [[-14, -4.2], [-11, -3.5], [-6.36, -13], [-2, -8.3], [7.4, -12], [14, -4.7], [14, 1], [-14, 9], [16, 7.35], [-13, -14], [-9, 13], [12, 12.2]]) add2(4, x, z, 0.7 + 0.22 * abs(cos(x)), floor(abs(x + z)) % 5, 0);
      for (let [x, z] of [[0.3, 2.6], [-6.2, -1.64], [-6.74, 6.75], [1, -5.58], [4, 6.39], [9, -4.18], [12.39, 4.12], [1.08, -0.23], [-4.68, 2.68], [-10, 5.84], [-11, -1], [0.12, 9.61], [13.51, -2.29]]) {
        add2(48, x, z, 0.78, 2, 1);
        add2(24, x + 0.54, z + 0.22, 0.73, 1, 0);
      }
      for (let [x, z] of [[1.51, 1.3], [2.7, 4.17], [12.2, 3.7], [6.29, -3.22], [11.4, -2.65], [6.45, 6.11]]) add2(5, x, z, 0.63, 0, x);
      for (let [x, z] of [[-3.41, 3.87], [-6.24, -3.82], [2.25, -1.23], [-9.46, 3.74], [9.85, 6.87]]) add2(25, x, z, 1, 1, 0);
      return;
    }
    if (mode == "fairy") {
      glade();
      return;
    }
    if (mode == "empty") return;
    let add = (...p) => state.push(thing(...p)), line = (k, ...p) => state.push({ k, p });
    if (mode == "village") {
      add(0, 0.8, 0.75, 1, 8, 0);
      add(1, -4.61, -1.43, 0.92, 12, 0);
      add(10, 4.51, -5.53, 0.84, 8, 0.3);
      add(12, -12.56, -2, 1.06, 0, 0.7);
      add(13, 5.83, 1.38, 0.7, 3, -0.6);
      add(4, -6.24, 1.6, 0.89, 2);
      add(4, 9, -2, 1.31, 3);
      add(4, -9, -7, 1.5, 4);
      add(4, 8, -7, 1.35, 1);
      line(2, [-6, 1], [-5, 4], [-3, 5], [-1.4, 5.3], [3.09, 5.24], [6.16, 4.46], [8.5, 2], [8.5, -1]);
      line(34, [-11, 4], [-9, 7], [-6, 7.4], [-4, 7.7], [-2.6, 9]);
      line(35, [7, 9.6], [9, 9], [11, 8], [12, 5.4], [12.5, 3]);
      add(40, 8, 9.5);
      add(38, -1.1, 7.89, 0.9);
      add(39, -1.84, 6.54);
      add(24, -6.2, 4.65, 1.4, 1);
      add(4, 13.8, 10.52, 0.98, 0);
      add(4, -10.5, 11, 1.12, 3);
      line(3, [0.7, 2.7], [1.49, 4.5], [2.06, 7], [0.5, 9], [-4, 11], [-6, 15]);
      for (let i = 0; i < 18; i++) {
        let a = i * 2.37;
        if (cos(a) > 0.6) continue;
        add(i % 3 ? 4 : 22, (i % 2 ? 19 : 21) * sin(a), 18 * cos(a), 0.95 + i % 5 * 0.12, i % 5);
      }
      add(24, -3.2, 5.83, 0.9, 0, -0.4);
      add(24, 4.26, 5.58, 1, 1, 0.23);
      add(25, -0.92, 5.22);
      add(25, 3.22, 5.83);
      add(21, -1, -16, 0.89, 1, -0.05);
      for (let i = 0; i < 9; i++) add(4, -16 + 3.7 * i, -13.7 - 4 * sin(i * 0.92), 1.25 + 0.28 * sin(i * 1.3), i % 5);
      add(24, 2.98, 2.74, 0.79, 1, 0);
      add(24, -1.9, 3.15, 0.77, 0, 0.32);
      add(4, -6.4, -4.2, 0.99, 1);
      add(24, 5.79, 5.22, 0.83, 0, 0.1);
      add(24, -4, 5.78, 0.85, 0, 0.1);
      add(39, 1.94, 5.94);
    } else {
      add(15, 0, -7, 1.15, 1, 0);
      add(16, 0, 14, 1, 1, 0);
      add(23, 0, 4);
      add(20, -11.7, -9, 1, 0, 0);
      add(19, 12.67, -7.8, 0.93, 2, 0);
      line(3, [0, -4], [0, 0], [2.95, 4], [0, 9], [0, 14], [0, 25]);
      line(3, [0, 0], [-3, 4], [0, 9]);
      for (let j of [-1, 1]) {
        line(2, [j * 3, 14], [j * 13, 14], [j * 18, 10], [j * 18, -12], [j * 14, -16], [j * 2, -16]);
        line(3, [0, 9], [j * 6, 9], [j * 12, 7], [j * 12, -1], [j * 5, -1], [0, 0]);
        add(18, j * 15, 13, 1, 0, 0);
        add(1, j * 18, -9, 0.92, 1, 0);
        add(17, j * 14, -16, 0.96, 1, 0);
        add(11, j * 12.9, 0.16, 0.74, 0, -j * pi / 2);
        add(10, j * 5.79, 4, 0.74, 3, -j * 0.55);
        add(28, j * 13.35, 7.22, 0.64, 2, -j * 0.85);
        add(13, j * 6, 10, 0.82, 3, -j * 0.85);
        for (let i = 0; i < 6; i++) {
          if (i !== 2) add(25, j * 1.8, 10 + i * 2);
          add(24, j * 3, 10 + i * 2, 0.78, i % 4, pi / 2);
        }
        for (let i = 0; i < 4; i++) {
          add(4, j * (19 + i % 2 * 2), -8 + i * 5, 1.1, i);
          add(22, j * 9.2, 3 * i, 0.85);
        }
        add(26, j * 2, 0);
        add(12, j * 23.6, -8, 0.88, 0, -j * 0.45);
      }
    }
  }

  function home() {
    view7 = null;
    if (!state.length || plotMark) {
      aim.set(0, 1, 15);
      az = 0;
      pitch = 0.84;
      zoom = clamp(184 * max(1, 1.26 / cam.aspect) / min(1.72, max(1, 0.91 / cam.aspect)), 184, 246);
      return;
    }
    if (state.some((o) => o.k === 55) && state.some((o) => o.k === 54) && state.some((o) => o.k === 23) && !state.some((o) => o.preset)) {
      aim.set(0.72, 1, 0.1);
      az = 0.12;
      pitch = 0.88;
      zoom = 31;
      return;
    }
    if (state[0]?.lake8) {
      lakeView8();
      return;
    }
    if (state[0]?.city7) {
      aim.set(-1, 5, -3.64);
      az = 0.165;
      pitch = 0.526;
      zoom = clamp(94 * max(1, 1.4 / cam.aspect), 94, 177);
      return;
    }
    if (state.some((o) => o.cloud6)) {
      aim.set(-0.51, 6, 1.84);
      az = 0.275;
      pitch = 0.495;
      zoom = clamp(61 * max(1, 1.4 / cam.aspect), 61, 110);
      return;
    }
    if (state.some((o) => o.preset)) {
      aim.set(0.35, 5, 2.8);
      az = 0.437;
      pitch = 0.549;
      zoom = 53;
      return;
    }
    aim.set(0, 2, 0);
    az = 0.315;
    pitch = 0.465;
    zoom = state.some((o) => o.k == 15) ? 78 : 34;
  }
  const chart = $("chart"), mapPanel = $("map");

  function mapDraw() {
    let c = chart.getContext("2d");
    c.setTransform(1.25, 0, 0, 1.25, 240, 240);
    c.fillStyle = "#9aba76";
    c.fillRect(-192, -192, 384, 384);
    for (let x = -192; x < 192; x += 4) for (let z = -192; z < 192; z += 4) {
      let y = height(x, z);
      c.fillStyle = y > 0.4 ? "#b7c97b" : y < -0.35 ? "#86af71" : "#a0bc72";
      c.fillRect(x, z, 4, 4);
    }
    c.fillStyle = "#47878d";
    for (let a of waterCells.values()) if (a.wet > 0) c.fillRect(a.x - 0.38, a.z - 0.38, 0.84, 0.84);
    for (let o of state) {
      if (o.k === 53 || isBrush(o.k) || isWaterTool(o.k)) continue;
      if (o.p) {
        c.beginPath();
        for (let [x, z] of o.p) c.lineTo(x, z);
        c.strokeStyle = o.k == 35 ? "#518e91" : o.k == 2 ? "#826645" : "#fff5c4";
        c.lineCap = c.lineJoin = "round";
        c.lineWidth = o.k == 35 ? 5 : o.width || 2;
        c.stroke();
        continue;
      }
      let r = (radius[o.k] || 1) * o.s;
      c.fillStyle = shelter.includes(o.k) ? roofs[o.h] : o.k == 4 || o.k == 22 ? "#456e41" : "#f8d783";
      c.fillRect(o.x - r, o.z - r, 2 * r, 2 * r);
    }
    c.save();
    c.translate(focus.x, focus.z);
    c.rotate(-yaw);
    c.strokeStyle = "white";
    c.lineWidth = 1.5;
    c.strokeRect(-dist * 0.5, -dist * 0.32, dist, dist * 0.64);
    c.beginPath();
    c.moveTo(0, -9);
    c.lineTo(-6, 5);
    c.lineTo(0, 3);
    c.lineTo(6, 5);
    c.closePath();
    c.fillStyle = "#213d37";
    c.fill();
    c.stroke();
    c.restore();
  }
  $("mapbtn").onclick = () => {
    mapPanel.hidden = !mapPanel.hidden;
    $("mapbtn").classList.toggle("on", !mapPanel.hidden);
    if (!mapPanel.hidden) mapDraw();
  };
  chart.onclick = (e) => {
    let r = chart.getBoundingClientRect();
    aim.x = clamp(((e.clientX - r.left) / r.width - 0.5) * 384, -183, 183);
    aim.z = clamp(((e.clientY - r.top) / r.height - 0.5) * 384, -183, 183);
    $("mapbtn").click();
  };

  function count() {
    let n = state.filter((o) => shelter.includes(o.k)).length;
    $("rank").textContent = n >= 35 ? "KERAJAAN AGUNG" : n >= 15 ? "IBU KOTA" : n >= 8 ? "KOTA KECIL" : n ? "DESA" : "LEMBAH";
    $("count").textContent = n + " bangunan";
    $("undo").disabled = !past.length;
    $("redo").disabled = !future.length;
  }
  const key = "LembahPeri3D_v8";
  $("showPlot").onchange = (e) => {
    plotMark = e.target.checked;
    save();
  };

  function snapshot() {
    return JSON.stringify(state);
  }

  function record(before) {
    past.push({ state: typeof before === "string" ? before : snapshot(), plotMark });
    if (past.length > 45) past.shift();
    future = [];
  }

  function save() {
    forceMirror8 = true;
    hot8 = null;
    settleFish();
    paths7();
    lastLightUpdate = -200;
    shadow = true;
    count();
    try {
      localStorage.setItem(key, JSON.stringify({ state, plotMark, clock, auto, quality, weather, air, haze, cloudLevel8, gradeLevel8, ageLevel8, reflect8, az, pitch, zoom, x: aim.x, z: aim.z }));
      saved = true;
    } catch {
      if (saved) notify("Penyimpanan penuh. Unduh simpanan lewat menu bantuan.");
      saved = false;
    }
  }
  // Match unchanged objects by value, keeping their GPU buffers, animation and pick targets.

  function restoreEdits(next) {
    let left = new Set(state), lookup = new Map();
    for (let o of state) {
      let id = JSON.stringify(o), list = lookup.get(id);
      if (list) list.push(o);
      else lookup.set(id, [o]);
    }
    let added = [];
    let result = next.map((item) => {
      let prev = lookup.get(JSON.stringify(item))?.pop();
      if (prev) {
        left.delete(prev);
        return prev;
      }
      added.push(item);
      return item;
    });
    let edits = [...left, ...added];
    if (edits.length > 36 || edits.some((o) => isBrush(o.k))) return false;
    setSelected(null);
    hidePlan();
    preview(null);
    for (let old of left) {
      dispose(active.get(old));
      active.delete(old);
    }
    state = result;
    if (edits.some(needsWetRefresh)) rebuildWater();
    for (let n of added) refresh(n);
    if (edits.some((o) => o.k === 3 || o.k === 50)) relink();
    for (let o of edits) {
      if (o.k === 53) {
        let ch = chunks[floor(o.treeId / 6)];
        if (ch?.ready) dress(ch);
      } else terrain(o, false, true);
    }
    return true;
  }

  function needsWetRefresh(o) {
    if (isWaterTool(o.k) || [3, 50, 2, 34, 23].includes(o.k)) return true;
    if (!footprints[o.k]) return false;
    let box2 = parcel(o);
    if (shelter.includes(o.k)) return true;
    for (let j = ceil(2 * (o.z - box2.bz - 1)); j <= 2 * (o.z + box2.bz + 1); j++) for (let i = ceil(2 * (o.x - box2.bx - 1)); i <= 2 * (o.x + box2.bx + 1); i++) if (waterCells.has(j * ws + i)) return true;
    return false;
  }

  function grassY(x, z) {
    let k = round(z * 2) * ws + round(x * 2);
    if (grassCuts.has(k) || (waterCells.get(k)?.wet ?? -99) > -0.22) return -16;
    return height(x, z);
  }

  function refreshGrass(m) {
    let anchors = m.userData.anchors, p = m.geometry.attributes.position, dirty2 = false;
    for (let i = 0; i < anchors.length; i++) {
      let a = anchors[i], h = grassY(a.x, a.z), delta = h - a.y;
      if (abs(delta) < 1e-5) continue;
      a.y = h;
      dirty2 = true;
      let end = 3 * (anchors[i + 1]?.start ?? p.count);
      for (let j = a.start * 3 + 1; j < end; j += 3) p.array[j] += delta;
    }
    if (dirty2) {
      p.needsUpdate = true;
      m.geometry.boundingSphere = null;
    }
  }

  function back(from, to) {
    if (drag || handleDrag || !from.length) return;
    let old = snapshot(), undoItem = from.pop(), next = undoItem.state;
    to.push({ state: old, plotMark });
    plotMark = undoItem.plotMark;
    $("showPlot").checked = plotMark;
    let a = state, b = JSON.parse(next), extra = a.length > b.length ? a : b, other = a === extra ? b : a;
    let op = extra.at(-1);
    if (op?.cells && extra.length === other.length + 1 && JSON.stringify(extra.slice(0, -1)) === (a === extra ? next : old)) {
      if (extra === b) state.push(op);
      else state.pop();
      loadTerrain();
      let bounds = [193, 193, -193, -193], paths2 = new Set();
      for (let i = 0; i < op.cells.length; i += 2) {
        let k = op.cells[i], x = k % N - half, z = floor(k / N) - half;
        bounds[0] = min(bounds[0], x);
        bounds[1] = min(bounds[1], z);
        bounds[2] = max(bounds[2], x);
        bounds[3] = max(bounds[3], z);
      }
      patchRegion({ bounds, paths: paths2 }, true);
      for (let obj of paths2) refresh(obj);
    } else if (!restoreEdits(b)) {
      state = b;
      rebuild();
    }
    save();
  }
  let prevSun = -2;

  function light() {
    squareUniform.value = plotMark && !photo ? 1 : 0;
    let a = T * (clock - 6) / 24, b = sin(a), day = clamp((b + 0.18) * 3, 0, 1), warm = exp(-((b - 0.1) ** 2) * 9), n = 1 - day;
    night.value = clamp((0.22 - b) * 3.35, 0, 1);
    sky.color.set("#fff3df").lerp(new C("#ffc19a"), warm * 0.64).lerp(new C("#708aec"), n);
    sky.groundColor.set("#d8a985").lerp(new C("#495092"), n);
    sky.intensity = 1.15 - 0.66 * n;
    sun.color.set("#fff3da").lerp(new C("#ffac63"), warm).lerp(new C("#95b3ff"), n);
    sun.intensity = (2.42 + 0.65 * max(0, b)) * day + 0.53 * n;
    scene.background.set(weather == 0 ? "#f0d3b5" : "#b2daeb").lerp(new C("#ffd1a9"), warm).lerp(new C("#26396f"), n);
    light8(day, warm, b, a);
    scene.fog.color.copy(scene.background);
    scene.fog.density = clamp(0.289 / dist, 3e-3, 0.019) * haze;
    let range = clamp(dist * 0.87, 19, 120);
    let now = performance.now();
    if ((shadow || abs(prevSun - clock) > 0.13 || sun.target.position.distanceTo(focus) > 5 || abs(sun.shadow.camera.right - range) > 3) && (!drag && !handleDrag || now - lastShadowTime > 145)) {
      lastShadowTime = now;
      sun.target.position.copy(focus);
      sun.position.set(-65 * cos(a), max(15, abs(b) * 72), 33).setLength(173).add(focus);
      Object.assign(sun.shadow.camera, { left: -range, right: range, top: range, bottom: -range, near: 3, far: 369 });
      sun.shadow.normalBias = clamp(1.19 * range / sun.shadow.mapSize.x, 0.013, 0.105);
      sun.shadow.bias = -105e-6;
      sun.shadow.camera.updateProjectionMatrix();
      R.shadowMap.needsUpdate = quality > 0;
      shadow = false;
      prevSun = clock;
    }
    let minute = floor(clock * 60);
    if (minute === lastClock) return;
    lastClock = minute;
    $("clock").textContent = String(floor(minute / 60)).padStart(2, "0") + "." + String(minute % 60).padStart(2, "0");
    $("sun").value = minute;
  }
  const icons = { mapbtn: "M2 5l6-3 8 3 6-3v17l-6 3-8-3-6 3zM8 2v17M16 5v17", undo: "M9 4 3 10l6 6M3 10h11a6 6 0 0 1 0 12", redo: "m15 4 6 6-6 6m6-6H10a6 6 0 0 0 0 12", plus: "M4 12h16M12 4v16", minus: "M4 12h16", left: "M4 10a9 9 0 1 1 2 8M4 4v6h6", right: "M20 10a9 9 0 1 0-2 8m2-14v6h-6", help: "M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 2.8Q12 12 12 14m0 3v.2", quality: "m3 7 9-5 9 5-9 5ZM3 12l9 5 9-5M3 17l9 5 9-5", center: "M2 11 12 2l10 9M5 9v12h14V9m-9 12v-8h4v8", pause: "M8 5v14m8-14v14", play: "m6 4 14 8-14 8Z", copy: "M8 8h13v13H8zM3 16V3h13", 8: "M3 6h18m-16 0 1 15h12l1-15M9 6V3h6v3M10 10v7m4-7v7", 6: "M1 20q11-19 22 0ZM12 3v11M8 7l4-4 4 4", 7: "M2 14q10 13 20 0M12 3v11m-4-4 4 4 4-4", 9: "M12 2v20M2 12h20M9 5l3-3 3 3M5 9l-3 3 3 3m14-6 3 3-3 3m-10 4 3 3 3-3", 31: "M2 10V4h7M2 4l9 9m11 1v6h-7m7 0-9-9", 32: "M3 4h7M3 12h13M3 20h3M14 4h7m-1 8h1m-11 8h11M10 2v4m6 4v4M6 18v4", 33: "m13 13 8-8-2-2-9 8m-5 3 6-6 5 5-6 6-3-3-3 3-1-1z" };
  const svg = (k) => '<svg viewBox="0 0 24 24"><path d="' + icons[k] + '"/></svg>';
  for (let id of ["mapbtn", "undo", "redo", "plus", "minus", "left", "right", "center", "help", "quality", "copy"]) $(id).innerHTML = svg(id);
  $("paint").innerHTML = svg(33);
  $("rotate").innerHTML = svg("right");
  $("remove").innerHTML = svg(8);
  const info = $("info"), edit = $("edit"), hint = $("hint"), pie = $("pie"), tools = $("tools");
  let timeout;

  function notify(t) {
    $("landing").hidden = true;
    $("toast").textContent = t;
    $("toast").hidden = false;
    clearTimeout(timeout);
    timeout = setTimeout(() => $("toast").hidden = true, 2600);
  }

  function setSelected(o) {
    for (let name of ["rotate", "size", "paint", "copy"]) $(name).hidden = !!o?.p || o?.treeId != null;
    selected = o;
    edit.hidden = !o;
    hint.hidden = !!o;
    setup6(o);
    if (o && active.has(o)) {
      active.get(o).updateMatrixWorld(true);
      handles();
    }
    if (o) {
      $("who").textContent = labels[o.k] + (o.treeId != null ? " hutan" : "");
      $("size").value = o.s;
    }
  }

  function shapeButtons() {
    for (let b of document.querySelectorAll("[data-water]")) {
      b.setAttribute("aria-pressed", String(b.dataset.water === waterShape));
      if (b.dataset.water === "pond") b.textContent = tool === 52 ? "Area" : "Kolam";
      if (b.dataset.water === "moat") b.textContent = tool === 52 ? "Garis" : "Parit";
    }
    $("wetNote").textContent = waterShape === "round" ? "Klik untuk menggali atau tarik dari pusat ke tepi kolam." : waterShape === "pond" ? tool === 52 ? "Lingkari area yang ingin dikeringkan." : "Air muncul saat kamu menyeret. Bentuk lingkaran untuk mengisi tengahnya." : "Seret bebas. Garis tertutup menyisakan pulau di tengah.";
  }
  for (let b of document.querySelectorAll("[data-water]")) b.onclick = () => {
    waterShape = b.dataset.water;
    shapeButtons();
    brushLine.visible = false;
  };

  function waterMove(o, p) {
    let [x, z] = p, [a, b] = o.p[0];
    let tint = o.k === 52 ? 16768153 : 9829119;
    if (o.shape === "round") {
      let d = hypot(x - a, z - b);
      if (d > 0.28 || drag.stretched) {
        o.rad = round(clamp(d, 0.75, 42) * 100) / 100;
        drag.stretched = true;
      }
      if (drag.stretched) drag.fluid = true;
      $("wetValue").textContent = o.rad.toFixed(1) + " m";
    } else {
      let q = o.p.at(-1);
      if (hypot(x - q[0], z - q[1]) > 0.31 && o.p.length < 3900) {
        o.p.push(p);
        drag.fluid = true;
      }
      brushLine.visible = false;
    }
  }

  function brushPanel(k) {
    $("roadPanel").hidden = k !== 3;
    $("windowPanel").hidden = k !== 30;
    $("waterPanel").hidden = !isWaterTool(k);
    if (isWaterTool(k)) {
      $("wetTitle").textContent = k === 35 ? "Buat kolam" : "Keringkan";
      shapeButtons();
    }
    $("brushPanel").hidden = !isBrush(k);
    document.body.classList.toggle("brushing", isBrush(k));
    $("brushNote").textContent = { 41: "Mulai dari ketinggian yang diinginkan lalu seret ke area lain.", 42: "Seret berulang kali untuk melandaikan lereng.", 43: "Sapu untuk kembali ke bentuk peta awal.", 49: "Satu tarikan membentuk satu tingkat. Lepas dan ulangi untuk menambah tingkat." }[k] || "Klik sekali, tahan, atau seret. Tekan Esc untuk membatalkan sapuan.";
    $("brushName").textContent = labels[k];
    $("strengthName").textContent = k === 49 ? "Tinggi" : "Kekuatan";
    $("strOut").textContent = k === 49 ? "+" + (force * 2.5).toFixed(1) + " m" : round(force * 100) + "%";
  }
  $("roadSize").oninput = (e) => {
    roadWidth = +e.target.value;
    $("roadValue").textContent = roadWidth.toFixed(1) + " m";
  };
  $("diam").oninput = (e) => {
    brushRadius = +e.target.value;
    $("diamOut").textContent = brushRadius.toFixed(1) + " m";
  };
  $("str").oninput = (e) => {
    force = +e.target.value / 100;
    brushPanel(tool);
  };
  $("wetSize").oninput = (e) => {
    waterRadius = +e.target.value;
    $("wetValue").textContent = waterRadius.toFixed(1) + " m";
  };

  function select(k) {
    view7 = null;
    finish6();
    brushLine.visible = false;
    stamp = null;
    preview(null);
    hidePlan();
    tool = k;
    if (design7(k)) $("badge7").firstElementChild.textContent = labels[k];
    brushPanel(k);
    setSelected(null);
    pie.hidden = true;
    ring.visible = false;
    for (let b of tools.children) b.classList.toggle("on", +b.dataset.k === k);
    hint.textContent = { 54: "Klik tanah kering untuk menaruh kambing", 55: "Klik bagian dalam kolam untuk menebar koi", 2: "Seret untuk membentuk tembok • Sambungkan ujungnya", 3: "Seret untuk membuat jalan • Arahkan ke air mancur untuk membuat pelataran", 50: "Seret dari kaki bukit ke puncak", 51: "Seret untuk memasang umbul-umbul", 6: "Klik atau seret untuk menaikkan tanah", 7: "Klik atau seret untuk menurunkan tanah", 8: "Klik bagian yang akan dihapus • Ctrl+Z untuk membatalkan", 9: "Seret untuk menggeser peta • Klik kanan dan seret untuk berputar", 29: "Klik dinding untuk menambah pintu • Seret pintu untuk memindah", 30: "Klik dinding untuk menambah jendela • Seret untuk memindah", 31: "Seret pintu atau jendela di dinding ke tempat baru", 32: "Klik bangunan untuk mengaturnya • Seret bangunan untuk memindah", 33: "Klik bangunan untuk memilih warna" }[k] || "Klik untuk membangun  ·  Tarik untuk ukuran  ·  R untuk putar";
  }
  const hud = $("hud"), pops = $("pops"), fitbox = $("fitbox"), tip = $("hoverTip"), settings = $("settings");
  let tab = -1, paintPart = 0, photo = false, handleDrag = null, wallAt = 0, holding = false, weather = 1, air = 0.95, haze = 1.06;
  const hints = ["Bangunan & pagar", "Jalan, tangga & umbul-umbul", "Jendela & pintu", "Cat", "Hapus", "Bentuk tanah", "Taman", "Pohon", "Air", "Foto", "Waktu & musim"];
  const extras = { 54: "Kambing", 55: "Ikan koi", 52: "Keringkan air", 34: "Pagar", 35: "Kolam", 36: "Lentera dinding", 37: "Cerobong", 38: "Domba", 39: "Rumput liar", 40: "Bebek", 41: "Ratakan", 42: "Haluskan", 43: "Pulihkan", 49: "Dataran tinggi", 44: "Jembatan lengkung", 45: "Teras bundar", 46: "Rumah mawar", 47: "Menara lili", 48: "Lupin", 50: "Tangga batu", 51: "Umbul-umbul" };
  for (let [k, s] of Object.entries(extras)) labels[k] = s;
  Object.assign(radius, { 54: 0.76, 55: 0.69, 34: 0.63, 35: 2.9, 38: 0.6, 39: 1.4, 40: 0.5, 44: 5.5, 45: 3.5, 46: 3.1, 47: 2, 48: 1.1 });
  const menu = [[1, 0, 2, 34, 44, 45, 46, 47, 32], [3, 50, 51], [30, 29, 36, 37, 31, 25, 26], [33], [8], [6, 7, 49, 41, 42, 43, 5, 9], [24, 48, 39, 23, 27, 38, 40, 54, 55], [4, 22], [35, 52, 55], [], []];
  const extraArt = { 52: "M3 6l4 4M7 6l-4 4M14 3c-4 7-5 9-5 11a5 5 0 0 0 10 0c0-2-2-6-5-11M4 21h16", 34: "M2 6v14m10-16v14M22 2v14M2 9l20-4M2 16l20-4", 35: "M12 2Q6 10 6 15a6 6 0 1 0 12 0Q18 10 12 2Z", 36: "M12 2v3M5 9l7-5 7 5zM7 10l1 8h8l1-8M12 18v4", 37: "M6 21V9h12v12M4 6h16v3H4ZM10 3l2-2", 38: "M6 17a5 5 0 0 1-2-9 5 5 0 0 1 9-2 4 4 0 1 1 4 7q-2 7-11 4zm0 0v4m9-5v5M15 9h6l-1 5h-4z", 39: "M12 21Q8 4 2 8Q7 10 8 21M12 21Q15 5 22 5Q16 17 16 21M12 20V2", 40: "M21 8l-4-1a4 4 0 1 0-7 4L2 9q2 12 12 10 9-1 3-9Z" };
  Object.assign(icons, extraArt, { 50: "M2 19h20V5h-6v5h-5v4H6v5M11 14h11M16 10h6", 51: "M2 5v15M22 5v15M2 6q10 6 20 0M4 7l2 6 3-4M10 9l2 6 3-6m1-1 2 5 2-6", 41: "M2 14h20M4 9l4-4h9l3 4M4 19h16", 42: "M2 8q6-5 10 0t10 0M2 15q6-5 10 0t10 0", 43: "M5 4v6h6M5 10a8 8 0 1 1 0 6", 49: "M1 19l5-13h12l5 13H1ZM5 10h14M9 12l-1 4m7-4 1 4" });
  Object.assign(thumbs, V8_ICONS_2);
  Object.assign(thumbs, V8_ICONS_3);

  function sprite(b, i, x = 0, y = 0, w = 1, h = w, sx = w, sy = h) {
    b.style.backgroundImage = "url(" + sprites[i] + ")";
    b.style.backgroundSize = 100 * sx / w + "% " + 100 * sy / h + "%";
    b.style.backgroundPosition = (sx == w ? 0 : 100 * x / (sx - w)) + "% " + (sy == h ? 0 : 100 * y / (sy - h)) + "%";
  }

  function chooseBar() {
    ;
    [...hud.children].forEach((b, i) => {
      b.className = i == tab ? "chosen" : "";
      if (i == tab && [0, 2].includes(i)) {
        sprite(b, i == 0 ? 2 : 3);
        b.classList.add("src");
      } else sprite(b, 0, [0, 73, 147, 220, 294, 367, 441, 514, 588, 661, 735][i], 0, 65, 65, 802, 66);
    });
    for (let b of [...pops.children, ...fitbox.children]) b.classList.toggle("chosen", +b.dataset.k === tool);
  }

  function tooltip(b, t) {
    b.setAttribute("aria-label", t);
    b.onmouseenter = () => {
      let r = b.getBoundingClientRect();
      tip.textContent = t;
      tip.hidden = false;
      tip.style.top = (r.y > 46 ? r.y - 9 : r.bottom + 40) + "px";
      tip.style.left = clamp(r.left + r.width / 2, tip.offsetWidth / 2 + 5, W - tip.offsetWidth / 2 - 5) + "px";
    };
    b.onmouseleave = () => tip.hidden = true;
  }

  function fold() {
    pops.hidden = fitbox.hidden = tip.hidden = true;
  }

  function popupPlace() {
    if (tab < 0) return;
    let b = hud.children[tab].getBoundingClientRect();
    for (let [i, p] of [pops, fitbox].entries()) {
      if (p.hidden) continue;
      p.style.left = clamp(b.left + b.width * 0.5 - p.offsetWidth * 0.5, 5, max(5, W - p.offsetWidth - 5)) + "px";
      p.style.bottom = H - b.top + 14 + (i ? pops.offsetHeight + 10 : 0) + "px";
    }
  }

  function submenu(p, list) {
    p.replaceChildren();
    p.hidden = false;
    if (p === pops && tab === 0) {
      let b = document.createElement("button");
      b.id = "catBtn7";
      b.innerHTML = $("open7").firstElementChild.outerHTML;
      tooltip(b, "Katalog · 28 bangunan");
      b.onclick = open7;
      p.append(b);
    }
    for (let k of list) {
      let b = document.createElement("button");
      p.append(b);
      b.dataset.k = k;
      if (p === pops && tab === 0 && [0, 1, 2, 34].includes(k)) {
        b.classList.add("src");
        if (k == 0) sprite(b, 4);
        else sprite(b, 1, { 1: 0, 2: 138, 34: 196 }[k], 0, 50, 49, 249, 50);
      } else b.innerHTML = thumbs[k] ? '<img draggable="false" src="' + thumbs[k] + '">' : svg(k);
      tooltip(b, labels[k]);
      b.onclick = () => {
        select(k);
        tip.hidden = true;
        if (tab == 0 && p === pops && (k === 1 || k === 0)) {
          submenu(fitbox, k == 0 ? [10, 11, 28, 12, 13, 14] : [15, 21, 16, 17, 18, 19, 20]);
        } else if (p === pops) fitbox.hidden = true;
        chooseBar();
        popupPlace();
      };
    }
  }

  function openTab(i) {
    let close = tab == i && !pops.hidden;
    fold();
    pie.hidden = true;
    setSelected(null);
    tab = i;
    if (close) {
      chooseBar();
      return;
    }
    if (i == 9 || i == 10) {
      select(32);
      pops.hidden = false;
      pops.innerHTML = '<div class="choice"></div>';
      let d = pops.firstChild;
      if (i == 9) {
        for (let [s, fn] of [["Putar pembangunan", replay6], ...state[0]?.cloud6 ? [["Tur desa", tour6]] : [], ["Ambil foto", takePhoto], ["Layar bersih", () => clean(true)], ["Menara malam", nightView], ["Pusat", home]]) {
          let b = document.createElement("button");
          b.textContent = s;
          b.onclick = fn;
          d.append(b);
        }
      } else {
        d.append($("cycle"), $("clock"), $("sun"));
        let b = document.createElement("button");
        b.textContent = "Musim";
        b.onclick = preferences;
        d.append(b);
      }
    } else {
      select(menu[i][0]);
      if (menu[i].length > 1) submenu(pops, menu[i]);
      else notify({ 1: "Seret untuk menggambar jalan", 3: "Klik bangunan untuk memilih warna", 4: "Klik pohon atau objek untuk menghapus · Ctrl+Z untuk membatalkan", 8: "Seret kuas air untuk membuat kolam" }[i]);
    }
    chooseBar();
    popupPlace();
  }
  let timeControls = [$("cycle"), $("clock"), $("sun")];

  function parkTime() {
    timeControls.forEach((el) => {
      if (pops.contains(el)) document.querySelector("aside").append(el);
    });
  }
  hints.forEach((name, i) => {
    let b = document.createElement("button");
    tooltip(b, name);
    b.onclick = () => {
      parkTime();
      openTab(i);
    };
    hud.append(b);
  });

  function group(i) {
    fold();
    tab = -1;
    select(32);
    chooseBar();
  }

  function colors(x, y, o) {
    fold();
    pie.hidden = false;
    pie.style.left = clamp(x - 86, 8, W - 180) + "px";
    pie.style.top = clamp(y - 86, 8, H - 180) + "px";
    pie.replaceChildren();
    let types = o?.k === 2 ? ["Atap", "Batu", "Kayu"] : o && shelter.includes(o.k) ? ["Atap", "Dinding", "Kayu"] : [o?.k === 4 ? "Daun" : "Warna"];
    if (paintPart >= types.length) paintPart = 0;
    let mid = document.createElement("button");
    mid.className = "material";
    mid.textContent = types[paintPart];
    pie.append(mid);
    mid.onclick = () => {
      if (types.length > 1) {
        paintPart = (paintPart + 1) % 3;
        colors(x, y, o);
      } else pie.hidden = true;
    };
    let palette = paintPart === 0 ? roofs : paintPart === 1 ? ["#ffebc7", "#f6cf91", "#dbbc95", "#e39979", "#d69799", "#b09c85", "#90a999", "#6c8e83", "#658598", "#a7a1b5", "#797279", "#bea590"] : ["#48332d", "#653d32", "#855645", "#a9643d", "#dbb481", "#fff3d4", "#b4543a", "#4a6153", "#3a5258", "#704332", "#af8963", "#393542"];
    palette.forEach((f, i) => {
      let b = document.createElement("button"), a = -1.24 + i * T / palette.length;
      b.style.background = f;
      b.style.transform = "translate(" + 67 * cos(a) + "px," + 67 * sin(a) + "px)";
      b.title = types[paintPart] + " " + (i + 1);
      b.onclick = () => {
        if (!paintPart) ink = i;
        if (o) {
          record();
          if (!paintPart) o.h = i;
          else if (paintPart == 1) o.paint = f;
          else o.timber = f;
          refresh(o);
          save();
          update6();
        }
        pie.hidden = true;
      };
      pie.append(b);
    });
  }

  function clean(val) {
    photo = val;
    squareUniform.value = plotMark && !photo ? 1 : 0;
    brushLine.visible = false;
    mapPanel.hidden = true;
    fold();
    pie.hidden = true;
    setSelected(null);
    ring.visible = false;
    preview(null);
    hidePlan();
    document.body.classList.toggle("photo", val);
    $("exitCam").hidden = !val;
  }

  function takePhoto() {
    clean(true);
    for (let g of active.values()) {
      if (g.userData.farMesh) {
        g.userData.farMesh.visible = false;
        g.userData.details.visible = true;
      }
    }
    draw8(true);
    v.toBlob((blob) => {
      if (blob) {
        let a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "Lembah-" + Date.now() + ".png";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4e3);
      }
      clean(false);
      notify("Foto dunia 3D dibuat");
    }, "image/png");
  }
  $("exitCam").onclick = () => clean(false);

  function lakeView8() {
    group(0);
    view7 = null;
    if (state[0]?.lake8) {
      aim.set(-0.8, 3, -1.3);
      az = 0.087;
      pitch = 5e-3;
      zoom = clamp(55 * max(1, 1.356 / cam.aspect) / min(1.72, max(1, 0.91 / cam.aspect)), 55, 88);
    } else {
      pitch = 6e-3;
      zoom = clamp(zoom, 23, 78);
    }
    shadow = forceMirror8 = true;
  }
  $("tourLake8").onclick = () => {
    if (!state.length) $("lakeStart8").click();
    else cycleView8();
  };
  $("skyview8").onclick = () => {
    settings.close();
    cycleView8();
  };
  $("cloudControl8").oninput = (e) => cloudLevel8 = +e.target.value * 0.01;
  $("ageControl8").oninput = (e) => ageLevel8 = +e.target.value * 0.01;
  $("gradeControl8").oninput = (e) => gradeLevel8 = +e.target.value * 0.01;
  $("mirrorControl8").onchange = (e) => {
    reflect8 = e.target.checked;
    forceMirror8 = true;
  };

  function sync8() {
    $("cloudControl8").value = cloudLevel8 * 100;
    $("gradeControl8").value = gradeLevel8 * 100;
    $("ageControl8").value = ageLevel8 * 100;
    $("mirrorControl8").checked = reflect8;
  }

  function cycleView8() {
    if (pitch < 0.151) {
      group(0);
      view7 = null;
      pitch = 0.673;
      zoom = clamp(zoom * 1.135, 32, 94);
      shadow = forceMirror8 = true;
    } else lakeView8();
  }

  function preferences() {
    sync8();
    fold();
    $("stats").textContent = $("count").textContent + "  ·  " + $("rank").textContent + "  ·  " + $("clock").textContent;
    $("season").value = weather;
    $("breeze").value = air * 100;
    $("mist").value = haze * 100;
    $("gfx").value = quality;
    settings.showModal();
  }
  $("prefs").onclick = preferences;
  $("prefs").innerHTML = '<svg viewBox="0 0 24 24"><path d="M10 2h4l.6 3 2 .9 2.6-1.5 2.5 3-2.2 2.2.5 2 3 1v3l-3 .3-.9 2 1 2-3 2-2-2-2 .6-1 2h-3l-.4-3-1.9-.7-2.1 1-2-3 2-2-.6-2-2.6-.7V9l3-.6.9-2-1-2 3-2 2 2Z"/><circle cx="12" cy="12" r="3.1"/></svg>';
  $("closePref").onclick = () => settings.close();
  $("season").onchange = (e) => {
    weather = +e.target.value;
    setSeason();
    save();
  };
  $("gfx").onchange = (e) => {
    quality = +e.target.value;
    graphics();
    save();
  };
  $("breeze").oninput = (e) => air = +e.target.value / 100;
  $("mist").oninput = (e) => haze = +e.target.value / 100;
  settings.onclose = save;
  $("settingBar").prepend($("help"));
  $("undoBar").append($("undo"), $("redo"));
  $("nav2").append(...["center", "mapbtn", "left", "right", "plus", "minus"].map((id) => $(id)));
  $("nav2").onclick = () => settings.close();
  $("newGame").append($("lakeStart8"), $("lantern7"), $("cloud"), $("fairy"), $("empty"), $("village"), $("royal"), $("garden"));
  $("newGame").onclick = () => settings.close();
  $("files").append($("backup"), $("restore"));
  $("restore").addEventListener("click", () => settings.close());
  window.addEventListener("resize", popupPlace);

  function rotate() {
    if (selected?.p || selected?.treeId != null) return;
    if (selected) {
      if (denied({ ...selected, a: selected.a + pi / 4 }, selected)) return;
      record();
      selected.a += pi / 4;
      let g = active.get(selected);
      g.userData.turn = selected.a;
      locate(g, selected);
      g.rotation.y = selected.a - pi / 4;
      terrain(selected, false);
      save();
    } else {
      angle = (angle + pi / 4) % T;
      if (stamp) stamp.a = angle;
      if (planning) planning.rotation.y = angle;
      notify("Arah bangunan  " + round(angle * 180 / pi) + "°");
    }
  }
  $("rotate").onclick = rotate;
  let sizing = null;
  $("size").onpointerdown = () => sizing = null;
  $("size").oninput = (e) => {
    if (selected && !selected.p && selected.treeId == null) {
      let s = +e.target.value;
      if (denied({ ...selected, s }, selected)) {
        e.target.value = selected.s;
        return;
      }
      if (sizing !== selected) {
        record();
        sizing = selected;
      }
      selected.s = s;
      locate(active.get(selected), selected);
      shadow = true;
    }
  };
  $("size").onchange = () => {
    if (sizing) {
      terrain(sizing, false);
      sizing = null;
      save();
    }
  };
  $("paint").onclick = (e) => colors(e.clientX, e.clientY, selected);
  $("copy").onclick = () => {
    let o = JSON.parse(JSON.stringify(selected));
    group(0);
    select(o.k);
    stamp = o;
    angle = o.a;
    notify("Klik tanah untuk menaruh salinan");
  };
  $("done").onclick = () => setSelected(null);

  function erase(o) {
    if (o?.treeId != null) {
      cutTree(o);
      return;
    }
    if (!o || !state.includes(o)) return;
    record();
    state.splice(state.indexOf(o), 1);
    dispose(active.get(o));
    active.delete(o);
    if (woody(o.k)) for (let ch of chunks) {
      if (abs(ch.x - o.x) > 15 || abs(ch.z - o.z) > 15) continue;
      for (let t of woodlot(ch)) if (hypot(o.x - t.x, o.z - t.z) < o.s * 0.7 + 0.4 && !state.some((n) => n.k === 53 && n.treeId === t.treeId))
        state.push({ ...thing(53, t.x, t.z, 1, 0, 0), treeId: t.treeId });
    }
    if (isBrush(o.k)) rebuild();
    else terrain(o, false);
    if (o.k == 3 || o.k == 50) relink();
    setSelected(null);
    save();
  }
  $("remove").onclick = () => erase(selected);
  $("undo").onclick = () => back(past, future);
  $("redo").onclick = () => back(future, past);
  $("left").onclick = () => az -= pi / 5;
  $("right").onclick = () => az += pi / 5;
  $("center").onclick = $("home").onclick = home;

  function zoomBy(n) {
    zoom = clamp(n * zoom, 5, 246);
  }
  $("plus").onclick = () => zoomBy(0.78);
  $("minus").onclick = () => zoomBy(1.26);

  function play() {
    $("cycle").innerHTML = svg(auto ? "pause" : "play");
    $("cycle").title = auto ? "Jeda waktu" : "Lanjutkan waktu";
  }
  $("cycle").onclick = () => {
    auto = !auto;
    play();
    save();
    notify(auto ? "Waktu berjalan otomatis" : "Waktu dijeda");
  };
  $("sun").oninput = (e) => {
    clock = +e.target.value / 60;
    shadow = true;
  };
  $("sun").onchange = save;

  function graphics() {
    refreshQuality();
  }
  $("quality").onclick = () => {
    quality = (quality + 1) % 3;
    graphics();
    save();
    notify("Grafis " + ["ringan", "seimbang", "tinggi"][quality]);
  };
  $("help").onclick = () => {
    $("status").textContent = saved ? "Simpanan otomatis aktif di browser ini." : "Penyimpanan lokal tidak tersedia.";
    info.showModal();
  };
  $("close").onclick = () => info.close();
  $("backup").onclick = () => {
    let u = URL.createObjectURL(new Blob([snapshot()], { type: "application/json" })), a = document.createElement("a");
    a.href = u;
    a.download = "Kerajaan-" + Date.now() + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 4e3);
  };
  $("restore").onclick = () => $("load").click();

  function valid(s) {
    return Array.isArray(s) && s.length < 2e4 && s.every((o) => o && check6(o) && Number.isInteger(o.k) && o.k >= 0 && (o.k < 29 || !!design7(o.k) && !o.p || [34, 35, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55].includes(o.k) && (o.k < 54 || !o.p)) && (o.k !== 53 || Number.isInteger(o.treeId) && o.treeId >= 0 && o.treeId < 1536 && !o.p) && ![8, 9].includes(o.k) && (o.width == null || Number.isFinite(o.width) && o.width >= 1 && o.width <= 6) && (!o.cells || isBrush(o.k) && Array.isArray(o.cells) && o.cells.length % 2 === 0 && o.cells.every((v2, i) => Number.isInteger(v2) && (i % 2 ? v2 >= -7e3 && v2 <= 16e3 : v2 >= 0 && v2 < N * N))) && (!o.fix || Array.isArray(o.fix) && o.fix.every((w) => w && Number.isInteger(w.f) && Number.isFinite(w.u) && Number.isFinite(w.y))) && ([2, 3, 34, 35, 50, 51, 52].includes(o.k) ? (!isWaterTool(o.k) || (o.rad == null || Number.isFinite(o.rad) && o.rad >= 0.65 && o.rad <= (o.shape === "round" ? 42 : 9)) && (o.water == null || Number.isFinite(o.water))) && Array.isArray(o.p) && o.p.length >= 2 && o.p.length < 4e3 && o.p.every((p) => Array.isArray(p) && p.length === 2 && p.every((u) => Number.isFinite(u) && abs(u) < 250)) : [o.x, o.z, o.h, o.s, o.a].every(Number.isFinite) && Number.isInteger(o.h) && o.h >= 0 && o.h < roofs.length && (o.sx == null || Number.isFinite(o.sx) && o.sx > 0 && o.sx <= 3.1) && (o.sy == null || Number.isFinite(o.sy) && o.sy > 0 && o.sy <= 3.1) && o.s >= 0.3 && o.s < 3));
  }
  $("load").onchange = async (e) => {
    try {
      let file = e.target.files[0];
      if (!file) return;
      if (file.size > 12e6) throw 0;
      let data = JSON.parse(await file.text());
      if (!valid(data)) throw 0;
      record();
      state = data;
      plotMark = !data.length;
      $("showPlot").checked = plotMark;
      rebuild();
      group(0);
      home();
      save();
      info.close();
      notify("Simpanan dibuka");
    } catch {
      $("status").textContent = "Pilih berkas JSON simpanan Lembah.";
    }
    e.target.value = "";
  };
  for (let id of ["lakeStart8", "lantern7", "cloud", "fairy", "empty", "village", "royal", "garden"]) $(id).onclick = () => {
    record();
    angle = 0;
    ink = 0;
    start(id);
    rebuild();
    home();
    group(0);
    save();
    info.close();
  };
  const ring = new A.Mesh(new A.RingGeometry(0.974, 1, 64), new A.MeshBasicMaterial({ color: 16774858, depthTest: false, transparent: true, opacity: 0.82, side: A.DoubleSide }));
  ring.rotation.x = -pi / 2;
  ring.visible = false;
  ring.renderOrder = 10;
  scene.add(ring);
  const marker = new A.Box3Helper(new A.Box3(), 16768380);
  marker.material.transparent = true;
  marker.material.opacity = 0.89;
  marker.material.depthTest = false;
  marker.visible = false;
  marker.renderOrder = 15;
  scene.add(marker);

  function fromPointer(e) {
    ray.setFromCamera({ x: e.clientX / W * 2 - 1, y: 1 - e.clientY / H * 2 }, cam);
  }
  // Intersect the actual height field, even if the camera points exactly at a seam.
  // The planes x = i, z = j and x + z = k split the surface into its triangles.

  function groundPick(e) {
    fromPointer(e);
    let a = ray.ray.origin, u = ray.ray.direction, t = 0, end = cam.far;
    for (let [origin, d, lo, hi] of [[a.x, u.x, -192, 192], [a.z, u.z, -192, 192], [a.y, u.y, -7.001, 16.001]]) {
      if (abs(d) < 1e-10) {
        if (origin < lo || origin > hi) return null;
        continue;
      }
      let l = (lo - origin) / d, h = (hi - origin) / d;
      t = max(t, min(l, h));
      end = min(end, max(l, h));
      if (t > end) return null;
    }
    function delta(t2) {
      return a.y + t2 * u.y - height(a.x + t2 * u.x, a.z + t2 * u.z);
    }
    function next(o, d) {
      if (abs(d) < 1e-10) return Infinity;
      let p = (o + d * t) * 2;
      return ((d > 0 ? floor(p + 1e-9) + 1 : ceil(p - 1e-9) - 1) * 0.5 - o) / d;
    }
    let x = next(a.x, u.x), z = next(a.z, u.z), b = next(a.x + a.z, u.x + u.z);
    let dx = 0.5 / abs(u.x), dz = 0.5 / abs(u.z), db = 0.5 / abs(u.x + u.z), above = delta(t);
    for (let i = 0; i < 3200 && t <= end; i++) {
      let t2 = min(x, z, b, end), after = delta(t2);
      if (above >= -1e-7 && after <= 1e-7) {
        let k = t + (t2 - t) * clamp(above / max(1e-12, above - after), 0, 1);
        return [clamp(a.x + k * u.x, -189, 189), clamp(a.z + k * u.z, -189, 189)];
      }
      if (t2 >= end) break;
      t = t2;
      above = after;
      if (x <= t + 1e-9) x += dx;
      if (z <= t + 1e-9) z += dz;
      if (b <= t + 1e-9) b += db;
    }
    return null;
  }

  function hit(e) {
    fromPointer(e);
    let picks = [];
    for (let [obj, m] of active) {
      if (!m.visible) continue;
      if (!obj.p && ray.ray.distanceSqToPoint(m.position) > (23 * obj.s * max(1, obj.sx || 1, obj.sy || 1)) ** 2) continue;
      picks.push(m);
    }
    if (waterMesh && tool === 8) picks.push(waterMesh);
    if (tool === 8 || tool === 32) {
      for (let ch of chunks) if (ch.decor?.visible) picks.push(ch.decor);
    }
    let hits = ray.intersectObjects(picks, true), h = hits.find((q) => {
      if (q.object === waterMesh) return waterAt(q.point.x, q.point.z);
      if (q.object.userData.woodlot) return true;
      let k = q.object.parent?.userData?.item?.k;
      if (k === void 0 || !q.object.visible) return false;
      if (k !== 3) return true;
      return q.uv?.x <= 1 && q.point.y >= height(q.point.x, q.point.z) - 0.05;
    });
    if (h && h.object === waterMesh) {
      let koi = hits.find((q) => q.object.parent?.userData?.item?.k === 55 && q.distance - h.distance < 1.7 && waterAt(q.point.x, q.point.z));
      if (koi) h = koi;
    }
    if (!h) return tool === 8 ? pathHit(groundPick(e)) : {};
    if (tool === 8 || tool === 32) {
      let p = groundPick(e);
      if (p && h.object !== waterMesh && h.object.parent?.userData?.item?.k !== 55 && h.distance > cam.position.distanceTo(new V(p[0], height(...p), p[1])) + 0.18) return {};
    }
    if (h.object.userData.woodlot) {
      let d = h.object.userData;
      return { wild: d.anchors[d.ids[h.faceIndex]]?.tree, point: h.point, i: -1 };
    }
    if (h.object === waterMesh) return { o: waterSource(h.point.x, h.point.z), i: -1, point: h.point };
    let g = h.object.parent, o = g.userData.item, i = h.object === g.userData.details || h.object === g.userData.farMesh ? h.object.userData.ids[h.faceIndex] : -1;
    return { g, o, i, point: h.point };
  }

  function target(e, door, ignored = null) {
    let kind = ignored?.kind || (!ignored && [36, 37].includes(tool) ? tool : door ? 29 : 30);
    fromPointer(e);
    let best = null, nearest = Infinity;
    for (let [o, g] of active) {
      let fs = g.userData.faces;
      if (!g.visible || !fs.length) continue;
      if (!o.p && ray.ray.distanceToPoint(g.position) > o.s * 23 * max(1, o.sx || 1, o.sy || 1)) continue;
      let r = ray.ray.clone().applyMatrix4(g.matrixWorld.clone().invert()), dir = r.direction, org = r.origin;
      for (let i = 0; i < fs.length; i++) {
        let f = fs[i], x = org.x - f.x, z = org.z - f.z, u, d;
        if (f.roof) {
          if (door || kind === 36) continue;
          let slope = sin(f.a) * f.rise / f.half, den = dir.y + dir.x * slope;
          if (den > -1e-4) continue;
          d = (f.low + f.rise - org.y - slope * x) / den;
          u = -(z + dir.z * d) * sin(f.a);
        } else if (kind == 37) continue;
        else if (f.r) {
          let a = dir.x ** 2 + dir.z ** 2, b = x * dir.x + z * dir.z, disc = b * b - a * (x * x + z * z - f.r * f.r);
          if (disc < 0 || a < 1e-7) continue;
          d = (-b - sqrt(disc)) / a;
          u = atan2(x + dir.x * d, z + dir.z * d) * f.r;
        } else {
          let den = dir.x * sin(f.a) + dir.z * cos(f.a);
          if (den > -1e-3) continue;
          d = -(x * sin(f.a) + z * cos(f.a)) / den;
          u = (x + dir.x * d) * cos(f.a) - (z + dir.z * d) * sin(f.a);
          if (abs(u) > f.w / 2 + 0.09) continue;
          u = f.path ? 0 : clamp(u, -f.w / 2 + (door ? 0.7 : 0.56), f.w / 2 - (door ? 0.7 : 0.56));
        }
        let y = org.y + dir.y * d, worldD = r.at(d, new V()).applyMatrix4(g.matrixWorld).distanceTo(ray.ray.origin);
        if (d < 0 || worldD >= nearest || y < f.low - 0.22 || y > f.low + f.h + 0.1) continue;
        if (f.roof) {
          if (abs(u) > f.w / 2 - 0.16 || f.h < 1.25) continue;
          u = clamp(u, -f.w / 2 + 0.59, f.w / 2 - 0.59);
        }
        if (f.h < (door ? 2.32 : kind == 36 ? 1.12 : 1.38)) continue;
        y = clamp(y, f.low + (door ? 1.07 : kind == 36 ? 0.48 : 0.76), f.low + f.h - (door ? 1.24 : kind == 36 ? 0.39 : 0.77));
        if (door && y - f.low < 1.9) y = f.low + 1.07;
        let pos = pose(f, u, y), bad = (o.fix || []).some((w) => {
          if (w === ignored || !f.path && w.f !== i) return false;
          w = fixedOn(w, fs[w.f]);
          if (abs(w.y - y) > (kind == 36 ? 0.41 : door ? 1.04 : 0.62) + (w.kind == 36 ? 0.41 : w.door ? 1.04 : 0.62)) return false;
          let f2 = fs[w.f];
          if (!f2 || f2.h <= 0) return false;
          let pp = pose(f2, w.u, w.y);
          if (f.path && cos(pp.a - pos.a) < 0.15) return false;
          return hypot(pp.x - pos.x, pp.z - pos.z) < (kind == 36 ? 0.16 : door ? 0.62 : 0.46) + (w.kind == 36 ? 0.16 : w.door ? 0.62 : 0.46);
        });
        let option = kind === 30 ? ignored ? ignored.design : casement : void 0;
        nearest = worldD;
        best = { o, g, w: { f: i, u, y, door, kind, design: option }, f, bad };
      }
    }
    return best;
  }
  // Keep the outline visible in the light graphics mode, even without the full ghost model.
  const boundaryGeo = new A.BufferGeometry(), boundaryPos = new A.BufferAttribute(new Float32Array(3 * 512), 3);
  boundaryGeo.setAttribute("position", boundaryPos);
  const boundary = new A.LineSegments(boundaryGeo, new A.LineBasicMaterial({ color: 16773053, transparent: true, opacity: 0.94, depthWrite: false, depthTest: false }));
  boundary.frustumCulled = false;
  boundary.renderOrder = 21;
  boundary.visible = false;
  scene.add(boundary);

  function drawBoundary(o, bad) {
    let shape = silhouette(o), i = 0;
    for (let { p } of shape.parts) {
      for (let j = 0; j < p.length; j++) {
        let [x, z] = p[j], [u, v2] = p[(j + 1) % p.length], n = clamp(ceil(hypot(u - x, v2 - z) / 0.64), 1, 25);
        for (let a = 0; a < n && i + 1 < boundaryPos.count; a++) {
          for (let b of [a, a + 0.68]) {
            let X = mix(x, u, b / n), Z = mix(z, v2, b / n);
            boundaryPos.setXYZ(i++, X, height(X, Z) + 0.12, Z);
          }
        }
      }
    }
    boundary.material.color.set(bad ? 16737875 : 16774087);
    boundaryPos.needsUpdate = true;
    boundaryGeo.setDrawRange(0, i);
    boundary.visible = true;
  }

  function nightView() {
    let t = state.find((o) => o.k === 18 && o.x > 0) || state.find((o) => [18, 1, 47].includes(o.k)) || state.find((o) => built(o.k));
    fold();
    if (!t) {
      notify("Bangun menara atau rumah untuk dilihat dari dekat.");
      return;
    }
    aim.set(t.x, 0, t.z + 0.97 * t.s / 0.545);
    zoom = clamp(12 * t.s / 0.545, 10, 46);
    pitch = 0.38;
    az = t.a + 0.07;
    clock = 20;
    shadow = true;
    lastLightUpdate = -200;
    light();
    save();
  }

  function roofUnderPointer(e, p) {
    fromPointer(e);
    let groundDistance = p ? cam.position.distanceTo(new V(p[0], height(...p), p[1])) : Infinity;
    for (let [o, g] of active) {
      if (!built(o.k) || !g.visible) continue;
      let mesh = g.userData.shell;
      if (ray.intersectObject(mesh, false)[0]?.distance < groundDistance) return true;
    }
    return false;
  }

  function overCanopy(o) {
    let shape = silhouette(o);
    if (shape.x0 > -15 && shape.x1 < 15 && shape.z0 > -15 && shape.z1 < 15) return false;
    for (let ch of chunks) {
      if (!ch.decor || !ch.decor.visible || ch.x + 15 < shape.x0 || ch.x - 15 > shape.x1 || ch.z + 15 < shape.z0 || ch.z - 15 > shape.z1) continue;
      for (let anchor of ch.decor.userData.anchors) if (clash(shape, silhouette(anchor.tree))) return true;
    }
    return false;
  }
  let ghost = null, planning = null, planKey = "";
  const planMat = new A.MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: true, opacity: 0.42, depthWrite: false, side: A.FrontSide });

  function hidePlan() {
    frameBeam.visible = false;
    boundary.visible = false;
    if (planning) planning.visible = false;
  }
  // One instanced timber preview. Dragging changes matrices, never the final meshes.
  const frameBeam = new A.InstancedMesh(new A.BoxGeometry(1, 1, 1), new A.MeshLambertMaterial({ color: "#eab471", emissive: "#45220c" }), 142);
  frameBeam.visible = false;
  frameBeam.frustumCulled = false;
  scene.add(frameBeam);

  function framing6(o, bad = false) {
    let { w, d, r, h, l, round: round2, style } = plan6(o), p = h + l, M = frameBeam, b = new A.Object3D(), axis = new V(0, 1, 0);
    M.visible = true;
    M.count = 0;
    function join(A0, B, t = 0.09) {
      let a = new V(...A0), c = new V(...B);
      b.position.copy(a).lerp(c, 0.5);
      b.scale.set(t, c.distanceTo(a), t);
      b.quaternion.setFromUnitVectors(axis, c.sub(a).normalize());
      b.updateMatrix();
      M.setMatrixAt(M.count++, b.matrix);
    }
    let N2 = round2 ? 12 : 4;
    function point(i, y) {
      return round2 ? [w * 0.5 * sin(i * T / N2), y, w * 0.5 * cos(i * T / N2)] : [[-1, 1, 1, -1][i % 4] * w * 0.5, y, [-1, -1, 1, 1][i % 4] * d * 0.5];
    }
    for (let j = 0; j < N2; j++) {
      join(point(j, 0), point(j, p), 0.127);
      for (let k of [l, l + h * 0.49, p]) join(point(j, k), point(j + 1, k));
      let a = point(j, p);
      if (style < 2 || round2 && style === 3) join(a, [0, p + r, style === 1 || round2 ? 0 : a[2]]);
      if (!round2) {
        let c = point(j + 1, p);
        join([(a[0] + c[0]) / 2, l, (a[2] + c[2]) / 2], [(a[0] + c[0]) / 2, p, (a[2] + c[2]) / 2]);
        join(point(j, l), [(a[0] + c[0]) / 2, p, (a[2] + c[2]) / 2], 0.057);
      }
    }
    if (!round2 && style === 0) join([0, p + r, -d / 2], [0, p + r, d / 2], 0.128);
    M.instanceMatrix.needsUpdate = true;
    M.material.color.set(bad ? "#fb4838" : "#edb873");
    M.scale.set(o.s * (o.sx || 1), o.s * (o.sy || 1), o.s);
    M.position.set(o.x, active.get(o)?.position.y ?? height(o.x, o.z), o.z);
    M.rotation.y = o.a || 0;
    drawBoundary(o, bad);
  }

  function buildNow6(o, g, start2 = performance.now(), delay = 0) {
    let a = g.userData, m = a.shell.geometry, p = m.attributes.position;
    if (a.phase6) rise6(g, Infinity);
    if (!m.boundingBox) m.computeBoundingBox();
    let wall2 = o.k === 2, time = wall2 ? 550 + min(840, (a.tops?.length || 0) * 16) : 850;
    let wallTimes = null;
    if (wall2 && drag?.o === o && drag.mode === "place") {
      let n = m.attributes.position.count;
      wallTimes = drag.times6 ??= [];
      let count2 = a.shell.userData.anchors.length;
      if (wallTimes.length > count2) wallTimes.length = count2;
      let previous = wallTimes.length;
      for (let j = previous; j < count2; j++) wallTimes.push(start2 + min(365, (j - previous) * 13));
      time = max(95, wallTimes[count2 - 1] + 335 - start2);
    }
    let rest = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) rest[i] = p.getY(i);
    let eaves2 = crafted(o) ? plan6(o).h + (o.lift || 0) : m.boundingBox.max.y * 0.6;
    a.phase6 = { start: start2 + delay, hadFoot: !!a.foot?.visible, wall: wall2, wallTimes, time, rest, hi: m.boundingBox.max.y, eaves: eaves2 };
    rise6(g, start2);
  }

  function rise6(g, t) {
    let a = g.userData, { start: start2, wall: wall2, wallTimes, time, rest, hi, eaves: eaves2 } = a.phase6;
    let u = clamp((t - start2) / time, 0, 1), p = a.shell.geometry.attributes.position;
    let ease = (x) => {
      x = clamp(x, 0, 1);
      return x * x * (3 - 2 * x);
    };
    let top = eaves2 * ease(u / 0.58) + (hi - eaves2) * ease((u - 0.46) / 0.54);
    if (wall2) {
      let list = a.shell.userData.anchors;
      for (let i = 0; i < list.length; i++) {
        let pt = list[i], k = wallTimes ? ease((t - wallTimes[i]) / 335) : ease((u - i / list.length * 0.6) / 0.4), end = list[i + 1]?.start ?? p.count;
        for (let j = pt.start; j < end; j++) p.array[j * 3 + 1] = k === 1 ? rest[j] : pt.y + (rest[j] - pt.y) * k - 0.23 * (1 - k);
      }
    } else {
      for (let j = 0; j < rest.length; j++) p.array[j * 3 + 1] = u === 1 ? rest[j] : min(rest[j], top - 0.33 * (1 - u));
    }
    p.needsUpdate = true;
    for (let m of g.children) {
      if (m === a.shell) m.visible = !!wallTimes || u > 4e-3;
      else if (m === a.foot) m.visible = !!a.phase6.hadFoot && u > 0.01;
      else if (m === a.details) {
        m.visible = u > 0.52;
        m.position.y = -0.42 * (1 - ease((u - 0.52) / 0.32));
      } else if (m === a.farMesh) m.visible = false;
      else if (!m.isPoints || m !== a.halo) m.visible = u > 0.85;
    }
    if (u >= 1) {
      delete a.phase6;
      g.updateMatrixWorld(true);
      shadow = true;
    }
  }

  function finish6() {
    for (let g of active.values()) if (g.userData.phase6) rise6(g, Infinity);
  }

  function replay6() {
    finish6();
    let items = [...active].filter(([o]) => shelter.includes(o.k) || o.k === 2).sort(([a], [b]) => (a.z ?? a.p[0][1]) - (b.z ?? b.p[0][1]));
    if (!items.length) {
      notify("Buat tembok atau bangunan dahulu.");
      return;
    }
    let t = performance.now(), group2 = items.slice(0, 80);
    group2.forEach(([o, g], i) => buildNow6(o, g, t, i * min(445, 11400 / group2.length)));
    fold();
    setSelected(null);
    hidePlan();
    if (items.length > 80) notify("Menampilkan 80 bangunan pertama dari utara.");
  }

  function guide(p, invalid) {
    if (p && crafted({ k: tool })) {
      if (planning) planning.visible = false;
      framing6(stamp ? { ...stamp, x: p[0], z: p[1] } : thing(tool, ...p), invalid);
      return;
    }
    frameBeam.visible = false;
    if (!p || !shelter.includes(tool) || quality === 0 && !design7(tool)) {
      hidePlan();
      return;
    }
    let id = tool + "." + ink + "." + (stamp ? stamp.h : "");
    if (id !== planKey || !planning) {
      dispose(planning);
      let temp = stamp ? JSON.parse(JSON.stringify(stamp)) : thing(tool, 0, 0);
      planning = makeObject(temp, !design7(tool));
      planning.traverse((m) => {
        if (m.isPoints) {
          m.visible = false;
          return;
        }
        if (m.isMesh) {
          m.material = planMat;
          m.castShadow = false;
          m.receiveShadow = false;
        }
      });
      planKey = id;
      scene.add(planning);
    }
    planMat.color.set(invalid ? 16729663 : 16777215);
    planMat.emissive.set(invalid ? 6949894 : 0);
    v.style.cursor = invalid ? "not-allowed" : "crosshair";
    planning.visible = true;
    let scale = stamp?.s || 1;
    planning.scale.set(scale * (stamp?.sx || 1), scale * (stamp?.sy || 1), scale);
    planning.position.set(p[0], height(...p), p[1]);
    planning.rotation.y = angle;
  }

  function preview(t) {
    dispose(ghost);
    ghost = null;
    if (!t) return;
    reset();
    fixture(t.f, t.w);
    ghost = flush(false);
    if (t.bad) {
      let attr = ghost.geometry.attributes.color;
      for (let j = 0; j < attr.count; j++) attr.setXYZ(j, 1, 0.025, 0.014);
    } else {
      let attr = ghost.geometry.attributes.color;
      for (let j = 0; j < attr.count; j++) attr.setXYZ(j, attr.getX(j) + 0.14, attr.getY(j) + 0.18, attr.getZ(j) + 0.04);
    }
    ghost.position.copy(t.g.position);
    ghost.rotation.copy(t.g.rotation);
    ghost.scale.copy(t.g.scale);
    scene.add(ghost);
  }

  function finishFixture(e) {
    let { o, i, door } = drag, t = target(e, door, o?.fix?.[i]);
    preview(null);
    if (!t || t.bad) {
      if (o) detailMesh(active.get(o), o);
      notify(t ? "Tempat sudah terisi. Cari bagian dinding yang kosong." : "Lepas di permukaan dinding.");
      return;
    }
    record();
    if (o) o.fix.splice(i, 1);
    (t.o.fix ??= []).push(t.w);
    if (o && o != t.o) detailMesh(active.get(o), o);
    detailMesh(t.g, t.o);
    t.g.updateMatrixWorld(true);
    save();
  }
  const previewLine = new A.Line(new A.BufferGeometry(), new A.LineDashedMaterial({ color: 8780543, depthTest: true, depthWrite: false, transparent: true, opacity: 0.93, dashSize: 0.28, gapSize: 0.16 }));
  previewLine.visible = false;
  previewLine.frustumCulled = false;
  previewLine.renderOrder = 22;
  scene.add(previewLine);

  function waterPreview(o) {
    let pts = o.p.map(([x, z]) => new V(x, height(x, z) + 0.14, z));
    let closed = loopCandidate(o);
    if (closed) pts.push(pts[0]);
    previewLine.geometry.dispose();
    previewLine.geometry = new A.BufferGeometry().setFromPoints(pts);
    previewLine.computeLineDistances();
    previewLine.material.color.set(closed ? 11992986 : o.k === 52 ? 16770460 : 8780543);
    previewLine.visible = true;
  }

  function snap(p) {
    for (let o of state) if (o.k == 2 && o !== drag?.o) {
      for (let q of [o.p[0], o.p.at(-1)]) if (hypot(q[0] - p[0], q[1] - p[1]) < 0.8) return q;
    }
    return p;
  }
  v.oncontextmenu = (e) => e.preventDefault();
  v.onwheel = (e) => {
    e.preventDefault();
    if (visit6) endTour6();
    zoomBy(exp(clamp(e.deltaY, -200, 200) * 128e-5));
  };
  let touches = new Map();

  function cancel() {
    hidePlan();
    boundary.visible = false;
    previewLine.visible = false;
    if (!drag) return;
    if (stroke) {
      sculptEnd(true);
      return;
    }
    if (drag.mode == "fix") {
      preview(null);
      if (drag.o) detailMesh(active.get(drag.o), drag.o);
    }
    if (drag.mode === "place") {
      state.pop();
      dispose(active.get(drag.o));
      active.delete(drag.o);
      if (isWaterTool(drag.o.k) || drag.o.k === 3) rebuildWater();
      if (isWaterTool(drag.o.k)) {
        previewLine.visible = false;
        $("wetValue").textContent = waterRadius.toFixed(1) + " m";
      }
      brushLine.visible = false;
    }
    if (drag.mode === "move" && drag.changed) {
      Object.assign(drag.o, drag.old);
      locate(active.get(drag.o), drag.o);
    }
    count();
    drag = null;
    ring.visible = false;
  }

  function touchInfo() {
    let [a, b] = [...touches.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, len: max(2, hypot(a.x - b.x, a.y - b.y)), a: atan2(a.y - b.y, a.x - b.x) };
  }
  v.onpointerdown = (e) => {
    if (visit6) {
      endTour6();
      return;
    }
    finish6();
    if (!pie.hidden) {
      pie.hidden = true;
      return;
    }
    hover = null;
    hidePlan();
    preview(null);
    ring.visible = false;
    v.setPointerCapture(e.pointerId);
    if (e.pointerType == "touch") {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size == 2) {
        cancel();
        drag = { mode: "pinch", ...touchInfo() };
        return;
      }
    }
    if (drag) return;
    fold();
    let x = e.clientX, y = e.clientY;
    if (e.button == 2 || e.altKey || tool == 9 || e.button == 1 || photo || keys[" "]) {
      drag = { mode: e.button == 2 || e.altKey ? "orbit" : "pan", x, y, d: 0 };
      return;
    }
    if (isBrush(tool)) {
      let p2 = groundPick(e);
      if (p2) sculptBegin(e, p2);
      else notify("Arahkan kuas ke dalam lembah.");
      return;
    }
    let { g, o, i = -1, point, wild } = [8, 29, 30, 31, 32, 33, 36, 37].includes(tool) ? hit(e) : {}, p = groundPick(e);
    if (wild) {
      if (tool === 8) cutTree(wild);
      else setSelected(wild);
      return;
    }
    if ([38, 40, 54, 55].includes(o?.k) && ![8, 33].includes(tool)) {
      love(e);
      return;
    }
    if (i >= 0 && [29, 30, 36, 37].includes(tool) && (o.fix[i].kind || (o.fix[i].door ? 29 : 30)) !== tool) i = -1;
    if (tool == 33) {
      colors(x, y, o);
      return;
    }
    if (tool == 8) {
      if (i >= 0) {
        record();
        o.fix.splice(i, 1);
        detailMesh(g, o);
        save();
      } else if (o) erase(o);
      else if (p) {
        let a = patches.findLast((b) => !b.cells && hypot(b.x - p[0], b.z - p[1]) < 3.1);
        if (a) erase(a);
      }
      return;
    }
    if (tool == 32 && i < 0) {
      if (o?.k == 2) {
        wallAt = wallPick(o, point);
        setSelected(o);
        return;
      }
      if (!o || o.p) {
        setSelected(null);
        if (o?.p) notify("Pilih bangunan, pohon, atau dekorasi.");
        return;
      }
      setSelected(o);
      if (p) drag = { mode: "move", o, offset: [o.x - p[0], o.z - p[1]], x, y };
      return;
    }
    if (i >= 0 && ![2, 3, 6, 7, 34, 35, 50, 51].includes(tool) || [29, 30, 31, 36, 37].includes(tool)) {
      if (i < 0 && tool == 31) {
        notify("Pegang pintu atau jendela yang sudah ada.");
        return;
      }
      let door = i >= 0 ? o.fix[i].door : tool == 29;
      drag = { mode: "fix", o: i >= 0 ? o : null, i, door, x, y };
      if (i >= 0) detailMesh(g, o, i);
      preview(target(e, door, o?.fix?.[i]));
      return;
    }
    if (!p) {
      notify("Pilih tanah di dalam lembah.");
      return;
    }
    if (tool === 35) {
      let top = hit(e).o;
      if (!dryClearance(...p) || shelter.includes(top?.k) && top.k !== 44) {
        notify("Mulai air di lahan terbuka, jauh dari bangunan.");
        return;
      }
    }
    if (tool === 52 && !hasWater) {
      notify("Tidak ada air untuk dikeringkan.");
      return;
    }
    let piece = [2, 3, 34, 35, 50, 51, 52].includes(tool) ? { k: tool, p: [tool == 2 ? snap(p) : p] } : stamp ? { ...JSON.parse(JSON.stringify(stamp)), x: p[0], z: p[1] } : thing(tool, ...p, 1, tool == 4 ? floor(Math.random() * 5) : ink);
    if (denied(piece)) return;
    if (outlines[piece.k] || barrier(piece.k) || [24, 39, 48, 38, 40, 54, 55].includes(piece.k)) {
      if (roofUnderPointer(e, p)) {
        notify("Klik tanah kosong di samping bangunan.");
        return;
      }
    }
    if (isWaterTool(tool)) {
      piece.rad = waterRadius;
      piece.shape = waterShape;
      if (tool === 35) piece.water = height(...p) + 0.16;
    }
    drag = { mode: "place", o: piece, x, y, before: snapshot() };
    state.push(piece);
    if (tool === 3) piece.width = roadWidth;
    if (crafted(piece)) {
      drag.frame6 = true;
      drag.proto = { ...piece };
      framing6(piece);
    } else if (isWaterTool(tool) || tool === 3) liveStroke(piece);
    else refresh(piece, true);
  };
  v.onpointermove = (e) => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!drag) {
      if (!photo) hover = { clientX: e.clientX, clientY: e.clientY };
      return;
    }
    if (stroke) {
      sculptMove(e);
      return;
    }
    let { mode, o } = drag, dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (mode == "pinch") {
      if (touches.size >= 2) {
        let n = touchInfo();
        zoomBy(drag.len / n.len);
        az += n.a - drag.a;
        pitch = clamp(pitch + (n.y - drag.y) * 5e-3, -0.135, 1.45);
        Object.assign(drag, n);
      }
      return;
    }
    if (mode == "orbit" || mode == "pan") {
      drag.x = e.clientX;
      drag.y = e.clientY;
      drag.d += hypot(dx, dy);
      if (mode == "orbit") {
        az -= dx * 67e-4;
        pitch = clamp(pitch + dy * 5e-3, -0.135, 1.45);
      } else pan(-dx * dist * 0.665 / H, -dy * dist * 0.65 / H / max(0.3, sin(tilt)));
      return;
    }
    if (mode == "fix") {
      preview(target(e, drag.door, o?.fix?.[drag.i]));
      return;
    }
    let p = groundPick(e);
    if (!p) return;
    let [x, z] = p;
    if (mode == "move") {
      if (hypot(dx, dy) < 4 && !drag.changed) return;
      let nx = clamp(x + drag.offset[0], -189, 189), nz = clamp(z + drag.offset[1], -189, 189);
      if (denied({ ...o, x: nx, z: nz }, o, drag)) {
        if (outlines[o.k]) drawBoundary({ ...o, x: nx, z: nz }, true);
        v.style.cursor = "not-allowed";
        return;
      }
      boundary.visible = false;
      v.style.cursor = "grabbing";
      if (!drag.changed) {
        drag.before = snapshot();
        drag.changed = true;
        drag.old = { ...o };
      }
      o.x = nx;
      o.z = nz;
      locate(active.get(o), o);
      return;
    }
    if (drag.frame6) {
      if (hypot(dx, dy) < 5) return;
      let base = drag.proto, a = o.a, X = x - o.x, Z = z - o.z, u = abs(X * cos(a) - Z * sin(a)), w = abs(X * sin(a) + Z * cos(a));
      let next = { ...base };
      if (!stamp && o.k === 0) {
        next.wx = clamp(2 * u / 4.96, 0.6, 2.5);
        next.wz = clamp(2 * w / 3.82, 0.67, 2.6);
      } else if (!stamp && o.k === 1) next.wx = clamp(hypot(X, Z) / 1.68, 0.68, 2.5);
      else next.s = clamp(base.s + hypot(u, w) / 6, 0.5, 2.3);
      let bad = denied(next, o, drag);
      framing6(next, bad);
      drag.bad6 = bad;
      if (!bad) Object.assign(o, next);
      return;
    }
    if (isWaterTool(o.k)) {
      waterMove(o, p);
      return;
    }
    if (o.p) {
      let q = o.p.at(-1);
      if (hypot(x - q[0], z - q[1]) > 0.48 && o.p.length < 3900) {
        o.p.push(p);
        if (o.k === 3) drag.fluid = true;
        else drag.queued = true;
      }
    } else if (hypot(dx, dy) > 4) {
      let scale = min(2.3, (stamp?.s || 1) + hypot(x - o.x, z - o.z) / 6);
      if (denied({ ...o, s: scale }, o, drag)) return;
      o.s = scale;
      locate(active.get(o), o);
    }
  };
  v.onpointerup = (e) => {
    touches.delete(e.pointerId);
    if (!drag) return;
    if (stroke) {
      sculptMove(e);
      sculptEnd();
      return;
    }
    let { mode, o } = drag;
    if (!photo && mode == "orbit" && drag.d < 6) {
      let q = hit(e);
      if (q.o?.k === 2 || crafted(q.o)) {
        if (q.o.k === 2) wallAt = wallPick(q.o, q.point);
        group(0);
        setSelected(q.o);
      } else colors(e.clientX, e.clientY, q.o);
    }
    if (mode == "fix") {
      if (o && hypot(drag.x - e.clientX, drag.y - e.clientY) < 3) {
        preview(null);
        if (tool === 30 && drag.i >= 0 && !o.fix[drag.i].door) {
          if (o.fix[drag.i].design !== casement) {
            record();
            o.fix[drag.i].design = casement;
            save();
          }
        } else notify("Seret komponen ini ke bagian dinding yang kosong.");
        detailMesh(active.get(o), o);
      } else finishFixture(e);
    }
    if (mode == "place") {
      if (drag.frame6) {
        hidePlan();
        if (drag.bad6 || denied(o, o, drag)) {
          cancel();
          return;
        }
        refresh(o, true);
      }
      brushLine.visible = previewLine.visible = false;
      if (isWaterTool(o.k)) {
        let last2 = groundPick(e);
        if (last2) waterMove(o, last2);
        sealWater(o);
        brushLine.visible = false;
        previewLine.visible = false;
        $("wetValue").textContent = waterRadius.toFixed(1) + " m";
      }
      if (o.k === 3) {
        let p = groundPick(e), q = o.p.at(-1);
        if (p && hypot(p[0] - q[0], p[1] - q[1]) > 0.11 && o.p.length < 3900) o.p.push(p);
      }
      if (o.p) {
        if (o.p.length == 1) {
          let [x, z] = o.p[0];
          o.p.push([x + (isWaterTool(o.k) || o.k === 3 ? 0.025 : 3.6), z]);
        }
        if (o.k == 2) o.p[o.p.length - 1] = snap(o.p.at(-1));
        if (o.k !== 3 && !isWaterTool(o.k) && o.p.length == 2 && hypot(o.p[0][0] - o.p[1][0], o.p[0][1] - o.p[1][1]) < 0.1) o.p[1] = [o.p[0][0] + 1, o.p[0][1]];
        if (barrier(o.k)) {
          sampleCache.delete(o);
          if (denied(o)) {
            cancel();
            return;
          }
        }
        refresh(o, o.k === 2);
        if (o.k == 3 || o.k == 50) relink();
      }
      record(drag.before);
      terrain(o, false);
      if (o.k == 2) {
        wallAt = Math.floor((active.get(o)?.userData.tops?.length || 1) * 0.5);
        setSelected(o);
      } else if (shelter.includes(o.k)) setSelected(o);
      save();
    }
    if (mode === "move") {
      boundary.visible = false;
      v.style.cursor = "crosshair";
    }
    if (mode == "move" && drag.changed) {
      record(drag.before);
      terrain(drag.old, false);
      terrain(o, false);
      save();
    }
    drag = null;
  };
  v.onpointercancel = (e) => {
    touches.delete(e.pointerId);
    cancel();
  };
  v.onpointerleave = () => {
    if (!stroke) brushLine.visible = false;
    hidePlan();
    hover = null;
    ring.visible = false;
    if (!drag) preview(null);
  };
  onkeydown = (e) => {
    if (info.open || settings.open || book7.open) return;
    if (e.key.toLowerCase() === "b" && !e.ctrlKey && !e.altKey) {
      open7();
      return;
    }
    let k = e.key.toLowerCase();
    if (visit6) {
      if (k === "escape" || k === " ") endTour6();
      return;
    }
    keys[k] = true;
    if (e.ctrlKey && ["z", "y"].includes(k)) e.preventDefault();
    if (k == "escape") {
      if (handleDrag) {
        commit6(true);
        return;
      }
      let was = !!drag;
      clean(false);
      cancel();
      setSelected(null);
      pie.hidden = true;
      if (!was) group(0);
    }
    if (drag || handleDrag) return;
    if (k == "r" && !e.repeat) rotate();
    if (k === "g" && !e.repeat && !e.ctrlKey && !e.altKey) quickGraphics();
    if (k === "l" && !e.repeat && !e.ctrlKey && !e.altKey) cycleView8();
    if (k == "home") home();
    if (k == "m" && !e.repeat) $("mapbtn").click();
    if (e.ctrlKey && k == "z") back(past, future);
    if (e.ctrlKey && k == "y") back(future, past);
    if (k == "delete" && selected) erase(selected);
  };
  onkeyup = (e) => keys[e.key.toLowerCase()] = false;
  onblur = () => {
    keys = {};
    touches.clear();
    commit6(true);
    cancel();
  };
  // The tour animates the actual editable meshes. It never stores a second scene.
  let visit6 = null;
  const book7 = $("book7");
  let filter7 = -1, index7 = -1, view7 = null;

  function redraw7() {
    let grid = $("tiles7");
    grid.replaceChildren();
    for (let b of $("genres7").children) b.setAttribute("aria-pressed", String(+b.dataset.family === filter7));
    plans7.forEach(([name, w, d, c, family, detail], i) => {
      if (filter7 >= 0 && family !== filter7) return;
      let b = document.createElement("button"), k = 56 + i;
      b.dataset.kind = k;
      b.style.setProperty("--color", ["#c3d4c2", "#e7c7ba", "#efd29e", "#c6d4a9", "#c7d3db"][family]);
      b.innerHTML = '<figure><img src="' + (thumbs[k] || "") + '" draggable="false" alt=""></figure><b>' + name + "</b><small>" + detail + "</small>";
      b.onclick = () => {
        book7.close();
        fold();
        select(k);
        tab = 0;
        chooseBar();
        ink = c;
        angle = 0;
        $("badge7").firstElementChild.textContent = name;
        if (pitch < 0.151) pitch = 0.61;
        if (dist > 108) zoom = clamp(max(w, d) * 10, 56, 98);
      };
      grid.append(b);
    });
    grid.scrollTop = 0;
  }
  ;
  ["Semua", ...families7].forEach((name, i) => {
    let b = document.createElement("button");
    b.dataset.family = i - 1;
    b.textContent = name;
    b.onclick = () => {
      filter7 = i - 1;
      redraw7();
    };
    $("genres7").append(b);
  });

  function open7() {
    if (drag || handleDrag || photo || settings.open || info.open || book7.open) return;
    keys = {};
    hover = null;
    fold();
    hidePlan();
    preview(null);
    finish6();
    pie.hidden = true;
    ring.visible = false;
    redraw7();
    book7.showModal();
  }
  $("open7").onclick = open7;
  $("close7").onclick = () => book7.close();
  book7.onclick = (e) => {
    if (e.target !== book7 || e.detail === 0) return;
    let b = book7.getBoundingClientRect();
    if (e.clientX < b.x || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) book7.close();
  };
  $("show7").onclick = () => {
    if (!state.length) {
      $("lantern7").click();
      index7 = -1;
    }
  };
  $("find7").onclick = () => {
    let list = state.filter((o2) => design7(o2.k)).sort((a, b) => Number(b.k === 62) - Number(a.k === 62));
    if (!list.length) return;
    let o = list[index7 = (index7 + 1) % list.length];
    group(0);
    view7 = o;
    aim.set(o.x, 0, o.z);
    az = o.a + 0.317;
    pitch = 0.457;
    zoom = clamp(max(...design7(o.k).slice(1, 3)) * o.s * (o.k === 62 ? 3.57 : 6.21) * max(1, 1.35 / cam.aspect), 16, 115);
    notify(labels[o.k] + "  ·  " + (index7 + 1) + " / " + list.length);
  };
  $("orient7").onclick = () => rotate();
  $("cancel7").onclick = () => group(0);

  function extras7() {
    let place = !!design7(tool);
    $("badge7").hidden = !place || !!selected || photo || !pops.hidden;
    $("tourLake8").hidden = place || tool !== 32 || !!drag || !pops.hidden;
    let caption8 = state.length ? pitch < 0.151 ? "Lihat atas" : "Panorama" : "Danau Awan";
    if ($("tourLake8").textContent !== caption8) $("tourLake8").textContent = caption8;
    $("show7").hidden = state.length > 0 || place || !!drag || tool !== 32;
    $("find7").hidden = place && !selected || !state.some((o) => design7(o.k));
    $("townbar").hidden = !!drag || !!handleDrag || isBrush(tool) || isWaterTool(tool) || tool === 30 || tool === 3;
  }

  function stage6() {
    extras7();
    $("watch6").hidden = !!(state.length || photo || drag || handleDrag || tool !== 32 || !pops.hidden);
  }

  function tour6() {
    if (visit6 || state.length && !state[0]?.cloud6) return;
    if (!state.length) $("cloud").click();
    group(0);
    clean(true);
    finish6();
    let base = performance.now(), delay = 0, hero = state.find((o) => o.k === 0 && o.lift);
    for (let [o, g] of active) {
      if (!shelter.includes(o.k) && o.k !== 2) continue;
      let pause = o.k === 44 ? 480 : o === hero ? 5360 : o.k === 2 ? 1840 + delay++ % 4 * 335 : 7210 + delay++ % 16 * 420;
      buildNow6(o, g, base, pause);
    }
    visit6 = { last: base, start: base, time: 0, clock, auto, hero };
    $("watch6").hidden = $("exitCam").hidden = true;
    $("tour6").hidden = false;
    keys = {};
    auto = false;
    shot6(base);
    camera(1);
  }

  function endTour6() {
    let v2 = visit6;
    if (!v2) return;
    visit6 = null;
    clock = v2.clock;
    auto = v2.auto;
    finish6();
    hidePlan();
    clean(false);
    play();
    home();
    $("tour6").hidden = true;
    shadow = true;
  }

  function shot6(t) {
    let v2 = visit6;
    if (!v2) return;
    let speed = clamp(t - v2.last, 0, 135);
    v2.last = t;
    v2.time += speed;
    let u = v2.time / 1e3;
    if (u >= 24) {
      endTour6();
      return;
    }
    const keys2 = [
      [0, 0.5, 10, 40, 0.64, 0.44, 8],
      [2.5, -1, 5, 36, 0.53, 0.33, 9.6],
      [4.6, -5.99, -0.32, 29, 0.43, 0.22, 10.7],
      [6.9, -5.99, -0.46, 30, 0.41, 0.11, 11.7],
      [10, -2, -4.65, 48, 0.49, -0.23, 13.5],
      [14, 1.6, -0.31, 61, 0.48, -0.38, 16.7],
      [17.5, 0.15, 2.5, 56, 0.51, -0.04, 17.98],
      [21, -0.25, 1.97, 60, 0.49, 0.25, 20.4],
      [24, -0.51, 1.84, 61, 0.495, 0.275, 21.21]
    ];
    let n = keys2.findIndex((a2) => a2[0] > u), b = keys2[n], a = keys2[n - 1], k = (u - a[0]) / (b[0] - a[0]);
    let values = a.map((s, j) => mix(s, b[j], k));
    aim.x = values[1];
    aim.z = values[2];
    zoom = values[3] * clamp(1.38 / cam.aspect, 1, 1.48);
    pitch = values[4];
    az = values[5];
    clock = values[6];
    if (v2.hero && u > 3.55 && u < 5.69) {
      framing6(v2.hero);
      boundary.visible = false;
    } else frameBeam.visible = false;
    $("chapter6").textContent = u < 1.83 ? "Jembatan batu" : u < 3.62 ? "Tembok dan kebun" : u < 5.37 ? "Kerangka kayu" : u < 7 ? "Kolom, dinding, lalu atap" : u < 14.2 ? "Desa di bukit" : u < 17.8 ? "Senja di Serambi Awan" : "Lentera malam";
    $("progress6").style.width = 100 * u / 24 + "%";
  }
  $("watch6").onclick = tour6;
  $("leave6").onclick = endTour6;

  function boot() {
    let data;
    try {
      data = JSON.parse(localStorage.getItem(key) ?? localStorage.getItem("LembahPeri3D_v7") ?? localStorage.getItem("LembahPeri3D_v6") ?? localStorage.getItem("LembahPeri3D_v5"));
    } catch {
    }
    if (data && valid(data.state)) {
      state = data.state;
      cloudLevel8 = data.cloudLevel8 ?? 0.6;
      ageLevel8 = data.ageLevel8 ?? 0.88;
      gradeLevel8 = data.gradeLevel8 ?? 0.77;
      reflect8 = data.reflect8 ?? true;
      plotMark = data.plotMark ?? !state.length;
      $("showPlot").checked = plotMark;
      weather = data.weather ?? 0;
      air = data.air ?? 0.95;
      haze = data.haze ?? 1;
      clock = data.clock;
      auto = data.auto;
      quality = data.quality;
      aim.set(data.x, 2, data.z);
      zoom = data.zoom;
      az = data.az;
      pitch = data.pitch;
    } else {
      start("empty");
      home();
    }
    dist = zoom;
    tilt = pitch;
    yaw = az;
    focus.copy(aim);
    graphics();
    setSeason();
    group(0);
    play();
    paths7();
    stage6();
    camera(1);
    backdrop();
    updateChunks();
    light();
    shine();
    draw8();
    $("boot").hidden = true;
  }
  let last = 0, chunkTick = 0, oldFocus = new V(), oldZoom = 0;
  let lostContext = false;
  v.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    lostContext = true;
    cancel();
    save();
    $("boot").textContent = "Grafis terhenti. Menunggu browser memulihkan tampilan…";
    $("boot").hidden = false;
  });
  v.addEventListener("webglcontextrestored", () => {
    lostContext = false;
    quality = 0;
    forceMirror8 = true;
    graphics();
    shadow = true;
    $("boot").hidden = true;
    notify("Tampilan pulih dalam mode ringan.");
  });

  function frame(t) {
    if (lostContext || document.hidden) {
      last = t;
      requestAnimationFrame(frame);
      return;
    }
    let elapsed = min(1, (t - last) / 1e3), dt = min(0.105, elapsed);
    last = t;
    if (!info.open && !settings.open && !book7.open) {
      stage6();
      if (visit6) shot6(t);
      apply6();
      monitorFrames(elapsed, t);
      if (visualQueue.length) updateBudgetedModels();
      if (drag?.fluid) {
        liveStroke(drag.o);
        drag.fluid = false;
      }
      if (drag?.queued && (!drag.lastBuild || t - drag.lastBuild > (isWaterTool(drag.o.k) ? 115 : 48))) {
        if (barrier(drag.o.k) && blocked(drag.o)) {
          waterPreview(drag.o);
          previewLine.material.color.set(16731191);
          let last2 = active.get(drag.o);
          if (last2) last2.visible = false;
        } else if (!isWaterTool(drag.o.k)) {
          previewLine.visible = false;
          refresh(drag.o, drag.o.k === 2);
        }
        drag.lastBuild = t;
        drag.queued = false;
      }
      sculptFrame(t);
      if (auto && !$("sun").matches(":active")) clock = (clock + elapsed / 15) % 24;
      let before = cam.position.clone();
      if (!stroke && !handleDrag && (!drag || drag.mode === "pan" || drag.mode === "orbit" || drag.mode === "pinch")) camera(dt);
      if (!visit6 && !hover && !drag && cam.position.distanceToSquared(before) > 1e-5) {
        brushLine.visible = false;
        hidePlan();
        ring.visible = false;
        preview(null);
      }
      if (t - chunkTick > 120 || shadow) {
        chunkTick = updateChunks(true) ? t - 121 : t;
        if (!mapPanel.hidden) mapDraw();
      }
      if (hover && !drag && !photo) {
        if ([29, 30, 31, 36, 37].includes(tool)) {
          let h = hit(hover);
          v.style.cursor = h.i >= 0 ? "grab" : "crosshair";
          let t2 = h.i >= 0 && (h.o.fix[h.i].kind || (h.o.fix[h.i].door ? 29 : 30)) === tool ? null : target(hover, tool == 29);
          if (tool != 31) preview(t2);
        } else v.style.cursor = tool == 9 ? "move" : "crosshair";
        let p = groundPick(hover), candidate = p && (stamp ? { ...stamp, x: p[0], z: p[1] } : thing(tool, ...p));
        let invalid = false;
        if (candidate && (outlines[tool] || barrier(tool) || [24, 39, 48, 38, 40, 54, 55].includes(tool))) {
          if (barrier(tool)) candidate.p = [p];
          invalid = !!blocked(candidate) || roofUnderPointer(hover, p);
        }
        guide(p, invalid);
        if (candidate && built(tool)) {
          drawBoundary(candidate, invalid);
          v.style.cursor = invalid ? "not-allowed" : "crosshair";
        } else boundary.visible = false;
        if (p && isBrush(tool)) traceBrush(...p);
        else if (p && isWaterTool(tool)) {
          let ok = tool === 52 || dryClearance(...p);
          traceBrush(...p, waterRadius, tool === 52 ? 16773052 : ok ? 9434623 : 16740954);
          v.style.cursor = ok ? "crosshair" : "not-allowed";
        } else brushLine.visible = false;
        ring.visible = !!p && !built(tool) && !isWaterTool(tool) && !isBrush(tool) && (tool < 29 || tool > 33) && tool != 9;
        if (ring.visible) {
          ring.position.set(p[0], height(...p) + 0.12, p[1]);
          ring.scale.setScalar((tool === 3 ? roadWidth / 2 : radius[tool] || 1) * (stamp?.s || 1));
          if (tool === 8) {
            let aim2 = hit(hover), tree = aim2.wild || (woody(aim2.o?.k) ? aim2.o : null);
            if (tree) {
              ring.position.set(tree.x, height(tree.x, tree.z) + 0.18, tree.z);
              ring.scale.setScalar(tree.s * 1.24);
              v.style.cursor = "pointer";
            }
          }
          ring.material.color.set(invalid || tool === 8 ? 16739931 : 16774858);
          if (invalid) v.style.cursor = "not-allowed";
        }
        hover = null;
      }
      marker.visible = false;
      if (selected?.treeId != null) {
        let t2 = selected, y = height(t2.x, t2.z), r = t2.s * (t2.k === 4 ? 2.26 : 1.76);
        marker.box.min.set(t2.x - r, y, t2.z - r);
        marker.box.max.set(t2.x + r, y + 6 * t2.s, t2.z + r);
        marker.visible = true;
      }
      if (selected && !selected.p && !crafted(selected) && active.has(selected)) {
        marker.box.setFromObject(active.get(selected));
        marker.visible = true;
      }
      handles();
      common8.skyT8.value += min(0.25, elapsed);
      common8.flow8.value.x += min(0.25, elapsed) * air * 198e-5;
      common8.flow8.value.y += min(0.25, elapsed) * air * 53e-5;
      breeze.value += min(0.12, elapsed);
      gust.value = air;
      snowfall.visible = quality > 0 && (air > 0.04 || weather == 3);
      snowfall.position.copy(focus);
      snowfall.position.y -= 3;
      snowfall.material.uniforms.season.value = weather;
      walk7(breeze.value);
      let simplified = 0;
      for (let [o, g] of active) {
        let a = g.userData;
        let small = o.k === 48 || o.k === 24 || o.k === 39 || o.k === 54 || o.k === 55;
        let foliage = o.k === 4 || o.k === 22;
        let budget = loadLevel();
        if (!o.p) {
          let dx = o.x - focus.x, dz = o.z - focus.z;
          let far = small ? budget === 0 ? 125 : budget === 1 ? 84 : budget === 2 ? 62 : 42 : max(90, dist * 1.55 + 20);
          g.visible = selected === o || dx * dx + dz * dz < far * far;
          if (small && dist > (budget === 0 ? 134 : budget === 1 ? 86 : budget === 2 ? 65 : 56) && o !== selected) g.visible = false;
          if ((foliage || small) && o.k !== 55) a.shell.castShadow = budget < 2 || !small && dx * dx + dz * dz < 1100;
          if (!g.visible && !a.born && !a.phase6 && a.turn == null) continue;
          if (g.visible && !a.phase6 && a.details && o.fix?.length && built(o.k)) {
            let limit = quality === 2 ? 107 : budget === 0 ? 73 : budget === 1 ? 57 : budget === 2 ? 42 : 34;
            let useSimple = selected !== o && drag?.o !== o && !photo && g.position.distanceToSquared(cam.position) > (limit * o.s * (o.sy || 1)) ** 2;
            if (useSimple && !a.farMesh && simplified < 3) {
              lightFacades(o, g);
              simplified++;
            }
            if (a.farMesh) {
              a.farMesh.visible = useSimple;
              a.details.visible = !useSimple;
            }
          }
        }
        if (g.visible && a.motion7?.length && !a.phase6 && dist < 125) {
          for (let move of a.motion7) move(breeze.value);
        }
        if (o.k === 54 || o.k === 55) moveAnimal(o, g, dt);
        if ((o.k == 38 || o.k == 40) && !a.born && selected !== o) {
          let step = breeze.value * 0.57 + o.x, r = o.k === 38 ? 1.16 : 0.72;
          g.position.x = o.x + r * sin(step);
          g.position.z = o.z + r * 0.54 * cos(step);
          let swimming = waterAt(g.position.x, g.position.z);
          if (o.k === 38 && swimming || o.k === 40 && !swimming && waterAt(o.x, o.z)) {
            g.position.x = o.x;
            g.position.z = o.z;
            swimming = waterAt(o.x, o.z);
          }
          g.position.y = (swimming ? waterSample(g.position.x, g.position.z, "top") : height(g.position.x, g.position.z)) + 0.016 + 0.04 * abs(sin(6 * step));
          g.rotation.y = atan2(cos(step), -0.54 * sin(step));
        }
        if (a.turn != null) {
          g.rotation.y = mix(g.rotation.y, a.turn, 1 - exp(-dt * 16));
          if (abs(g.rotation.y - a.turn) < 1e-3) {
            g.rotation.y = a.turn;
            delete a.turn;
            shadow = true;
          }
        }
        if (a.phase6 && (visit6 ? visit6.start + visit6.time : t) >= a.phase6.start) rise6(g, visit6 ? visit6.start + visit6.time : t);
        if (a.born) {
          let u = clamp((t - a.born) / 430, 0, 1);
          g.scale.y = o.s * (o.sy || 1) * (1 - 0.98 * (1 - u) ** 3);
          if (u >= 1) {
            delete a.born;
            shadow = true;
          }
        }
        if (a.halo) a.halo.visible = !a.phase6 && night.value > 0.01 && quality > 0 && !(a.farMesh?.visible && budget >= 2);
        if (a.rotor) a.rotor.rotation.z -= dt * 0.57;
      }
      light();
      shine();
      draw8();
    }
    requestAnimationFrame(frame);
  }
  const smokeMat = new A.ShaderMaterial({
    uniforms: { tick: breeze, amount: gust, night },
    transparent: true,
    depthWrite: false,
    vertexShader: `uniform float tick,amount;varying float alpha;
 void main(){float t=fract(position.y+tick*.28);
 vec3 p=vec3(sin(t*8.+tick)*.15*t+t*t*.98*amount,t*3.07,cos(t*11.+tick)*t*.14);
 vec4 v=modelViewMatrix*vec4(p,1.);
 gl_PointSize=(.22+t*.8)*980./max(2.,-v.z);alpha=.21*(1.-t);
 gl_Position=projectionMatrix*v;}`,
    fragmentShader: `varying float alpha;uniform float night;
 void main(){gl_FragColor=vec4(vec3(.95,.88,.79)*(1.-night*.69),alpha*(1.-smoothstep(0.,.5,length(gl_PointCoord-.5))));}`
  });

  function smoke(g, x, y, z) {
    let a = new A.BufferGeometry();
    a.setAttribute("position", new A.Float32BufferAttribute(Array.from({ length: 27 }, (_, i) => [0, i / 27, 0]).flat(), 3));
    let p = new A.Points(a, smokeMat);
    p.raycast = () => {
    };
    p.position.set(x, y, z);
    g.add(p);
  }
  const snowfall = flurry();
  const skyBall = new A.Mesh(new A.SphereGeometry(405, 48, 28), new A.ShaderMaterial({
    side: A.BackSide,
    depthWrite: false,
    depthTest: true,
    uniforms: { ...common8, night },
    vertexShader: `varying vec3 ray8;void main(){ray8=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=.99998*gl_Position.w;}`,
    fragmentShader: env8 + `
 varying vec3 ray8;
 uniform float night;
 float billow(vec2 p){
  mat2 turn=mat2(.8,.6,-.6,.8);
  float a=texture2D(grainMap8,p).r;
  float b=texture2D(grainMap8,p*turn*1.856-2.8*flow8*.16+.295).r;
  float c=texture2D(grainMap8,p*turn*4.024+flow8*.29).r;
  return .627*a+.236*b+.111*c+.026*texture2D(grainMap8,p*8.3+flow8*.36).r;
 }
 void main(){
  vec3 d=normalize(ray8);
  float h=max(0.,d.y),e=smoothstep(-.038,.524,h);
  vec3 top=mix(vec3(.057,.33,.65),vec3(.268,.169,.459),dusk8);
  vec3 mid=mix(vec3(.311,.644,.881),vec3(.947,.406,.281),dusk8);
  vec3 sky=mix(mid,top,pow(e,.56));
  sky=mix(vec3(.02,.043,.135)*(.99-e*.72),sky,day8);
  sky=mix(horizon8,sky,smoothstep(-.08,.18,d.y));
  float facing=max(dot(solar8,d),0.);
  float sun=pow(facing,11.)*.23+pow(facing,222.)*.65+smoothstep(.99962,.99972,facing)*2.8;
  sky+=day8*vec3(1.,.74,.48)*sun;
  if(night>.01){
   vec2 q=vec2(atan(d.x,-d.z),asin(d.y));vec2 p=q*127.;
   float r=length(q-vec2(-.246,.196));
   float moon=(1.-smoothstep(.030,.032,r))*smoothstep(.023,.025,length(q-vec2(-.236,.209)));
   float star=step(.972,fract(sin(dot(floor(p),vec2(9.267,34.227)))*26518.7))*(1.-smoothstep(.01,.23,length(fract(p)-.5)));
   sky+=night*(vec3(1.,.95,.83)*(star+moon)+vec3(.125,.133,.256)*exp(-14.*r));
  }
  if(d.y>-.015&&cloud8>.001){
   vec2 at=d.xz*(.163/(.152+h))+flow8;
   vec2 w=vec2(texture2D(grainMap8,at*.69+.2).r,texture2D(grainMap8,at*.76+.6).r);
   at+=(w-.50)*.041;
   float f=billow(at);
   float limit=.814-.513*cloud8;
   float softness=.059+min(.05,.74*fwidth(f));
   float cover=smoothstep(limit-softness,limit+softness,f)*smoothstep(.001,.103,d.y);
   vec2 march=vec2(-.007,-.009)+solar8.xz*.008;
   float lit=billow(at+march);
   float back=billow(at+march*2.8);
   float silver=clamp(.53+(f-lit)*3.35+(f-back)*1.13-.77*(f-limit),0.,1.);
   vec3 dark=mix(vec3(.371,.476,.695),vec3(.51,.238,.346),dusk8);
   vec3 bright=mix(vec3(1.26,1.216,1.093),vec3(1.49,.784,.362),dusk8);
   vec3 fluff=mix(dark,bright,smoothstep(.04,.90,silver));
   fluff+=.24*(1.-smoothstep(.0,.089,abs(f-limit)))*vec3(1.,.95,.82);
   fluff=mix(vec3(.035,.052,.129)*(.51+.56*silver),fluff,day8);
   sky=mix(sky,fluff,cover*.972);
   float high=texture2D(grainMap8,at*vec2(.73,2.74)-flow8*.46).r;
   sky+=day8*(1.-cover)*smoothstep(.55,.835,high)*.107*cloud8;
  }
  gl_FragColor=vec4(film8(sky),1.);
  #include <colorspace_fragment>
 }`
  }));
  scene.add(skyBall);
  skyBall.frustumCulled = false;
  skyBall.renderOrder = 998;
  const lamps = Array.from({ length: 4 }, () => {
    let a = new A.PointLight(16756034, 0, 5.4, 1.65);
    scene.add(a);
    return a;
  });
  let lightSources = [], lastLightUpdate = -200, lightFocus = new V();

  function shine() {
    skyBall.position.copy(cam.position);
    const t = performance.now();
    if (quality === 0 || night.value < 0.013) {
      for (let l of lamps) l.intensity = 0;
      lastLightUpdate = -200;
      return;
    }
    // Reuse four dynamic lights. Calculate nearest sources only while the camera is close.
    if (t - lastLightUpdate > 110 || lightFocus.distanceToSquared(focus) > 2) {
      let offer = function(p, energy, priority = 1) {
        let cost = p.distanceToSquared(focus) * priority;
        if (cost > 2600) return;
        let i = 0;
        while (i < list.length && list[i].cost < cost) i++;
        if (i >= 4) return;
        list.splice(i, 0, { cost, p, energy });
        if (list.length > 4) list.pop();
      };
      lightFocus.copy(focus);
      lastLightUpdate = t;
      let list = [];
      for (let [o, g] of active) {
        if (!g.visible) continue;
        let near = g.position.distanceToSquared(focus);
        if (near > 2700 && !o.p) continue;
        if (o.k === 44) for (let x of [-1.49, 1.49]) for (let z of [-5.18, 5.18]) offer(g.localToWorld(new V(x, 4.23, z)), 10.4);
        if (o.k === 25) offer(g.localToWorld(new V(0, 2.65, 0)), 10.4);
        for (let w of o.fix || []) {
          let lamp = w.kind === 36;
          if (!lamp && (w.door || dist > 34 || near > 255 || w.kind === 37)) continue;
          let f = g.userData.faces[w.f];
          if (!f || f.roof || f.h <= 0) continue;
          w = fixedOn(w, f);
          let p = pose(f, w.u, w.y), l = lamp ? 0.91 : 0.88;
          let pos = g.localToWorld(new V(p.x + l * sin(p.a), w.y, p.z + l * cos(p.a)));
          if (!lamp && (cam.position.x - pos.x) * sin(p.a + g.rotation.y) + (cam.position.z - pos.z) * cos(p.a + g.rotation.y) < 0) continue;
          offer(pos, lamp ? 10.4 : 1.83 * (o.s || 1) ** 2, lamp ? 1 : 1.6);
        }
      }
      lightSources = list;
    }
    lamps.forEach((l, i) => {
      let a = lightSources[i];
      l.intensity = a ? a.energy * night.value : 0;
      if (a) l.position.copy(a.p);
    });
  }
  window.addEventListener("pagehide", () => {
    if (!drag) save();
  });
  boot();
  requestAnimationFrame(frame);
})();
