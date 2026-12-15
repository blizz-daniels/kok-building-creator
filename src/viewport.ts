import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { dispose, model, stats, type RenderOptions } from './geometry'
import { type Project, type Vec } from './model'

export class Viewport {
  renderer:T.WebGLRenderer
  scene=new T.Scene()
  camera:T.PerspectiveCamera|T.OrthographicCamera
  perspective=new T.PerspectiveCamera(36,1,.09,500)
  ortho=new T.OrthographicCamera(-12,12,12,-12,.04,500)
  controls:OrbitControls
  grid=new T.GridHelper(100,100,0xa4ada8,0xcbd1c9)
  ground=new T.Mesh(new T.PlaneGeometry(700,700),new T.MeshStandardMaterial({color:'#d9ded5',roughness:.99}))
  sun=new T.DirectionalLight('#fff0d7',2.7)
  ambient=new T.HemisphereLight('#f2f6ff','#8e866d',2.4)
  root?:T.Group
  selection?:T.Box3Helper
  token=0
  frame=0
  first=false
  walkingKeys=new Set<string>()
  maxPixelRatio=1.5
  selected=''
  onStats?:(value:ReturnType<typeof stats>)=>void
  onPick?:(id:string|null,where:Vec)=>void
  onError?:(message:string)=>void
  viewport:HTMLElement
  private pointer:T.Vector2|null=null
  constructor(viewport:HTMLElement){
    this.viewport=viewport
    this.renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'})
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,this.maxPixelRatio))
    this.renderer.shadowMap.enabled=true
    this.renderer.shadowMap.type=T.PCFShadowMap
    this.renderer.toneMapping=T.ACESFilmicToneMapping
    this.renderer.toneMappingExposure=1.15
    this.renderer.domElement.setAttribute('aria-label','Interactive 3D building viewport')
    this.renderer.domElement.tabIndex=0
    viewport.append(this.renderer.domElement)
    this.scene.background=new T.Color('#d9ded5')
    this.ground.rotation.x=-Math.PI/2;this.ground.position.y=-.305;this.ground.receiveShadow=true
    this.grid.position.y=-.295
    this.scene.add(this.grid,this.ground,this.sun,this.sun.target,this.ambient)
    this.sun.castShadow=true;this.sun.shadow.mapSize.set(1536,1536)
    Object.assign(this.sun.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:.5,far:95})
    this.sun.shadow.bias=-.00024;this.sun.shadow.normalBias=.027
    this.sun.position.set(-10,25,15);this.sun.target.position.set(5,0,5)
    this.camera=this.perspective
    this.controls=new OrbitControls(this.camera,this.renderer.domElement)
    this.controls.enableDamping=true;this.controls.dampingFactor=.18
    this.controls.maxPolarAngle=Math.PI*.495
    this.controls.minDistance=.65;this.controls.maxDistance=110
    this.controls.addEventListener('change',this.invalidate)
    this.controls.target.set(5.5,.25,4.5);this.camera.position.set(21,21,28)
    this.controls.update()
    new ResizeObserver(()=>this.fit()).observe(viewport)
    const canvas=this.renderer.domElement
    canvas.addEventListener('pointerdown',e=>{this.pointer=new T.Vector2(e.clientX,e.clientY)})
    canvas.addEventListener('pointerup',e=>{
      if(this.pointer&&e.button===0&&this.pointer.distanceTo(new T.Vector2(e.clientX,e.clientY))<5) {
        canvas.focus({preventScroll:true});this.pick(e)
      }
      this.pointer=null
    })
    canvas.addEventListener('keydown',e=>{
      if(this.first&&['w','a','s','d','arrowup','arrowdown'].includes(e.key.toLowerCase())){e.preventDefault();this.walkingKeys.add(e.key.toLowerCase());this.invalidate()}
    })
    canvas.addEventListener('keyup',e=>this.walkingKeys.delete(e.key.toLowerCase()))
    canvas.addEventListener('blur',()=>this.walkingKeys.clear())
    this.fit()
  }
  fit(){
    const [w,h]=[this.viewport.clientWidth,this.viewport.clientHeight]
    if(w<1||h<1)return
    this.perspective.aspect=w/h
    this.perspective.fov=36*Math.max(1,Math.min(1.5,1.02/(w/h)))
    this.perspective.updateProjectionMatrix()
    const a=w/h
    Object.assign(this.ortho,{left:-10*a,right:10*a,top:10,bottom:-10})
    this.ortho.updateProjectionMatrix()
    this.renderer.setSize(w,h,false);this.invalidate()
  }
  invalidate=()=>{
    if(this.frame)return
    this.frame=requestAnimationFrame(()=>{
      this.frame=0
      if(this.first&&this.walkingKeys.size){
        const direction=new T.Vector3()
        this.camera.getWorldDirection(direction);direction.y=0;direction.normalize()
        const movement=new T.Vector3()
        if(this.walkingKeys.has('w')||this.walkingKeys.has('arrowup'))movement.add(direction)
        if(this.walkingKeys.has('s')||this.walkingKeys.has('arrowdown'))movement.sub(direction)
        const right=new T.Vector3().crossVectors(direction,this.camera.up)
        if(this.walkingKeys.has('d'))movement.add(right)
        if(this.walkingKeys.has('a'))movement.sub(right)
        movement.multiplyScalar(.055)
        this.camera.position.add(movement);this.controls.target.add(movement);this.invalidate()
      }
      this.controls.update();this.renderer.render(this.scene,this.camera)
    })
  }
  async update(p:Project,options:RenderOptions) {
    const token=++this.token
    let next:T.Group
    try{next=await model(p,{...options,editor:true})}
    catch(error){if(token===this.token)this.onError?.(String(error));return}
    if(token!==this.token){dispose(next);return}
    if(this.root){this.scene.remove(this.root);dispose(this.root)}
    this.root=next;this.scene.add(next);this.select(this.selected)
    this.onStats?.(stats(next));this.invalidate()
  }
  select(id:string) {
    this.selected=id
    if(this.selection){this.scene.remove(this.selection);this.selection.geometry.dispose();(this.selection.material as T.Material).dispose();this.selection=undefined}
    if(this.root&&id){
      let target:T.Object3D|undefined
      this.root.traverse(o=>{if(o.userData.id===id)target=o})
      if(target&&['wall','door','window','asset','utility','roof','stair','marker'].includes(target.userData.kind)){
        const box=new T.Box3().setFromObject(target)
        if(!box.isEmpty()){this.selection=new T.Box3Helper(box,new T.Color('#e87b4f'));this.scene.add(this.selection)}
      }
    }
    this.invalidate()
  }
  pick(e:PointerEvent) {
    if(!this.root)return
    const b=this.renderer.domElement.getBoundingClientRect(), ray=new T.Raycaster()
    ray.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2),this.camera)
    const hit=ray.intersectObject(this.root,true)[0]
    if(hit){
      let node:T.Object3D|null=hit.object
      while(node&&!node.userData.id)node=node.parent
      this.onPick?.(node?.userData.id??null,hit.point.toArray());return
    }
    const p=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),new T.Vector3())
    if(p)this.onPick?.(null,p.toArray())
  }
  view(kind:string,position?:Vec){
    this.walkingKeys.clear()
    const from=this.camera
    const useOrtho=['ortho','top','front','rear','left','right'].includes(kind)
    const next=useOrtho?this.ortho:this.perspective
    next.position.copy(from.position);next.quaternion.copy(from.quaternion)
    this.camera=next;this.controls.object=next
    const center=position?new T.Vector3(...position):new T.Vector3(5.3,.35,4.5)
    const offsets:Record<string,Vec>={top:[0,28,.001],front:[0,1,29],rear:[0,1,-29],left:[-29,1,0],right:[29,1,0],
      ortho:[18,20,22],iso:[17,22,26],perspective:[15,18,22],focus:[3,3,5]}
    this.first=kind==='walk'
    this.controls.enablePan=!this.first;this.controls.enableZoom=!this.first
    this.controls.maxPolarAngle=this.first?Math.PI*.62:Math.PI*.495
    if(this.first){
      next.position.set(center.x,center.y+1.65,center.z);this.controls.target.set(center.x-.02,center.y+1.52,center.z-.12)
      this.renderer.domElement.focus({preventScroll:true})
    } else {
      this.controls.target.copy(center);next.position.copy(center).add(new T.Vector3(...(offsets[kind]??offsets.perspective)))
    }
    this.controls.update();this.invalidate()
  }
  lighting(night:boolean,shadows:boolean,density:number) {
    this.renderer.shadowMap.enabled=shadows
    this.ambient.intensity=night?.55:2.4
    this.sun.intensity=night?.34:2.7
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,density))
    this.fit()
  }
}
