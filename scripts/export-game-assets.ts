import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { demo } from '../src/catalog'
import { createGameBuilding, gameAssetSeed, gameBuildings } from '../src/game-assets'
import { blueprint, exportGLB, parseProject, validate } from '../src/io'
import { type Project } from '../src/model'

const output='game export asset'
const seed=Number(process.argv[2]??gameAssetSeed)
if(!Number.isSafeInteger(seed))throw Error('The game asset seed must be an integer.')

class BinaryFileReader {
  result:ArrayBuffer|null=null
  onloadend:(()=>void)|null=null

  readAsArrayBuffer(blob:Blob) {
    void blob.arrayBuffer().then(buffer=>{
      this.result=buffer
      this.onloadend?.()
    })
  }
}
Object.defineProperty(globalThis,'FileReader',{configurable:true,value:BinaryFileReader})

// Keep node IDs consistent when the same design is re-exported.
function identify(project:Project,key:string) {
  const stableId=(index:number)=>createHash('sha256').update(`kok-assets:${key}:${index}`).digest('hex').slice(0,24)
  const ids=new Map(project.entities.map((e,i)=>[e.id,stableId(i)]))
  project.id=stableId(-1)
  for(const entry of project.entities){
    entry.id=ids.get(entry.id)!
    if(entry.parent)entry.parent=ids.get(entry.parent)!
    for(const [name,value] of Object.entries(entry.meta)){
      if(typeof value==='string'&&ids.has(value))entry.meta[name]=ids.get(value)!
    }
  }
}

async function saveAsset(project:Project,key:string,scope:'building'|'property') {
  identify(project,key)
  parseProject(project)
  const issues=validate(project)
  if(issues.some(issue=>issue.severity==='error'))throw Error(project.name+': '+issues.map(issue=>issue.message).join(', '))
  const building=project.entities.find(entry=>entry.kind==='building')!
  const model=key+'.glb', scene=key+'.kok-project.json', spec=key+'.kok-building.json'
  const json=blueprint(project,scope==='building'?building.id:project.entities[0].id,{complete:model})
  const binary=await exportGLB(project,scope,scope==='building'?building.id:undefined)
  const folder=join(output,key)
  await mkdir(folder,{recursive:true})
  await Promise.all([
    writeFile(join(folder,model),new Uint8Array(binary)),
    writeFile(join(folder,spec),JSON.stringify(json)+'\n'),
    writeFile(join(folder,scene),JSON.stringify(project)+'\n')
  ])
  console.log(`${project.name}: ${(binary.byteLength/1024).toFixed(0)} KiB GLB verified${issues.length?' · '+issues.length+' editor warnings':''}`)
  return {key,name:project.name,category:building.type,floors:json.floors.length,dimensions:json.dimensions,
    files:{model:`${key}/${model}`,blueprint:`${key}/${spec}`,project:`${key}/${scene}`}}
}

const buildings=[]
for(const spec of gameBuildings)buildings.push(await saveAsset(createGameBuilding(spec,seed),spec.key,'building'))
const kalagunDemo=await saveAsset(demo(),'kalagun-demo','property')
await writeFile(join(output,'manifest.json'),JSON.stringify({format:'kok-building-asset-pack',version:'1.0.0',seed,buildings,kalagunDemo},null,2)+'\n')
