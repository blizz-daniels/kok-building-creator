import test from 'node:test'
import assert from 'node:assert/strict'
import {accessibleBuilding,appendBuilding,sceneManifest,styles} from '../src/scene'
import {refitBuilding,stops,accessProblems} from '../src/access'
import {floorOpenings,model,dispose} from '../src/geometry'
import {validate,blueprint,route,parseProject,exportGLB} from '../src/io'
import {children} from '../src/model'
import {Box3,Vector3} from 'three'
test('every connected starter supports a traversable room route on all floors',()=>{
  for(const [i,[name,width,depth,count]] of styles.entries())for(const system of ['Stairs only','Lift only','Stairs and lift']){
    const p=accessibleBuilding(i,count,3.15,system,width,depth)
    assert.deepEqual(validate(p).filter(v=>v.severity==='error'),[],name)
    const floors=p.entities.filter(e=>e.kind==='floor')
    const suites=floors.map(f=>children(p,f.id).filter(r=>r.kind==='room')[1])
    assert.ok(route(p,suites[0].id,suites.at(-1)!.id),name)
    assert.equal(floorOpenings(p,floors.at(-1)!).length,count===1?0:(system==='Stairs and lift'?2:1)+(name.startsWith('Mega Park')?1:0))
    assert.deepEqual(parseProject(JSON.parse(JSON.stringify(p))),p)
  }
})
test('rise tracks moved landings, transforms and collision openings stay aligned',()=>{
  const p=accessibleBuilding(3,4,3.15,'Stairs and lift',13,11)
  const f=p.entities.filter(v=>v.kind==='floor'), lift=p.entities.find(e=>e.type==='elevator')!
  f.at(-1)!.position[1]+=1
  assert.ok(accessProblems(p,lift).length)
  refitBuilding(p,f[0])
  assert.equal(stops(p,lift).length,4)
  assert.equal(lift.size[1],10.45)
  const b=p.entities[1];b.scale=[1.5,1,1.5];b.rotation[1]=45
  assert.equal(blueprint(p).dimensions.width,19.5)
  assert.equal(floorOpenings(p,f[1]).length,2)
  lift.position[0]=-1
  assert.ok(validate(p).some(i=>i.id===lift.id&&i.severity==='error'))
})
test('two buildings, outdoor props, doors, lift animations and scene pivot survive GLB export',async t=>{
  class Reader{
    result:ArrayBuffer|null=null
    onloadend?:()=>void
    async readAsArrayBuffer(b:Blob){this.result=await b.arrayBuffer();this.onloadend?.()}
  }
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'FileReader')
  Object.defineProperty(globalThis,'FileReader',{configurable:true,value:Reader})
  t.after(()=>{if(descriptor)Object.defineProperty(globalThis,'FileReader',descriptor);else Reflect.deleteProperty(globalThis,'FileReader')})
  const p=accessibleBuilding(0,3,3.15,'Stairs and lift',13,11)
  const copy=appendBuilding(p,structuredClone(p));copy.position=[18,0,0]
  assert.equal(new Set(p.entities.map(e=>e.id)).size,p.entities.length)
  const data=await sceneManifest(p)
  assert.equal(data.buildings.length,2)
  assert.equal(data.buildings[1].navigation.connections.filter(c=>c.type==='elevator').length,2)
  assert.ok(data.bounds.size[0]>32)
  const binary=await exportGLB(p,'property',undefined,'standard',data)
  const json=JSON.parse(new TextDecoder().decode(binary.slice(20,20+new DataView(binary).getUint32(12,true))))
  assert.equal(json.nodes.find((n:any)=>n.extras?.kokScene).extras.kokScene.units,'meters')
  assert.equal(json.animations.filter((c:any)=>c.name.includes('_travel_')).length,4)
  const b=p.entities[1]
  b.scale=[1.25,1,1]
  const g=await model(p,{scope:'building',target:b.id})
  assert.ok(new Box3().setFromObject(g).getSize(new Vector3()).x>16)
  dispose(g)
})

import {kalosCampus} from '../src/kalos'
test('Kalos scene keeps the three buildings editable and has a continuous vehicle ramp route',()=>{
 const campus=kalosCampus()
 assert.deepEqual(validate(campus),[])
 const buildings=campus.entities.filter(v=>v.kind==='building')
 assert.deepEqual(buildings.map(b=>children(campus,b.id).filter(v=>v.kind==='floor').length),[6,9,12])
 const ramps=campus.entities.filter(v=>v.type==='ramp')
 assert.equal(ramps.length,5)
 const levels=children(campus,buildings[0].id).filter(v=>v.kind==='floor')
 ramps.forEach((r,i)=>{
   const [low,high]=stops(campus,r)
   assert.equal(low.floor,levels[i]);assert.equal(high.floor,levels[i+1])
   assert.ok(floorOpenings(campus,high.floor).some(hole=>Math.abs(hole[2][1]-hole[0][1])>28))
   if(i)assert.ok(Math.abs(stops(campus,ramps[i-1])[1].landing[2]-low.landing[2])<.01)
 })
 assert.ok(campus.entities.some(e=>e.name.includes('Investor meeting')&&e.parent===levels[3].id))
})
