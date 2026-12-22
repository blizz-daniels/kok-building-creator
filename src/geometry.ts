import { opening as shaftCut, stops } from './access'
import * as T from 'three'
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { ancestor, bounds, children, edges, get, inPolygon, isHidden, point, rad, world, type Entity, type Point, type Project } from './model'

export type Scope='property'|'building'|'exterior'|'floor'|'room'|'furniture'|'object'|'prefab'
export interface RenderOptions { editor?:boolean; floor?:string; room?:string; cutaway?:boolean; explode?:boolean; hide?:Set<string>; scope?:Scope; target?:string; profile?:string }
const unitBox=new T.BoxGeometry()
const cylinder=new T.CylinderGeometry(1,1,1,14)
const cone=new T.ConeGeometry(1,1,12)
const sphere=new T.SphereGeometry(1,11,7)
const ring=new T.TorusGeometry(1,.09,5,18)
const shared=new Set<T.BufferGeometry>([unitBox,cylinder,cone,sphere,ring])
const custom = new Map<string,Promise<T.Group>>()
const animations=new WeakMap<T.Object3D,T.AnimationClip[]>()
export const assetAnimations=(object:T.Object3D)=>animations.get(object)??[]
function load(uri:string) {
  if(!custom.has(uri)) custom.set(uri,new GLTFLoader().loadAsync(uri).then(g=>{
    animations.set(g.scene,g.animations);return g.scene
  }).catch(error=>{custom.delete(uri);throw error}))
  return custom.get(uri)!
}

class Build {
  materials = new Map<string,T.MeshStandardMaterial>()
  material(color: string,rough=.79,metal=0,opacity=1) {
    const key=[color,rough,metal,opacity].join('/')
    if(!this.materials.has(key))this.materials.set(key,new T.MeshStandardMaterial({color,roughness:rough,metalness:metal,transparent:opacity<1,opacity,side:opacity<1?T.DoubleSide:T.FrontSide}))
    return this.materials.get(key)!
  }
  mesh(group:T.Object3D,geometry:T.BufferGeometry,material:T.Material,x:number,y:number,z:number,w=1,h=1,d=1) {
    const o=new T.Mesh(geometry,material)
    o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=material.opacity===1;o.receiveShadow=true;group.add(o);return o
  }
}

function shape(points:Point[],holes:Point[][]=[]) {
  const result=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)))
  for(const hole of holes) result.holes.push(new T.Path(hole.map(([x,z])=>new T.Vector2(x,-z))))
  return result
}
function polygonMesh(build:Build,g:T.Object3D,polygon:Point[],y:number,depth:number,m:T.Material,holes:Point[][]=[]) {
  if(polygon.length<3)return
  const geo=new T.ExtrudeGeometry(shape(polygon,holes),{depth,bevelEnabled:false,curveSegments:1})
  geo.rotateX(-Math.PI/2)
  build.mesh(g,geo,m,0,y-depth,0)
}

export function wallPanels(wall:Entity, openings:Entity[]) {
  const [w,h]=wall.size
  const clamp=(n:number,limit:number)=>Math.min(limit,Math.max(0,n))
  const cuts=openings.map(e=>({
    left:clamp(e.position[0]-e.size[0]/2,w),right:clamp(e.position[0]+e.size[0]/2,w),
    bottom:clamp(e.position[1],h),top:clamp(e.position[1]+e.size[1],h)
  }))
  const xs=[...new Set([0,w,...cuts.flatMap(r=>[r.left,r.right])])].sort((a,b)=>a-b)
  const ys=[...new Set([0,h,...cuts.flatMap(r=>[r.bottom,r.top])])].sort((a,b)=>a-b)
  const result:{x:number;y:number;w:number;h:number}[]=[]
  for(let i=1;i<xs.length;i++) for(let j=1;j<ys.length;j++) {
    const x=(xs[i]+xs[i-1])/2,y=(ys[j]+ys[j-1])/2
    if(!cuts.some(r=>x>r.left&&x<r.right&&y>r.bottom&&y<r.top)) result.push({x,y,w:xs[i]-xs[i-1],h:ys[j]-ys[j-1]})
  }
  return result
}

function opening(build:Build,g:T.Group,e:Entity) {
  const [w,h,d]=e.size, frame=Math.min(w/5,Number(e.meta.frame??.055))
  const dark=build.material(e.kind==='door'?'#5f4938':e.color), main=build.material(e.color)
  const glass=build.material('#9cbfc6',.21,.12,.39)
  const box=(x:number,y:number,z:number,a:number,b:number,c:number,m=dark,group:T.Object3D=g)=>build.mesh(group,unitBox,m,x,y,z,a,b,c)
  for(const sign of [-1,1]) box(sign*(w-frame)/2,h/2,0,frame,h,d*1.45)
  box(0,h-frame/2,0,w,frame,d*1.45)
  if(e.kind==='window') {
    box(0,frame/2,0,w,frame,d*1.45)
    box(0,-.02,0,w+.085,.045,d*2.3,build.material('#c6bca4'))
    const sash=new T.Group();sash.name=g.name+'_sash';g.add(sash)
    if(e.meta.open) {
      if(e.meta.slide)sash.position.x=w*.22
      else sash.rotation.x=-rad(Number(e.meta.angle??36))
    }
    box(0,h*.5,0,w-frame*1.8,h-frame*1.8,d*.34,glass,sash)
    box(0,h*.5,0,frame*.65,h-frame,d*.7,dark,sash)
    if(/louver/i.test(e.type)) for(let i=1;i<7;i++) box(0,h*i/7,0,w-frame*2,.016,d*.54,dark,sash)
    if(e.meta.bars||/barred/i.test(e.type))for(let i=1;i<6;i++)box(-w/2+w*i/6,h/2,d*.52,.014,h,.014)
  } else {
    const sign=e.meta.hinge==='right'?-1:1
    const pivot=new T.Group();pivot.name=g.name+'_hinge';g.add(pivot)
    pivot.position.x=-sign*(w/2-frame)
    if(e.meta.open&&!e.meta.locked) {
      if(e.meta.slide)pivot.position.x+=w*.72*sign
      else pivot.rotation.y=rad(Number(e.meta.angle??85))*sign*(e.meta.direction==='out'?-1:1)
    }
    const width=Math.max(.02,w-frame*2)
    const center=width*.5*sign
    box(center,(h-frame)/2,0,width,h-frame-.018,d*.62,/glass|storefront/.test(e.type)?glass:main,pivot)
    if(!/glass|storefront/.test(e.type)) for(const i of [.29,.69]) box(center,h*i,d*.35,width*.73,h*.28,d*.11,dark,pivot)
    box(width*.84*sign,h*.48,d*.47,.105,.035,.045,build.material('#c3a477',.4,.5),pivot)
    if(/double/.test(e.type)) box(center,h/2,d*.39,.027,h*.95,.025,dark,pivot)
  }
}
function roof(build:Build,g:T.Group,e:Entity,m:T.MeshStandardMaterial) {
  const p=e.polygon
  if(!p?.length)return
  const b=bounds(p),over=Number(e.meta.overhang??.3)
  const x0=b.minX-over,x1=b.maxX+over,z0=b.minZ-over,z1=b.maxZ+over
  const w=x1-x0,d=z1-z0, cx=(x0+x1)/2,cz=(z0+z1)/2
  const h=e.size[1]
  if(e.type==='flat'||e.type==='terrace') {
    polygonMesh(build,g,p,h,.19,m)
    if(e.meta.parapet)for(const [a,b] of edges(p)){
      const o=build.mesh(g,unitBox,m,(a[0]+b[0])/2,h+.225,(a[1]+b[1])/2,Math.hypot(a[0]-b[0],a[1]-b[1]),.45,.13)
      o.rotation.y=Math.atan2(a[1]-b[1],b[0]-a[0])
    }
    return
  }
  const q=[new T.Vector3(x0,0,z0),new T.Vector3(x1,0,z0),new T.Vector3(x1,0,z1),new T.Vector3(x0,0,z1)]
  const verts:number[]=[]
  const tri=(a:T.Vector3,b:T.Vector3,c:T.Vector3)=>{
    if(a.distanceToSquared(b)>1e-10&&b.distanceToSquared(c)>1e-10&&c.distanceToSquared(a)>1e-10)verts.push(...a.toArray(),...b.toArray(),...c.toArray())
  }
  const quad=(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3)=>{tri(a,b,c);tri(a,c,d)}
  if(/shed|partial/.test(e.type)) {
    q[0].y=q[1].y=h;quad(q[0],q[3],q[2],q[1])
    for(let i=0;i<=Math.min(64,w/.17);i++){
      const x=x0+i*.17
      const rib=build.mesh(g,unitBox,m,x,h/2+.024,cz,.032,.038,Math.hypot(d,h));rib.rotation.x=Math.atan2(h,d)
    }
  } else {
    const inset=e.type==='gable'?0:e.type==='pyramid'?w/2:Math.min(w*.44,d*.44)
    const a=new T.Vector3(x0+inset,h,cz),b=new T.Vector3(x1-inset,h,cz)
    quad(q[0],a,b,q[1]);quad(q[3],q[2],b,a)
    tri(q[0],q[3],a);tri(q[1],b,q[2])
    if(e.meta.seams){
      const raised=m.clone();raised.color.multiplyScalar(.84)
      const addSeams=(start:T.Vector3,end:T.Vector3,peakStart:T.Vector3,peakEnd:T.Vector3)=>{
        const count=Math.max(1,Math.min(56,Math.floor(start.distanceTo(end)/.46)))
        for(let i=1;i<count;i++){
          const t=i/count, low=start.clone().lerp(end,t), high=peakStart.clone().lerp(peakEnd,t)
          const center=low.clone().lerp(high,.5),direction=high.clone().sub(low)
          const seam=build.mesh(g,unitBox,raised,center.x,center.y+.025,center.z,.035,.042,direction.length())
          seam.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),direction.normalize())
        }
      }
      addSeams(q[0],q[1],a,b);addSeams(q[3],q[2],a,b)
      if(inset>0){addSeams(q[0],q[3],a,a);addSeams(q[1],q[2],b,b)}
    }
  }
  const geometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(verts,3))
  geometry.computeVertexNormals()
  const surface=m.clone();surface.side=T.DoubleSide
  build.mesh(g,geometry,surface,0,0,0)
  for(let i=0;i<4;i++){
    const a=q[i],b=q[(i+1)%4]
    const gutter=build.mesh(g,unitBox,m,(a.x+b.x)/2,(a.y+b.y)/2-.035,(a.z+b.z)/2,a.distanceTo(b),.085,.09)
    gutter.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),new T.Vector3().subVectors(b,a).normalize())
  }
}
function stair(build:Build,g:T.Group,e:Entity,m:T.Material) {
  const [w,h,d]=e.size,n=Math.min(40,Math.max(2,Math.round(Number(e.meta.steps??16))))
  if(e.type==='ramp'){
    const ramp=build.mesh(g,unitBox,m,0,h/2,0,w,.13,Math.hypot(h,d))
    ramp.rotation.x=-Math.atan2(h,d)
    if(e.meta.linked)for(const side of [-1,1]){
      const rail=build.mesh(g,unitBox,build.material('#f4a632'),side*(w*.5-.12),h/2+.22,0,.22,.43,Math.hypot(h,d))
      rail.rotation.x=ramp.rotation.x
    }
    return
  }
  if(e.type==='ladder'){
    const angle=-Math.atan2(Math.min(d,.5),h)
    for(const x of [-w*.43,w*.43]){
      build.mesh(g,unitBox,m,x,h/2,0,.052,Math.hypot(h,Math.min(d,.5)),.055).rotation.x=angle
    }
    for(let i=0;i<n;i++)build.mesh(g,unitBox,m,0,h*(i+.5)/n,Math.min(d,.5)*((i+.5)/n-.5),w,.035,.044)
    return
  }
  for(let i=0;i<n;i++){
    const t=(i+.5)/n, y=h*(i+1)/n
    if(e.type==='spiral') {
      const a=t*Math.PI*2
      build.mesh(g,unitBox,m,Math.sin(a)*w*.33,y,Math.cos(a)*d*.33,w*.52,.09,d*.22).rotation.y=a
    } else if(e.type==='u-shaped'||e.type==='l-shaped'){
      const upper=t>.5, u=upper?(t-.5)*2:t*2
      const turn=e.type==='l-shaped'&&upper
      const x=turn?(u-.5)*w:upper?w*.29:-w*.24,z=turn?d*.37:(upper?1-u:u)*d-d/2
      build.mesh(g,unitBox,m,x,y-.055,z,turn?w/n*2.08:w*.48,.11,turn?d*.26:d/n*2.08)
    } else if(e.type==='industrial'){
      build.mesh(g,unitBox,m,0,y-.035,(t-.5)*d,w,.07,d/n+.003)
    } else {
      const depth=e.meta.linked?Math.min(y,h/n+.075):y
      build.mesh(g,unitBox,m,0,y-depth/2,(t-.5)*d,w,depth,d/n+.003)
    }
  }
  if(e.type==='spiral')build.mesh(g,cylinder,m,0,h/2,0,.07,h,.07)
  if(e.type==='straight'&&e.meta.handrail){
    const metal=build.material('#5c6059',.55,.33)
    const hand=build.mesh(g,unitBox,metal,-w*.45,(h/2)+.9,0,.047,.045,Math.hypot(d,h));hand.rotation.x=-Math.atan2(h,d)
    for(const t of [.05,.35,.65,.95])build.mesh(g,unitBox,metal,-w*.45,h*t+.41,d*(t-.5),.036,.86,.036)
  }
}

function furniture(build:Build,g:T.Group,e:Entity,m:T.Material) {
  const [w,h,d]=e.size
  const wood=build.material('#805a3d'),metal=build.material('#515b56',.5,.32),light=build.material('#ded6c1'),glass=build.material('#a9c6c2',.28,.13,.46)
  const tone=build.material('#'+new T.Color(e.color).multiplyScalar(.71).getHexString())
  const box=(x:number,y:number,z:number,a:number,b:number,c:number,mat=m,group:T.Object3D=g)=>build.mesh(group,unitBox,mat,x*w,y*h,z*d,a*w,b*h,c*d)
  const cyl=(x:number,y:number,z:number,a:number,b:number,c=a,mat=m,group:T.Object3D=g)=>build.mesh(group,cylinder,mat,x*w,y*h,z*d,a*w,b*h,c*d)
  const ball=(x:number,y:number,z:number,a:number,b:number,c:number,mat=m)=>build.mesh(g,sphere,mat,x*w,y*h,z*d,a*w,b*h,c*d)
  const trim=(mat:T.Material=wood)=>{for(const x of [-.37,.37])for(const z of [-.36,.36])box(x,.35,z,.1,.7,.12,mat)}
  const knob=(x:number,y:number,z:number,group:T.Object3D=g)=>box(x,y,z,.1,.026,.075,metal,group)
  const pivot=(label:string,x=-.45,y=0,z=.44)=>{
    const p=new T.Group();p.name=g.name+'_'+label;p.position.set(x*w,y*h,z*d);g.add(p);return p
  }
  const sofa=()=>{
    box(0,.30,0,.97,.35,.92,tone);box(0,.78,-.36,.99,.43,.22)
    for(const side of [-1,1])box(side*.44,.56,0,.13,.32,.91)
    const n=w>1.8?3:w>1.1?2:1
    for(let i=0;i<n;i++){const x=(i+.5)/n*.74-.37;box(x,.5,.06,.72/n,.16,.71);box(x,.74,-.25,.72/n,.37,.18)}
    for(const x of [-.38,.38])for(const z of [-.31,.31])box(x,.08,z,.08,.16,.08,wood)
  }
  const bed=(offset=0,scale=1)=>{
    box(0,offset+.19*scale,0,.98,.27*scale,.98,wood)
    box(0,offset+.40*scale,0,.96,.18*scale,.95,light)
    box(0,offset+.36*scale,-.48,.99,.69*scale,.077,wood)
    box(0,offset+.51*scale,.17,.95,.075*scale,.61)
    for(const x of w>1.1?[-.23,.23]:[0])box(x,offset+.52*scale,-.31,w>1.1?.4:.57,.105*scale,.22,light)
  }
  const shelving=(glassFront=false)=>{
    for(const s of [-1,1])box(s*.46,.5,0,.08,1,1)
    for(const y of [.05,.34,.65,.95])box(0,y,0,.93,.062,1)
    box(0,.51,-.46,.92,.93,.06,tone)
    if(glassFront)box(0,.54,.49,.93,.9,.035,glass)
  }
  const cabinet=(mode:string)=>{
    box(0,.5,-.465,1,1,.07,tone)
    for(const x of [-.46,.46])box(x,.5,0,.08,1,.91)
    for(const y of [.06,.5,.96])box(0,y,0,.86,.07,.95)
    if(mode==='filing'){
      for(const y of [.07,.38,.69]){
        const drawer=pivot('drawer_'+y,0,y,.44)
        if(e.meta.open&&y>.6)drawer.position.z+=d*.46
        box(0,.144,0,.81,.27,.1,m,drawer);knob(0,.185,.075,drawer)
      }
    } else {
      const door=pivot('door',-.43,.05,.455)
      if(e.meta.open)door.rotation.y=-Math.PI*.53
      box(.43,.445,0,.86,.89,.095,m,door);knob(.74,.45,.075,door)
    }
  }
  switch(e.type){
    case 'marquee':{
      const letters:Record<string,string>={
        A:'25755',D:'65556',E:'74647',G:'34553',H:'55755',K:'55655',L:'44447',M:'57755',
        N:'57775',O:'75557',P:'75744',R:'65755',S:'74717',U:'55557'
      }
      const word=String(e.meta.inscription||'PARK').slice(0,14)
      box(0,.5,0,1,1,.88)
      const step=.92/(4*word.length)
      for(const [i,char] of [...word].entries()){
        const glyph=letters[char]
        if(!glyph)continue
        for(let r=0;r<5;r++)for(let j=0;j<3;j++){
          if(Number(glyph[r])&(4>>j))box(-.46+(4*i+j+1)*step,.78-.14*r,.45,step,.142,.13,light)
        }
      }
      break
    }
    case 'parked-car':{
      const tires=build.material('#1e2128'),windows=build.material('#293d48',.27,.32)
      box(0,.37,0,.93,.42,1)
      box(0,.59,0,.89,.09,.97)
      box(0,.78,-.06,.8,.37,.53,windows)
      box(0,.97,-.06,.82,.055,.5)
      for(const side of [-1,1]){
        box(side*.41,.78,-.06,.03,.37,.028)
        box(side*.34,.49,.502,.19,.12,.012,light)
        box(side*.34,.49,-.502,.19,.125,.012,build.material('#c52a22'))
        for(const z of [-.32,.32]){
          cyl(side*.452,.21,z,.175,.12,.073,tires).rotation.z=Math.PI/2
          cyl(side*.49,.21,z,.103,.04,.041,metal).rotation.z=Math.PI/2
        }
      }
      break
    }
    case 'sofa': case 'recliner': sofa();break
    case 'sectional': sofa();box(.31,.32,.29,.36,.37,.45,tone);box(.31,.52,.29,.36,.15,.45);break
    case 'chair':case 'rocker':case 'officechair':case 'stool':case 'bench': {
      box(0,.51,0,.93,.096,.84)
      if(e.type==='officechair'){cyl(0,.25,0,.085,.49,.085,metal);for(let i=0;i<5;i++){const a=i*2*Math.PI/5;box(Math.sin(a)*.21,.055,Math.cos(a)*.21,.09,.07,.47,metal).rotation.y=a}}
      else for(const x of [-.37,.37])for(const z of [-.33,.33])box(x,.245,z,.083,.49,.1,wood)
      if(e.type!=='stool'&&h>.54){for(const x of [-.37,.37])box(x,.74,-.37,.085,.49,.09,wood);box(0,.86,-.37,.83,.23,.09)}
      if(e.type==='rocker')for(const x of [-.36,.36])box(x,.035,0,.11,.069,.99,wood)
      break
    }
    case 'table':case 'desk':case 'patio': trim(e.type==='patio'?m:wood);box(0,.92,0,1,.16,1);if(e.type==='desk')box(.34,.67,0,.29,.35,.88,tone);break
    case 'cabinet':case 'wardrobe':case 'fridge':case 'freezer':case 'filing':case 'counter':case 'island':case 'vanity':
      cabinet(e.type)
      if(/counter|island|vanity/.test(e.type))box(0,.98,0,1.03,.053,1.03,light)
      if(e.type==='vanity')box(0,.76,-.48,.71,.45,.055,glass)
      if(e.type==='fridge')box(0,.69,.507,.83,.012,.019,metal)
      break
    case 'shelf': case 'display': shelving(e.type==='display');break
    case 'bed':case 'hospital':case 'bunk':
      bed(0,e.type==='bunk'?.67:1)
      if(e.type==='bunk'||e.type==='hospital'){for(const x of [-.46,.46])for(const z of [-.46,.46])box(x,.5,z,.06,1,.06,metal)}
      if(e.type==='bunk'){bed(.51,.68);for(const y of [.2,.32,.44,.56,.68,.8])box(.48,y,.28,.04,.026,.26,wood)}
      if(e.type==='hospital')for(const z of [-.4,.4])box(0,.74,z,.96,.055,.08,metal)
      break
    case 'mattress':case 'cushion':ball(0,.47,0,.51,.49,.51);break
    case 'tv':case 'laptop':case 'register':
      box(0,.045,0,.49,.09,.91,metal);box(0,.2,0,.11,.28,.22,metal)
      box(0,.61,-.08,.99,.76,.32,metal);box(0,.62,.084,.91,.67,.014,build.material(e.meta.open?'#5d8b92':'#252e2f',.34))
      if(e.type==='laptop'||e.type==='register')box(0,.16,.18,.96,.13,.65)
      break
    case 'stove':case 'oven':case 'printer':case 'machine':case 'projector':case 'computer': {
      box(0,.48,0,.99,.91,.97)
      box(0,.51,.492,.81,.49,.032,metal)
      if(e.type==='stove')for(const x of [-.26,.26])for(const z of [-.25,.25])cyl(x,.975,z,.135,.035,.143,metal)
      if(e.type==='projector')cyl(.28,.55,.51,.09,.1,.14,glass).rotation.x=Math.PI/2
      for(const x of [-.29,-.09,.1,.29])knob(x,.853,.52)
      break
    }
    case 'sink':case 'basin':case 'bath':case 'shower':case 'toilet': {
      if(e.type==='sink'||e.type==='basin')box(0,.41,0,.7,.81,.7,tone)
      if(e.type==='bath'||e.type==='shower')box(0,.12,0,.99,.23,.98)
      if(e.type==='toilet'){box(0,.74,-.32,.94,.52,.35);cyl(0,.19,.12,.34,.32,.37);ball(0,.49,.16,.48,.19,.53)}
      const level=e.type==='shower'?.23:e.type==='bath'?.48:e.type==='toilet'?.54:.86
      for(const x of [-.46,.46])box(x,level,.02,.08,.14,.9)
      for(const z of [-.43,.43])box(0,level,z,1,.14,.1)
      if(e.type==='shower'){box(.46,.61,.0,.034,.78,.91,glass);box(0,.62,-.47,.94,.76,.025,glass)}
      if(e.type!=='toilet'){cyl(0,.96,-.35,.053,.17,.047,metal);box(0,.995,-.22,.07,.035,.27,metal)}
      break
    }
    case 'fan':case 'ceilingfan': {
      const ceiling=e.type==='ceilingfan'
      cyl(0,ceiling?.53:.08,0,ceiling?.11:.46,.12,ceiling?.11:.46,metal)
      cyl(0,ceiling?.55:.44,0,.055,ceiling?.89:.79,.055,metal)
      const blades=pivot('blades',0,ceiling?.19:.81,0)
      if(!ceiling) blades.rotation.x=Math.PI/2
      if(e.meta.open)blades.rotation.y=.75
      for(let i=0;i<3;i++){const a=i*2*Math.PI/3;box(Math.sin(a)*.23,0,Math.cos(a)*.23,.15,.027,.42,m,blades).rotation.y=a}
      if(!ceiling){const cage=build.mesh(g,ring,metal,0,h*.81,0,w*.43,w*.43,d*.05);cage.rotation.z=.1}
      break
    }
    case 'lamp':case 'pendant':case 'umbrella':
      cyl(0,.45,0,.046,.86,.046,metal)
      if(e.type!=='pendant')cyl(0,.045,0,.42,.075,.42,metal)
      build.mesh(g,cone,e.meta.open?light:m,0,h*.84,0,w*.5,h*.32,d*.5);break
    case 'palm':{
      cyl(0,.39,0,.034,.78,.034,wood)
      for(let i=0;i<13;i++){
        const a=i*2.4,leaf=ball(Math.cos(a)*.205,.82+(i%3)*.04,Math.sin(a)*.205,.289,.027,.066,i%2?tone:m)
        leaf.rotation.order='YXZ';leaf.rotation.y=-a;leaf.rotation.z=(i%3-1)*.36
      }
      break
    }
    case 'fruit-stand':{
      for(const x of [-.46,.46])for(const z of [-.44,.44])box(x,.44,z,.037,.88,.046,wood)
      box(0,.35,0,1,.08,1,wood)
      for(let i=0;i<8;i++)box((i-3.5)/8,.914,0,.125,.055,1,i%2?m:light).rotation.x=.16
      for(let i=0;i<5;i++)for(let j=0;j<3;j++)ball((i-2)*.17,.44,j*.19-.19,.082,.052,.081,build.material(['#d55c37','#eba432','#668342'][j]))
      break
    }
    case 'tree':case 'shrub':case 'plant':case 'planter': {
      if(e.type==='plant'||e.type==='planter')cyl(0,.15,0,.42,.3,.42,wood)
      else cyl(0,.31,0,.055,.62,.055,wood)
      for(const [x,y,z,a] of [[0,.73,0,.45],[-.25,.64,.12,.27],[.25,.68,.09,.28],[0,.84,-.21,.28],[-.13,.54,-.21,.25]])
        ball(x,y,z,a,.17,a,y>.7?m:tone)
      break
    }
    case 'tank':case 'dispenser':case 'tower':case 'compressor':
      if(e.type==='tower'){trim(metal);for(const x of [-.37,.37])box(x,.29,0,.055,.06,.81,metal)}
      if(e.type==='compressor')cyl(0,.36,0,.18,.8,.41).rotation.z=Math.PI/2
      else cyl(0,e.type==='tower'?.83:.49,0,.47,e.type==='tower'?.34:.83,.47)
      for(const y of e.type==='tower'?[.73,.81,.91]:[.22,.5,.78])if(e.type!=='compressor')cyl(0,y,0,.5,.035,.5,tone)
      if(e.type==='dispenser')box(0,.68,.45,.64,.25,.15,light)
      break
    case 'bottle':case 'bottles':case 'pot':case 'pan':case 'glass':case 'cup':case 'bucket':case 'bowl':case 'kettle':case 'blender':case 'can':case 'bin':case 'roll': {
      const vessel=e.type==='glass'?glass:m
      const open=/pan|glass|cup|bucket|bowl|bin/.test(e.type)
      const r=e.type==='pan'?.28:.45, depth=e.type==='pan'?.29:.46
      if(open){
        const profile=new T.LatheGeometry([new T.Vector2(.01,.03),new T.Vector2(.84,.04),new T.Vector2(1,.95),new T.Vector2(.89,.95),new T.Vector2(.75,.16),new T.Vector2(.01,.14)],14)
        build.mesh(g,profile,vessel,0,0,e.type==='pan'?-d*.17:0,w*r,h,d*depth)
      } else {
        cyl(0,.35,0,.45,.68,.45,vessel)
        ball(0,.67,0,.44,.13,.44,vessel)
        cyl(0,.83,0,.19,.32,.19,metal)
        if(e.type==='bottles'){cyl(.44,.38,.13,.18,.62,.32,light);cyl(-.45,.36,-.17,.19,.6,.32,tone)}
      }
      if(e.type==='pot'||e.type==='kettle')cyl(0,.93,0,.14,.085,.14,metal)
      if(e.type==='pan')box(0,.54,.24,.12,.19,.5,metal)
      if(e.type==='cup'||e.type==='kettle')build.mesh(g,ring,m,w*.41,h*.61,0,w*.17,h*.21,d*.15)
      if(e.type==='roll')cyl(0,.98,0,.158,.018,.158,wood)
      break
    }
    case 'frame':case 'mirror':case 'clock':
      if(e.type==='clock'){cyl(0,.5,0,.49,.65,.5,wood).rotation.x=Math.PI/2;cyl(0,.5,.27,.43,.5,.43,light).rotation.x=Math.PI/2;box(0,.63,.56,.033,.27,.04,metal);box(.085,.5,.56,.16,.032,.04,metal)}
      else {box(0,.5,0,1,1,.75,wood);box(0,.5,.42,.88,.88,.15,e.type==='mirror'?glass:m);if(e.type==='frame')box(0,.48,.51,.52,.63,.045,light)}
      break
    case 'curtain':case 'net':
      for(let i=0;i<13;i++){const x=(i/12)-.5;box(x,.47,Math.cos(i*Math.PI)*.14,.09,.93,.47,e.type==='net'?glass:i%2?m:tone)}
      box(0,.985,0,1.11,.023,.1,wood);break
    case 'rack':case 'fence':case 'gate':case 'line':case 'scaffold':case 'lift':case 'rebar': {
      const crossbar=e.type==='rebar'?tone:metal
      const frame=e.type==='gate'?pivot('hinge',-.49,0,0):g
      if(e.type==='gate'&&e.meta.open)frame.rotation.y=-Math.PI*.42
      const shift=e.type==='gate'?.49:0
      for(const x of [-.47,.47])for(const z of e.type==='rebar'||e.type==='scaffold'?[-.39,.39]:[0])box(x+shift,.5,z,.048,1,.085,m,frame)
      for(const y of [.19,.78,.96])box(shift,y,0,.94,.034,.4,crossbar,frame)
      if(e.type==='fence'||e.type==='gate')for(let i=1;i<12;i++)box(i/12-.5+shift,.5,0,.017,.9,.26,m,frame)
      if(e.type==='line')for(const z of [-.37,0,.37])box(0,.89,z,.96,.013,.024,light,frame)
      if(e.type==='lift')for(const x of [-.28,.28])box(x,.025,0,.26,.05,1,crossbar)
      break
    }
    case 'blockwall':
      box(0,.48,0,1,.96,1);box(0,.98,0,1.015,.04,1.1,tone);for(const x of [-.45,.45])box(x,.52,0,.1,1.04,1.28,tone);break
    case 'hut':case 'stall':case 'canopy':case 'arch':
      if(e.type==='hut'){for(const x of [-.47,.47])box(x,.46,0,.07,.92,.98);box(0,.46,-.46,.94,.92,.07)}
      else if(e.type==='stall'){for(const x of [-.42,.42])for(const z of [-.42,.42])box(x,.47,z,.06,.94,.07,wood);box(0,.45,0,.96,.12,.9,wood)}
      else if(e.type==='arch'){for(const x of [-.43,.43])box(x,.38,0,.14,.76,.93);const arch=new T.TorusGeometry(.41,.073,5,14,Math.PI);build.mesh(g,arch,m,0,h*.72,0,w,h*.54,d*.73);break}
      box(0,.91,0,1.02,.18,1.04,tone);break
    case 'generator':case 'battery':case 'jerry':case 'case':case 'speaker':
      box(0,.44,0,.92,.83,.9)
      box(0,.81,0,.86,.078,.84,tone)
      if(e.type==='speaker'){for (const y of [.31,.64])cyl(0,y,.47,.25,.095,.26,metal).rotation.x=Math.PI/2}
      else {box(0,.96,0,.5,.07,.15,metal);for(const x of [-.21,.21])box(x,.89,0,.055,.13,.15,metal)}
      if(e.type==='generator')for(const x of [-.43,.43])box(x,.37,.46,.07,.64,.1,metal)
      break
    case 'grate':case 'solar':case 'parking':case 'pallet':case 'crate':
      box(0,.19,0,1,.37,1,e.type==='solar'?metal:tone)
      for(let i=0;i<7;i++)box((i+.5)/7-.5,.62,0,e.type==='grate'?.085:.134,.75,.99)
      if(e.type==='parking')for(const x of [-.46,.46])box(x,.94,0,.035,.11,1,light)
      if(e.type==='crate')for(const x of [-.44,.44])box(x,.58,0,.1,.85,1,wood)
      break
    case 'ac':case 'socket':case 'keyboard':case 'remote':case 'phone':case 'paper':case 'book':case 'rug':case 'box':case 'tube':
      box(0,.46,0,1,.92,1)
      if(e.type==='rug'){for(const z of [-.42,.42])box(0,.92,z,.92,.09,.034,tone);for(const x of [-.43,.43])box(x,.93,0,.022,.1,.89,tone)}
      if(/ac|keyboard|remote|socket/.test(e.type))for(let i=0;i<6;i++)box((i+.5)/6*.8-.4,.87,e.type==='ac'?.49:.1,.076,.13,.12,tone)
      if(e.type==='book'||e.type==='paper')box(.019,.48,.017,.98,.48,.96,light)
      break
    case 'pipe':case 'tap':case 'pen': case 'tool':case 'hammer':case 'pliers':case 'spanner':
      if(e.type==='pipe')cyl(0,.49,0,.5,1,.48,metal).rotation.z=Math.PI/2
      else{box(0,.45,-.18,.29,.64,.62);box(0,.46,.28,.19,.31,.4,metal);if(/pliers|spanner|hammer|tap/.test(e.type))box(0,.57,.38,.87,.65,.21,metal)}
      break
    case 'basket': shelving(false);break
    case 'cart': shelving(false);for(const x of [-.38,.38])for(const z of [-.34,.34])ball(x,.075,z,.12,.082,.085,metal);break
    case 'dish':ball(0,.51,0,.49,.41,.13);box(0,.18,0,.07,.36,.1,metal);box(0,.58,.27,.045,.045,.52,metal);break
    case 'bags':case 'shoes':
      for(const x of [-.23,.23])ball(x,.4,0,.23,.39,.46,m);if(e.type==='bags')ball(0,.7,.07,.4,.26,.4,tone);break
    case 'calendar':box(0,.48,0,1,.9,.13).rotation.x=-.37;box(0,.53,.12,.85,.71,.08,light);break
    case 'plate':cyl(0,.6,0,.49,.29,.49);break
    case 'cable':case 'keys':
      build.mesh(g,ring,metal,0,h*.41,0,w*.31,d*.28,h*.63).rotation.x=Math.PI/2
      box(.29,.48,0,.38,.89,.19);break
    case 'stapler':box(0,.17,0,.99,.34,.99);box(0,.64,0,.92,.28,.96).rotation.x=.14;break
    default:box(0,.5,0,1,1,1)
  }
}

export function floorOpenings(p:Project,e:Entity):Point[][] {
  const floor=ancestor(p,e,'floor')
  if(!floor||!e.polygon||!floor.parent)return []
  return p.entities.filter(v=>v.kind==='stair').flatMap(s=>{
    const levels=stops(p,s)
    const i=levels.findIndex(l=>l.floor===floor)
    if(i<0)return []
    if(e.kind==='ceiling'||e.kind==='slab'){
      if(i===levels.length-1)return []
    }else if(i===0)return []
    const hole=shaftCut(p,s,e)
    return hole.every(v=>inPolygon(v,e.polygon!))?[hole]:[]
  })
}
function elevator(build:Build,g:T.Group,e:Entity,p:Project,m:T.Material){
  const [w,h,d]=e.size,levels=stops(p,e),metal=build.material('#536169',.4,.57)
  const shell=build.material('#abc5c6',.37,.16,.4),light=build.material('#f8cf69')
  const top=h+2.4
  for(const side of [-1,1]){
    build.mesh(g,unitBox,shell,side*(w/2-.037),top/2,0,.072,top,d)
    for(const z of [-1,1])build.mesh(g,unitBox,metal,side*(w/2-.05),top/2,z*(d/2-.05),.1,top,.1)
  }
  build.mesh(g,unitBox,m,0,top/2,-d/2+.04,w,top,.08)
  const cab=new T.Group();cab.name=g.name+'_cab';g.add(cab)
  cab.userData={type:'lift-car',stops:levels.map(l=>({floorId:l.floor.id,offset:l.y}))}
  build.mesh(cab,unitBox,metal,0,-.035,0,w-.17,.12,d-.12)
  build.mesh(cab,unitBox,metal,0,2.28,0,w-.17,.1,d-.12)
  build.mesh(cab,unitBox,light,0,2.22,0,w*.63,.02,d*.43)
  build.mesh(cab,unitBox,m,0,1.1,-d/2+.12,w-.19,2.2,.05)
  for(const side of [-1,1]){
    build.mesh(cab,unitBox,metal,side*(w/2-.16),1,0,.04,.047,d*.73)
  }
  const clips:T.AnimationClip[]=[]
  for(const [i,level] of levels.entries()){
    const y=level.y
    const landing=new T.Group();landing.name=g.name+'_stop_'+i;landing.position.y=y
    landing.userData={floorId:level.floor.id,interaction:'call-lift'};g.add(landing)
    build.mesh(landing,unitBox,metal,0,2.24,d/2,w,.16,.12)
    build.mesh(landing,unitBox,light,0,2.25,d/2+.07,.29,.073,.024)
    build.mesh(landing,unitBox,metal,w/2-.14,1.12,d/2+.06,.12,.27,.07)
    build.mesh(landing,unitBox,light,w/2-.14,1.12,d/2+.1,.062,.06,.022)
    for(const side of [-1,1]){
      const panel=build.mesh(landing,unitBox,m,side*w*.244,1.08,d/2-.018,w*.481,2.16,.038)
      panel.name=landing.name+(side===1?'_R':'_L')
      panel.userData={liftDoor:i,closedX:panel.position.x}
      clips.push(new T.AnimationClip(panel.name+'_open',.58,[new T.VectorKeyframeTrack(panel.name+'.scale',[0,.58],[w*.481,2.16,.038,w*.056,2.16,.038]),new T.VectorKeyframeTrack(panel.name+'.position',[0,.58],[panel.position.x,1.08,d/2-.018,side*w*.455,1.08,d/2-.018])]))
    }
    if(i){
      const last=levels[i-1].y,t=Math.max(1,(y-last)/1.55)
      clips.push(new T.AnimationClip(g.name+'_travel_'+i,t,[new T.VectorKeyframeTrack(cab.name+'.position',[0,t],[0,last,0,0,y,0])]))
    }
  }
  animations.set(g,clips)
}

export async function model(p:Project, options:RenderOptions={}) {
  const build=new Build(), root=new T.Group()
  root.name='KoK_Building'; root.userData={format:'kok-building-blueprint',units:'meters',coordinateSystem:'threejs-y-up'}
  const groups=new Map<string,T.Group>(), jobs:Promise<unknown>[]=[]
  const target=get(p,options.target)
  const eligible=(e:Entity):boolean=>{
    const floor=ancestor(p,e,'floor'),room=ancestor(p,e,'room'),building=ancestor(p,e,'building')
    if(!options.editor){
      if(e.meta.reference)return false
      if(options.scope==='building')return building?.id===target?.id
      if(options.scope==='floor')return floor?.id===target?.id
      if(options.scope==='room')return room?.id===target?.id
      if(options.scope==='exterior')return (!target||building?.id===target.id)&&
        (['property','building','floor','roof'].includes(e.kind)||e.kind==='wall'&&e.type==='exterior'||['door','window'].includes(e.kind)&&get(p,e.parent)?.type==='exterior'||!room&&e.kind==='asset'&&e.meta.category==='Exterior')
      if(options.scope==='furniture')return e.kind==='asset'&&e.meta.category!=='Exterior'&&(!target||room?.id===target.id||floor?.id===target.id||building?.id===target.id)
      if(options.scope==='object'||options.scope==='prefab') {
        let entry:Entity|undefined=e
        while(entry){if(entry.id===options.target)return true;entry=get(p,entry.parent)}
        return false
      }
      return true
    }
    if(isHidden(p,e)||options.hide?.has(e.kind)||options.hide?.has(e.type))return false
    if(options.floor&&floor&&floor.id!==options.floor)return false
    if(options.room&&room&&room.id!==options.room)return false
    if(options.room&&e.kind==='wall') {
      const selected=get(p,options.room)
      if(selected?.polygon){
        const wall=world(p,e), mid=point(wall,[e.size[0]/2,0,0]), matrix=world(p,selected).invert(), local=point(matrix,mid)
        if(!inPolygon([local[0],local[2]],selected.polygon))return false
      }
    }
    return true
  }
  const allowed=new Set(p.entities.filter(eligible).map(e=>e.id))
  const node=(e:Entity):T.Group=>{
    const existing=groups.get(e.id)
    if(existing)return existing
    const g=new T.Group();groups.set(e.id,g)
    g.name=e.name.replace(/[^\p{L}\p{N}]+/gu,'_')+'_'+e.id.replaceAll('-','')
    g.userData={id:e.id,kind:e.kind,type:e.type,parentId:e.parent,metadata:e.meta}
    const parent=get(p,e.parent)
    if(parent&&allowed.has(parent.id)){
      node(parent).add(g);g.position.set(...e.position);g.rotation.set(...e.rotation.map(rad) as [number,number,number]);g.scale.set(...e.scale)
    }else{
      root.add(g);world(p,e).decompose(g.position,g.quaternion,g.scale)
    }
    if(options.explode&&e.kind==='floor')g.position.y+=Math.max(0,e.position[1])*.7
    if(!options.editor&&options.scope!=='property'&&target&&e.id===target.id){g.position.set(0,0,0);g.rotation.set(0,0,0)}
    return g
  }
  const cutWall=(e:Entity)=>{
    if(!options.cutaway)return false
    if(e.kind!=='wall')return false
    const a=rad(e.rotation[1]), z=e.position[2]
    return e.type==='exterior'&&(Math.cos(a)<-.5||Math.sin(a)<-.5)&&z>.1
  }
  const background=options.profile==='background'
  for(const e of p.entities){
    if(!allowed.has(e.id))continue
    const g=node(e), m=build.material(e.color,e.roughness,e.metallic)
    const parent=get(p,e.parent)
    if(options.editor&&(['door','window'].includes(e.kind)&&parent&&cutWall(parent)))continue
    if(background&&(e.kind==='room'||e.kind==='asset'&&e.meta.category!=='Exterior'||e.kind==='utility'||e.kind==='marker'))continue
    if(e.kind==='wall'){
      const openings=children(p,e.id).filter(v=>v.kind==='door'||v.kind==='window')
      const cut=options.editor&&cutWall(e)
      for(const panel of wallPanels(e,cut?[]:openings))build.mesh(g,unitBox,m,panel.x,cut?.15:panel.y,0,panel.w,cut?.3:panel.h,e.size[2])
      if(e.meta.construction==='partially-completed')for(let i=.17;i<e.size[0];i+=.34)build.mesh(g,unitBox,build.material('#988d78'),i,e.size[1]-.09,e.size[2]*.502,.018,.16,.008)
    } else if(e.kind==='property'||e.kind==='room'||e.kind==='floor'||e.kind==='slab'||e.kind==='ceiling'||e.kind==='zone') {
      if(!e.polygon || (options.editor&&options.cutaway&&e.kind==='ceiling'))continue
      const parentFloor=ancestor(p,e,'floor')
      const holes=floorOpenings(p,e)
      const thickness=e.kind==='floor'?Number(e.meta.slab??.2):e.kind==='property'?.12:e.kind==='room'?.033:e.size[1]
      polygonMesh(build,g,e.polygon,e.kind==='property'?-.175:e.kind==='room'?.026:0,thickness,m,holes)
      if(e.kind==='room'&&parentFloor&&options.editor&&e.meta.floorMaterial==='ceramic tile'&&!holes.length){
        const b=bounds(e.polygon), tile=build.material('#bda994')
        const tileBox=(x:number,z:number,w:number,d:number)=>{if(inPolygon([x-w/2,z-d/2],e.polygon!)&&inPolygon([x+w/2,z+d/2],e.polygon!))build.mesh(g,unitBox,tile,x,.027,z,w,.001,d)}
        for(let x=b.minX+.4;x<b.maxX;x+=.4)tileBox(x,(b.minZ+b.maxZ)/2,.008,b.depth-.055)
        for(let z=b.minZ+.4;z<b.maxZ;z+=.4)tileBox((b.minX+b.maxX)/2,z,b.width-.055,.008)
      }
    } else if(e.kind==='window'||e.kind==='door')opening(build,g,e)
    else if(e.kind==='roof'&&!(options.editor&&(options.cutaway||options.floor)))roof(build,g,e,m)
    else if(e.kind==='stair'&&e.type==='elevator')elevator(build,g,e,p,m)
    else if(e.kind==='stair'){stair(build,g,e,m);const anchor=new T.Group();anchor.name=g.name+'_navigation_top';anchor.position.set(0,e.size[1],e.size[2]/2);g.add(anchor)}
    else if(e.kind==='marker'){if(options.editor)build.mesh(g,cone,m,0,e.size[1]/2,0,e.size[0],e.size[1],e.size[2])}
    else if(e.kind==='asset'||e.kind==='utility'){
      if(e.type==='glb'){
        const uri=p.assets[String(e.meta.assetId)]
        if(uri)jobs.push(load(uri).then(loaded=>{
          const clone=cloneSkeleton(loaded)
          const clips=assetAnimations(loaded)
          if(clips.length)animations.set(clone,clips)
          const box=new T.Box3().setFromObject(clone),size=box.getSize(new T.Vector3())
          const center=box.getCenter(new T.Vector3());center.y=box.min.y
          const holder=new T.Group();holder.scale.set(e.size[0]/Math.max(size.x,.001),e.size[1]/Math.max(size.y,.001),e.size[2]/Math.max(size.z,.001))
          holder.position.set(-Number(e.meta.pivotX??0),-Number(e.meta.pivotY??0),-Number(e.meta.pivotZ??0))
          clone.position.sub(center);holder.add(clone);g.add(holder)
        }))
      } else furniture(build,g,e,m)
    }
    if(e.meta.interaction&&e.kind!=='marker'){
      const anchor=new T.Group();anchor.name=g.name+'_interaction'
      anchor.position.set(Number(e.meta.anchorX??0),Number(e.meta.anchorY??Math.min(1,e.size[1])),Number(e.meta.anchorZ??e.size[2]*.5))
      anchor.userData={type:e.meta.interaction,targetId:e.id};g.add(anchor)
    }
  }
  const results=await Promise.allSettled(jobs)
  if(!options.editor){const failure=results.find(r=>r.status==='rejected');if(failure?.status==='rejected')throw failure.reason}
  return root
}
export function dispose(root:T.Object3D) {
  const materials=new Set<T.Material>(), geometries=new Set<T.BufferGeometry>()
  root.traverse(o=>{
    let parent:T.Object3D|null=o
    while(parent){if(parent.userData.kind==='asset'&&parent.userData.type==='glb')return;parent=parent.parent}
    if(o instanceof T.Mesh){if(!shared.has(o.geometry))geometries.add(o.geometry);for(const material of [o.material].flat())materials.add(material)}
  })
  for(const m of materials)m.dispose()
  for(const g of geometries)g.dispose()
}
export function stats(root:T.Object3D) {
  let triangles=0,draws=0
  const materials=new Set<T.Material>(), textures=new Set<T.Texture>()
  root.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    triangles+=(o.geometry.index?.count??o.geometry.attributes.position?.count??0)/3
    draws++
    for(const m of [o.material].flat()){materials.add(m);Object.values(m).forEach(v=>{if(v instanceof T.Texture)textures.add(v)})}
  })
  return {triangles:Math.round(triangles),draws,materials:materials.size,textures:textures.size}
}
