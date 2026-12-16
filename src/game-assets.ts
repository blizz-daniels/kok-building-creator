import { assetByName, assetEntity, buildOn, initialProject } from './catalog'
import { addOpening, addRoomWalls, edges, entity, floorEntity, makeRoom, makeWall, openingAt, rect, type Entity, type Point, type Vec } from './model'

type RoomSpec = [name:string, furniture:string, weight:number]
interface BuildingSpec {
  key: string
  name: string
  category: string
  dimensions: [width:number, depth:number, floors:number, ceiling:number]
  roof: 'hip'|'gable'|'shed'|'flat'|'terrace'|'pyramid'
  palette: [wall:string, roof:string, accent:string]
  facade: 'porch'|'storefront'|'workbay'|'arcade'|'plain'
  front: RoomSpec[]
  back: RoomSpec[]
}
const room=(name:string,furniture:string,weight=1):RoomSpec=>[name,furniture,weight]
export const gameBuildings:BuildingSpec[] = [
  {key:'garden-cottage',name:'Garden Cottage',category:'Residential',dimensions:[8,8,1,2.65],roof:'gable',palette:['#ded0ac','#755344','#6a7759'],facade:'porch',
    front:[room('Living room','Two-seater couch'),room('Dining room','Dining table')],back:[room('Bedroom','Double bed',2),room('Bathroom','Toilet')]},
  {key:'canal-townhouse',name:'Canal Townhouse',category:'Residential',dimensions:[7,12,3,2.75],roof:'terrace',palette:['#c8bdb2','#626d67','#847354'],facade:'plain',
    front:[room('Living room','Three-seater couch')],back:[room('Bedroom','Double bed',2),room('Kitchen','Kitchen counter')]},
  {key:'hillside-lodge',name:'Hillside Lodge',category:'Residential',dimensions:[15,10,2,3.15],roof:'hip',palette:['#d6bf95','#644c3f','#73765c'],facade:'porch',
    front:[room('Reception','Reception counter'),room('Lounge','L-shaped couch',2)],back:[room('Guest bedroom','Queen-size bed'),room('Guest bedroom','Single bed'),room('Laundry room','Laundry basket')]},
  {key:'boarding-house',name:'Boarding House',category:'Residential',dimensions:[14,9,3,2.8],roof:'shed',palette:['#c3a17c','#52666b','#cbb58b'],facade:'arcade',
    front:[room('Common room','Three-seater couch',2),room('Study','Study desk')],back:[room('Bedroom','Bunk bed'),room('Bedroom','Double bed'),room('Bathroom','Walk-in shower')]},
  {key:'market-bakery',name:'Market Bakery',category:'Commercial',dimensions:[10,9,1,3.1],roof:'gable',palette:['#e0be90','#8a604c','#668579'],facade:'storefront',
    front:[room('Bakery counter','Checkout counter',2),room('Cafe seating','Restaurant table')],back:[room('Commercial kitchen','Oven',2),room('Pantry','Storage shelves')]},
  {key:'corner-grocer',name:'Corner Grocer',category:'Commercial',dimensions:[11,8,1,3.15],roof:'shed',palette:['#d7cca1','#576960','#aa6d50'],facade:'storefront',
    front:[room('Produce aisle','Market stall'),room('Grocery hall','Display shelves',2)],back:[room('Cold store','Chest freezer'),room('Stockroom','Storage shelves')]},
  {key:'fashion-atelier',name:'Fashion Atelier',category:'Commercial',dimensions:[9,10,2,2.95],roof:'flat',palette:['#c9b3ac','#645d58','#926a58'],facade:'storefront',
    front:[room('Showroom','Display cabinet'),room('Fitting room','Mirror')],back:[room('Tailoring studio','Workbench',2),room('Material storage','Clothing rack')]},
  {key:'riverside-cafe',name:'Riverside Café',category:'Commercial',dimensions:[12,9,1,3.55],roof:'pyramid',palette:['#ead5ab','#73806d','#9d654c'],facade:'arcade',
    front:[room('Cafe seating','Restaurant table',3),room('Cafe bar','Bar counter')],back:[room('Commercial kitchen','Kitchen island'),room('Service room','Refrigerator')]},
  {key:'postal-depot',name:'Postal Depot',category:'Civic',dimensions:[14,11,1,3.25],roof:'hip',palette:['#ded4bc','#666c6b','#a16c50'],facade:'arcade',
    front:[room('Public counter','Reception counter',2),room('Waiting room','Waiting room seating')],back:[room('Sorting room','Laboratory table',2),room('Loading area','Pallet')]},
  {key:'district-library',name:'District Library',category:'Civic',dimensions:[16,12,2,3.35],roof:'gable',palette:['#d9c8a9','#6f7565','#a17b59'],facade:'porch',
    front:[room('Reading room','Dining table',3),room('Circulation desk','Reception counter')],back:[room('Library stacks','Bookshelf',2),room('Study room','Study desk'),room('Archives','Filing cabinet')]},
  {key:'neighborhood-clinic',name:'Neighborhood Clinic',category:'Civic',dimensions:[13,11,1,3.1],roof:'hip',palette:['#dbe0d0','#667671','#668681'],facade:'arcade',
    front:[room('Waiting room','Waiting room seating',2),room('Reception','Reception counter')],back:[room('Consultation room','Office desk'),room('Treatment room','Hospital bed'),room('Medication store','Medical cabinet')]},
  {key:'vocational-school',name:'Vocational School',category:'Civic',dimensions:[19,11,2,3.25],roof:'gable',palette:['#e0cd9e','#677576','#a77054'],facade:'arcade',
    front:[room('Classroom','Classroom desk',2),room('Training lab','Laboratory table',2),room('Office','Office desk')],back:[room('Assembly room','Classroom bench',2),room('Computer lab','Desktop computer'),room('Staff room','Sideboard')]},
  {key:'municipal-annex',name:'Municipal Annex',category:'Civic',dimensions:[12,10,3,3],roof:'terrace',palette:['#c2c8c0','#697771','#7c745a'],facade:'porch',
    front:[room('Service counter','Reception counter',2),room('Waiting room','Waiting room seating')],back:[room('Administration','Executive desk'),room('Conference room','Dining table'),room('Records room','Filing cabinet')]},
  {key:'artists-studio',name:'Artists’ Studio',category:'Culture',dimensions:[9,9,1,3.35],roof:'shed',palette:['#d2a48d','#687170','#79584f'],facade:'plain',
    front:[room('Gallery','Display cabinet'),room('Open studio','Workbench',2)],back:[room('Materials room','Storage shelves'),room('Quiet studio','Study desk')]},
  {key:'music-rehearsal-hall',name:'Music Rehearsal Hall',category:'Culture',dimensions:[13,14,1,4.2],roof:'gable',palette:['#b5b4af','#535f62','#99644d'],facade:'arcade',
    front:[room('Rehearsal hall','Speaker',3),room('Control room','Office desk')],back:[room('Green room','Two-seater couch',2),room('Equipment lockup','Storage shelves')]},
  {key:'sports-pavilion',name:'Sports Pavilion',category:'Culture',dimensions:[15,8,1,3.1],roof:'flat',palette:['#c8c9ab','#5e7266','#9f734c'],facade:'porch',
    front:[room('Club room','Dining table',2),room('First-aid room','Medical cabinet')],back:[room('Changing room','Classroom bench'),room('Changing room','Clothing rack'),room('Equipment store','Storage shelves')]},
  {key:'bus-maintenance-garage',name:'Bus Maintenance Garage',category:'Industrial',dimensions:[18,14,1,4.85],roof:'shed',palette:['#bdbdb4','#5b6b69','#a0824e'],facade:'workbay',
    front:[room('Vehicle service bay','Vehicle lift',3),room('Tool shop','Tool cabinet')],back:[room('Repair workshop','Workbench',2),room('Parts store','Storage shelves')]},
  {key:'print-works',name:'Print Works',category:'Industrial',dimensions:[13,11,2,3.35],roof:'flat',palette:['#c9b39c','#6a6860','#7c624e'],facade:'workbay',
    front:[room('Production room','Industrial machine',3),room('Trade counter','Checkout counter')],back:[room('Paper store','Pallet'),room('Proofing office','Office desk')]},
  {key:'cold-chain-warehouse',name:'Cold Chain Warehouse',category:'Industrial',dimensions:[20,15,1,5.2],roof:'gable',palette:['#c0ccc3','#5f7274','#8f8770'],facade:'workbay',
    front:[room('Loading hall','Pallet',3),room('Dispatch office','Office desk')],back:[room('Cold storage','Chest freezer',2),room('Machine room','Compressor')]},
  {key:'water-service-station',name:'Water Service Station',category:'Industrial',dimensions:[11,9,1,3.45],roof:'shed',palette:['#a9c1bb','#566b66','#aa8c62'],facade:'workbay',
    front:[room('Pump hall','Water pump',3),room('Control room','Distribution board')],back:[room('Filtration workshop','Workbench'),room('Spare parts','Tool cabinet')]}
]
export const gameAssetSeed=310519
export const gamePackFile='game-export-asset.zip'

function seeded(seed:number) {
  return ()=> {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
}

export function createGameBuilding(spec:BuildingSpec,seed=gameAssetSeed) {
  const random=seeded(spec.key.split('').reduce((value,char)=>Math.imul(value,31)+char.charCodeAt(0),seed))
  const [baseWidth,baseDepth,levels,height]=spec.dimensions
  const width=baseWidth+Math.round((random()-.5)*4)*.25
  const depth=baseDepth+Math.round((random()-.5)*4)*.25
  const gap=height+.2,footprint=rect(width,depth), [wallColor,roofColor,accent]=spec.palette
  const project=initialProject(spec.name)
  const yard=project.entities[0]
  yard.polygon=rect(width+6,depth+7,-3,-3);yard.size=[width+6,.15,depth+7]
  const {building,floor}=buildOn(project,spec.name,footprint,[0,0,0],spec.category)
  Object.assign(building.meta,{worldBuildingId:'kok-'+spec.key,seed,archetype:spec.key,facade:spec.facade})
  building.color=wallColor
  const add=(name:string,parent:Entity,position:Vec,rotation=0)=>{
    const asset=assetByName(name)
    if(!asset)throw Error('Unknown furniture in '+spec.name+': '+name)
    const item=assetEntity(asset,parent.id,position,rotation)
    project.entities.push(item)
    return item
  }
  const floors=Array.from({length:levels},(_,i)=>i===0?floor:floorEntity(building,'Level '+(i+1),i*gap,footprint))
  project.entities.push(...floors.slice(1))
  const multi=levels>1, corridors=multi?2.42:1.6
  const hallStart=Math.round((depth*(.37+random()*.09)-corridors/2)*100)/100, hallEnd=hallStart+corridors
  let entrance=width/2
  for(let i=0;i<floors.length;i++){
    const story=floors[i]
    story.size[1]=gap
    story.meta.ceiling=height
    const walls=edges(footprint).map(([a,b])=>{
      const wall=makeWall(story.id,a,b,height,.2,'exterior');wall.color=wallColor
      project.entities.push(wall)
      return wall
    })
    const addBand=(rooms:RoomSpec[],z:number,roomDepth:number,front:boolean)=>{
      const total=rooms.reduce((sum,[,,w])=>sum+w,0)
      let left=0
      for(const [r,[name,furniture,weight]] of rooms.entries()){
        const roomWidth=width*weight/total, mid=left+roomWidth/2
        const boundary=rect(roomWidth,roomDepth,left,z)
        const room=makeRoom(story,boundary,name)
        project.entities.push(room)
        addRoomWalls(project,story,boundary)
        const roomDoor=openingAt(project,story,[mid,front?z:z+roomDepth],'door','Interior door')
        roomDoor.color=accent
        const frontEntrance=front&&i===0&&r===0
        if(frontEntrance){
          entrance=mid
          const doorType=spec.facade==='storefront'?'Glass storefront door':spec.facade==='workbay'?'Sliding service door':'Main entry door'
          const door=openingAt(project,story,[mid,depth],'door',doorType)
          door.color=accent
          door.size[0]=spec.facade==='workbay'?Math.min(3.6,roomWidth-.9):spec.facade==='storefront'?1.65:1.05
          door.size[1]=spec.facade==='workbay'?Math.min(3.6,height-.45):2.2
          door.meta.slide=spec.facade==='workbay'||spec.facade==='storefront'
          project.entities.push(entity('marker','Building entrance',room.id,{type:'building-entrance',position:[mid,0,depth-.55],size:[.2,.25,.2],meta:{targetId:door.id,enabled:true}}))
        } else {
          const window=openingAt(project,story,[mid,front?depth:0],'window',front&&spec.facade==='storefront'?'Display window':'Sliding window')
          window.color=accent
          window.size[0]=Math.min(roomWidth-.38,front&&spec.facade==='storefront'?2.45:roomWidth*.48)
        }
        const model=assetByName(furniture)!
        const clearance=Math.min(.7,roomWidth*.22)
        const offset=Math.max(0,(roomWidth-model.size[0])/2-clearance)
        add(furniture,room,[mid+offset*(random()>.5?1:-1),0,z+roomDepth*(front?.62:.43)],front?0:180)
        left+=roomWidth
      }
    }
    addBand(spec.back,0,hallStart,false)
    addBand(spec.front,hallEnd,depth-hallEnd,true)
    const hall=makeRoom(story,rect(width,corridors,0,hallStart),'Corridor')
    hall.name=multi?'Central stair hall':'Central corridor'
    project.entities.push(hall)
    for(const wall of [walls[1],walls[3]]){
      for(const z of [hallStart*.45,(hallEnd+depth)/2]){
        const opening=addOpening(wall,'window',wall===walls[1]?z:depth-z,'Louvered window')
        opening.color=accent;opening.size[0]=.92;project.entities.push(opening)
      }
    }
    if(i<levels-1){
      const run=height*1.08
      project.entities.push(entity('stair','Central stair',story.id,{type:'straight',size:[1.03,gap,run],
        position:[width-run/2-1.02,0,hallStart+.67],rotation:[0,90,0],color:accent,
        meta:{steps:Math.ceil(gap/.18),handrail:true,targetFloor:floors[i+1].id,collision:'static'}}))
    }
  }
  const top=floors.at(-1)!
  const isFlat=spec.roof==='flat'||spec.roof==='terrace'
  const roofHeight=isFlat?.22:Math.round(Math.min(width,depth)*(.13+random()*.07)*100)/100
  const roof=entity('roof',spec.roof[0].toUpperCase()+spec.roof.slice(1)+' roof',building.id,{type:spec.roof,polygon:footprint,
    position:[0,top.position[1]+height,0],size:[width,roofHeight,depth],color:roofColor,
    meta:{overhang:isFlat?0:.31+Math.round(random()*3)*.07,parapet:spec.roof==='terrace',seams:spec.roof==='hip'||spec.roof==='gable',collision:'static',construction:'completed'}})
  project.entities.push(roof)
  if(spec.facade!=='plain'){
    const porch=spec.facade==='porch'||spec.facade==='arcade'
    const span=spec.facade==='arcade'?Math.max(3,width*.62):spec.facade==='workbay'?4.7:3.4
    const deck=add('Veranda',floor,[entrance,0,depth+.63])
    deck.size=[span,.13,1.5];deck.color=accent
    const canopy=add('Canopy',floor,[entrance,height-.36,depth+.64])
    canopy.size=[span+.24,.32,spec.facade==='workbay'?1.2:1.65];canopy.color=roofColor
    if(porch)for(const x of [entrance-span*.46,entrance+span*.46]){
      const column=add('Concrete column',floor,[x,.1,depth+1.2])
      column.size=[.22,height-.3,.22];column.color=accent
    }
  }
  if(spec.category==='Industrial')add('Water tank',floor,[width+.9,0,depth*.27])
  else add('Flower bed',floor,[Math.min(width-.3,entrance+2.28),0,depth+1.14])
  return project
}
