import { ancestor, children, entity, localPoint, point, world, worldPos, inPolygon, type Entity, type Point, type Project, type Vec } from './model'

export function storeys(p:Project, f:Entity){
  return children(p,f.parent??'').filter(v=>v.kind==='floor').sort((a,b)=>a.position[1]-b.position[1])
}
export function above(p:Project, f:Entity){
  return storeys(p,f).filter(v=>v.position[1]>f.position[1]+.01)
}
// Local Y offsets allow a scaled building to be moved or rotated as a single unit.
export function stops(p:Project,s:Entity){
  const from=ancestor(p,s,'floor')
  if(!from)return []
  const upper=above(p,from)
  const i=s.meta.targetFloor?upper.findIndex(f=>f.id===s.meta.targetFloor):s.type==='elevator'?upper.length-1:0
  if(i<0||i>=upper.length||(i>0&&s.type!=='elevator'))return []
  const z=s.size[2]/2
  return [from,...upper.slice(0,i+1)].map((floor,j)=>{
    const y=localPoint(p,s,worldPos(p,floor))[1]
    const landing=point(world(p,s),[0,y,s.type==='elevator'||j>0?z+.52:-z-.52])
    return {floor,y,landing}
  })
}
export function fitLink(p:Project,s:Entity){
  const list=stops(p,s)
  if(!list.length)throw Error('Create an upper floor first. Stairs must connect adjacent storeys.')
  const rise=list.at(-1)!.y
  if(rise<=0)throw Error('The upper landing must be above the starting floor.')
  s.size[1]=rise
  s.meta.targetFloor=list.at(-1)!.floor.id
  s.meta.steps=Math.max(2,Math.ceil(rise*s.scale[1]/.175))
  s.meta.interaction=s.type==='elevator'?'Elevator connection':s.type==='ramp'?'Vehicle ramp':'Stair connection'
  s.meta.collision=s.type==='elevator'?'movable':'static'
  s.meta.proxy='combined'
  s.meta.linked=true
}
export function connector(p:Project,f:Entity,type:string,position:Vec,width:number,depth:number,target?:string){
  const lift=type==='elevator'
  const e=entity('stair',lift?'Passenger lift':'Stair flight',f.id,{
    type,position:[position[0],0,position[2]],size:[width,1,depth],color:lift?'#507370':'#bcb1a3',
    meta:{handrail:true,targetFloor:target??''}
  })
  // The floor is resolvable via parent before the new entity is inserted.
  fitLink(p,e)
  return e
}
export function opening(p:Project,s:Entity,surface:Entity){
  const lift=s.type==='elevator'
  const z1=lift||s.type==='ramp'?-.5:-.27, z2=lift||s.type==='ramp'?.5:.52, half=lift||s.type==='ramp'?.5:.56
  const m=world(p,surface).invert().multiply(world(p,s))
  return [[-half,z1],[half,z1],[half,z2],[-half,z2]].map(([x,z])=>{
    const v=point(m,[x*s.size[0],0,z*s.size[2]])
    return [v[0],v[2]] as Point
  })
}
export function insideSurface(p:Project,s:Entity,f:Entity){
  return !!f.polygon && opening(p,s,f).every(v=>inPolygon(v,f.polygon!))
}
export function accessProblems(p:Project,s:Entity){
  const list=stops(p,s),issues:string[]=[]
  if(!list.length)return ['Missing upper landing in this building']
  const lift=s.type==='elevator',w=s.size[0]*s.scale[0],run=s.size[2]*s.scale[2]
  if(list.some(({floor})=>!insideSurface(p,s,floor)))issues.push('Opening extends outside a floor')
  if(w<(lift?1.45:.9)||lift&&run<1.45)issues.push('Widen the connection for the player')
  if(Math.abs(list.at(-1)!.y-s.size[1])>.02||Math.abs(list[0].y)>.02)issues.push('Refit rise to landing')
  if(Math.abs(s.rotation[0])+Math.abs(s.rotation[2])>.001)issues.push('Keep the connection upright')
  if(lift&&list.slice(1).some((v,i)=>v.y-list[i].y<2.38))issues.push('Lift cabin needs 2.38 m headroom')
  if(s.type==='straight'){
    const steps=Number(s.meta.steps)
    if(!(steps>=2&&steps<=40)||run/steps<.2||s.size[1]*s.scale[1]/steps>.22)issues.push('Check stair tread depth or riser height')
  }
  for(const {floor,landing} of list){
    const v=localPoint(p,floor,landing)
    if(floor.polygon&&!inPolygon([v[0],v[2]],floor.polygon))issues.push('No landing space on '+floor.name)
    const obstacle=p.entities.find(e=>{
      if(!['asset','wall'].includes(e.kind)||ancestor(p,e,'floor')!==floor||e.meta.collision==='none')return false
      const [x,y,z]=localPoint(p,e,landing)
      const half=e.size[0]/2
      if(e.kind==='wall'&&children(p,e.id).some(d=>d.kind==='door'&&!d.meta.locked&&Math.abs(d.position[0]-x)<d.size[0]/2))return false
      return Math.abs(x-(e.kind==='wall'?half:0))<half+.25&&Math.abs(z)<e.size[2]/2+.25&&y<e.size[1]&&y> -1.8
    })
    if(obstacle)issues.push(floor.name+' landing blocked by '+obstacle.name)
  }
  return issues
}
// Only adjust directly linked flights. Custom manual models keep their authored rise.
export function refitBuilding(p:Project,e:Entity){
  const b=ancestor(p,e,'building')
  if(!b)return
  for(const s of p.entities.filter(s=>s.kind==='stair'&&s.meta.linked&&ancestor(p,s,'building')===b)){
    if(stops(p,s).length)fitLink(p,s)
  }
}
export function roomAt(p:Project, floor:Entity, position:Vec) {
  return p.entities.find(e=>{
    if(e.kind!=='room'||!e.polygon||ancestor(p,e,'floor')!==floor)return false
    const [x,,z]=localPoint(p,e,position)
    return inPolygon([x,z],e.polygon)
  })
}
