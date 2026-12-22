import { Matrix4, Vector3, Euler, Quaternion } from 'three'

export type Point = [number, number]
export type Vec = [number, number, number]
export type Kind = 'property'|'building'|'floor'|'unit'|'room'|'wall'|'door'|'window'|'roof'|'slab'|'ceiling'|'stair'|'asset'|'utility'|'marker'|'zone'
export type Meta = Record<string, string | number | boolean | number[]>
export interface Entity {
  id: string
  parent: string | null
  name: string
  kind: Kind
  type: string
  position: Vec
  rotation: Vec
  scale: Vec
  size: Vec
  polygon?: Point[]
  color: string
  roughness: number
  metallic: number
  hidden?: boolean
  locked?: boolean
  meta: Meta
}
export interface Prefab { name: string; entries: Entity[] }
export interface Project {
  format: 'kok-building-project'
  version: '1.0.0'
  id: string
  name: string
  entities: Entity[]
  prefabs: Prefab[]
  assets: Record<string, string>
}

export const id = () => crypto.randomUUID()
export const rad = (degrees: number) => degrees * Math.PI / 180
export const deg = (radians: number) => radians * 180 / Math.PI
export const rect = (width: number, depth: number, x = 0, z = 0): Point[] =>
  [[x,z], [x+width,z], [x+width,z+depth], [x,z+depth]]
export const edges = (p: Point[]) => p.map((v,i) => [v,p[(i+1)%p.length]] as [Point,Point])
export const bounds = (p: Point[]) => {
  const x = p.map(v => v[0]), z = p.map(v => v[1])
  const minX=Math.min(...x), minZ=Math.min(...z), maxX=Math.max(...x), maxZ=Math.max(...z)
  return { minX, minZ, maxX, maxZ, width: maxX-minX, depth: maxZ-minZ }
}
export const area = (p: Point[]) => Math.abs(edges(p).reduce((sum,[[x,z],[a,b]]) => sum+x*b-a*z,0))/2
const cross = (a: Point,b: Point,c: Point) => (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
const onSegment = (p: Point,a: Point,b: Point) => Math.abs(cross(a,b,p)) < 1e-7 &&
  p[0]>=Math.min(a[0],b[0])-1e-7 && p[0]<=Math.max(a[0],b[0])+1e-7 &&
  p[1]>=Math.min(a[1],b[1])-1e-7 && p[1]<=Math.max(a[1],b[1])+1e-7
export function inPolygon(p: Point, polygon: Point[]) {
  let inside = false
  for (const [a,b] of edges(polygon)) {
    if (onSegment(p,a,b)) return true
    if ((a[1]>p[1]) !== (b[1]>p[1]) && p[0] < (b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]) inside = !inside
  }
  return inside
}
export function validPolygon(polygon: Point[]) {
  if (polygon.length<3 || area(polygon)<.005 || polygon.flat().some(v=>!Number.isFinite(v))) return false
  const lines = edges(polygon)
  return lines.every(([a,b],i) => Math.hypot(a[0]-b[0],a[1]-b[1])>.001 &&
    lines.every(([c,d],j) => j<=i || j===i+1 || (i===0 && j===lines.length-1) ||
      !(onSegment(a,c,d)||onSegment(b,c,d)||onSegment(c,a,b)||onSegment(d,a,b)||
      (cross(a,b,c)*cross(a,b,d)<0 && cross(c,d,a)*cross(c,d,b)<0))))
}

export function entity(kind: Kind, name: string, parent: string | null, extra: Partial<Entity> = {}): Entity {
  return {id:id(), kind, name, parent, type:kind, position:[0,0,0], rotation:[0,0,0], scale:[1,1,1],
    size:[1,1,1],color:'#c0a888',roughness:.78,metallic:0,meta:{},...extra}
}
// Keep lookups cheap on multi-building scenes. Validate cached slots after an edit or a reorder.
const slots = new WeakMap<Entity[],Map<string,number>>()
export function get(p:Project,key:string|null|undefined) {
 if(key==null)return undefined
 const a=p.entities, i=slots.get(a)?.get(key)
 if(i!==undefined && a[i]?.id===key)return a[i]
 const map=new Map<string,number>()
 for(let n=0;n<a.length;n++)if(!map.has(a[n].id))map.set(a[n].id,n)
 slots.set(a,map)
 const j=map.get(key)
 return j===undefined?undefined:a[j]
}
export const children = (p: Project, key: string) => p.entities.filter(e=>e.parent===key)
export function ancestry(p: Project, e: Entity): Entity[] {
  const chain: Entity[] = []
  let current: Entity | undefined = e
  while (current && !chain.includes(current)) { chain.push(current); current = get(p,current.parent) }
  return chain
}
export const ancestor = (p: Project,e: Entity,kind: Kind) => ancestry(p,e).find(v=>v.kind===kind)
export const tree = (p: Project,key: string) => p.entities.filter(e=>ancestry(p,e).some(v=>v.id===key))
export const isLocked = (p: Project,e: Entity) => ancestry(p,e).some(v=>v.locked)
export const isHidden = (p: Project,e: Entity) => ancestry(p,e).some(v=>v.hidden)
export function matrix(e: Entity) {
  return new Matrix4().compose(new Vector3(...e.position),new Quaternion().setFromEuler(new Euler(...e.rotation.map(rad) as Vec)),new Vector3(...e.scale))
}
export const world = (p: Project,e: Entity) => ancestry(p,e).reduceRight((m,v)=>m.multiply(matrix(v)),new Matrix4())
export const point = (m: Matrix4,p: Vec): Vec => new Vector3(...p).applyMatrix4(m).toArray()
export const worldPos = (p: Project,e: Entity) => point(world(p,e),[0,0,0])
export const localPoint = (p: Project,e: Entity | undefined,v: Vec) => e ? point(world(p,e).invert(),v) : v
export const worldPoly = (p: Project,e: Entity) => (e.polygon??[]).map(([x,z]) => {
  const v=point(world(p,e),[x,0,z]); return [v[0],v[2]] as Point
})
export function reparent(p: Project,e: Entity,parent: Entity | undefined) {
  if (parent && ancestry(p,parent).includes(e)) throw Error('An object cannot be parented to its own descendant.')
  const transform = world(p,e)
  if (parent) transform.premultiply(world(p,parent).invert())
  const position=new Vector3(), rotation=new Quaternion(), scale=new Vector3()
  transform.decompose(position,rotation,scale)
  e.position=position.toArray()
  e.rotation=new Euler().setFromQuaternion(rotation).toArray().slice(0,3).map(v=>deg(Number(v))) as Vec
  e.scale=scale.toArray()
  e.parent=parent?.id??null
}
export function duplicate(entries: Entity[], parent: string | null, offset: Vec = [0,0,0]) {
  const ids = new Map(entries.map(e=>[e.id,id()]))
  return entries.map(original=>{
    const e=structuredClone(original)
    e.id=ids.get(e.id)!
    const internal=e.parent && ids.get(e.parent)
    e.parent=internal || parent
    if (!internal) e.position=e.position.map((v,i)=>v+offset[i]) as Vec
    for (const [key,val] of Object.entries(e.meta)) if (typeof val==='string' && ids.has(val)) e.meta[key]=ids.get(val)!
    return e
  })
}
export function makeWall(parent: string,a: Point,b: Point,height=2.8,thickness=.17,type='partition') {
  return entity('wall',type==='exterior'?'Exterior wall':'Partition wall',parent,{
    type,size:[Math.hypot(b[0]-a[0],b[1]-a[1]),height,thickness],position:[a[0],0,a[1]],
    rotation:[0,deg(Math.atan2(a[1]-b[1],b[0]-a[0])),0],color:type==='exterior'?'#e2cfaf':'#eae4d8',
    meta:{construction:'completed',interiorMaterial:'painted concrete',exteriorMaterial:'plaster',collision:'static'}
  })
}
export function addOpening(wall: Entity,kind: 'door'|'window',center: number,type: string=kind) {
  const width=Math.min(kind==='door'?.9:1.35,wall.size[0]-.12)
  if (width<.3) throw Error('Select a longer wall.')
  return entity(kind,type===kind?(kind==='door'?'Interior door':'Sliding window'):type,wall.id,{
    type,position:[Math.max(width/2+.03,Math.min(wall.size[0]-width/2-.03,center)),kind==='door'?0:.95,0],
    size:[width,Math.min(kind==='door'?2.1:1.15,wall.size[1]-(kind==='door'?0:.95)),.08],
    color:kind==='door'?'#825235':'#526770',meta:{hinge:'left',angle:85,slide:/slid|louver/i.test(type),open:false,locked:false,frame:.055,interaction:kind==='door'?'open-door':'open-window'}
  })
}
export function openingAt(p:Project,floor:Entity,position:Point,kind:'door'|'window',type?:string) {
  for(const wall of children(p,floor.id).filter(e=>e.kind==='wall')){
    const [x,,z]=point(matrix(wall).invert(),[position[0],0,position[1]])
    if(Math.abs(z)>.001||x<.3||x>wall.size[0]-.3)continue
    const opening=addOpening(wall,kind,x,type)
    p.entities.push(opening)
    return opening
  }
  throw Error(`No wall at ${position.join(', ')} on ${floor.name} for ${kind}`)
}
export const roomTypes = 'Living room|Bedroom|Master bedroom|Children’s bedroom|Guest bedroom|Kitchen|Dining room|Bathroom|Toilet|Laundry room|Pantry|Study|Home office|Storage room|Balcony|Corridor|Entrance hall|Garage|Provision store|Supermarket section|Restaurant dining area|Commercial kitchen|Pharmacy|Electronics shop|Reception|Office|Conference room|Retail showroom|Mechanic workshop|Storage warehouse|Security room|Classroom|Computer laboratory|Science laboratory|Library|Hospital ward|Consultation room|Waiting room|Staff room|Assembly hall|Production room|Equipment room|Generator room|Loading area|Maintenance room|Industrial storage area'.split('|')
export const checklist = ['Dimensions and architecture','Room purpose','Primary furniture','Secondary furniture','Appliances and electronics','Lighting and utilities','Decorations and textiles','Small objects','Interactions','Room validation']
export const makeRoom = (floor: Entity,polygon: Point[],type: string,parent=floor.id) => entity('room',type,parent,{
  type,polygon,color:/kitchen|bath|toilet|clinic/i.test(type)?'#dadbc8':/bed/i.test(type)?'#e3d3af':'#dfc6a1',
  size:[bounds(polygon).width,Number(floor.meta.ceiling??2.8),bounds(polygon).depth],
  meta:{floorMaterial:'ceramic tile',wallMaterial:'painted concrete',ceilingMaterial:'painted concrete',streaming:false}
})
export function addRoomWalls(p: Project,floor: Entity,polygon: Point[]) {
  const candidates = children(p,floor.id).filter(e=>e.kind==='wall')
  for(const [a,b] of edges(polygon)) {
    const stops: [number,number][]=[]
    const dx=b[0]-a[0], dz=b[1]-a[1], squared=dx*dx+dz*dz
    if (squared<.000001) continue
    for (const wall of candidates) {
      const start: Point=[wall.position[0],wall.position[2]]
      const end3=point(matrix(wall),[wall.size[0],0,0])
      const end: Point=[end3[0],end3[2]]
      if (Math.abs(cross(a,b,start))>.0001||Math.abs(cross(a,b,end))>.0001) continue
      const t=(q:Point)=>((q[0]-a[0])*dx+(q[1]-a[1])*dz)/squared
      const ts=[t(start),t(end)].sort((x,y)=>x-y)
      if(ts[1]>0 && ts[0]<1) stops.push([Math.max(0,ts[0]),Math.min(1,ts[1])])
    }
    let cursor=0
    const append=(start:number,end:number)=>{if(end-start>.0001)p.entities.push(makeWall(floor.id,[a[0]+dx*start,a[1]+dz*start],[a[0]+dx*end,a[1]+dz*end],Number(floor.meta.ceiling??2.8)))}
    for (const [start,end] of stops.sort((a,b)=>a[0]-b[0])) { append(cursor,start); cursor=Math.max(cursor,end) }
    append(cursor,1)
  }
}
export function floorEntity(building: Entity,name: string,elevation=0,polygon=building.polygon??rect(10,8)):Entity {
  return entity('floor',name,building.id,{position:[0,elevation,0],polygon:structuredClone(polygon),color:'#bdb7aa',size:[bounds(polygon).width,3.15,bounds(polygon).depth],
    meta:{ceiling:2.95,slab:.2,construction:'completed',occupancy:'unassigned',streaming:true}})
}
export function applyFootprint(e: Entity, polygon: Point[]) {
  if (!validPolygon(polygon)) throw Error('Draw a simple, non-intersecting boundary.')
  e.polygon=polygon
  const b=bounds(polygon); e.size[0]=b.width; e.size[2]=b.depth
}

export function worldBuilding(input: unknown, selection?: string): {name:string; polygon:Point[]; metadata:Meta} {
  if (!input || typeof input!=='object') throw Error('Expected a World Blueprint object.')
  const doc=input as Record<string, any>
  const candidates = Array.isArray(doc.objects) ? doc.objects.filter(o=>o?.category==='building') : [doc]
  const building = selection ? candidates.find(o=>o.id===selection) : candidates[0]
  if (!building) throw Error('The World Blueprint contains no matching building.')
  const g=building.geometry??building
  const transform=building.transform??{}
  const scale=transform.scale??[1,1,1]
  const points=g.points??g.footprint??building.footprint
  const width=Number(g.width??building.dimensions?.width??building.width), depth=Number(g.depth??g.length??building.dimensions?.length??building.length)
  const polygon: Point[]=Array.isArray(points)&&points.length>=3?points.map((v: any)=>[Number(v[0]??v.x)*scale[0],Number(v[1]??v.z)*scale[2]]) :
    rect(width*scale[0],depth*scale[2],-width*scale[0]/2,-depth*scale[2]/2)
  if (!validPolygon(polygon)) throw Error('The building footprint is missing or invalid.')
  return {name:String(building.name??'Imported building'),polygon,metadata:{
    worldBuildingId:String(building.buildingId??building.id??id()),worldPosition:transform.position??building.worldPosition??[0,0,0],
    worldRotationDegrees:-Number(transform.rotationY??building.rotation??0),worldCoordinateSystem:'threejs-y-up',
    district:String(building.properties?.district??building.district??''),classification:String(building.kind??building.classification??'building')}}
}
