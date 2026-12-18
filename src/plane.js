// Estimate a horizontal surface from a cluster of near-coplanar SLAM feature points.
// Ignore far background features and require support on both sides of the screen ray.
export function tablePoint(points,camera,ray){
  if(!points?.length||!Number.isFinite(ray.y)||ray.y>-.13)return null
  const candidates=[]
  for(const item of points){
    const p=item.position
    if(!p||item.confidence<.15)continue
    const dist=(p.y-camera.y)/ray.y
    if(!(dist>.17&&dist<2.4))continue
    const x=camera.x+ray.x*dist,z=camera.z+ray.z*dist
    const delta=Math.hypot(x-p.x,z-p.z)
    if(delta>Math.min(.38,dist*.42))continue
    candidates.push({y:p.y,dist,x,z,delta,weight:1/(.08+delta)})
  }
  candidates.sort((a,b)=>a.delta-b.delta)
  candidates.length=Math.min(candidates.length,55)
  if(candidates.length<4)return null
  let best=null,value=0
  for(const p of candidates){
    const near=candidates.filter(f=>Math.abs(p.y-f.y)<Math.max(.014,p.dist*.035))
    if(near.length<4)continue
    const sum=near.reduce((s,f)=>s+f.weight,0)
    if(sum<=value)continue
    value=sum
    const y=near.reduce((s,f)=>s+f.y*f.weight,0)/sum
    const distance=(y-camera.y)/ray.y
    best={x:camera.x+distance*ray.x,y,z:camera.z+distance*ray.z,distance}
  }
  return best
}
