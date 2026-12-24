import { capitalTypes } from './capital-types'
import { accessibleBuilding } from './scene'
import { entity,rect } from './model'
export function capitalBuilding(index:number){
 const k=capitalTypes[index]
 if(!k)throw Error('Unknown capital type')
 const {width:w,depth:d,rise:r,form,trim}=k
 const p=accessibleBuilding(k.core,k.floors,r,'Stairs and lift',w,d)
 p.entities[0].meta.district="Kalos City"
 const b=p.entities.find(e=>e.kind==='building')!
 p.name=b.name=k.id+' '+k.name
 b.meta.archetype=k.id
 b.meta.family=k.family
 b.meta.use=k.use
 for(const e of p.entities){
   if(e.kind==='wall'&&e.type==='exterior')e.color=k.paint
   if(e.kind==='roof'||e.name==='Facade band'||e.name==='Canopy')e.color=trim
 }
 const levels=p.entities.filter(e=>e.kind==='floor')
 for(const [i,f] of levels.entries()){
   function detail(x:number,y:number,z:number,width:number,height:number,depth:number){
     const item=entity('slab',k.id+' facade detail',f.id,{
       position:[x,y+height,z],size:[width,height,depth],polygon:rect(width,depth,-width/2,-depth/2),
       color:trim,meta:{collision:'static',proxy:'box'}
     })
     p.entities.push(item)
   }
   if(form===0&&!i)for(const x of [.04,.32,.68,.96])detail(x*w,0,d+1.85,.34,r,.34)
   if(form===1)for(let j=0;j<=k.bays;j++)if(i||Math.abs(j/k.bays-.5)>.12)detail(.25+(w-.5)*j/k.bays,0,d+.32,.18,r,.62)
   if(form===2||form===0&&!i)detail(w/2,r-.44,d+1,w+.3,.24,2.2)
   if(form===3)for(let j=0;j<5;j++)detail(w-.22-j*.46,0,d+.33,.22,r,.6)
   if(form===4&&i===levels.length-1)for(let j=0;j<3;j++)detail(w/2,r-.2,d-.2,w*(1-.22*j),.55+j*.55,.42)
 }
 return p
}
