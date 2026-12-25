import * as THREE from "three";
import { palette } from "./palette";

// A procedural radiance field for the light inside the tree. Each instance is a
// world-space ellipsoid. We project its three axes through the camera Jacobian,
// then factor the resulting 2D covariance to draw a truncated Gaussian footprint.
export function makeSplats(
  parent: THREE.Group,
  uniforms: Record<string, { value: number }>,
  rows: number,
  rnd: () => number,
) {
  const viewport = new THREE.Vector2(1, 1);
  // Batch the quads in a single indexed draw. Repeating each immutable
  // seed costs little and avoids many tiny instances on software WebGL.
  const geometry = new THREE.BufferGeometry();
  const count = 1536;
  const data = new Float32Array(count * 16);
  const positions = new Float32Array(count * 12);
  const indices = new Uint16Array(count * 6);
  for (let i = 0; i < count; i++) {
    const seed = [rnd(), rnd(), rnd(), i % 16];
    const v = 4 * i;
    for (let j = 0; j < 4; j++) data.set(seed, (v + j) * 4);
    positions.set([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], i * 12);
    indices.set([v, v + 1, v + 2, v, v + 2, v + 3], i * 6);
  }
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("seed", new THREE.BufferAttribute(data, 4));
  const material = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, viewport: { value: viewport } },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
   attribute vec4 seed;
   uniform vec2 viewport;
   uniform float growth,flow,turn,twist,fall,finish,thrust,sky;
   ${palette}
   varying vec2 q;
   varying vec3 color;
   const float tau=6.283185307;
   // Pixel displacement at a point c from one standard deviation along an axis.
   vec2 projectAxis(vec3 c,vec3 axis,vec2 focal){
     vec3 v=mat3(modelViewMatrix)*axis;
     float z=max(1.,-c.z);
     return focal*(v.xy+c.xy*v.z/z)/z;
   }
   void main(){
     float h=seed.x;
     float layer=seed.w;
     if(layer>=12. && sky<.5){gl_Position=vec4(2.,2.,2.,1.);return;}
     float phase=seed.y*tau;
     float radius=36.+383.*pow(1.-h,.88);
     float flicker=.63+.37*sin(2.6*flow+phase+h*13.);
     float theta=h*tau*${rows.toFixed(1)}+turn;
     float y=-333.+740.*h;
     float pitch=.0;
     vec3 sigma,hue;
     float opacity=smoothstep(h-.088,h+.016,growth)*(1.-smoothstep(.95-h,1.04-h,fall));
     if(layer<8.){
       // Soft, refracted bands aligned with the moving edge of the helix.
       float pulse=pow(.5+.5*cos(tau*(h*3.7-flow*.225-.061*sin(flow*1.46))),12.);
       radius+=3.*sin(phase+flow)+8.*twist;
       theta+=twist*(.1+h*.45)*.26+.012*sin(3.7*flow-71.*h+seed.z*.65);
       pitch=740./(tau*${rows.toFixed(1)}*radius);
       sigma=vec3(9.+18.*seed.z,1.3+seed.y*2.7,3.7+seed.z*4.);
       opacity*=(.057+.16*pulse)*(.65+.5*flicker);
       hue=mix(vec3(1.,.38,.065),vec3(1.,.77,.22),seed.z);
     }else if(layer<12.){
       // Moving shafts within the crown, just behind the labels.
       theta=phase+turn+flow*(.17+seed.z*.15)+sin(12.*h-flow)*.32;
       radius*=.24+.69*seed.z;
       pitch=.6+.25*sin(flow+h*14.);
       y+=14.*sin(flow*1.3+phase);
       sigma=vec3(18.+17.*seed.y,3.+5.*seed.z,7.);
       hue=mix(vec3(.02,.6,.32),vec3(.1,.53,.81),seed.y);
       opacity*=.054*flicker;
     }else if(layer<15.){
       // Broad, low reflections spread horizontally across the ground.
       radius=40.+510.*h;
       theta=phase+flow*.1;
       y=-488.+8.*sin(phase);
       sigma=vec3(19.+seed.z*47.,.75+1.3*seed.y,10.);
       hue=mix(vec3(1.,.42,.055),vec3(.035,.65,.55),h*h);
       float ripple=pow(max(0.,cos(.035*radius-3.4*flow)),9.);
       opacity=smoothstep(-.01,.13,growth)*(1.-smoothstep(.91,1.16,fall))*(.037+.087*ripple)*(1.-h*.74);
     }else{
       // Near-camera snow. These out-of-focus flecks travel through depth.
       radius=490.+seed.y*510.;
       theta=tau*seed.z+flow*.025;
       y=mod(1400.*h+1400.-flow*(24.+seed.z*34.),1400.)-700.;
       sigma=vec3(2.+seed.y*4.,3.6+thrust*6.,3.);
       hue=mix(vec3(.4,.83,1.),vec3(1.,.73,.33),seed.z);
       opacity=.20*flicker*(1.-finish);
     }
     if(layer<12.) {
       if(variant>0.)hue=mix(hue,spectral(variant+h*.56+flow*.027),layer<8.?.16:.54);
     }
     vec3 radial=vec3(sin(theta),0.,cos(theta));
     vec3 tangent=normalize(vec3(cos(theta),pitch,-sin(theta)));
     vec3 up=cross(radial,tangent);
     vec3 center=radial*radius+vec3(0.,y,0.);
     vec3 c=(modelViewMatrix*vec4(center,1.)).xyz;
     if(opacity<.002||c.z> -100.){gl_Position=vec4(2.,2.,2.,1.);return;}
     vec2 focal=.5*viewport*vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
     vec2 a=projectAxis(c,tangent*sigma.x,focal);
     vec2 b=projectAxis(c,up*sigma.y,focal);
     vec2 d=projectAxis(c,radial*sigma.z,focal);
     vec3 u=vec3(a.x,b.x,d.x),v=vec3(a.y,b.y,d.y);
     float coc=clamp(abs(c.z+2420.)*.002,0.,3.);
     float variance=.32+coc*coc;
     float xx=dot(u,u),yy=dot(v,v),xy=dot(u,v);
     float l00=sqrt(xx+variance);
     float l10=xy/l00;
     float l11=sqrt(max(.00001,yy+variance-l10*l10));
     q=position.xy*2.35;
     vec2 offset=vec2(q.x*l00,q.x*l10+q.y*l11);
     vec4 clip=projectionMatrix*vec4(c,1.);
     clip.xy+=2.*offset*clip.w/viewport;
     gl_Position=clip;
     float energy=sqrt(max(.001,xx*yy-xy*xy))/(l00*l11);
     color=hue*opacity*energy*(.64+.36*smoothstep(-.2,.7,radial.z));
   }`,
    fragmentShader: `
    varying vec2 q;
    varying vec3 color;
    void main(){
      float r2=dot(q,q);
      float weight=max(0.,exp(-.5*r2)-.063);
      gl_FragColor=vec4(color*weight*1.5,1.);
    }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  parent.add(mesh);
  return {
    resize(w: number, h: number) {
      viewport.set(w, h);
      geometry.setDrawRange(
        0,
        6 * (w * h < 1000000 ? 512 : w * h < 2500000 ? 960 : count),
      );
    },
    dispose() {
      parent.remove(mesh);
      geometry.dispose();
      material.dispose();
    },
  };
}
