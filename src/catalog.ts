import { addOpening, addRoomWalls, bounds, children, entity, floorEntity, id, inPolygon, makeRoom, makeWall, openingAt, rect, type Entity, type Point, type Project, type Vec } from './model'

export interface Asset { name:string; category:string; shape:string; size:Vec; color:string; interaction?:string }
function catalog(category:string, source:string):Asset[] {
  return source.trim().split('\n').map(line=>{
    const [name,shape,w,h,d,color,interaction]=line.trim().split('|')
    return {name,category,shape,size:[Number(w),Number(h),Number(d)],color:'#'+color,interaction}
  })
}
export const assets=[
  ...catalog('Living room',`
Armchair|sofa|.86|.85|.86|9e6752|sit
Two-seater couch|sofa|1.55|.85|.85|9f815f|sit
Three-seater couch|sofa|2.1|.85|.85|ad7952|sit
L-shaped couch|sectional|2.75|.85|1.65|767859|sit
Plastic chair|chair|.54|.88|.55|ddd9b9|sit
Rocking chair|rocker|.68|1.02|.83|825b3d|sit
Recliner|recliner|.91|1.06|1.07|a1684e|sit
Coffee table|table|1|.45|.6|9d6845
Side table|table|.54|.51|.48|795135
Television stand|cabinet|1.36|.42|.48|835539|open
Television|tv|.94|.59|.16|353a38|toggle
Bookshelf|shelf|.92|1.72|.33|956546
Display cabinet|display|.84|1.67|.41|81563c|open
Woven rug|rug|2.16|.016|1.4|ad7560
Curtains|curtain|1.48|1.45|.12|b78d5e
Standing fan|fan|.42|1.25|.42|778782|toggle
Ceiling fan|ceilingfan|1.22|.25|1.22|80634c|toggle
Air conditioner|ac|.9|.31|.23|e1dfd1|toggle
Speaker|speaker|.22|.37|.19|414442|toggle
Floor lamp|lamp|.38|1.48|.38|c09d65|toggle
Wall clock|clock|.3|.3|.045|9b704b
Framed artwork|frame|.65|.51|.045|926344
Photograph|frame|.17|.22|.08|896955
Potted plant|plant|.42|.77|.42|56704c
Cushion|cushion|.43|.14|.43|b09055
Throw blanket|rug|.65|.035|.42|916a58
`),
  ...catalog('Bedroom',`
Single bed|bed|.95|.62|1.93|979771|sleep
Double bed|bed|1.4|.64|1.94|979b80|sleep
Queen-size bed|bed|1.56|.7|2.03|a9876c|sleep
King-size bed|bed|1.95|.72|2.16|b29d84|sleep
Bunk bed|bunk|1.03|1.81|2|987343|sleep
Mattress|mattress|1.37|.2|1.9|e3decf
Wardrobe|wardrobe|1.14|1.85|.54|95633d|open
Bedside cabinet|cabinet|.46|.56|.43|8a5f43|open
Dressing table|vanity|.89|1.42|.47|9b6e50
Mirror|mirror|.55|.82|.04|a9c3c6
Laundry basket|basket|.38|.49|.38|b29a74
Clothing rack|rack|1.05|1.56|.47|986a47
Study desk|desk|1.05|.74|.58|a38258
Mosquito net|net|1.48|1.64|1.97|e5e4cc
Suitcase|case|.59|.21|.41|775b47|open
`),
  ...catalog('Kitchen & dining',`
Kitchen counter|counter|1.2|.9|.6|a37a53|open
Wall cabinet|cabinet|.95|.57|.32|9c704e|open
Base cabinet|cabinet|.75|.84|.56|9c704e|open
Kitchen sink|sink|.92|.91|.61|959e99|tap
Refrigerator|fridge|.65|1.75|.7|dedcd0|open
Chest freezer|freezer|1.03|.87|.61|dedcd0|open
Gas cooker|stove|.59|.85|.58|9a9d96|cook
Oven|oven|.57|.56|.52|606664|open
Microwave|oven|.46|.27|.33|959e95|open
Kitchen island|island|1.56|.92|.84|a7855a|open
Dish rack|shelf|.42|.29|.35|84928b
Water dispenser|dispenser|.35|1.21|.38|a5bcc3|tap
Gas cylinder|tank|.29|.49|.29|477c78
Storage shelves|shelf|.84|1.46|.47|938875
Waste bin|bin|.32|.45|.33|70786c
Dining stool|stool|.34|.57|.34|96714e|sit
Dining table|table|1.5|.75|.9|a47a55
Dining chair|chair|.47|.87|.51|9b744d|sit
Dining bench|bench|1.2|.46|.39|917052|sit
Sideboard|cabinet|1.38|.82|.43|a27650|open
Pendant light|pendant|.37|.53|.37|b49968|toggle
`),
  ...catalog('Bathroom',`
Toilet|toilet|.41|.77|.69|deded2|use
Pedestal washbasin|basin|.52|.84|.46|dddcd0|tap
Walk-in shower|shower|.85|2.07|.86|a6b5ab|tap
Bathtub|bath|.75|.61|1.63|e5ded4|tap
Shower curtain|curtain|.88|1.8|.07|bbc3af
Bathroom cabinet|vanity|.63|1.15|.44|b19979|open
Towel rack|rack|.6|.44|.19|9a9f93
Floor drain|grate|.19|.018|.19|757c76
Water heater|tank|.37|.62|.35|d5d4c9|toggle
Bucket|bucket|.34|.35|.34|798d7e
Wash basin|bowl|.46|.15|.44|8b9784
`),
  ...catalog('Office & school',`
Office desk|desk|1.3|.75|.68|9e7954
Executive desk|desk|1.76|.79|.84|71503c
Office chair|officechair|.59|1.03|.57|565753|sit
Reception counter|island|1.82|1.09|.68|b89669
Filing cabinet|filing|.48|1.23|.57|85857b|open
Desktop computer|computer|.21|.45|.43|464d49|use
Laptop|laptop|.36|.24|.28|545c59|use
Monitor|tv|.49|.43|.22|454a46|use
Keyboard|keyboard|.39|.025|.15|414846
Printer|printer|.43|.25|.34|b6bab2|use
Projector|projector|.31|.12|.22|c1beb0|toggle
Whiteboard|frame|1.46|.92|.054|d7dcca
Classroom desk|table|.88|.72|.52|9e825a
Classroom bench|bench|1.25|.78|.44|99744c|sit
Laboratory table|table|1.61|.93|.75|8e8d7e
Noticeboard|frame|.96|.67|.052|a78a5e
Waiting room seating|bench|1.58|.85|.51|71827b|sit
Hospital bed|hospital|.88|1.0|2.06|b3c1b5|sleep
Examination table|bed|.65|.89|1.83|89a39c|use
Medical cabinet|display|.74|1.55|.35|a8b4a9|open
`),
  ...catalog('Retail',`
Display shelves|shelf|1.19|1.54|.43|aab0a3
Checkout counter|counter|1.46|.96|.61|ac9775
Cash register|register|.3|.23|.37|727975|use
POS terminal|register|.11|.11|.17|4e5f5d|use
Glass display cabinet|display|1.14|.98|.54|a1a897|open
Refrigerated display|display|.82|1.47|.63|abb6af|open
Shopping basket|basket|.41|.27|.3|af7650
Shopping cart|cart|.57|.94|.86|858e85
Market stall|stall|1.82|2.21|1.08|a97b46
Restaurant table|table|.78|.74|.78|975a40
Restaurant chair|chair|.46|.88|.47|855844|sit
Bar counter|island|1.74|1.12|.56|866449
Product box|box|.17|.25|.125|c5965e
Canned goods|can|.075|.11|.075|ad7a56
`),
  ...catalog('Workshop',`
Workbench|desk|1.67|.92|.69|956b45
Tool cabinet|filing|.7|.92|.42|a97154|open
Tool rack|rack|.87|1.14|.29|737a73
Vehicle lift|lift|2.57|2.6|1.95|83885d|use
Generator|generator|.82|.57|.52|9a844d|toggle
Compressor|compressor|.88|.48|.36|a26b4c|toggle
Welding unit|generator|.38|.31|.27|527572|toggle
Storage drum|tank|.55|.88|.55|617f81
Crate|crate|.51|.42|.42|a07c4e
Pallet|pallet|1.1|.14|.82|997951
Industrial machine|machine|1.55|1.63|1.05|697b67|use
Spanner|spanner|.045|.012|.24|858d84
Screwdriver|tool|.025|.028|.18|a76d4e
Hammer|hammer|.097|.035|.29|a27a52
Pliers|pliers|.067|.024|.19|9a714e
Toolbox|case|.37|.19|.23|79734b|open
Reinforcement bars|rebar|.3|1.1|.31|876753
Cement bags|bags|.57|.34|.36|bca284
Scaffolding|scaffold|1.45|2.65|.78|857e59
`),
  ...catalog('Small objects',`
Television remote|remote|.055|.021|.18|40443c
Newspaper|paper|.21|.012|.31|cec5ac
Book|book|.15|.035|.22|946359
Drinking glass|glass|.074|.12|.074|a1b9b6
Water bottle|bottle|.071|.225|.071|9bb5b9
Phone|phone|.075|.011|.15|474e49
Charger|cable|.17|.023|.098|ddd7b9
Keys|keys|.064|.009|.106|9b895b
Decorative bowl|bowl|.21|.063|.21|ae8156
Alarm clock|clock|.13|.112|.071|8b795b
Perfume bottle|bottle|.055|.1|.036|beaa76
Hairbrush|tool|.047|.021|.17|88694e
Shoes|shoes|.24|.13|.29|755945
Folded clothes|bags|.34|.1|.26|8d7c5e
Handbag|case|.31|.27|.14|967455
Extension cord|cable|.33|.025|.21|c9bd9b
Cooking pot|pot|.28|.2|.28|818d85
Frying pan|pan|.23|.08|.4|505a53
Plate|plate|.24|.026|.24|e0dccc
Cup|cup|.091|.087|.074|b7996e
Cutlery|spanner|.032|.006|.19|a2a89f
Chopping board|book|.22|.023|.34|b38a56
Kettle|kettle|.19|.21|.16|7a887d
Blender|blender|.17|.37|.17|8f9c90
Water jerrycan|jerry|.28|.39|.19|d1a450
Spice bottles|bottles|.15|.12|.09|b47f48
Cooking oil|bottle|.084|.27|.084|c3a054
Soap|cushion|.093|.026|.061|c0a691
Tissue roll|roll|.11|.099|.11|e2ddcb
Towel|rug|.28|.028|.19|9fac9c
Pen|pen|.012|.012|.147|607780
Paper stack|paper|.22|.037|.3|e4ddca
Stapler|stapler|.047|.049|.16|585c50
Telephone|register|.206|.095|.172|5a665b|use
`),
  ...catalog('Exterior',`
Compound gate|gate|3.2|1.85|.12|59614b|open
Metal fence|fence|2.28|1.38|.08|5f6d56
Compound wall|blockwall|3|1.67|.24|b39a7a
Guardhouse|hut|2.12|2.32|1.83|c0a477
Water tank|tank|1.01|1.38|1.01|575e50
Water tower|tower|1.18|3.76|1.18|596455
Outdoor sink|basin|.64|.9|.49|b9b0a0|tap
Clothesline|line|2.62|1.85|.48|8f805b
Outdoor chair|chair|.48|.88|.56|b18b59|sit
Garden bench|bench|1.39|.89|.51|8e7652|sit
Patio umbrella|umbrella|1.96|2.24|1.96|a47556
Drainage channel|grate|.36|.057|2.98|8d9286
Driveway|rug|3.1|.04|5.2|9f9e91
Parked saloon|parked-car|1.82|1.47|4.44|ab4032
Entrance marquee|marquee|7.4|1.8|.25|233239
Parking bay|parking|2.55|.025|4.95|a19e8d
Flower bed|planter|1.24|.38|.64|827856
Oil palm|palm|4.4|6.6|4.4|54773b
Fruit stall|fruit-stand|2.4|2.45|1.56|b85335
Shade tree|tree|2.71|3.66|2.45|60744c
Shrub|shrub|.88|.78|.87|627650
Security light|lamp|.27|.37|.28|696e60|toggle
Satellite dish|dish|.78|.72|.68|969e94
Solar panel|solar|1.14|.27|.78|4b6364
`),
  ...catalog('Utilities',`
Distribution board|filing|.4|.57|.13|909d90
Wall socket|socket|.145|.093|.04|d4cfbb
Light switch|socket|.084|.087|.035|d3cbb6|toggle
Battery|battery|.41|.225|.22|596953
Inverter|filing|.34|.36|.15|c2c8b6|toggle
Wall light|lamp|.19|.28|.19|bfaa75|toggle
Ceiling light|pendant|.35|.16|.35|ddd5b8|toggle
Fluorescent light|tube|1.15|.061|.12|d4dbc6|toggle
Water pump|compressor|.44|.42|.32|527272|toggle
Supply pipe|pipe|1.45|.065|.065|788e8d
Tap|tap|.12|.19|.15|a1aaa0|tap
Ventilation grille|grate|.38|.035|.26|8e9a89
Extractor fan|fan|.35|.39|.16|82948a|toggle
`),
  ...catalog('Structure',`
Concrete column|column|.3|2.95|.3|b8b4a6
Structural beam|beam|2.75|.32|.26|b6b2a4
Arch|arch|1.53|2.25|.24|c4b495
Railing|fence|2.0|.96|.077|5f6e6a
Veranda|patio|2.8|.29|1.62|c4b292
Canopy|canopy|1.84|.33|.97|867c62
Elevator cabin|hut|1.5|2.46|1.67|9ca7a0|open
`)
]
export const assetByName = (name:string)=>assets.find(a=>a.name===name)
export function assetEntity(a:Asset,parent:string,position:Vec=[0,0,0],rotation=0):Entity {
  const small=a.category==='Small objects'
  return entity(a.category==='Utilities'?'utility':'asset',a.name,parent,{
    type:a.shape,size:[...a.size],color:a.color,position,rotation:[0,rotation,0],
    meta:{assetId:a.name,category:a.category,collision:small?'none':'static',proxy:'box',condition:'ordinary',
      ...(a.interaction?{interaction:a.interaction,open:false}:{})}
  })
}
type Layout = [string,number,number,number,number]
interface Template {name:string; category:string; width:number; depth:number; stories:number; roof:string; rooms:string[]; color:string; sample:string[]}
export const templates:Template[] = [
  {name:'Traditional bungalow',category:'Residential',width:10,depth:8,stories:1,roof:'hip',rooms:['Living room','Kitchen','Bedroom','Bathroom'],color:'#b59266',sample:['Three-seater couch','Gas cooker','Double bed','Toilet']},
  {name:'Modern bungalow',category:'Residential',width:13,depth:9,stories:1,roof:'shed',rooms:['Living room','Dining room','Master bedroom','Kitchen'],color:'#d3c8ae',sample:['L-shaped couch','Dining table','Queen-size bed','Kitchen island']},
  {name:'Duplex',category:'Residential',width:11,depth:10,stories:2,roof:'gable',rooms:['Living room','Kitchen','Bedroom','Study'],color:'#d0b69c',sample:['Two-seater couch','Kitchen counter','Double bed','Study desk']},
  {name:'Communal apartment',category:'Residential',width:12,depth:9,stories:2,roof:'hip',rooms:['Living room','Bedroom','Kitchen','Bathroom'],color:'#c6a478',sample:['Three-seater couch','Double bed','Gas cooker','Toilet']},
  {name:'Multi-storey apartment complex',category:'Residential',width:17,depth:11,stories:4,roof:'terrace',rooms:['Living room','Kitchen','Bedroom','Bathroom'],color:'#c2bcac',sample:['Two-seater couch','Kitchen counter','Double bed','Toilet']},
  {name:'Luxury mansion',category:'Residential',width:18,depth:13,stories:2,roof:'pyramid',rooms:['Entrance hall','Dining room','Master bedroom','Study'],color:'#e1cead',sample:['Armchair','Dining table','King-size bed','Executive desk']},
  {name:'Provision store',category:'Commercial',width:8,depth:7,stories:1,roof:'shed',rooms:['Provision store','Storage room'],color:'#c4aa73',sample:['Display shelves','Storage shelves']},
  {name:'Restaurant',category:'Commercial',width:14,depth:10,stories:1,roof:'gable',rooms:['Restaurant dining area','Commercial kitchen','Bathroom','Pantry'],color:'#c68f6d',sample:['Restaurant table','Kitchen island','Toilet','Storage shelves']},
  {name:'Shopping complex',category:'Commercial',width:21,depth:13,stories:2,roof:'flat',rooms:['Retail showroom','Pharmacy','Electronics shop','Storage room'],color:'#ced2ba',sample:['Checkout counter','Glass display cabinet','Display shelves','Storage shelves']},
  {name:'Mechanic workshop',category:'Commercial',width:14,depth:9,stories:1,roof:'gable',rooms:['Mechanic workshop','Equipment room'],color:'#9eaa9b',sample:['Vehicle lift','Compressor']},
  {name:'Office building',category:'Commercial',width:16,depth:12,stories:3,roof:'terrace',rooms:['Reception','Office','Conference room','Office'],color:'#b9c7be',sample:['Reception counter','Executive desk','Dining table','Office desk']},
  {name:'School',category:'Institutional',width:19,depth:11,stories:2,roof:'hip',rooms:['Classroom','Classroom','Computer laboratory','Staff room'],color:'#ddc48a',sample:['Classroom desk','Classroom bench','Desktop computer','Office desk']},
  {name:'Clinic or small hospital',category:'Institutional',width:14,depth:11,stories:1,roof:'hip',rooms:['Waiting room','Consultation room','Hospital ward','Pharmacy'],color:'#cdd2bd',sample:['Waiting room seating','Examination table','Hospital bed','Medical cabinet']},
  {name:'Community centre',category:'Institutional',width:17,depth:12,stories:1,roof:'gable',rooms:['Assembly hall','Storage room'],color:'#bea57b',sample:['Classroom bench','Storage shelves']},
  {name:'Warehouse or small factory',category:'Industrial',width:21,depth:14,stories:1,roof:'gable',rooms:['Industrial storage area','Loading area'],color:'#aab4a8',sample:['Industrial machine','Pallet']},
  {name:'Unfinished construction project',category:'Industrial',width:13,depth:9,stories:2,roof:'partial',rooms:['Living room','Bedroom','Kitchen','Bathroom'],color:'#a9a591',sample:['Cement bags','Scaffolding','Reinforcement bars','Pallet']}
]
export function initialProject(name='Untitled property'):Project {
  const property=entity('property','Property parcel',null,{polygon:rect(20,16,-4,-3),size:[20,.15,16],color:'#aeb294',meta:{district:'Kalagun',surface:'packed earth'}})
  return {format:'kok-building-project',version:'1.0.0',id:id(),name,entities:[property],prefabs:[],assets:{}}
}
export function buildOn(p:Project,name:string,polygon:Point[],pos:Vec=[0,0,0],type='Residential') {
  const b=bounds(polygon)
  const building=entity('building',name,p.entities.find(e=>e.kind==='property')!.id,{
    polygon:structuredClone(polygon),position:pos,size:[b.width,3.15,b.depth],type,
    meta:{access:'fully-accessible',construction:'completed',profile:'standard'}})
  const floor=floorEntity(building,'Ground floor')
  p.entities.push(building,floor)
  return {building,floor}
}
function shell(p:Project,floor:Entity,polygon:Point[],color:string,unfinished=false) {
  const h=unfinished?1.05:2.95
  return polygon.map((a,i)=>{
    const wall=makeWall(floor.id,a,polygon[(i+1)%polygon.length],h,.22,'exterior')
    wall.color=color
    if(unfinished) wall.meta.construction='partially-completed'
    p.entities.push(wall)
    return wall
  })
}
function install(p:Project,wall:Entity,kind:'door'|'window',at:number,type?:string) {
  const e=addOpening(wall,kind,at,type);p.entities.push(e);return e
}
function add(p:Project,name:string,parent:string,x:number,z:number,rotation=0,y=0) {
  const spec=assetByName(name)
  if(!spec) throw Error('Unknown built-in asset '+name)
  const e=assetEntity(spec,parent,[x,y,z],rotation); p.entities.push(e); return e
}
function placeRooms(p:Project,floor:Entity,layout:Layout[],unit:Entity,interiorWalls=true) {
  return layout.map(([type,x,z,w,d])=>{
    const r=makeRoom(floor,rect(w,d,x,z),type,unit.id)
    p.entities.push(r)
    if(interiorWalls) addRoomWalls(p,floor,r.polygon!)
    return r
  })
}
export function fromTemplate(index:number):Project {
  const t=templates[index]
  if(!t) return initialProject()
  const p=initialProject(t.name)
  const property=p.entities[0]
  property.polygon=rect(t.width+8,t.depth+8,-4,-4);property.size=[t.width+8,.15,t.depth+8]
  const footprint=rect(t.width,t.depth)
  const {building,floor}=buildOn(p,t.name,footprint,[0,0,0],t.category)
  const unfinished=t.roof==='partial'
  for(let level=0;level<t.stories;level++){
    const f=level===0?floor:floorEntity(building,'Level '+level,level*3.15,footprint)
    if(level) p.entities.push(f)
    if(unfinished&&level) f.meta.construction='partially-completed'
    const walls=shell(p,f,footprint,t.color,unfinished&&level>0)
    if(!unfinished || level===0){
      const entry=install(p,walls[2],'door',t.width*.5,t.category==='Commercial'?'Glass storefront door':'Metal entry door')
      if(t.category==='Commercial') entry.meta.slide=true
      for(const wall of walls) {
        install(p,wall,'window',wall.size[0]*.23)
        if(wall.size[0]>7) install(p,wall,'window',wall.size[0]*.77)
      }
    }
    const unit=entity('unit',t.category==='Residential'?'Apartment '+(level+1):'Suite '+(level+1),f.id,{polygon:footprint,meta:{occupancy:unfinished?'vacant':'assigned',access:'public'}})
    p.entities.push(unit)
    const layout:Layout[]=t.rooms.map((name,i)=>[name,i%2*t.width/2,t.rooms.length>2?Math.floor(i/2)*t.depth/2:0,t.width/2,t.rooms.length>2?t.depth/2:t.depth])
    const rooms=placeRooms(p,f,layout,unit,!unfinished||!level)
    if(!unfinished||!level) for(const wall of children(p,f.id).filter(e=>e.kind==='wall'&&e.type==='partition')) if(wall.size[0]>2) install(p,wall,'door',wall.size[0]*.52)
    rooms.forEach((r,i)=>{const b=bounds(r.polygon!);add(p,t.sample[i],r.id,b.minX+b.width*.4,b.minZ+b.depth*.45)})
    if(level<t.stories-1) p.entities.push(entity('stair','Stair flight',f.id,{type:'straight',size:[1.02,3.15,3.25],position:[t.width-.85,0,t.depth*.42],color:'#a59a84',meta:{steps:17,handrail:true,collision:'static'}}))
  }
  const top=children(p,building.id).filter(e=>e.kind==='floor').at(-1)!
  p.entities.push(entity('roof',t.roof[0].toUpperCase()+t.roof.slice(1)+' roof',building.id,{type:t.roof,polygon:footprint,position:[0,top.position[1]+2.95,0],
    size:[t.width,t.roof==='flat'||t.roof==='terrace'?.22:1.57,t.depth],color:unfinished?'#918676':'#586461',meta:{overhang:.35,parapet:t.roof==='terrace',pitch:22,collision:'static'}}))
  if(t.category==='Residential') {
    add(p,'Veranda',floor.id,t.width*.5,t.depth+.56)
    for(const x of [t.width*.5-1.1,t.width*.5+1.1]) add(p,'Concrete column',floor.id,x,t.depth+.92)
    add(p,'Canopy',floor.id,t.width*.5,t.depth+.66,0,2.69)
  } else add(p,'Canopy',floor.id,t.width*.5,t.depth+.35,0,2.5)
  add(p,'Shade tree',property.id,-2.1,t.depth+1.28)
  return p
}
export function demo():Project {
  const p=initialProject('Charles & Reggie’s Apartment')
  const yard=p.entities[0]
  yard.name='Kalagun compound'; yard.polygon=rect(18,15,-3,-2); yard.size=[18,.15,15];yard.color='#b6b494'
  const {building,floor}=buildOn(p,'Communal apartment',rect(12,8.5))
  building.meta.demoRevision=2
  const top=floorEntity(building,'Upper floor',3.13,rect(10.6,7.35,.7,.5))
  top.meta.occupancy='ready'
  p.entities.push(top)
  const walls=shell(p,floor,floor.polygon!,'#c6af89')
  install(p,walls[2],'door',9.2,'Metal security door')
  install(p,walls[2],'door',4.75,'Metal security door').name='Main entrance door'
  for(const [i,offset] of [[0,2.45],[0,7.3],[1,2.28],[1,6.8],[2,2.4],[2,6.9],[3,2.15],[3,6.2]]) install(p,walls[i],'window',offset,'Louvered window')
  const unit=entity('unit','Apartment A',floor.id,{polygon:floor.polygon,meta:{occupancy:'occupied',ownership:'private',access:'resident'}})
  p.entities.push(unit)
  const rooms=placeRooms(p,floor,[
    ['Bedroom',0,0,4.25,3.52],['Bedroom',4.25,0,4.25,3.52],['Kitchen',8.5,0,3.5,3.52],
    ['Corridor',0,3.52,12,1.03],['Living room',0,4.55,5.2,3.95],['Entrance hall',5.2,4.55,3.6,3.95],
    ['Bathroom',8.8,4.55,3.2,2.2],['Toilet',8.8,6.75,3.2,1.75]
  ],unit)
  rooms[0].name='Charles’ bedroom';rooms[1].name='Reggie’s bedroom'
  const [charles,reggie,kitchen,corridor,living,entry,bath,toilet]=rooms
  living.color='#c99f7b';kitchen.color='#c1c4aa';bath.color='#c1c8b9';toilet.color='#c1c8b9';corridor.color='#e2cfab';entry.color='#d7c6a3'
  for(const wall of children(p,floor.id).filter(v=>v.kind==='wall'&&v.type==='partition')) {
    const horizontal=Math.abs(wall.rotation[1]%180)<1
    if(horizontal&&(Math.abs(wall.position[2]-3.52)<.03||Math.abs(wall.position[2]-4.55)<.03) && wall.size[0]>2) install(p,wall,'door',wall.size[0]*.68)
    if(!horizontal&&wall.position[0]===8.8&&wall.size[0]>1.7) install(p,wall,'door',wall.size[0]*.56)
    if(!horizontal&&wall.position[0]===5.2&&wall.size[0]>3) install(p,wall,'door',wall.size[0]*.53)
  }
  add(p,'Double bed',charles.id,1.47,1.27);add(p,'Wardrobe',charles.id,3.45,.52);add(p,'Bedside cabinet',charles.id,.48,.77)
  add(p,'Shoes',charles.id,2.38,1.95);add(p,'Suitcase',charles.id,3.55,2.81)
  add(p,'Double bed',reggie.id,5.72,1.29);add(p,'Wardrobe',reggie.id,7.84,.51);add(p,'Folded clothes',reggie.id,5.8,1.56,0,.57)
  add(p,'Standing fan',reggie.id,7.79,2.56)
  const counter=add(p,'Kitchen counter',kitchen.id,9.88,.49)
  add(p,'Cooking pot',counter.id,.32,-.03,0,.91);add(p,'Cup',counter.id,-.3,.02,0,.91)
  add(p,'Kitchen sink',kitchen.id,10.95,.49);add(p,'Gas cooker',kitchen.id,11.49,2.04,90);add(p,'Refrigerator',kitchen.id,8.93,2.74,90)
  add(p,'Water jerrycan',kitchen.id,10.85,2.93);add(p,'Dining stool',kitchen.id,9.89,2.74)
  const couch=add(p,'Three-seater couch',living.id,1.94,7.75,180);couch.meta.condition='worn'
  const table=add(p,'Coffee table',living.id,2.23,6.38)
  add(p,'Television remote',table.id,.25,.11,24,.45);add(p,'Drinking glass',table.id,-.21,-.07,0,.45)
  add(p,'Woven rug',living.id,2.23,6.52)
  const stand=add(p,'Television stand',living.id,2.14,4.92);add(p,'Television',stand.id,0,0,0,.42)
  add(p,'Standing fan',living.id,4.51,7.81);add(p,'Extension cord',living.id,3.24,5.25)
  add(p,'Curtains',living.id,.13,6.35,90,1)
  add(p,'Armchair',living.id,.64,6.19,90);add(p,'Potted plant',entry.id,8.35,7.98)
  add(p,'Walk-in shower',bath.id,11.3,5.2);add(p,'Pedestal washbasin',bath.id,9.76,4.91)
  add(p,'Bucket',bath.id,10.27,6.27);add(p,'Toilet',toilet.id,11.12,7.69,180)
  add(p,'Wall light',living.id,4.95,7.99,90,1.9);add(p,'Light switch',entry.id,6.15,8.32,180,1.12)
  p.entities.push(entity('stair','Concrete stair',floor.id,{type:'straight',size:[1,3.13,3.1],position:[7.92,0,6.36],rotation:[0,180,0],color:'#a29d8c',meta:{steps:17,handrail:true,targetFloor:top.id,collision:'static'}}))
  const upperWalls=shell(p,top,top.polygon!,'#d3bc97')
  const apartment=entity('unit','Apartment B',top.id,{polygon:top.polygon,meta:{occupancy:'available',ownership:'private',access:'resident'}})
  p.entities.push(apartment)
  const [upperBedroom,guestBedroom,upperBath,landing,upperLiving,upperKitchen]=placeRooms(p,top,[
    ['Bedroom',.7,.5,3.55,3.15],['Guest bedroom',4.25,.5,3.5,3.15],['Bathroom',7.75,.5,3.55,3.15],
    ['Entrance hall',6.25,3.65,3.25,4.2],['Living room',.7,3.65,5.55,4.2],['Kitchen',9.5,3.65,1.8,4.2]
  ],apartment)
  landing.name='Upper stair landing'
  for(const [x,z] of [[2.6,3.65],[5.25,3.65],[6.9,3.65],[8.6,3.65],[6.25,5.8],[9.5,6.2]])openingAt(p,top,[x,z],'door')
  for(const [i,offset] of [[0,1.55],[0,5.15],[0,8.84],[1,1.8],[1,5.85],[2,2.58],[2,7.84],[3,2.25],[3,5.65]])
    install(p,upperWalls[i],'window',offset,'Louvered window')
  add(p,'Double bed',upperBedroom.id,2.1,1.66);add(p,'Wardrobe',upperBedroom.id,3.65,1.03)
  add(p,'Single bed',guestBedroom.id,5.35,1.75);add(p,'Bedside cabinet',guestBedroom.id,6.53,1.15)
  add(p,'Toilet',upperBath.id,10.57,1.2);add(p,'Pedestal washbasin',upperBath.id,8.45,1.0)
  add(p,'Two-seater couch',upperLiving.id,3.6,7.23,180);add(p,'Coffee table',upperLiving.id,3.57,6.07)
  add(p,'Kitchen counter',upperKitchen.id,10.37,4.08);add(p,'Refrigerator',upperKitchen.id,10.81,7.13,90)
  const eaves=top.position[1]+Number(top.meta.ceiling)
  p.entities.push(entity('roof','Standing-seam hip roof',building.id,{type:'hip',polygon:top.polygon,size:[10.6,1.68,7.35],position:[0,eaves,0],
    color:'#645447',metallic:.28,roughness:.56,meta:{overhang:.45,pitch:24,collision:'static',seams:true,construction:'completed'}}))
  const shoulders=[rect(12,.5),rect(12,.65,0,7.85),rect(.7,7.35,0,.5),rect(.7,7.35,11.3,.5)]
  for(const polygon of shoulders){
    const b=bounds(polygon)
    p.entities.push(entity('roof','Lower roof edging',building.id,{type:'flat',polygon,size:[b.width,.18,b.depth],position:[0,2.95,0],
      color:'#ad9b7d',meta:{overhang:0,collision:'static',construction:'completed'}}))
  }
  add(p,'Driveway',yard.id,7.5,10.6);add(p,'Veranda',floor.id,2.65,9.08);add(p,'Canopy',floor.id,2.65,8.99,0,2.55)
  add(p,'Generator',yard.id,12.84,7.28);add(p,'Water tower',yard.id,13.26,1.15)
  add(p,'Compound gate',yard.id,7.58,12.48);add(p,'Garden bench',yard.id,.05,10.77,17)
  add(p,'Clothesline',yard.id,11.91,10.17);add(p,'Drainage channel',yard.id,13.89,8.99)
  add(p,'Shade tree',yard.id,-1.64,2.64);add(p,'Shade tree',yard.id,12.64,11.04);add(p,'Shrub',yard.id,-1.6,9.88)
  add(p,'Security light',yard.id,12.04,8.39,0,2.13)
  for(let i=0;i<5;i++) add(p,'Compound wall',yard.id,-2.89,-.43+i*3,90)
  for(const x of [-1.4,1.6,4.6,10.55,13.55]) add(p,'Compound wall',yard.id,x,12.48)
  for(const [name,parent,position] of [['Building entrance',entry.id,[7.25,0,8.03]],['Sitting position',couch.id,[0,.42,.11]],['Player spawn',entry.id,[7.24,0,7.62]]] as [string,string,Vec][]) {
    p.entities.push(entity('marker',name,parent,{type:name.toLowerCase().replaceAll(' ','-'),position,size:[.2,.25,.2],color:'#e38c51',meta:{enabled:true}}))
  }
  return p
}
export const roomPresets: Record<string,string[]> = {
  'Basic communal living room':['Three-seater couch','Coffee table','Television stand','Standing fan'],
  'Middle-income living room':['Two-seater couch','Coffee table','Television','Woven rug'],
  'Luxury living room':['L-shaped couch','Side table','Display cabinet','Floor lamp'],
  'Student bedroom':['Single bed','Study desk','Wardrobe'],
  'Family bedroom':['Double bed','Bedside cabinet','Wardrobe'],
  'Small Nigerian kitchen':['Gas cooker','Kitchen counter','Water jerrycan'],
  'Modern kitchen':['Kitchen island','Refrigerator','Kitchen sink','Oven'],
  'Basic bathroom':['Toilet','Pedestal washbasin','Bucket'],
  'Executive office':['Executive desk','Office chair','Filing cabinet'],
  'Provision store':['Display shelves','Checkout counter','Cash register'],
  'Mechanic workshop':['Workbench','Tool cabinet','Compressor'],
  'Classroom':['Classroom desk','Classroom bench','Whiteboard'],
  'Restaurant dining room':['Restaurant table','Restaurant chair','Sideboard']
}
export function furnish(p:Project,room:Entity,names:string[],seed=1,condition='ordinary') {
  const polygon=room.polygon??[]
  const b=bounds(polygon)
  let placed=0
  for(const name of names){
    const a=assetByName(name)
    if(!a) continue
    for(let i=0;i<180;i++) {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      const x=b.minX+b.width*(seed/4294967296)
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      const z=b.minZ+b.depth*(seed/4294967296)
      const [w,,d]=a.size
      const fit=[[-1,-1],[1,-1],[1,1],[-1,1]].every(([dx,dz])=>inPolygon([x+dx*(w/2+.2),z+dz*(d/2+.2)],polygon))
      const clear=children(p,room.id).filter(e=>e.kind==='asset'||e.kind==='utility').every(e=>Math.abs(e.position[0]-x)>(e.size[0]+w)/2+.28||Math.abs(e.position[2]-z)>(e.size[2]+d)/2+.28)
      const awayFromDoor=children(p,room.parent??'').filter(e=>e.kind==='door').every(e=>Math.hypot(e.position[0]-x,e.position[2]-z)>1)
      if(fit&&clear&&awayFromDoor){const e=add(p,name,room.id,Math.round(x*20)/20,Math.round(z*20)/20); e.meta.condition=condition;placed++;break}
    }
  }
  return placed
}
