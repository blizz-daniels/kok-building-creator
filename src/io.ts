import {accessProblems, stops, roomAt} from './access'
import Ajv from 'ajv'
import { AnimationClip, OrthographicCamera, Scene } from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import schema from './blueprint.schema.json'
import { assetAnimations, dispose, floorOpenings, model, stats, wallPanels, type Scope } from './geometry'
import { ancestor, ancestry, area, bounds, children, edges, get, inPolygon, localPoint, tree, validPolygon, worldPos, type Entity, type Point, type Project } from './model'

const blueprintValidation=new Ajv({strict:false}).compile(schema)
export interface Issue { severity:'error'|'warning'; message:string; id:string }
const kinds = new Set('property building floor unit room wall door window roof slab ceiling stair asset utility marker zone'.split(' '))
const record=(v:unknown):v is Record<string,unknown>=>Boolean(v&&typeof v==='object'&&!Array.isArray(v))
const vec=(v:unknown,n=3):v is number[]=>Array.isArray(v)&&v.length===n&&v.every(i=>typeof i==='number'&&Number.isFinite(i))
export function parseProject(data:unknown):Project {
  if(!record(data)||data.format!=='kok-building-project')throw Error('Choose a KoK project bundle.')
  const input=structuredClone(data)
  if(input.version==='0.9.0') { input.version='1.0.0';input.prefabs??=[];input.assets??={} }
  if(input.version!=='1.0.0'||typeof input.id!=='string'||typeof input.name!=='string'||!Array.isArray(input.entities)||!record(input.assets)||!Array.isArray(input.prefabs))
    throw Error('Unsupported or malformed KoK project.')
  const safeEntity=(e:unknown):e is Entity=>record(e)&&typeof e.id==='string'&&typeof e.name==='string'&&typeof e.kind==='string'&&kinds.has(e.kind)&&
    typeof e.type==='string'&&(e.parent===null||typeof e.parent==='string')&&vec(e.position)&&vec(e.rotation)&&vec(e.scale)&&vec(e.size)&&
    e.size.every(v=>v>0)&&e.scale.every(v=>v>0)&&typeof e.color==='string'&&/^#[a-f0-9]{6}$/i.test(e.color)&&
    typeof e.roughness==='number'&&Number.isFinite(e.roughness)&&typeof e.metallic==='number'&&Number.isFinite(e.metallic)&&record(e.meta)&&
    Object.values(e.meta).every(v=>typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v)||Array.isArray(v)&&v.every(n=>typeof n==='number'&&Number.isFinite(n)))&&
    (e.polygon===undefined||Array.isArray(e.polygon)&&e.polygon.every(v=>vec(v,2)))
  if(!input.entities.every(safeEntity)||input.entities.filter(e=>e.kind==='property'&&e.parent===null).length!==1||
    !input.prefabs.every(v=>record(v)&&typeof v.name==='string'&&Array.isArray(v.entries)&&v.entries.every(safeEntity))||
    !Object.values(input.assets).every(v=>typeof v==='string'&&/^data:(model\/gltf-binary|application\/octet-stream);base64,/.test(v)))
    throw Error('Project contains unsupported entities, transforms or assets.')
  const p=input as unknown as Project
  if(validate(p).some(e=>e.severity==='error'&&/Duplicate|parent|cycle/.test(e.message)))throw Error('Project has an invalid entity hierarchy.')
  return p
}

export function connections(p:Project, entries=p.entities) {
  const result: {id:string;from:string;to:string;type:string;position:number[];arrival?:number[];entryRoom?:string;exitRoom?:string;stopIndex?:number}[]=[]
  const rooms=entries.filter(e=>e.kind==='room'&&e.polygon)
  for(const e of entries) {
    const floor=ancestor(p,e,'floor')
    if(!floor)continue
    const origin=worldPos(p,e)
    if(e.kind==='door'){
      const wall=get(p,e.parent)
      if(!wall)continue
      const position=[origin[0],origin[1],origin[2]]
      const candidates=rooms.filter(r=>{
        if(ancestor(p,r,'floor')?.id!==floor.id)return false
        const v=localPoint(p,r,origin)
        return inPolygon([v[0],v[2]],r.polygon!)
      })
      const [a,b]=candidates
      if(a)result.push({id:e.id,from:a.id,to:b?.id??'outside',type:'door',position})
    }
    if(e.kind==='stair'){
      const levels=stops(p,e)
      for(let i=1;i<levels.length;i++){
        const a=levels[i-1],b=levels[i]
        if(!e.meta.linked&&e.type!=='elevator'){result.push({id:e.id,from:a.floor.id,to:b.floor.id,type:'stair',position:origin});continue}
        result.push({id:e.id,from:a.floor.id,to:b.floor.id,type:e.type==='elevator'?'elevator':e.type==='ramp'?'ramp':'stair',
          position:a.landing,arrival:b.landing,stopIndex:i,
          entryRoom:roomAt(p,a.floor,a.landing)?.id,exitRoom:roomAt(p,b.floor,b.landing)?.id})
      }
    }
  }
  return result
}
export function route(p:Project, from:string,to:string) {
  const links=connections(p),queue=[[from]],seen=new Set([from])
  while(queue.length){
    const path=queue.shift()!,current=path.at(-1)!
    if(current===to)return path
    for(const edge of links.filter(v=>get(p,v.id)?.meta.locked!==true)){
      const link=edge.type==='door'||get(p,from)?.kind==='floor'?edge:
        {from:edge.entryRoom,to:edge.exitRoom}
      const next=link.from===current?link.to:link.to===current?link.from:null
      if(next&&next!=='outside'&&!seen.has(next)){seen.add(next);queue.push([...path,next])}
    }
  }
  return null
}
export function validate(p:Project):Issue[] {
  const issues:Issue[]=[], ids=new Set<string>()
  const add=(e:Entity,message:string,severity:Issue['severity']='warning')=>issues.push({id:e.id,message,severity})
  const navigation=connections(p)
  for(const e of p.entities){
    if(ids.has(e.id))add(e,'Duplicate persistent ID','error')
    ids.add(e.id)
    if(e.parent&&!get(p,e.parent))add(e,'Missing parent reference','error')
    if(ancestry(p,e).some(v=>v.parent!==null&&ancestry(p,e).at(-1)?.parent===v.id))add(e,'Parent relationship contains a cycle','error')
    if(e.size.some(n=>!Number.isFinite(n)||n<=0)||e.scale.some(n=>!Number.isFinite(n)||n<=0)||!vec(e.position)||!vec(e.rotation))add(e,'Invalid dimensions or transform','error')
    if(e.polygon&&!validPolygon(e.polygon))add(e,'Invalid boundary polygon','error')
    if(e.kind==='room'&&!ancestor(p,e,'floor'))add(e,'Room has no floor reference','error')
    if(e.type==='glb'&&!p.assets[String(e.meta.assetId)])add(e,'Missing custom asset','error')
    if(e.kind==='door'||e.kind==='window'){
      const w=get(p,e.parent)
      if(w?.kind!=='wall')add(e,'Opening has no wall parent','error')
      else if(e.position[0]-e.size[0]/2<0||e.position[0]+e.size[0]/2>w.size[0]||e.position[1]<0||e.position[1]+e.size[1]>w.size[1]+.0001)
        add(e,'Opening exceeds the wall boundary','error')
      else if(e.kind==='door'&&e.size[0]<.78)add(e,'Door clearance is under 0.78 m')
      if(e.kind==='door'&&!e.meta.allowOverlap){
        const pos=worldPos(p,e),floor=ancestor(p,e,'floor')
        const block=p.entities.find(other=>other.kind==='asset'&&other.meta.collision!=='none'&&ancestor(p,other,'floor')===floor&&
          Math.hypot(worldPos(p,other)[0]-pos[0],worldPos(p,other)[2]-pos[2])<.38)
        if(block)add(e,'Possible door obstruction from '+block.name)
      }
    }
    if(e.kind==='wall'){
      const openings=children(p,e.id).filter(o=>o.kind==='door'||o.kind==='window')
      if(!wallPanels(e,openings).length)add(e,'Wall has no remaining solid panels')
      if(!e.meta.allowOverlap&&p.entities.some(v=>v.kind==='wall'&&v!==e&&v.parent===e.parent&&v.id<e.id&&
        Math.abs(v.size[0]-e.size[0])<.001&&v.position.every((n,i)=>Math.abs(n-e.position[i])<.001)&&Math.abs(v.rotation[1]-e.rotation[1])<.001))
        add(e,'Overlapping wall')
    }
    if(e.kind==='stair'){
      if(e.meta.linked||e.type==='elevator'){
        for(const problem of accessProblems(p,e))add(e,problem,'error')
        continue
      }
      const link=navigation.find(v=>v.id===e.id)
      const source=ancestor(p,e,'floor'),target=get(p,link?.to)
      if(!source||!target||Math.abs(target.position[1]-source.position[1]-e.size[1])>.15)add(e,'Stair rise does not reach a connected floor')
    }
    if((e.kind==='asset'||e.kind==='utility')&&!e.meta.allowOverlap){
      const room=ancestor(p,e,'room')
      if(room?.polygon){
        const [x,,z]=localPoint(p,room,worldPos(p,e))
        if(!inPolygon([x,z],room.polygon))add(e,'Object is outside its room')
      }
      const parent=get(p,e.parent)
      if(e.position[1]>.15&&parent&&(parent.kind==='room'||parent.kind==='floor')&&e.size[1]>.12&&!/curtain|lamp|socket|pendant|ac|fan|frame|canopy|tube|mirror/.test(e.type))
        add(e,'Object may be floating above the floor')
    }
    for(const key of ['circuitId','switchId','supplyId','drainId','targetId'])if(e.meta[key]&&!get(p,String(e.meta[key])))add(e,'Missing reference for '+key)
    if(e.meta.proxy&&!['box','capsule','cylinder','convex','combined'].includes(String(e.meta.proxy)))add(e,'Unsupported collision proxy')
  }
  for(const b of p.entities.filter(e=>e.kind==='building'&&e.meta.access==='fully-accessible')){
    const group=children(p,b.id).filter(f=>f.kind==='floor').sort((a,b)=>a.position[1]-b.position[1])
    for(const f of group.slice(1)){
      if(!navigation.some(l=>l.to===f.id&&['elevator','stair'].includes(l.type)))add(f,'No stair or elevator from the floor below')
    }
    if(!tree(p,b.id).some(e=>e.kind==='door'&&get(p,e.parent)?.type==='exterior'&&!e.meta.locked))add(b,'No unlocked exterior entrance')
  }
  return issues
}
export const slug=(n:string)=>n.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'kok-building'
export const nodeName=(e:Entity)=>e.name.replace(/[^\p{L}\p{N}]+/gu,'_')+'_'+e.id.replaceAll('-','')
export function blueprint(p:Project, selected?:string, modelFiles?:Record<string,string>) {
  const building=get(p,selected)??p.entities.find(e=>e.kind==='building')??p.entities[0]
  const subset=tree(p,building.id).filter(e=>!e.meta.reference)
  const polygon=building.polygon??p.entities[0].polygon!
  const b=bounds(polygon)
  const includes=(kind:Entity['kind'])=>subset.filter(e=>e.kind===kind)
  const floors=includes('floor'), rooms=includes('room')
  const base=(e:Entity)=>({
    id:e.id,name:e.name,category:e.kind,subcategory:e.type,parentId:e.parent,assetId:e.meta.assetId??null,nodeName:nodeName(e),
    coordinateSpace:'parent-local',transform:{position:e.position,rotationDegrees:e.rotation,scale:e.scale},
    dimensions:{width:e.size[0],height:e.size[1],depth:e.size[2]},materialOverrides:{color:e.color,roughness:e.roughness,metallic:e.metallic},
    condition:e.meta.condition??'ordinary',collision:e.meta.collision??'none',metadata:e.meta,...(e.polygon?{boundary:e.polygon}:{}),
    ...(e.kind==='door'||e.kind==='window'?{functional:{closed:{angleDegrees:0,offset:[0,0,0]},open:{angleDegrees:e.meta.slide?0:e.meta.angle??85,offset:e.meta.slide?[e.size[0]*.72,0,0]:[0,0,0]},locked:e.meta.locked??false}}:{})
  })
  const scale=building.scale
  const doc={
    format:'kok-building-blueprint',version:'1.0.0',buildingId:String(building.meta.worldBuildingId??building.id),
    name:building.kind==='property'?p.name:building.name,units:'meters',coordinateSystem:'threejs-y-up',buildingType:building.type,
    dimensions:{width:b.width*scale[0],length:b.depth*scale[2],height:Math.max(0,...subset.filter(e=>e.kind==='floor'||e.kind==='roof').map(e=>worldPos(p,e)[1]-worldPos(p,building)[1]+e.size[1]*e.scale[1]*scale[1]))},
    footprint:polygon,models:modelFiles??{},floors:floors.map(e=>({...base(e),elevation:e.position[1],floorToFloorHeight:e.size[1],
      ceilingHeight:Number(e.meta.ceiling??e.size[1]-.2),slabThickness:Number(e.meta.slab??.2),constructionStatus:e.meta.construction,roomIds:tree(p,e.id).filter(x=>x.kind==='room').map(x=>x.id)})),
    unitsOfOccupancy:includes('unit').map(e=>({...base(e),roomIds:children(p,e.id).filter(v=>v.kind==='room').map(v=>v.id)})),
    rooms:rooms.map(e=>({...base(e),type:e.type,floorId:ancestor(p,e,'floor')?.id??null,boundary:e.polygon,areaSquareMeters:area(e.polygon??[]),
      ceilingHeight:e.size[1],materials:{floor:e.meta.floorMaterial,walls:e.meta.wallMaterial,ceiling:e.meta.ceilingMaterial},objectIds:tree(p,e.id).filter(v=>v.kind==='asset').map(v=>v.id)})),
    objects:includes('asset').map(base),structuralComponents:subset.filter(e=>['roof','wall','door','window','stair','slab','ceiling','zone'].includes(e.kind)).map(base),
    utilities:{electrical:includes('utility').filter(e=>!['plumbing','ventilation'].includes(String(e.meta.network))).map(base),
      plumbing:includes('utility').filter(e=>e.meta.network==='plumbing').map(base),ventilation:includes('utility').filter(e=>e.meta.network==='ventilation').map(base)},
    navigation:{walkableRegions:rooms.map(e=>({id:e.id,boundary:e.polygon,coordinateSpace:'room-local'})),connections:connections(p,subset),obstacles:subset.filter(e=>e.meta.navigationObstacle).map(e=>e.id)},
    interactionPoints:subset.filter(e=>e.kind==='marker'||e.meta.interaction).map(e=>({
      id:e.kind==='marker'?e.id:e.id+'-interaction',targetId:String(e.meta.targetId??e.id),type:String(e.meta.interaction??e.type),
      coordinateSpace:'parent-local',parentId:e.kind==='marker'?e.parent:e.id,
      position:e.kind==='marker'?e.position:[Number(e.meta.anchorX??0),Number(e.meta.anchorY??Math.min(1,e.size[1])),Number(e.meta.anchorZ??e.size[2]*.5)],rotationDegrees:e.rotation,
      nodeName:e.kind==='marker'?nodeName(e):nodeName(e)+'_interaction',metadata:e.meta
    })),
    collisionProxies:subset.filter(e=>e.meta.collision&&e.meta.collision!=='none'||['wall','floor','door'].includes(e.kind)).map(e=>({
      targetId:e.id,shape:e.kind==='wall'?'combined':String(e.meta.proxy??'box'),classification:String(e.meta.collision??'static'),size:e.size,coordinateSpace:'parent-local',
      ...(e.kind==='wall'?{panels:wallPanels(e,children(p,e.id).filter(v=>v.kind==='door'||v.kind==='window'))}:{}),
      ...(e.kind==='floor'?{footprint:e.polygon,openings:floorOpenings(p,e),thickness:e.meta.slab}:{})})),
    streamingZones:subset.filter(e=>e.meta.streaming||e.kind==='zone').map(e=>({id:e.id,parentId:e.parent,type:e.kind,boundary:e.polygon,coordinateSpace:'parent-local'})),
    metadata:{...(scale.some(n=>n!==1)?{rootScale:scale}:{}),projectName:p.name,district:p.entities[0].meta.district,sourceEntityId:building.id,parentId:building.parent,...building.meta}
  }
  if(!blueprintValidation(doc))throw Error(blueprintValidation.errors?.map(e=>e.instancePath+' '+e.message).join(', ')||'Invalid blueprint')
  return doc
}

export async function exportGLB(p:Project,scope:Scope,target?:string,profile?:string,manifest?:object) {
  const root=await model(p,{scope,target,profile})
  if(manifest)root.userData.kokScene=manifest
  try {
    const clips:AnimationClip[]=[]
    root.traverse(o=>clips.push(...assetAnimations(o)))
    if(!stats(root).triangles) throw Error('The selected export scope has no model geometry.')
    const buffer=await new GLTFExporter().parseAsync(root,{binary:true,onlyVisible:false,maxTextureSize:1024,animations:clips})
    if(!(buffer instanceof ArrayBuffer)||new DataView(buffer).getUint32(0,true)!==0x46546c67)throw Error('Invalid binary glTF output.')
    const gltf=await new GLTFLoader().parseAsync(buffer,'')
    const preview=new Scene();preview.add(gltf.scene)
    if(!stats(preview).triangles)throw Error('The exported GLB reimport rendered no geometry.')
    preview.traverse(o=>{if(o instanceof OrthographicCamera)throw Error('Unexpected editor camera in export.')})
    dispose(preview)
    return buffer
  } finally {dispose(root)}
}

function db():Promise<IDBDatabase> {
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('kok-building-studio',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('projects',{keyPath:'id'})
    req.onerror=()=>reject(req.error);req.onsuccess=()=>resolve(req.result)
  })
}
async function transaction<T>(mode:IDBTransactionMode, run:(store:IDBObjectStore)=>IDBRequest<T>) {
  const database=await db()
  return new Promise<T>((resolve,reject)=>{
    const tx=database.transaction('projects',mode),req=run(tx.objectStore('projects'))
    tx.oncomplete=()=>{database.close();resolve(req.result)}
    tx.onabort=tx.onerror=()=>{database.close();reject(tx.error??req.error)}
  })
}
export interface Saved {id:string; time:number; project:Project}
export const save=(project:Project)=>transaction('readwrite',store=>store.put({id:project.id,time:Date.now(),project}))
export const list=async()=>((await transaction('readonly',store=>store.getAll())) as Saved[]).sort((a,b)=>b.time-a.time)
export const remove=(id:string)=>transaction('readwrite',store=>store.delete(id))
export function download(filename:string,data:string|ArrayBuffer,type:string){
  const url=URL.createObjectURL(new Blob([data],{type}))
  const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)
}
