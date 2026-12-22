import {writeFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {accessibleBuilding} from '../src/scene'
import {haven} from '../src/haven'
import {blueprint,validate,exportGLB} from '../src/io'
const dir=resolve(process.argv[2]||'new-haven')
mkdirSync(dir,{recursive:true})
class Reader{result:ArrayBuffer|null=null;onloadend?:()=>void
 async readAsArrayBuffer(b:Blob){this.result=await b.arrayBuffer();this.onloadend?.()}}
Object.assign(globalThis,{FileReader:Reader})
const plans=[]
for(const [i,[name,w,d,n,paint,trim,use,suite,,,role]] of haven.entries()){
 const p=accessibleBuilding(i+4,n,3.15,'Stairs only',w,d)
 const id='nh-'+String(i+1).padStart(2,'0')
 const errors=validate(p).filter(x=>x.severity==='error')
 if(errors.length)throw Error(name+' '+JSON.stringify(errors))
 const b=p.entities.find(v=>v.kind==='building')!
 const floors=p.entities.filter(v=>v.kind==='floor')
 const rooms=floors.map(f=>p.entities.filter(v=>v.parent===f.id&&v.kind==='asset').map(o=>({name:o.name,type:o.type,size:o.size,at:o.position,paint:o.color})))
 const divider=p.entities.find(v=>v.kind==='wall'&&v.type==='partition')!
 plans.push({id,name,w,d,n,paint,trim,use,suite,role,rooms,split:divider.position[0],run:p.entities.find(v=>v.kind==='stair')?.size[2]??0})
 const data=blueprint(p,b.id,{complete:id+'.glb'})
 writeFileSync(resolve(dir,id+'.kok-project.json'),JSON.stringify(p))
 writeFileSync(resolve(dir,id+'.kok-building.json'),JSON.stringify(data))
 writeFileSync(resolve(dir,id+'.glb'),new Uint8Array(await exportGLB(p,'building',b.id,'standard',data)))
 console.log(id,name)
}
writeFileSync(resolve(dir,'haven.json'),JSON.stringify(plans,null,2))
