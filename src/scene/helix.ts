import type { Language } from "../data";
import type { Level, Item, Spot } from "./types";
import * as THREE from "three";
const tau = Math.PI * 2;
const colorSet = [
  [1, 0.86, 0.51],
  [0.23, 1, 0.77],
  [1, 0.99, 0.94],
  [1, 0.37, 0.46],
  [0.53, 0.91, 1],
  [1, 0.78, 0.35],
];
// Each strip follows the conical surface. There are no screen-facing text sprites.
export function makeHelix(
  parent: THREE.Group,
  uniforms: Record<string, { value: number }>,
  levels: Level[],
  shape: { bottom: number; height: number; radius: (h: number) => number },
  lang: Language,
) {
  const { bottom, height, radius } = shape;
  const canvas = document.createElement("canvas");
  canvas.width = 4096;
  canvas.height = 4096;
  const ctx = canvas.getContext("2d")!;
  ctx.font = 'bold 48px Arial,"PingFang SC",sans-serif';
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.fillStyle = "#fff";
  const atlas = new Map<
    string,
    { left: number; top: number; width: number; em: number }
  >();
  let px = 0,
    py = 0;
  function glyphs(label: string) {
    if (atlas.has(label)) return atlas.get(label)!;
    const width = Math.ceil(ctx.measureText(label).width) + 12;
    if (px + width >= 4095) {
      px = 0;
      py += 68;
    }
    if (py + 68 >= 4096) throw new Error("Font atlas capacity");
    ctx.fillText(label, px + 6, py + 34);
    const spec = {
      left: px / 4096,
      top: 1 - py / 4096,
      width: width / 4096,
      em: width / 48,
    };
    atlas.set(label, spec);
    px += width + 4;
    return spec;
  }
  const indices: number[] = [],
    xyz: number[] = [],
    uv: number[] = [],
    hues: number[] = [],
    coords: number[] = [],
    spots: Spot[] = [];
  function addLabel(
    item: Item,
    j: number,
    mid: number,
    width: number,
    size: number,
    kind: number,
    index: number,
  ) {
    const { event, part } = item;
    const t = glyphs(event[lang].labels[part]);
    const angle = tau * (mid - 0.5),
      ratio = (j + mid) / levels.length;
    const col =
      kind === 2
        ? [1, 0.92, 0.61]
        : kind === 1
          ? [0.38, 0.84, 0.74]
          : colorSet[(index + j * 2) % colorSet.length];
    const detail = Math.max(6, Math.ceil(width * 110));
    const base = xyz.length / 3;
    for (let u = 0; u <= detail; u++) {
      const f = u / detail,
        phi = angle + (f - 0.5) * width * tau;
      const p = ratio + ((f - 0.5) * width) / levels.length;
      const r = radius(p) * (kind === 1 ? 0.83 : 1.016);
      for (let side = 0; side < 2; side++) {
        const lift = ((0.5 - side) * size * 68) / 48;
        xyz.push(
          Math.sin(phi) * r,
          bottom + height * p + lift,
          Math.cos(phi) * r,
        );
        hues.push(...col);
        coords.push(p, kind, event.id);
        uv.push(t.left + t.width * f, t.top - (side * 68) / 4096);
      }
      if (u < detail) {
        const i = base + u * 2;
        indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
      }
    }
    spots.push({
      event,
      part,
      angle,
      ratio,
      size,
      kind,
      width: width * tau,
      r: radius(ratio) * (kind === 1 ? 0.83 : 1.016),
    });
  }
  for (let j = 0; j < levels.length; j++) {
    const { items, priority, links } = levels[j];
    const circumference = tau * radius((j + 0.5) / levels.length);
    const chars = (it: Item) => glyphs(it.event[lang].labels[it.part]).em;
    const rank = (it: Item) =>
      priority.includes(it.event.id) && !it.part
        ? 0
        : it.event.key && !it.part
          ? 1
          : it.part
            ? 3
            : 2;
    const best = [...items].sort(
      (a, b) =>
        rank(a) - rank(b) ||
        ((a.event.id * 733) % 307) - ((b.event.id * 733) % 307),
    );
    const primary = new Set();
    let used = 0;
    for (const it of best) {
      const cost = chars(it) + 0.73;
      if (
        (cost + used) * 22 < circumference ||
        !primary.size ||
        (rank(it) === 0 && (cost + used) * 16 < circumference)
      ) {
        primary.add(it);
        used += cost;
      }
    }
    function wrap(list: Item[], kind: number) {
      if (!list.length) return;
      const pad = kind === 0 ? 0.73 : 1.45;
      const length = list.reduce((n, x) => n + chars(x) + pad, 0);
      const em = Math.min(
        kind === 0 ? 30 : 11,
        (circumference * (kind === 0 ? 1 : 0.83)) / length,
      );
      let offset = 0;
      for (const [id, it] of list.entries()) {
        const segment = (chars(it) + pad) / length;
        const width =
          (chars(it) * em) / circumference / (kind === 1 ? 0.83 : 1);
        addLabel(it, j, offset + segment * 0.5, width, em, kind, id);
        offset += segment;
      }
    }
    wrap(
      items.filter((i) => primary.has(i)),
      0,
    );
    // The inner coil holds the smaller releases in the same date range.
    wrap(
      items.filter((i) => !primary.has(i)),
      1,
    );
    if (links.length) {
      const entries = links.map((event) => ({ event, part: 0 }));
      let full = entries.reduce((a, item) => a + chars(item) + 2, 0);
      const font = Math.min(16, circumference / full);
      let cursor = 0;
      for (const item of entries) {
        const angle = cursor + (chars(item) * font) / (2 * circumference);
        addLabel(
          item,
          j,
          angle,
          (chars(item) * font) / circumference,
          font,
          2,
          1,
        );
        cursor += ((chars(item) + 2) * font) / circumference;
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  const geo = new THREE.BufferGeometry();
  for (const [name, vec, len] of [
    ["position", xyz, 3],
    ["uv", uv, 2],
    ["tint", hues, 3],
    ["meta", coords, 3],
  ] as const)
    geo.setAttribute(name, new THREE.Float32BufferAttribute(vec, len));
  geo.setIndex(indices);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, atlas: { value: tex } },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
   uniform float turn,growth,fall,highlightId;
   attribute vec3 meta,tint;
   varying vec2 tc;varying vec3 color;varying float a;
   void main(){
     tc=uv;
     vec3 p=position;
     float layer=meta.y;
     float ang=turn;
     if(layer==1.){ang+=.21;p.y+=19.;}
     if(layer==2.){ang+=3.141593;p.y-=1.;}
     p.xz=mat2(cos(ang),-sin(ang),sin(ang),cos(ang))*p.xz;
     float f=normalize(p.xz).y;
     float face=smoothstep(.12,.61,f);
     float selected=1.-step(.1,abs(highlightId-meta.z));
     float fadeIn=smoothstep(meta.x-.026,meta.x+.012,growth);
     fadeIn=max(fadeIn,selected*smoothstep(-.02,.04,growth));
     float fadeOut=1.-smoothstep(.95-meta.x,1.04-meta.x,fall);
     float strength=layer==1.?.25:1.;
     a=(.004+.996*face)*mix(strength,1.,selected)*fadeIn*fadeOut;
     color=mix(tint,vec3(1.,.94,.70),selected);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
    fragmentShader: `
    uniform sampler2D atlas;
    varying vec2 tc;varying vec3 color;varying float a;
    void main(){float d=texture2D(atlas,tc).a;if(d*a<.015)discard;
      gl_FragColor=vec4(color,min(1.,a*d*1.22));}
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 5;
  mesh.frustumCulled = false;
  parent.add(mesh);
  return {
    mesh,
    spots,
    dispose() {
      parent.remove(mesh);
      tex.dispose();
      mat.dispose();
      geo.dispose();
    },
  };
}
