import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {lacquer,glass,contactTexture} from './materials.js'
const finishes={
  room:['#ff714d','#a6eddd'],sea:['#15a49d','#ffdf87'],space:['#8363df','#87e6ff'],
  neon:['#ff5289','#9affdf'],wood:['#bd7241','#abe6a6'],ocean:['#4ba9e8','#daffff'],gold:['#ffa314','#fff4bd']
}
export function release(group){
  const mats=new Set()
  group.traverse(o=>{
    o.geometry?.dispose()
    if(o.material)mats.add(o.material)
  })
  for(const m of mats){m.map?.dispose();m.dispose()}
  group.removeFromParent()
}
export function makeCase(g,theme){
  const root=new T.Group()
  const [primary,mint]=finishes[theme]||finishes.room
  const gold='#ffb313',milk='#fff1c9',white='#fffdf6',deep='#bd4518'
  const w=g.w,d=g.d,h=g.h,x=w/2+.075,z=d/2+.075
  const parts=new Map()
  function lump(color,geom,u,v,t){
    if(!parts.has(color))parts.set(color,[])
    let geo=geom.index?geom.toNonIndexed():geom
    geo.translate(u,v,t)
    parts.get(color).push(geo)
  }
  function beam(col,u,v,t,a,b,c,r=.11){
    lump(col,new RoundedBoxGeometry(a,b,c,2,Math.min(r,a/2,b/2,c/2)),u,v,t)
  }
  function oval(col,u,v,t,a,b,c){
    lump(col,new T.SphereGeometry(1,22,14).scale(a,b,c),u,v,t)
  }
  function medallion(){
    const shape=new T.Shape()
    for(let i=0;i<10;i++){
      const a=Math.PI/2-i*Math.PI/5,r=i%2?.38:.71
      shape[i?'lineTo':'moveTo'](r*Math.cos(a),r*Math.sin(a))
    }
    shape.closePath()
    const geo=new T.ExtrudeGeometry(shape,{depth:.11,bevelEnabled:true,bevelThickness:.075,bevelSize:.075,bevelSegments:4})
    lump(gold,geo,0,-1.34,z+.79)
  }
  // The rounded base hides the lower edge of the clear shell.
  beam(deep,0,-2.17,0,w+.86,.46,d+.82,.21)
  beam(primary,0,-1.35,0,w+1.16,2.25,d+1.16,.66)
  beam(milk,0,-.31,0,w+1.12,.23,d+1.15)
  beam(mint,0,-.13,0,w+1.05,.48,d+1.12,.23)
  beam('#d6af7c',0,.03,0,w-.07,.22,d-.08,.11)
  beam(milk,0,-1.31,z+.49,4.5,1.82,.7,.35)
  medallion()
  const glazing=glass()
  const panels=[]
  const pane=(a,b,u,t,angle)=>{
    const geo=new T.PlaneGeometry(a,b).rotateY(angle).translate(u,h/2,t)
    panels.push(geo)
  }
  for(const sx of [1,-1]){
    pane(w,h,0,z*sx,0)
    pane(d,h,x*sx,0,Math.PI/2)
    beam(white,0,h,z*sx,w,.096,.102,.04)
    beam('#f7c49b',0,h-.10,z*sx,w,.072,.068,.026)
    beam(mint,x*sx,h,0,.48,.38,d+.22,.18)
    beam(white,x*sx,h+.145,0,.165,.14,d-.6,.06)
    oval(mint,sx*3.51,-1.31,z+.51,.45,.45,.27)
    for(const sz of [1,-1]){
      oval(mint,sx*(x-.9),-2.5,sz*(z-.95),.97,.72,.97)
      beam(mint,x*sx,h/2,z*sz,.32,h,.37,.15)
      beam(white,(x+.13)*sx,h/2,(z+.13)*sz,.09,h,.09,.04)
      beam(white,(x-.15)*sx,h/2,(z+.12)*sz,.065,h,.06,.03)
      beam(primary,x*sx,h-.54,z*sz,.72,1.73,.71,.29)
      beam(primary,x*sx,h+.01,(z-.44)*sz,.72,.66,1.36,.3)
      beam(milk,(x+.22)*sx,h-.54,(z+.24)*sz,.067,1,.06,.03)
    }
  }
  for(const [col,list] of parts){
    const geo=mergeGeometries(list)
    root.add(new T.Mesh(geo,lacquer(col,col==='#d6af7c'?.025:col===white?.45:.83)))
    for(const o of list)o.dispose()
  }
  const surface=new T.Mesh(mergeGeometries(panels),glazing)
  surface.renderOrder=3
  root.add(surface)
  const shadow=new T.Mesh(new T.PlaneGeometry(w*1.53,d*1.65),new T.MeshBasicMaterial({
    transparent:true,opacity:.78,depthWrite:false,map:contactTexture()
  }))
  shadow.rotation.x=-Math.PI/2
  shadow.position.set(.35,-3.18,.08)
  shadow.renderOrder=-9
  root.add(shadow)
  const pts=[[-x,z],[x,z],[x,-z],[-x,-z],[-x,z]].map(([a,b])=>new T.Vector3(a,g.line,b))
  const band=new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineDashedMaterial({
    color:0xff4933,dashSize:.47,gapSize:.31,transparent:true,opacity:.96,depthWrite:false
  }))
  band.computeLineDistances()
  root.add(band);root.band=band
  return root
}
