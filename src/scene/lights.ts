import type { Language } from "../data";
import type { Level } from "./types";
import * as T from "three";
import { makeTrails } from "./trails";
import { makeSplats } from "./splats";
import { makeHelix } from "./helix";
import { palette } from "./palette";
export const TAU = Math.PI * 2,
  rows = 15,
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
${palette}
attribute vec3 tint;
attribute vec4 params;
attribute float phase;
varying vec3 vColor;
varying float vStyle;
uniform float growth, fall, turn, scale, sky, finish;
uniform float flow,twist,pointerX,pointerY,strength,rippleX,rippleY,rippleAge;
void main(){
  float t=flow;
  vec3 hue=tint;
  vec3 p=position;
  float size=params.x, h=params.y, type=params.z, a=params.w;
  float pulse=.5+.5*sin(phase*103.+t*(1.3+phase*3.2));
  float flicker=.58+.52*pulse*pulse;
  vStyle=0.;
  if(type<.5){
    p.y=mod(p.y+860.-t*(3.+phase*29.),1720.)-860.;
    p.x+=14.*sin(t*.46+phase*33.);
    a*=flicker*sky*(1.-.94*finish);
    if(phase>.57 && phase<.985 && variant>0.){
      float u=fract(phase*172.3+.017*t);
      float x=(u-.5)*3450.;
      float band=floor(phase*5.);
      float phi=u*11.+band*.95+variant+t*.25;
      p=vec3(x,140.+185.*sin(phi)+sin(8.*u+t)*95.+position.y*.083,-390.+160.*cos(phi));
      hue=spectral(u*.76+band*.22+variant+t*.031);
      size=1.5+4.*fract(phase*315.7);
      a*=smoothstep(.1,.83,growth)*(.2+.68*smoothstep(180.,750.,abs(x)));
    }
    if(phase>.99){vStyle=1.;size*=2.;}
  }else if(type<1.5){
    // Light washes travel across the dust beneath the tree.
    float distanceXZ=length(p.xz);
    float ring=pow(max(0.,cos(.035*distanceXZ-3.4*t)),9.);
    p.y+=1.9*sin(2.*t+phase*30.)+ring*(3.+16.*abs(twist));
    float drift=.08*t+twist*.3+sin(distanceXZ*.013-t)*.034;
    p.xz=mat2(cos(drift),-sin(drift),sin(drift),cos(drift))*p.xz;
    a*=.76+1.53*ring;
    a*=smoothstep(-.015,.12,growth)*flicker*sky*(1.-smoothstep(.91,1.16,fall));
    if(phase>.988){vStyle=1.;size*=3.;}
  }else if(type<5.5 || type>7.5){
    bool branch=type>7.5;
    float theta=turn;
    float grain=sin(phase*593.+h*19.);
    float push=twist*(.1+h*.45);
    if(branch){
      float sway=sin(1.25*t+position.y*.024+position.x*.013);
      theta+=.009*sway+push*.34;
      p.y+=1.35*sway;
      hue=mix(hue,spectral(.32+.18*h+.15*sin(variant+t*.28)),.16);
    }else if(type<2.5){
      // A slow inner eddy, with a faster, lighter population near its edges.
      theta+=t*(.088+phase*.13)+.28*sin(t*1.1+h*12.)+push;
      p.y+=8.*sin(t*(1.+phase)+phase*183.)+push*47.;
      p.xz*=1.+.04*sin(phase*16.+h*9.-t*1.68)+.095*abs(push);
    }else{
      // Short pulses race up the coil, accelerating through each crest.
      float run=h*3.7-t*.225-.061*sin(t*1.46);
      float crest=pow(.5+.5*cos(6.283185*run),19.);
      float head=pow(.5+.5*cos(6.283185*(h*11.1-t*.675-.183*sin(t*1.46))),12.);
      float trail=sin(3.7*t-71.*h+phase*.65);
      theta+=push*(.26+.32*grain)+.012*trail;
      p.xz*=1.+.016*crest+.012*trail+.044*abs(push)*grain;
      p.y+=1.6*trail+2.9*crest*grain+push*(3.+12.*grain);
      size*=.94+.18*crest+.33*head*crest;
      a*=(.82+1.24*crest+.31*head+abs(push)*.56)*(1.-.52*smoothstep(.54,1.,h));
    }
    float s=sin(theta),c=cos(theta);
    if(variant>0.&&type<4.5) {
      float shift=variant+.47*h+.026*t+.03*sin(h*21.+t);
      hue=mix(hue,spectral(shift), type<2.5?.57:.14);
    }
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
    if(branch){
      float edge=1.-smoothstep(.08,.76,abs(d));
      a*=flicker*(.32+.76*edge+.16*back);
      if(phase>.993){size*=4.;vStyle=1.;}
    }else if(type<2.5){
      p.y+=3.*sin(phase*30.+t*1.6);
      a*=flicker*(.34+.66*back);
    }else if(type<3.5){
      a*=(.18+.82*back)*(.65+.55*flicker);
    }else if(type<4.5){
      vStyle=1.;size*=(.58+.74*pulse)*(.4+.6*lock)*(1.-.36*h);
      a*=pow(pulse,3.)*(.18+back);
    }else{
      a*=(.32+.68*back)*(.45+pulse);
    }
    a*=vis*(1.+lead*2.);
  }else if(type<6.5){
    vStyle=1.;
    a*=smoothstep(.97,1.045,growth)*(1.-smoothstep(-.025,.065,fall))*flicker;
  }else{
    // A few independent comet heads travel on the same helix. Delay the
    // sample time along each tail so it follows the head around the back.
    float lane=position.x;
    float behind=params.y;
    float now=flow-behind*.48;
    float span=now*(.042+lane*.002)+lane*.257+.009*sin(now*2.65+lane);
    float altitude=fract(span);
    float tail=1.-behind;
    float angle=altitude*6.283185*${rows.toFixed(1)}+turn+twist*altitude*.55;
    float width=behind*(4.+behind*10.);
    float rr=36.+383.*pow(max(0.,1.-altitude),.88)+width*position.z;
    p=vec3(sin(angle)*rr,-333.+740.*altitude+width*position.y,cos(angle)*rr);
    float front=smoothstep(-.3,.6,cos(angle));
    a*=tail*tail*(.1+front)*smoothstep(altitude-.018,altitude+.028,growth)
       *(1.-smoothstep(.95-altitude,1.04-altitude,fall))*smoothstep(.0,.03,altitude)
       *(1.-smoothstep(.88,.985,altitude));
    if(behind<.008){size*=1.28;vStyle=1.;}
  }
  vec4 camera=modelViewMatrix*vec4(p,1.);
  // Interact in projected space so the cursor still lands on the particles
  // while the camera moves in and out. The type itself remains legible.
  if((strength>.001||rippleAge<1.35)&&type>.5){
    float depth=max(.1,-camera.z/2600.);
    vec2 projected=camera.xy/depth;
    vec2 delta=projected-vec2(pointerX,pointerY);
    float len=length(delta);
    vec2 normal=delta/max(len,1.);
    float intensity=exp(-len*len/10300.)*strength;
    vec2 offset=(normal*(46.+45.*phase)+vec2(-normal.y,normal.x)*45.)*intensity;
    vec2 origin=projected-vec2(rippleX,rippleY);
    float wave=length(origin)-610.*rippleAge;
    float kick=exp(-wave*wave/3400.)*(1.-smoothstep(.1,1.35,rippleAge));
    offset+=origin/max(1.,length(origin))*kick*(32.+33.*phase);
    camera.xy+=depth*offset;
    float charge=min(1.,intensity+kick);
    a*=1.+charge*2.2;size*=1.+charge*.46;
    hue=mix(hue,vec3(1.,.925,.68),charge*.64);
  }
  vColor=hue*a;
  gl_Position=projectionMatrix*camera;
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
    "t growth fall turn scale sky finish highlightId voyage thrust flow twist pointerX pointerY strength rippleX rippleY rippleAge variant"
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
      fragmentShader: `varying vec2 v;uniform float sky,finish,growth,flow;
      ${palette}
    void main(){
      vec2 p=v;
      vec3 col=vec3(.006,.016,.036)+vec3(.013,.038,.049)*max(0.,1.-dot(p,p)*.77);
      col+=vec3(.00,.045,.048)*exp(-3.*dot(p-vec2(-.14,.08),p-vec2(-.14,.08)))*sky;
      float dawn=1.-smoothstep(.54,1.,growth);
      float horizon=abs(p.y+.61+.125*p.x*p.x);
      vec3 night=vec3(.004,.009,.036)+vec3(.036,.076,.17)*exp(-2.7*horizon);
      float firstLight=smoothstep(-.19,.54,growth);
      night+=vec3(.38,.135,.057)*exp(-12.*horizon-1.65*p.x*p.x)*firstLight;
      night+=vec3(.22,.055,.14)*exp(-4.6*horizon-1.5*p.x*p.x)*firstLight;
      col=mix(col,night,dawn);
      if(variant>0.){
        float wave=p.x*3.2+variant+flow*.24;
        float fold=sin(wave+sin(2.3*wave+flow*.14)*.31)*.31+.29;
        float veil=abs(p.y-fold);
        vec3 tint=spectral(variant+p.x*.41+flow*.02);
        float sides=smoothstep(.09,.81,abs(p.x));
        col+=tint*(.049+.105*sides)*exp(-veil*4.)*(1.-dawn)*(1.-smoothstep(.0,.7,finish));
      }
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
  for (let i = 0; i < 8400; i++) {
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
      0.12 + rnd() * 0.62,
    );
  }
  // Arc the boughs out and slightly up at the tips. Fan each tuft in its
  // local tangent plane to keep the silhouette soft from every angle.
  for (let tier = 0; tier < rows; tier++) {
    const h = tier / rows;
    const count = Math.round(11 + radius(h) * 0.095);
    for (let j = 0; j < count; j++) {
      const a = (TAU * (j + rnd() * 0.5)) / count + tier * 2.4;
      const length = 0.949 + 0.073 * rnd(),
        base = h + 0.016 * g();
      const sweep = g() * 0.14;
      for (let needle = 0; needle < 40; needle++) {
        const u = Math.sqrt(rnd()),
          v = g();
        const angle = a + sweep * u + v * (0.078 + 0.086 * h) * (1.19 - u);
        const q = base + 0.054 * (1 - u) ** 2 + 0.018 * u ** 5 + 0.012 * g();
        const rr = radius(q) * (0.67 + u * (length - 0.67)) + 2.7 * g();
        const color =
          rnd() < 0.045
            ? gold
            : u > 0.89 && rnd() > 0.56
              ? cold
              : rnd() > 0.6
                ? jade
                : [0.025, 0.52, 0.36];
        add(
          Math.sin(angle) * rr,
          bottom + height * q,
          Math.cos(angle) * rr,
          color,
          1.4 + 4.7 * rnd() ** 2,
          q,
          8,
          0.26 + 0.84 * rnd(),
        );
      }
    }
  }
  // Close the lower rim underneath the first turn even when its seam faces us.
  for (let i = 0; i < 3100; i++) {
    const a = TAU * rnd(),
      r = radius(0) + 4 + 5 * g();
    add(
      Math.sin(a) * r,
      bottom - 13 + g() * 4,
      Math.cos(a) * r,
      rnd() < 0.5 ? gold : warm,
      2.2 + rnd() * 3.6,
      0,
      3,
      0.23 + rnd() * 0.53,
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
  for (let lane = 0; lane < 4; lane++) {
    for (let i = 0; i < 440; i++) {
      const lag = (i / 440) ** 1.4;
      add(
        lane,
        g(),
        g(),
        i < 11 ? warm : [gold, jade, gold, cold][lane],
        i < 11 ? 18 + 12 * rnd() : 2 + rnd() * 5.5,
        lag,
        7,
        i < 11 ? 2.8 : 1.28,
      );
    }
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
  const trails = makeTrails(scene, uniforms.scale);
  const splats = makeSplats(tree, uniforms, rows, random(8834));
  const max = 72000,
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
  void main(){
    vColor=tint;
    vStyle=size<0.?1.:0.;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    gl_PointSize=max(1.,scale*abs(size));
  }`,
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
    flare = false,
  ) {
    if (count >= max || alpha < 0.005) return;
    const i = count * 3;
    xyz[i] = x;
    xyz[i + 1] = y;
    xyz[i + 2] = z;
    clr[i] = color[0] * alpha;
    clr[i + 1] = color[1] * alpha;
    clr[i + 2] = color[2] * alpha;
    sz[count++] = flare ? -size : size;
  }
  function resize(w: number, h: number, k: number) {
    renderer.setSize(w, h, false);
    splats.resize(w, h);
    trails.resize(w, h);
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
    labels = true,
  ) {
    camera.position.set(...position);
    sky.visible = vals.sky > 0;
    if (helix) helix.mesh.visible = labels;
    warp.visible = vals.thrust > 0.005;
    for (const k in vals) uniforms[k].value = vals[k];
    fires.visible = count > 0;
    fireGeo.setDrawRange(0, count);
    for (const a of Object.values(fireGeo.attributes)) {
      if (!(a instanceof T.BufferAttribute)) continue;
      a.clearUpdateRanges();
      a.addUpdateRange(0, count * a.itemSize);
      a.needsUpdate = true;
    }
    trails.flush();
    renderer.render(scene, camera);
    count = 0;
  }
  function dispose() {
    helix?.dispose();
    splats.dispose();
    trails.dispose();
    for (const item of [sky, points, fires, warp]) {
      item.geometry.dispose();
      item.material.dispose();
    }
    renderer.dispose();
  }
  return {
    resize,
    spark,
    render,
    setBands,
    distance,
    dispose,
    segment: trails.segment,
  };
}
