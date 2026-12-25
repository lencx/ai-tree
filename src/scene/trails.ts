import * as T from "three";

// Stream all the camera-facing segments in one draw call. The bright core and
// the softer falloff share geometry, even when the endpoints are far apart.
export function makeTrails(scene: T.Scene, scale: { value: number }) {
  const limit = 52000;
  const geom = new T.BufferGeometry();
  const vertices = new Float32Array(limit * 12);
  const triangles = new Uint32Array(limit * 6);
  const quad = [0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0];
  for (let i = 0; i < limit; i++) {
    const v = i * 4;
    vertices.set(quad, i * 12);
    triangles.set([v, v + 1, v + 2, v, v + 2, v + 3], 6 * i);
  }
  geom.setAttribute("position", new T.BufferAttribute(vertices, 3));
  geom.setIndex(new T.BufferAttribute(triangles, 1));
  const stream = new T.InterleavedBuffer(
    new Float32Array(limit * 48),
    12,
  ).setUsage(T.DynamicDrawUsage);
  for (const [name, offset] of [
    ["startPos", 0],
    ["endPos", 3],
    ["colorA", 6],
    ["shape", 9],
  ] as const) {
    geom.setAttribute(
      name,
      new T.InterleavedBufferAttribute(stream, 3, offset),
    );
  }
  const viewport = new T.Vector2();
  const mat = new T.ShaderMaterial({
    uniforms: { viewport: { value: viewport }, scale },
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
    attribute vec3 startPos,endPos,colorA,shape;
    uniform vec2 viewport;
    uniform float scale;
    varying float edge;
    varying vec3 light;
    void main(){
      vec4 a=projectionMatrix*modelViewMatrix*vec4(startPos,1.);
      vec4 b=projectionMatrix*modelViewMatrix*vec4(endPos,1.);
      vec2 delta=(b.xy/b.w-a.xy/a.w)*viewport*.5;
      float len=max(.0001,length(delta));
      vec2 tangent=delta/len;
      vec2 normal=vec2(-tangent.y,tangent.x);
      float u=position.x;
      vec4 clip=mix(a,b,u);
      float radius=max(1.8,shape.x*scale*1.58*2600./clip.w);
      vec2 offset=normal*position.y*radius+tangent*(u-.5)*min(.75,.14*len);
      clip.xy+=2.*offset*clip.w/viewport;
      gl_Position=clip;
      light=colorA*mix(shape.y,shape.z,u)*min(1.,len*1.6);
      edge=position.y;
    }`,
    fragmentShader: `
    varying float edge;
    varying vec3 light;
    void main(){
      float r=edge*edge;
      gl_FragColor=vec4(light*(.66*exp(-32.*r)+.21*exp(-6.5*r)+.08*exp(-2.7*r)),1.);
    }`,
  });
  const mesh = new T.Mesh(geom, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  scene.add(mesh);
  let count = 0;
  const values = stream.array;
  function segment(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    color: number[],
    width: number,
    a: number,
    b: number,
  ) {
    if (count === limit || Math.max(a, b) < 0.012) return;
    let i = 48 * count++;
    values[i++] = ax;
    values[i++] = ay;
    values[i++] = az;
    values[i++] = bx;
    values[i++] = by;
    values[i++] = bz;
    values[i++] = color[0];
    values[i++] = color[1];
    values[i++] = color[2];
    values[i++] = width;
    values[i++] = a;
    values[i++] = b;
    for (let q = 0; q < 36; q++) values[i + q] = values[i + q - 12];
  }
  return {
    segment,
    resize(w: number, h: number) {
      viewport.set(w, h);
    },
    flush() {
      mesh.visible = count > 0;
      geom.setDrawRange(0, count * 6);
      if (count) {
        stream.clearUpdateRanges();
        stream.addUpdateRange(0, 48 * count);
        stream.needsUpdate = true;
      }
      count = 0;
    },
    dispose() {
      scene.remove(mesh);
      geom.dispose();
      mat.dispose();
    },
  };
}
export type Segment = ReturnType<typeof makeTrails>["segment"];
