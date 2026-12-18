import * as T from 'three'
import { canvas, gradient } from './art.js'
import { roundPath } from './canvas.js'
const vtx = /* glsl */ `
varying vec3 viewDir;
varying vec3 nView;
varying vec3 localN;
varying vec2 st;
void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  viewDir=-p.xyz;
  nView=normalMatrix*normal;
  localN=normal;
  st=uv;
  gl_Position=projectionMatrix*p;
}`
const common = /* glsl */ `
varying vec3 viewDir;
varying vec3 nView;
varying vec3 localN;
varying vec2 st;
float band(float value,float centre,float size){
  return 1.-smoothstep(size*.3,size,abs(value-centre));
}
float spec(vec3 n, vec3 l, float p){
  return pow(max(dot(n,normalize(l)),0.),p);
}`
const lacquerFrag = /* glsl */ `
uniform vec3 paint;
uniform float shine;
void main(){
  vec3 n=normalize(nView);
  vec3 v=normalize(viewDir);
  vec3 refl=reflect(-v,n);
  float rim=pow(1.-clamp(dot(n,v),0.,1.),2.);
  float day=dot(n,normalize(vec3(-.56,.8,.4)));
  float side=dot(n,normalize(vec3(.6,.48,-.73)));
  vec3 c=paint*(.90+.23*day)+.08*max(day,0.);
  c*=mix(vec3(.97,.77,.69),vec3(1.),smoothstep(-.91,-.08,n.y));
  float window=band(refl.x,-.48,.15)*band(refl.y,.25,.62)*smoothstep(0.,.2,refl.z);
  float hi=spec(n,vec3(-.48,.59,.75),50.)+spec(n,vec3(.5,.62,.44),48.);
  float stripe=band(refl.y,.66,.07)+band(refl.x,.8,.055);
  c+=shine*(rim*.22+window*.45+stripe*.24+hi*.67+.26*pow(max(0.,side),5.));
  gl_FragColor=vec4(c,1.);
}`
const fruitFrag = /* glsl */ `
uniform sampler2D art;
uniform vec3 base;
uniform float photo;
uniform float fade;
uniform float blocked;
void main(){
  vec3 n=normalize(nView);
  vec3 v=normalize(viewDir);
  float ndv=clamp(dot(n,v),0.,1.);
  vec2 pos=normalize(localN).xy;
  vec4 img=texture2D(art,vec2(.5)+pos*.379);
  vec3 c=mix(base*.89,img.rgb,smoothstep(.04,.89,img.a));
  float rim=pow(1.-ndv,3.);
  float shade=clamp(-n.y*.45-.12,0.,1.);
  c*=1.-shade*.43-blocked*.15;
  c+=vec3(1.,.9,.68)*rim*(.15+.13*n.y);
  c+=vec3(.9,.95,1.)*spec(n,vec3(-.64,.7,.36),36.)*.20;
  c+=vec3(1.,.79,.57)*spec(n,vec3(.75,.35,.22),20.)*.32;
  c+=photo*(.27*spec(n,vec3(-.48,.64,.63),72.)-.09*pow(1.-ndv,1.6));
  gl_FragColor=vec4(c,fade);
}`
const glassFrag = /* glsl */ `
void main(){
  vec3 n=normalize(nView);
  float face=abs(dot(normalize(viewDir),n));
  vec2 p=min(st,vec2(1.)-st);
  float edge=(1.-smoothstep(0.,.009,min(p.x,p.y)));
  float x=st.x-st.y*.58;
  float line=band(x,-.41,.12)+band(x,-.26,.012)+band(x,.88,.045);
  float fres=pow(1.-face,3.);
  float a=.016+fres*.085+line*.13+edge*.54;
  vec3 c=mix(vec3(.66,1.,.96),vec3(1.,1.,.96),min(1.,edge+line+.2));
  gl_FragColor=vec4(c,a);
}`
export const tex = (c) => {
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.NoColorSpace
  return t
}
const color = (s) => new T.Color(s).convertLinearToSRGB()
const shader = (fragmentShader, uniforms = {}, options = {}) =>
  new T.ShaderMaterial({
    uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, { value: v }])),
    vertexShader: vtx,
    fragmentShader: common + fragmentShader,
    ...options,
  })
export function lacquer(col, shine = 1) {
  return shader(lacquerFrag, { paint: color(col), shine })
}
export function fruitSkin(map, c, photo) {
  return shader(fruitFrag, { art: map, base: color(c), photo: photo ? 1 : 0, fade: 1, blocked: 0 })
}
export const glass = () =>
  shader(
    glassFrag,
    {},
    {
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      forceSinglePass: true,
    }
  )
export function shadowTexture() {
  const im = gradient([
    [0, 'rgba(79,31,14,.87)'],
    [0.43, 'rgba(91,42,24,.52)'],
    [0.77, 'rgba(91,42,20,.14)'],
    [1, 'rgba(94,39,10,0)'],
  ])
  const t = tex(im)
  t.colorSpace = T.SRGBColorSpace
  return t
}
export function contactTexture() {
  const c = canvas(512, 384),
    t = c.getContext('2d')
  t.shadowBlur = 29
  t.shadowColor = 'rgba(50,14,4,.85)'
  t.shadowOffsetY = 15
  t.fillStyle = '#4a1608'
  roundPath(t, 70, 55, 372, 256, 35)
  t.fill()
  const map = tex(c)
  map.colorSpace = T.SRGBColorSpace
  return map
}
export function ringTexture() {
  const c = canvas(320),
    t = c.getContext('2d')
  for (const [w, c, b] of [
    [16, '#ffac09', 28],
    [11, '#ffdf2b', 13],
    [7, '#fff', 4],
  ]) {
    t.shadowBlur = b
    t.shadowColor = '#ffb702'
    t.strokeStyle = c
    t.lineWidth = w
    t.beginPath()
    t.arc(160, 160, 124, 0, Math.PI * 2)
    t.stroke()
  }
  t.shadowColor = '#ffb500'
  t.shadowBlur = 12
  t.fillStyle = '#ffffe7'
  for (const [x, y, r] of [
    [48, 66, 22],
    [269, 231, 17],
    [259, 48, 9],
  ]) {
    t.beginPath()
    t.moveTo(x, y - r)
    t.quadraticCurveTo(x + 3, y - 3, x + r, y)
    t.quadraticCurveTo(x + 3, y + 3, x, y + r)
    t.quadraticCurveTo(x - 3, y + 3, x - r, y)
    t.quadraticCurveTo(x - 3, y - 3, x, y - r)
    t.fill()
  }
  const map = tex(c)
  map.colorSpace = T.SRGBColorSpace
  return map
}
