import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Vector3 } from 'three'
import { assets, demo, fromTemplate, initialProject, templates } from '../src/catalog'
import { model, dispose, stats, wallPanels } from '../src/geometry'
import { blueprint, exportGLB, parseProject, validate } from '../src/io'
import { addOpening, addRoomWalls, area, children, duplicate, entity, get, inPolygon, localPoint, makeWall, rect, reparent, tree, validPolygon, worldBuilding, worldPos } from '../src/model'

test('catalog and editable building templates have unique reusable records',()=>{
  assert.equal(templates.length,16)
  assert.ok(assets.length>=150&&assets.length<=200)
  assert.equal(new Set(assets.map(a=>a.name)).size,assets.length)
  for(let i=0;i<templates.length;i++) {
    const p=fromTemplate(i)
    assert.equal(p.entities.filter(e=>e.kind==='floor').length,templates[i].stories)
    assert.equal(validate(p).filter(v=>v.severity==='error').length,0,templates[i].name)
  }
})
test('bounds support concavity and reject self-intersection',()=>{
  const p:[[number,number],[number,number],[number,number],[number,number],[number,number]]=[[0,0],[4,0],[4,2],[2,2],[0,4]]
  assert.equal(area(p),10)
  assert.equal(validPolygon(p),true)
  assert.equal(inPolygon([.5,.5],p),true)
  assert.equal(inPolygon([4,3],p),false)
  assert.equal(validPolygon([[0,0],[4,4],[1,3],[4,0]]),false)
})
test('adjacent and partially overlapping boundaries reuse shared walls',()=>{
  const p=initialProject()
  const f=entity('floor','Test floor',p.entities[0].id)
  p.entities.push(f)
  addRoomWalls(p,f,rect(4,3))
  addRoomWalls(p,f,rect(4,3,4,0))
  assert.equal(children(p,f.id).length,7)
  addRoomWalls(p,f,rect(1,1,8,1))
  assert.equal(children(p,f.id).length,10)
})
test('door and window openings remove solid mesh area',()=>{
  const wall=makeWall('parent',[0,0],[8,0],3)
  const door=addOpening(wall,'door',2),window=addOpening(wall,'window',6)
  const panels=wallPanels(wall,[door,window])
  const remaining=panels.reduce((sum,v)=>sum+v.w*v.h,0)
  assert.ok(Math.abs(remaining-(24-door.size[0]*door.size[1]-window.size[0]*window.size[1]))<1e-9)
  assert.ok(panels.every(v=>Math.abs(v.x-2)>.449||v.y>=2.1))
})
test('parent transforms, detach, and prefab instances preserve identity',()=>{
  const p=demo(),remote=p.entities.find(e=>e.name==='Television remote')!,table=get(p,remote.parent)!
  const before=worldPos(p,remote)
  table.position[0]+=1
  const after=worldPos(p,remote)
  assert.ok(Math.abs(after[0]-before[0]-1)<1e-10)
  const local=localPoint(p,table,after)
  assert.ok(local.every((v,i)=>Math.abs(v-remote.position[i])<1e-10))
  const copied=duplicate(tree(p,table.id),table.parent)
  assert.notEqual(copied[0].id,table.id)
  assert.equal(copied.find(v=>v.name===remote.name)!.parent,copied[0].id)
  reparent(p,remote,get(p,table.parent))
  assert.ok(worldPos(p,remote).every((v,i)=>Math.abs(v-after[i])<1e-10))
})
test('World Builder footprints preserve IDs, world position and rotation',()=>{
  const match=worldBuilding({objects:[{id:'kb-12',name:'Clinic',category:'building',geometry:{type:'rectangle'},dimensions:{width:12,length:8,height:4},transform:{position:[53,2,92],rotationY:90,scale:[1,1,1]}}]})
  assert.deepEqual(match.metadata.worldPosition,[53,2,92])
  assert.equal(match.metadata.worldRotationDegrees,-90)
  assert.equal(match.metadata.worldBuildingId,'kb-12')
  assert.equal(area(match.polygon),96)
})
test('demo project round-trips through portable bundles and blueprint schema',()=>{
  const p=demo(),roundTrip=parseProject(JSON.parse(JSON.stringify(p)))
  assert.deepEqual(roundTrip,p)
  assert.deepEqual(parseProject({...p,version:'0.9.0',prefabs:undefined}).prefabs,[])
  assert.equal(validate(roundTrip).filter(e=>e.severity==='error').length,0)
  const json=blueprint(roundTrip)
  assert.equal(json.floors.length,2)
  assert.ok(json.rooms.some(r=>r.name==='Living room'))
  assert.ok(json.objects.some(e=>e.name==='Television remote'))
  assert.ok(json.interactionPoints.length>=5)
  assert.ok(json.navigation.connections.some(e=>e.type==='stair'))
})
test('3D geometry uses hinged functional nodes and includes compound in property export',async()=>{
  const p=demo(),door=p.entities.find(e=>e.kind==='door')!
  door.meta.open=true
  const scene=await model(p,{scope:'property'})
  assert.ok(stats(scene).triangles>1000)
  const group=scene.children[0].getObjectByName(door.name.replace(/[^\p{L}\p{N}]+/gu,'_')+'_'+door.id.replaceAll('-',''))!
  const hinge=group.children.find(e=>e.name.endsWith('_hinge'))!
  assert.ok(Math.abs(hinge.rotation.y)>1)
  assert.notEqual(hinge.position.x,0)
  assert.ok(new Box3().setFromObject(scene).getSize(new Vector3()).x>12)
  const individual=await model(p,{scope:'object',target:door.id})
  assert.ok(stats(individual).triangles>0)
  assert.ok(stats(individual).triangles<stats(scene).triangles)
  dispose(individual);dispose(scene)
})

test('binary GLB exports round-trip and preserve selectable functional nodes',async(t)=>{
  class BinaryFileReader {
    result: ArrayBuffer | null = null
    onloadend: (()=>void) | null = null

    readAsArrayBuffer(blob:Blob) {
      void blob.arrayBuffer().then(buffer=>{
        this.result=buffer
        this.onloadend?.()
      })
    }
  }
  const reader=Object.getOwnPropertyDescriptor(globalThis,'FileReader')
  Object.defineProperty(globalThis,'FileReader',{configurable:true,value:BinaryFileReader})
  t.after(()=>{
    if(reader)Object.defineProperty(globalThis,'FileReader',reader)
    else Reflect.deleteProperty(globalThis,'FileReader')
  })
  const p=demo(),door=p.entities.find(e=>e.kind==='door')!
  const binary=await exportGLB(p,'object',door.id)
  const bytes=new DataView(binary)
  assert.equal(bytes.getUint32(0,true),0x46546c67)
  assert.equal(bytes.getUint32(4,true),2)
  assert.equal(bytes.getUint32(8,true),binary.byteLength)
  const data=JSON.parse(new TextDecoder().decode(new Uint8Array(binary,20,bytes.getUint32(12,true))))
  assert.ok(data.nodes.some((entry:{name?:string})=>entry.name?.endsWith('_hinge')))
  assert.ok(data.nodes.some((entry:{extras?:{id?:string}})=>entry.extras?.id===door.id))
})
