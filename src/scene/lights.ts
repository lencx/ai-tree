import type { Language } from "../data";
import type { Level } from "./types";
import * as T from "three";
import { makeHelix } from "./helix";
export const TAU = Math.PI * 2,
  rows = 14,
  bottom = -333,
  height = 740,
  lean = 0.112;
export const radius = (h: number) =>
  36 + 383 * Math.pow(Math.max(0, 1 - h), 0.88);
export const sat = (x: number) => Math.min(1, Math.max(0, x));
export const fade = (a: number, b: number, t: number) => {
  const x = sat((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
export function random(seed = 21) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
}
export const gold = [1, 0.69, 0.28],
  warm = [1, 0.92, 0.68],
  cold = [0.61, 0.86, 1],
  jade = [0.12, 1, 0.73],
  pink = [1, 0.15, 0.25];
const vs = `
attribute vec3 tint;
attribute vec4 params;
attribute float phase;
varying vec3 vColor;
varying float vStyle;
uniform float t, growth, fall, turn, scale, sky, finish;
void main(){
  vec3 p=position;
  float size=params.x, h=params.y, type=params.z, a=params.w;
  float pulse=.5+.5*sin(phase*103.+t*(1.3+phase*3.2));
  float flicker=.58+.52*pulse*pulse;
  vStyle=0.;
  if(type<.5){
    p.y=mod(p.y+860.-t*(3.+phase*29.),1720.)-860.;
    p.x+=14.*sin(t*.46+phase*33.);
    a*=flicker*(.22+.78*sky)*(1.-.94*finish);
    if(phase>.99){vStyle=1.;size*=2.;}
  }else if(type<1.5){
    p.y+=1.9*sin(2.*t+phase*30.);
    a*=smoothstep(-.015,.12,growth)*flicker*(.1+.90*sky)*(1.-smoothstep(.91,1.16,fall));
    if(phase>.988){vStyle=1.;size*=3.;}
  }else if(type<5.5){
    float theta=turn;
    if(type<2.5)theta+=t*.085;
    float s=sin(theta),c=cos(theta);
    p.xz=mat2(c,-s,s,c)*p.xz;
    // Start on a deep spiral. Each point contracts into its final place
    // in the cone according to its height and its own arrival time.
    float lock=smoothstep(h-.19,h+.015,growth+.048*(phase-.5));
    float loose=1.-lock;
    float flight=phase*391.+h*19.+loose*4.1+turn;
    float pull=smoothstep(-.235,-.025,growth);
    float rad=(1.-pull)*(400.+phase*2100.)+pull*(20.+470.*fract(phase*17.));
    vec3 cloud=vec3(cos(flight)*rad,sin(flight)*rad+pull*(740.*growth-315.),(phase-.5)*(4200.-2700.*pull));
    p=mix(cloud,p,lock);
    float vis=mix(.04+.19*smoothstep(h-.40,h-.1,growth),1.,lock)*(1.-smoothstep(.95-h,1.05-h,fall));
    size*=mix(.8,1.,lock);
    float d=clamp(p.z/(max(36.,36.+383.*pow(max(0.,1.-h),.88))),-1.,1.);
    float back=smoothstep(-.28,.48,d);
    float lead=exp(-pow(abs(growth-h)*32.,2.))*(1.-step(1.,growth));
    p.xz*=1.+.009*lead;
    if(type<2.5){
      p.y+=3.*sin(phase*30.+t*1.6);
      a*=flicker*(.34+.66*back);
    }else if(type<3.5){
      a*=(.18+.82*back)*(.65+.55*flicker);
    }else if(type<4.5){
      vStyle=1.;size*=(.58+.78*pulse)*(.4+.6*lock);
      a*=pow(pulse,3.)*(.18+back);
    }else{
      a*=(.32+.68*back)*(.45+pulse);
    }
    a*=vis*(1.+lead*2.);
  }else if(type<6.5){
    vStyle=1.;
    a*=smoothstep(.97,1.045,growth)*(1.-smoothstep(-.025,.065,fall))*flicker;
  }
  vColor=tint*a;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  gl_PointSize=max(1.,size*scale);
  if(a<.007)gl_Position=vec4(3.,3.,3.,1.);
}`;
const fs = `
varying vec3 vColor;
varying float vStyle;
void main(){
  vec2 uv=abs(gl_PointCoord*2.-1.);
  float r2=dot(uv,uv);
  if(r2>1.)discard;
  float r=sqrt(r2);
  float a=exp(-6.*r2)*.58+exp(-34.*r2)*.7;
  if(vStyle>.5){
    float v=exp(-55.*min(uv.x,uv.y))*exp(-3.5*r);
    a=.22*exp(-8.*r2)+.78*exp(-130.*r2)+v*1.9;
  }
  gl_FragColor=vec4(vColor*a,1.);
}`;
export function makeLights(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    powerPreference: "high-performance",
    preserveDrawingBuffer: false,
  });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(25, 1, 1, 9500);
  const distance = 2600;
  camera.position.z = distance;
  const uniforms = Object.fromEntries(
    "t growth fall turn scale sky finish highlightId voyage thrust"
      .split(" ")
      .map((k) => [k, { value: 0 }]),
  );
  const sky = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      depthWrite: false,
      depthTest: false,
      vertexShader:
        "varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,0.9999,1.);}",
      fragmentShader: `varying vec2 v;uniform float sky,finish;
    void main(){
      vec2 p=v;
      vec3 col=vec3(.006,.016,.036)+vec3(.013,.038,.049)*max(0.,1.-dot(p,p)*.77);
      col+=vec3(.00,.045,.048)*exp(-3.*dot(p-vec2(-.14,.08),p-vec2(-.14,.08)))*sky;
      gl_FragColor=vec4(col*(1.-.8*finish),1.);
    }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  scene.add(sky);
  const rnd = random(1219),
    g = () => rnd() + rnd() + rnd() - 1.5;
  const pos: number[] = [],
    par: number[] = [],
    rgb: number[] = [],
    phase: number[] = [];
  const add = (
    x: number,
    y: number,
    z: number,
    c: number[],
    size: number,
    h: number,
    type: number,
    amp: number,
  ) => {
    pos.push(x, y, z);
    rgb.push(...c);
    par.push(size, h, type, amp);
    phase.push(rnd());
  };
  for (let i = 0; i < 5600; i++) {
    let b = rnd();
    add(
      4100 * (rnd() - 0.5),
      1700 * rnd() - 850,
      900 * g(),
      rnd() < 0.73 ? cold : warm,
      b < 0.97 ? 1 + rnd() ** 3 * 5 : 8 + rnd() * 25,
      0,
      0,
      b < 0.97 ? 0.32 + rnd() * 0.96 : 0.05 + rnd() * 0.16,
    );
  }
  for (let i = 0; i < 12800; i++) {
    const u = TAU * rnd(),
      r = 35 + Math.pow(rnd(), 1.6) * 600;
    add(
      Math.sin(u) * r,
      -488 + g() * 12,
      Math.cos(u) * r * 0.8,
      rnd() < 0.55 ? warm : gold,
      1.4 + 5 * rnd() ** 2,
      0,
      1,
      (0.08 + 0.82 * rnd()) * (1 - (0.78 * r) / 635),
    );
  }
  for (let i = 0; i < 17800; i++) {
    let h = rnd(),
      r = radius(h) * Math.sqrt(rnd()) + 10 * g(),
      a = rnd() * TAU,
      b = rnd();
    let col =
      b < 0.52 ? [0.03, 0.65, 0.4] : b < 0.78 ? jade : b < 0.91 ? gold : warm;
    add(
      Math.sin(a) * r,
      bottom + h * height + 8 * g(),
      Math.cos(a) * r,
      col,
      1.1 + 4.8 * rnd() ** 2,
      h,
      2,
      0.16 + rnd() * 0.8,
    );
  }
  for (let i = 0; i < 29100; i++) {
    const h = rnd(),
      a = h * TAU * rows,
      layer = rnd(),
      sp = layer < 0.39 ? 1.1 : layer < 0.73 ? 5 : 14;
    let r = radius(h) + g() * sp,
      y = bottom + height * h + g() * sp * 0.8;
    const col = rnd() < 0.68 ? gold : warm;
    add(
      Math.sin(a) * r,
      y,
      Math.cos(a) * r,
      col,
      layer < 0.39 ? 4.65 : 1.6 + 4.75 * rnd(),
      h,
      3,
      layer < 0.39 ? 0.98 : 0.16 + 0.67 * rnd(),
    );
  }
  for (let i = 0; i < 4400; i++) {
    let h = rnd(),
      a = h * TAU * rows,
      r = radius(h),
      y = bottom + h * height;
    add(
      Math.sin(a) * r,
      y,
      Math.cos(a) * r,
      gold,
      21 + rnd() * 18,
      h,
      3,
      0.092,
    );
  }
  for (let i = 0; i < 700; i++) {
    const h = rnd(),
      a = h * TAU * rows + g() * 0.017,
      r = radius(h) + g() * 7,
      y = bottom + height * h + g() * 10;
    add(
      Math.sin(a) * r,
      y,
      Math.cos(a) * r,
      rnd() > 0.14 ? warm : jade,
      12 + rnd() ** 2 * 41,
      h,
      4,
      1.62,
    );
  }
  for (let i = 0; i < 216; i++) {
    let h = rnd(),
      a = rnd() * TAU,
      r = radius(h),
      col = [pink, jade, gold, cold][i % 4];
    for (const [size, amp] of [
      [40, 0.11],
      [15, 0.77],
      [6, 1.6],
    ])
      add(
        Math.sin(a) * r,
        bottom + h * height,
        Math.cos(a) * r,
        col,
        size,
        h,
        5,
        amp,
      );
  }
  for (let i = 0; i < 220; i++) {
    let a = rnd() * TAU,
      r = rnd() ** 2 * 72;
    add(
      r * Math.sin(a),
      472 + r * Math.cos(a),
      g() * 26,
      warm,
      rnd() * 12,
      1,
      6,
      0.8,
    );
  }
  const geometry = new T.BufferGeometry();
  for (const [k, array, n] of [
    ["position", pos, 3],
    ["params", par, 4],
    ["tint", rgb, 3],
    ["phase", phase, 1],
  ] as const) {
    geometry.setAttribute(k, new T.Float32BufferAttribute(array, n));
  }
  const mat = {
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    uniforms,
  };
  const tree = new T.Group();
  tree.rotation.x = lean;
  scene.add(tree);
  const points = new T.Points(
    geometry,
    new T.ShaderMaterial({ ...mat, vertexShader: vs, fragmentShader: fs }),
  );
  points.frustumCulled = false;
  tree.add(points);
  const max = 56000,
    fireGeo = new T.BufferGeometry(),
    xyz = new Float32Array(max * 3),
    clr = new Float32Array(max * 3),
    sz = new Float32Array(max);
  for (const [k, buf, n] of [
    ["position", xyz, 3],
    ["tint", clr, 3],
    ["size", sz, 1],
  ] as const)
    fireGeo.setAttribute(
      k,
      new T.BufferAttribute(buf, n).setUsage(T.DynamicDrawUsage),
    );
  const fires = new T.Points(
    fireGeo,
    new T.ShaderMaterial({
      ...mat,
      fragmentShader: fs,
      vertexShader: `
  attribute vec3 tint;
  attribute float size;
  uniform float scale;
  varying vec3 vColor;
  varying float vStyle;
  void main(){vColor=tint;vStyle=0.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=max(1.,scale*size);}`,
    }),
  );
  fires.frustumCulled = false;
  scene.add(fires);
  let count = 0;
  function spark(
    x: number,
    y: number,
    z: number,
    color: number[],
    size: number,
    alpha: number,
  ) {
    if (count >= max || alpha < 0.005) return;
    const i = count * 3;
    xyz[i] = x;
    xyz[i + 1] = y;
    xyz[i + 2] = z;
    clr[i] = color[0] * alpha;
    clr[i + 1] = color[1] * alpha;
    clr[i + 2] = color[2] * alpha;
    sz[count++] = size;
  }
  function resize(w: number, h: number, k: number) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = (Math.atan(h / 2 / k / distance) * 360) / Math.PI;
    camera.updateProjectionMatrix();
    uniforms.scale.value = k;
  }
  let helix: ReturnType<typeof makeHelix> | null = null,
    locale = "";
  const lines: number[] = [],
    tracks: number[] = [];
  for (let i = 0; i < 1950; i++) {
    const angle = rnd() * TAU,
      rad = 210 + 960 * rnd(),
      z = rnd();
    for (const end of [0, 1]) {
      lines.push(rad * Math.cos(angle), rad * Math.sin(angle), z);
      tracks.push(end, i % 11, rnd());
    }
  }
  const warpGeo = new T.BufferGeometry();
  warpGeo.setAttribute("position", new T.Float32BufferAttribute(lines, 3));
  warpGeo.setAttribute("track", new T.Float32BufferAttribute(tracks, 3));
  const warp = new T.LineSegments(
    warpGeo,
    new T.ShaderMaterial({
      ...mat,
      vertexShader: `
      attribute vec3 track;uniform float voyage,thrust;
      varying vec3 light;
      void main(){
        float f=fract(position.z+voyage);
        vec3 a=vec3(position.xy,-3400.+f*5870.-track.x*(40.+860.*thrust));
        float p=voyage*.12+(1.-f)*.4;
        a.xy=mat2(cos(p),-sin(p),sin(p),cos(p))*a.xy;
        float alpha=(1.-track.x*.97)*smoothstep(.1,.83,f)*thrust*(.34+1.25*track.z);
        light=(track.y<3.?vec3(1.,.76,.4):vec3(.47,.79,1.))*alpha;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(a,1.);
      }`,
      fragmentShader:
        "varying vec3 light;void main(){gl_FragColor=vec4(light,1.);}",
    }),
  );
  warp.frustumCulled = false;
  scene.add(warp);
  function setBands(levels: Level[], lang: Language) {
    if (!helix || lang !== locale) {
      helix?.dispose();
      helix = makeHelix(
        tree,
        uniforms,
        levels,
        { height, radius, bottom },
        lang,
      );
      locale = lang;
    }
    return helix.spots;
  }
  function render(
    vals: Record<string, number>,
    position: [number, number, number] = [0, 0, distance],
  ) {
    camera.position.set(...position);
    warp.visible = vals.thrust > 0.005;
    for (const k in vals) uniforms[k].value = vals[k];
    fireGeo.setDrawRange(0, count);
    for (const a of Object.values(fireGeo.attributes)) {
      if (!(a instanceof T.BufferAttribute)) continue;
      a.clearUpdateRanges();
      a.addUpdateRange(0, count * a.itemSize);
      a.needsUpdate = true;
    }
    renderer.render(scene, camera);
    count = 0;
  }
  function dispose() {
    helix?.dispose();
    for (const item of [sky, points, fires, warp]) {
      item.geometry.dispose();
      item.material.dispose();
    }
    renderer.dispose();
  }
  return { resize, spark, render, setBands, distance, dispose };
}
