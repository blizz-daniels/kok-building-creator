import {kalosStyles,kalosBuilding} from './kalos'
import {haven} from './haven'
import { Box3, Vector3 } from 'three'
import { addOpening, bounds, children, duplicate, edges, entity, floorEntity, makeRoom, makeWall, rect, tree, world, type Project, type Vec } from './model'
import { assetEntity, assetByName, buildOn, initialProject } from './catalog'
import { connector } from './access'
import { blueprint, slug } from './io'
import { dispose, model } from './geometry'

export const styles=[
  ['Courtyard flats',13,11,3,'#d9b084','#46675c','Residential'],
  ['Neighbourhood clinic',16,12,2,'#e0ede4','#42897f','Health'],
  ['Roadside shops',14,10,2,'#f7ce83','#ad543b','Commercial'],
  ['Office block',19,13,5,'#dbe1e0','#304654','Commercial'],
  ...haven, ...kalosStyles
] as const
export function accessibleBuilding(index:number,count:number,rise:number,access:string,width:number,depth:number) {
  if(!styles[index]||![width,depth,count,rise].every(Number.isFinite)||!Number.isInteger(count)||count<1||count>12||
    rise<2.8||rise>4.5||width<10||width>60||depth<10||depth>60)throw Error('Use 1–12 storeys, 2.8–4.5 m rise and sides of 10–60 m.')
  if(index>=4+haven.length)return kalosBuilding(index-4-haven.length,count,rise,access,width,depth)
  const [name,,,,paint,trim,type]=styles[index]
  const local=haven[index-4]
  const split=local ? .61+(index%4)*.018 : .64
  const p=initialProject(name),site=p.entities[0]
  site.polygon=rect(width+10,depth+12,-5,-5);site.size=[width+10,.16,depth+12]
  const outline=rect(width,depth)
  const {building,floor}=buildOn(p,name,outline,[0,0,0],type)
  building.meta.archetype=name
  building.size[1]=rise*count
  for(let i=0;i<count;i++){
    const f=i?floorEntity(building,'Level '+i,i*rise):floor
    if(i)p.entities.push(f)
    f.size[1]=rise;f.meta.ceiling=rise-.2
    const wallHeight=rise-.2
    for(const [side,[a,b]] of edges(outline).entries()){
      const wall=makeWall(f.id,a,b,wallHeight,.18,'exterior')
      wall.color=paint;p.entities.push(wall)
      if(!i&&side===2){
        const door=addOpening(wall,'door',width/2,index?'Glass storefront door':'Entry door')
        door.size=[1.45,2.25,.1];door.meta.slide=!!index&&!local;door.meta.locked=false
        door.meta.interaction='Building entrance';p.entities.push(door)
      }
      for(const t of [.22,.78]){
        const window=addOpening(wall,'window',wall.size[0]*t,'Sliding window')
        window.size[0]=index===3?2.95:1.85;window.color=trim;p.entities.push(window)
      }
    }
    const hall=makeRoom(f,rect(width*split,depth),i?'Landing':'Entrance hall')
    const suite=makeRoom(f,rect(width*(1-split),depth,width*split),(local?.[7]??['Apartment','Consulting room','Shop','Office'][index])+' '+(i+1))
    const divider=makeWall(f.id,[width*split,0],[width*split,depth],wallHeight)
    const door=addOpening(divider,'door',depth*.72);door.size[0]=1.12;door.meta.locked=false
    p.entities.push(hall,suite,divider,door)
    const band=entity('slab','Facade band',f.id,{polygon:rect(width+.25,.21,-.125,depth-.03),size:[width+.25,.16,.21],position:[0,rise-.025,0],color:trim})
    const add=(name:string,x:number,z:number,y=0)=>{
      const item=assetEntity(assetByName(name)!,f.id,[x,y,z])
      p.entities.push(item)
      return item
    }
    if(local){
      const [,,,,,,zone,,primary,secondary,role]=local
      const residence=zone==='Residential'
      if(!i){
        const canopy=add('Canopy',width/2,depth+.64,2.44)
        canopy.size=[width*(.44+.12*(index%4)),.19,1.43];canopy.color=trim
        if(role)add('Reception counter',width*.46,depth*.48)
        if(residence)add('Three-seater couch',width*.43,depth*.51)
      }else add(residence?'Two-seater couch':'Office desk',width*.45,depth*.48)
      add(primary,width*.82,depth*.36)
      add(secondary,width*.82,.82)
      add(index===19?'Classroom bench':residence?'Coffee table':'Waiting room seating',i ? width*.826 : width*.304,i ? depth*.905 : depth*.84)
      for(const side of [-1,1]){
        const col=add('Concrete column',width*(side<0?.04:.96),depth+.14)
        col.size=[.24,rise,.25];col.color=trim
      }
    }
    if(!i&&!local){
      const canopy=add('Canopy',width/2,depth+.65,2.32)
      canopy.size=[index===2?width*.96:3.8,.22,1.4];canopy.color=trim
      if(index===0)for(const dx of [-1.65,1.65])add('Concrete column',width/2+dx,depth+1).size=[.21,2.38,.21]
      if(index===2)add('Fruit stall',width*.8,depth+2.44)
      if(index===1||index===3)add('Reception counter',width*.47,depth*.53)
    }
    if(index===0&&i>0){
      const ledge=add('Veranda',width*.82,depth+.61,-.14)
      ledge.size=[width*.32,.15,1.32]
      add('Railing',width*.82,depth+1.23).size[0]=width*.32
      for(const x of [.665,.975]){const rail=add('Railing',width*x,depth+.61);rail.rotation[1]=90;rail.size[0]=1.2}
      const face=children(p,f.id).filter(v=>v.kind==='wall')[2]
      const win=children(p,face.id).find(v=>v.kind==='window')!
      Object.assign(win,addOpening(face,'door',width*.19,'Balcony door'))
      win.meta.slide=true;win.meta.locked=false
    }
    if(index===3)for(const x of [.06,.39,.61,.94]){
      const fin=add('Concrete column',width*x,depth+.16)
      fin.size=[.19,rise,.33];fin.color=trim
    }
    if(index===1)for(const x of [.26,.73])add('Garden bench',width*x,depth-.62)
    if(!local)add(index===0?'Armchair':index===2?'Reception counter':'Office desk',width*.83,depth*.35)
    p.entities.push(band)
  }
  const floors=children(p,building.id).filter(v=>v.kind==='floor')
  if(count>1&&access!=='Lift only'){
    for(const f of floors.slice(0,-1))p.entities.push(connector(p,f,'straight',[1.55,0,depth*.5],1.42,Math.max(4.8,Math.ceil(rise/.175)*.24)))
  }
  if(count>1&&access!=='Stairs only')p.entities.push(connector(p,floor,'elevator',[4.25,0,2.25],2.1,2.25))
  p.entities.push(entity('roof','Flat roof',building.id,{polygon:outline,size:[width,.2,depth],position:[0,rise*count-.2,0],type:'flat',color:trim,meta:{overhang:.22}}))
  for(const [name,x,z] of [['Shade tree',-2.4,depth*.7],['Garden bench',width*.3,depth+1.2],['Shrub',width+1.5,depth*.93]] as const)
    p.entities.push(assetEntity(assetByName(name)!,site.id,[x,0,z]))
  return p
}

export function appendBuilding(p:Project,source:Project){
  const site=p.entities.find(e=>e.kind==='property')!,b=source.entities.find(e=>e.kind==='building')
  if(!b)throw Error('Select a building project.')
  const nodes=duplicate(tree(source,b.id),site.id)
  const root=nodes.find(e=>e.kind==='building')!
  for(const e of nodes)if(e.type==='glb'){
    const key=String(e.meta.assetId),fresh=crypto.randomUUID()
    p.assets[fresh]=source.assets[key];e.meta.assetId=fresh
  }
  const bnd=bounds(site.polygon!),foot=bounds(root.polygon!)
  root.position=[bnd.minX+bnd.width/2-foot.minX-foot.width/2,0,bnd.minZ+bnd.depth/2-foot.minZ-foot.depth/2]
  root.meta.worldBuildingId=root.id
  p.entities.push(...nodes)
  return root
}
export async function sceneManifest(p:Project){
  const site=p.entities.find(e=>e.kind==='property')!
  const root=await model(p,{scope:'property'})
  try{
    const box=new Box3().setFromObject(root,true)
    const entries=children(p,site.id).filter(v=>!v.meta.reference)
    return {format:'kok-scene',version:1,id:p.id,name:p.name,units:'meters',upAxis:'Y',forwardAxis:'+Z',
      model:slug(p.name)+'.scene.glb',bounds:{min:box.min.toArray(),max:box.max.toArray(),size:box.getSize(new Vector3()).toArray()},
      anchor:[Number(site.meta.worldX??0),Number(site.meta.worldY??0),Number(site.meta.worldZ??0)] as Vec,
      instances:entries.map(e=>({id:e.id,name:e.name,type:e.type,matrix:world(p,e).toArray()})),
      buildings:entries.filter(v=>v.kind==='building').map(e=>blueprint(p,e.id)),site:blueprint(p,site.id)}
  }finally{dispose(root)}
}
