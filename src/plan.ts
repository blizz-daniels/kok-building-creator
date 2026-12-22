import { ancestor, bounds, get, isHidden, point, rad, world, worldPoly, type Entity, type Point, type Project } from './model'

export const esc=(s:unknown)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
const points=(p:Point[])=>p.map(v=>v.join(',')).join(' ')
const title=(e:Entity)=>'<title>'+esc(e.name)+'</title>'
const nice=(n:number)=>Number(n.toFixed(2))
export interface PlanOptions { floor?:string; room?:string; selected?:string; grid:number; zoom?:number; furniture?:boolean; dimensions?:boolean; draft?:Point[]; cursor?:Point; measurement?:Point[]; showIds?:boolean; vertices?:boolean }
export function planSvg(p:Project,options:PlanOptions) {
  const floor=get(p,options.floor),prop=p.entities.find(e=>e.kind==='property'), target=get(p,options.room)??floor??prop
  const boundary=target?.polygon?worldPoly(p,target):[[0,0],[14,0],[14,10],[0,10]] as Point[]
  const b=bounds(boundary), pad=options.room?1.35:2.15,z=options.zoom??1
  const w=(b.width+pad*2)/z,h=(b.depth+pad*2)/z
  const page=[b.minX+b.width/2-w/2,b.minZ+b.depth/2-h/2,w,h]
  const visible=(e:Entity)=>{
    if(isHidden(p,e))return false
    const ownFloor=ancestor(p,e,'floor')
    if(floor&&ownFloor&&ownFloor.id!==floor.id)return false
    const ownRoom=ancestor(p,e,'room')
    return !options.room||!ownRoom||ownRoom.id===options.room
  }
  const cls=(e:Entity,c:string)=>`class="${c}${options.selected===e.id?' selected':''}" ${options.showIds===false?'':`data-id="${esc(e.id)}"`}`
  const transform=(e:Entity)=>{
    const matrix=world(p,e),v=point(matrix,[0,0,0]),x=point(matrix,[1,0,0]),zz=point(matrix,[0,0,1])
    return `matrix(${x[0]-v[0]} ${x[2]-v[2]} ${zz[0]-v[0]} ${zz[2]-v[2]} ${v[0]} ${v[2]})`
  }
  const markup:string[]=[]
  if(prop?.polygon)markup.push(`<polygon ${cls(prop,'parcel')} points="${points(worldPoly(p,prop))}">${title(prop)}</polygon>`)
  if(floor?.polygon)markup.push(`<polygon ${cls(floor,'floor-surface')} points="${points(worldPoly(p,floor))}">${title(floor)}</polygon>`)
  for(const e of p.entities.filter(visible)){
    if(e.kind==='room'&&e.polygon){
      const poly=worldPoly(p,e),r=bounds(poly),x=(r.minX+r.maxX)/2,z=(r.minZ+r.maxZ)/2
      markup.push(`<polygon ${cls(e,'room-fill')} style="fill:${e.color}55" points="${points(poly)}">${title(e)}</polygon>`)
      markup.push(`<text class="room-label" x="${x}" y="${z-.05}">${esc(e.name)}</text>`)
      if(options.dimensions!==false)markup.push(`<text class="room-dimension" x="${x}" y="${z+.24}">${nice(r.width)} × ${nice(r.depth)} m</text>`)
    }
    if(e.kind==='zone'&&e.polygon)markup.push(`<polygon ${cls(e,'zone-fill')} points="${points(worldPoly(p,e))}"><title>${esc(e.name)}</title></polygon>`)
  }
  for(const e of p.entities.filter(visible)){
    const [w,,d]=e.size
    const t=transform(e)
    if(e.kind==='wall')markup.push(`<rect ${cls(e,'wall-line')} transform="${t}" x="0" y="${-d/2}" width="${w}" height="${d}" rx=".027">${title(e)}</rect>`)
    if(e.kind==='asset'&&options.furniture!==false){
      const marker= /bottle|glass|plant|tree|shrub|pot|cup|lamp|fan|tank/.test(e.type)?`<ellipse rx="${w/2}" ry="${d/2}"/>`:`<rect x="${-w/2}" y="${-d/2}" width="${w}" height="${d}" rx=".035"/>`
      const interior=/bed|sofa|couch/.test(e.type)?`<path d="M ${-w*.46} ${-d*.24} H ${w*.46} M 0 ${-d*.46} V ${-d*.25}"/>`:''
      markup.push(`<g ${cls(e,'asset-symbol')} transform="${t}">${title(e)}${marker}${interior}</g>`)
    }
    if(e.kind==='stair'){
      if(e.type==='elevator'){
        markup.push(`<g ${cls(e,'stair-symbol')} transform="${t}">${title(e)}<rect x="${-w/2}" y="${-d/2}" width="${w}" height="${d}" fill="#abc9be"/><path d="M ${-w*.4} 0 L 0 ${-d*.36} L ${w*.4} 0 M ${-w*.4} .1 L 0 ${d*.36} L ${w*.4} .1" stroke="#19544c" fill="none" stroke-width=".09"/></g>`)
        continue
      }
      const steps=Number(e.meta.steps??16)
      const ticks=Array.from({length:steps},(_,i)=>`M ${-w/2} ${-d/2+d*i/steps} h ${w}`).join(' ')
      markup.push(`<g ${cls(e,'stair-symbol')} transform="${t}">${title(e)}<rect x="${-w/2}" y="${-d/2}" width="${w}" height="${d}"/><path d="${ticks} M 0 ${-d*.36} V ${d*.38} l -.11 -.15 m .11 .15 l .11 -.15"/></g>`)
    }
  }
  for(const e of p.entities.filter(visible)){
    const [w]=e.size,t=transform(e)
    if(e.kind==='window'||e.kind==='door'){
      const parent=get(p,e.parent)
      const d=parent?.size[2]??.2
      const left=e.meta.hinge==='right'?-1:1
      const marker=e.kind==='door'?`<path d="M ${-left*w/2} 0 v ${-w} a ${w} ${w} 0 0 ${left>0?1:0} ${left*w} ${w}"/>`:`<path d="M ${-w/2} -.045 h ${w} m ${-w} .09 h ${w}"/>`
      markup.push(`<g ${cls(e,e.kind+'-symbol')} transform="${t}">${title(e)}<rect x="${-w/2}" y="${-d/2-.012}" width="${w}" height="${d+.024}"/>${marker}</g>`)
    }
    if(e.kind==='marker'||e.kind==='utility')markup.push(`<g ${cls(e,'utility-symbol')} transform="${t}">${title(e)}<circle r=".13"/><path d="M -.07 0 H .07 M 0 -.07 V .07"/></g>`)
  }
  if(options.dimensions!==false&&target?.polygon){
    const {minX,minZ,maxX,maxZ}=b,top=minZ-.65,right=maxX+.65
    markup.push(`<g class="dimension"><path d="M ${minX} ${minZ-.18} V ${top-.12} M ${maxX} ${minZ-.18} V ${top-.12} M ${minX} ${top} H ${maxX} M ${maxX+.18} ${minZ} H ${right+.15} M ${maxX+.18} ${maxZ} H ${right+.15} M ${right} ${minZ} V ${maxZ}"/><text x="${(minX+maxX)/2}" y="${top-.1}">${nice(b.width)} m</text><text transform="translate(${right+.23} ${(minZ+maxZ)/2}) rotate(90)">${nice(b.depth)} m</text></g>`)
  }
  const selected=get(p,options.selected)
  if(selected?.polygon&&['room','floor','building','property','zone'].includes(selected.kind)&&options.showIds!==false&&options.vertices!==false)
    worldPoly(p,selected).forEach(([x,y],i)=>markup.push(`<circle class="vertex" data-vertex="${i}" cx="${x}" cy="${y}" r=".095"/>`))
  const draft=options.draft??[]
  if(draft.length)markup.push(`<polyline class="draft-line" points="${points(options.cursor?[...draft,options.cursor]:draft)}"/>${draft.map(([x,y])=>`<circle class="vertex" cx="${x}" cy="${y}" r=".1"/>`).join('')}`)
  if(options.measurement?.length===2){
    const [[x,y],[a,b]]=options.measurement
    markup.push(`<g class="measure-line"><path d="M ${x} ${y} L ${a} ${b}"/><circle cx="${x}" cy="${y}" r=".075"/><circle cx="${a}" cy="${b}" r=".075"/><text x="${(x+a)/2}" y="${(y+b)/2-.14}">${nice(Math.hypot(x-a,y-b))} m</text></g>`)
  }
  const step=Math.max(.1,options.grid)
  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Floor plan" viewBox="${page.join(' ')}"><defs><pattern id="fine-grid" width="${step}" height="${step}" patternUnits="userSpaceOnUse"><path d="M ${step} 0 H 0 V ${step}" fill="none" stroke="#e2e4db" stroke-width=".012"/></pattern><pattern id="major-grid" width="1" height="1" patternUnits="userSpaceOnUse"><rect width="1" height="1" fill="url(#fine-grid)"/><path d="M 1 0 H 0 V 1" fill="none" stroke="#cbd1c8" stroke-width=".019"/></pattern></defs><style>${planStyles}</style><rect x="${page[0]}" y="${page[1]}" width="${w}" height="${h}" fill="#f3f4ec"/><rect x="${page[0]}" y="${page[1]}" width="${w}" height="${h}" fill="url(#major-grid)"/>${markup.join('')}</svg>`
}
const planStyles=`
.parcel{fill:#b0b68b22;stroke:#aaa97e;stroke-width:.025;stroke-dasharray:.12 .09}
.floor-surface{fill:#ddd9cc;stroke:#949684;stroke-width:.039}
.room-fill{stroke:#c2ab8e;stroke-width:.013}
.zone-fill{fill:#7f8d5525;stroke:#708353;stroke-width:.035;stroke-dasharray:.11 .07}
.room-label,.room-dimension,.dimension text,.measure-line text{font:600 .235px system-ui,sans-serif;fill:#47544c;text-anchor:middle;pointer-events:none}
.room-dimension{font-size:.169px;font-weight:500;fill:#737d6f}
.wall-line{fill:#596462;stroke:#414e4b;stroke-width:.021}
.asset-symbol{fill:#a8926f35;stroke:#926e4e;stroke-width:.032}
.stair-symbol{fill:#eeece3;stroke:#8e806b;stroke-width:.025}
.door-symbol,.window-symbol{fill:#f2efe1;stroke:#717975;stroke-width:.027}
.door-symbol path,.window-symbol path{fill:none}.window-symbol{fill:#bef0ee;stroke:#577b76}
.utility-symbol{fill:#d9c7a4;stroke:#846752;stroke-width:.024}
.selected,.selected rect,.selected ellipse{stroke:#ce6e49;stroke-width:.057}
.vertex{fill:#fff8ef;stroke:#c46543;stroke-width:.042;cursor:move}
.dimension{fill:none;stroke:#8b9486;stroke-width:.018;pointer-events:none}.dimension text{stroke:none;font-size:.2px}
.draft-line,.measure-line{fill:none;stroke:#bf5f3c;stroke-width:.043;stroke-dasharray:.11 .065;pointer-events:none}
.measure-line text{stroke:none;fill:#a85133}
`
export function svgPoint(svg:SVGSVGElement,x:number,y:number):Point {
  const matrix=svg.getScreenCTM()
  if(!matrix)return [0,0]
  const p=new DOMPoint(x,y).matrixTransform(matrix.inverse())
  return [p.x,p.y]
}
