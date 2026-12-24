import { capitalBuilding } from './capital'
import { capitalTypes } from './capital-types'
import {above, accessProblems, connector, fitLink, refitBuilding, stops} from './access'
import {kalosCampus, kalosStyles} from './kalos'
import {accessibleBuilding, appendBuilding, sceneManifest, styles} from './scene'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Box3, Vector3 } from 'three'
import { assets, assetByName, assetEntity, buildOn, demo, fromTemplate, furnish, initialProject, roomPresets, templates } from './catalog'
import { type Scope } from './geometry'
import { createGameBuilding, gameBuildings, gamePackFile } from './game-assets'
import { blueprint, download, exportGLB, list, parseProject, remove, route, save, slug, validate } from './io'
import { addOpening, addRoomWalls, ancestor, ancestry, applyFootprint, area, bounds, checklist, children, duplicate, edges, entity, floorEntity, get, id, inPolygon, isLocked, localPoint, makeRoom, makeWall, point, rad, rect, reparent, roomTypes, tree, validPolygon, world, worldBuilding, worldPos, type Entity, type Point, type Project, type Vec } from './model'
import { icon } from './icons'
import { esc, planSvg, svgPoint } from './plan'
import { Viewport } from './viewport'
import './style.css'

const modes=[['Architecture','drafting-compass'],['Structure','brick-wall'],['Interior','armchair'],['Exterior','trees'],['Scene','boxes'],['Utilities','zap'],['Gameplay','gamepad-2']]
const toolsByMode:Record<string,string[][]>={
  Architecture:[['core','Connected floors','layers'],['footprint','Footprint','square-dashed'],['room','Draw room','grid-2x2'],['wall','Draw wall','brick-wall'],['measure','Measure','ruler'],['polygon','Polygon room','pen-line'],['parcel','Land parcel','trees']],
  Scene:[['new-scene','New scene','plus'],['export-project','Save scene','save'],['scene-add','Add building','building-2'],['pick-glb','Import GLB','upload'],['scene-export','Scene GLB','download'],['scene-json','Scene JSON','file-json'],['focus','Focus','focus'],['duplicate-object','Duplicate','copy']],
  Structure:[['core','Building presets','building-2'],['connect-stairs','Link stairs','move-up-right'],['connect-lift','Add elevator','layers'],['floors','Manage floors','layers'],['walk-in','Walk inside','footprints'],['wall','Draw wall','brick-wall'],['door','Add door','door-open'],['window','Add window','panels-top-left'],['stair','Add stairs','move-up-right'],['roof','Add roof','house'],['ceiling','Add ceiling','panel-top']],
  Interior:[['room','Draw room','grid-2x2'],['measure','Measure','ruler'],['furnish','Furnish room','sparkles'],['prefabs','Prefabs','boxes']],
  Exterior:[['parcel','Land parcel','trees'],['zone','Outdoor zone','square-dashed'],['building','New building','building-2'],['measure','Measure','ruler']],
  Utilities:[['measure','Measure','ruler'],['settings','Preview lighting','lightbulb']],
  Gameplay:[['marker','Interaction marker','map-pin'],['zone','Streaming zone','square-dashed'],['route','Preview route','route'],['validate','Validate','shield-check']]
}
const markerTypes='Building entrance|Building exit|Room entrance|NPC spawn|Player spawn|Sitting position|Sleeping position|Shop interaction|Cash register|Cooking interaction|Storage interaction|Television interaction|Computer interaction|Light switch|Generator interaction|Stair connection|Elevator connection|Mission trigger|Restricted area|Camera position|Loot placement|Waypoint'.split('|')
const structures:Record<string,string[]>={
  door:['Wooden door','Metal security door','Double door','Sliding door','Glass door','Commercial storefront','Garage door','Roller shutter','Folding door','Compound gate'],
  window:['Sliding window','Casement window','Louvered window','Fixed glass window','Bay window','Display window','Ventilation window','Security-barred window'],
  stair:['straight','elevator','l-shaped','u-shaped','spiral','exterior','industrial','ladder','ramp'],
  roof:['flat','gable','hip','shed','pyramid','terrace','partial','combination']
}
const materialPresets:Record<string,string>={'Painted concrete':'#e2d7bf','Exposed concrete':'#a9a99f','Cement blocks':'#a69a85','Red bricks':'#a96349','Plaster':'#dcc9a9','Ceramic tile':'#dadbc8','Marble':'#e0dbcc','Wood':'#a77654','Plywood':'#bd9f7a','Corrugated metal':'#637678','Steel':'#858d8a','Aluminium':'#adb5b1','Glass':'#96b5b9','Plastic':'#8b9b79','Leather':'#805a48','Fabric':'#a58d7c','Rubber':'#4f5550','Roofing sheets':'#6d675c','Bare earth':'#a99b77','Asphalt':'#656a63'}
const modeCategories:Record<string,string[]>={Scene:['Exterior','Workshop','Retail'],Architecture:['Structure'],Structure:['Structure','Workshop'],Interior:['Living room','Bedroom','Kitchen & dining','Bathroom','Office & school','Retail','Workshop','Small objects'],Exterior:['Exterior','Workshop'],Utilities:['Utilities','Bathroom'],Gameplay:[]}
const kindIcon:Record<string,string>={property:'trees',building:'building-2',floor:'layers',unit:'house',room:'grid-2x2',wall:'brick-wall',door:'door-open',window:'panels-top-left',roof:'house',slab:'square',ceiling:'panel-top',stair:'move-up-right',asset:'box',utility:'zap',marker:'map-pin',zone:'square-dashed'}
const toolActions=new Set(['footprint','room','wall','measure','polygon','parcel','zone','ceiling','door','window','stair','roof','marker','building'])
const iconButton=(name:string,label:string,action:string,extra='')=>`<button type="button" class="icon-button ${extra}" title="${esc(label)}" aria-label="${esc(label)}" data-action="${action}">${icon(name)}</button>`
const button=(text:string,action:string,name='',style='')=>`<button type="button" class="button ${style}" data-action="${action}">${name?icon(name):''}<span>${esc(text)}</span></button>`
const $=<T extends HTMLElement=HTMLElement>(sel:string)=>document.querySelector<T>(sel)!
const byId=(key:string)=>document.getElementById(key)!
let project=demo(),floorId=project.entities.find(e=>e.kind==='floor')!.id
let selected=project.entities.find(e=>e.name==='Living room')!.id
let mode='Architecture', layout='3d', sidebar='tools', category='', search='', hierarchySearch='', placement='auto'
let isolateFloor=false, isolateRoom=false, cutaway=false, exploded=false, shadows=true,night=false, density=1.4, grid=.25, display='m', planZoom=1
let camera='perspective', furnitureSymbols=true, dimensionLines=true
let activeTool='select', structureType='', pendingAsset='', draft:Point[]=[], cursor:Point|undefined, measurement:Point[]=[]
let vertexDrag:number|null=null, dragDraft:Point[]|null=null
let undo:Project[]=[], redo:Project[]=[], savedLabel='All changes saved', saveTimer=0, toastTimer=0
let stat={triangles:0,materials:0,draws:0,textures:0}
const hidden=new Set<string>(), collapsed=new Set<string>()
const ground=()=>get(project,floorId)
const current=()=>get(project,selected)
const currentRoom=()=>{const e=current();return e?ancestor(project,e,'room'):undefined}
const currentBuilding=()=>{const e=current()??ground();return e?ancestor(project,e,'building')??project.entities.find(v=>v.kind==='building'):undefined}
const formatNumber=(n:number,precision=2)=>new Intl.NumberFormat('en',{maximumFractionDigits:precision}).format(n)
const snapshot=()=>structuredClone(project)
const snap=(n:number)=>Number((Math.round(n/grid)*grid).toFixed(5))
const property=()=>project.entities.find(e=>e.kind==='property')!
const scaleUnit=()=>display==='cm'?100:display==='mm'?1000:1
const length=(n:number)=>formatNumber(n*scaleUnit())+' '+display
const selectOptions=(choices:string[],value:string)=>choices.map(i=>`<option value="${esc(i)}" ${i===value?'selected':''}>${esc(i)}</option>`).join('')
const navTip=(s:string)=>`<div class="field-note">${esc(s)}</div>`
const app=$('#app')
app.innerHTML=`
<header class="topbar">
  <a class="brand" href="./" aria-label="KoK Building Creator home"><span class="brand-mark">${icon('boxes',23)}</span><span><strong>KoK Building Creator</strong><small>KINGS OF KALA</small></span></a>
  <div class="top-divider"></div><div class="project-name" id="project-name"></div>
  <div class="top-actions">
    ${iconButton('plus','New project','new','header-icon')}${iconButton('folder-open','Open saved projects','projects','header-icon')}${iconButton('save','Save project','save','header-icon')}
    <span class="top-divider short"></span>${iconButton('undo-2','Undo (Ctrl+Z)','undo','header-icon')}${iconButton('redo-2','Redo (Ctrl+Shift+Z)','redo','header-icon')}
  </div>
  <div class="top-end"><span id="save-state"></span>${button('Import','import','upload','header-button')}${button('Export','export','download','primary')}${iconButton('settings','Settings','settings','header-icon settings-button')}</div>
</header>
<div class="modebar"><nav aria-label="Editing mode" id="modes"></nav><div class="mode-right">${button('Validate','validate','shield-check','quiet')}</div></div>
<main class="studio">
  <aside class="left-pane"><div class="pane-head"><div><span class="eyebrow">PROJECT TOOLS</span><h2>Build Library</h2></div><span class="pane-icon">${icon('boxes',19)}</span></div><div id="left-tabs"></div><div id="left-body"></div></aside>
  <section class="workbench">
    <div class="workspace-head"><div class="workspace-heading"><div class="crumb" id="breadcrumb"></div><h1 id="workspace-title"></h1></div><div id="floor-selector"></div></div>
    <div class="view-bar"><div id="view-tabs"></div><div id="view-actions"></div></div>
    <div class="view-frame" id="view-frame">
      <div id="plan" class="plan"></div><div id="viewport" class="viewport"></div>
      <div id="view-overlays"></div>
    </div>
    <div class="view-footer" id="view-footer"></div>
  </section>
  <aside class="right-pane"><div class="pane-head"><div><span class="eyebrow">SELECTION</span><h2>Inspector</h2></div><span class="pane-icon">${icon('sliders-horizontal',19)||icon('settings',19)}</span></div><div id="inspector"></div><div class="outliner" id="outliner"></div></aside>
</main>
<footer class="statusbar" id="status"></footer>
<dialog id="modal"></dialog>
<div id="toast" class="toast" role="status"></div>
<input id="file" type="file" hidden>
`
let viewport:Viewport|undefined
try {
  viewport=new Viewport(byId('viewport'))
  viewport.placingOnSite=()=>mode==='Scene'&&activeTool==='asset'
  viewport.moveTarget=key=>{
    if(mode!=='Scene'||activeTool!=='select'||exploded||isolateFloor)return
    const item=get(project,key)
    if(!item||isLocked(project,item))return
    const asset=ancestor(project,item,'asset')
    return (asset??ancestor(project,item,'building'))?.id
  }
  viewport.commitMove=(key,pos)=>{
    const item=get(project,key)
    if(!allow(item))return
    apply(()=>{selected=item.id;item.position=pos.map(v=>Number(v.toFixed(4))) as Vec})
  }
  viewport.onStats=value=>{stat=value;renderStatus()}
  viewport.onPick=(key,where)=>handlePick(key,where)
  viewport.onError=message=>toast(message,true)
} catch {
  layout='plan'
  byId('viewport').innerHTML='<div class="webgl-fallback">3D preview requires WebGL. You can continue working in the floor plan.</div>'
}
const modal=$<HTMLDialogElement>('#modal')
const file=$<HTMLInputElement>('#file')
let fileAction=''
function toast(message:string,error=false) {
  const node=byId('toast');node.innerHTML=`${icon(error?'circle-alert':'circle-check',18)}<span>${esc(message)}</span>`;node.className='toast visible'+(error?' error':'')
  window.clearTimeout(toastTimer);toastTimer=window.setTimeout(()=>node.classList.remove('visible'),4200)
}
function scheduleSave(){
  savedLabel='Saving locally…';renderSave()
  window.clearTimeout(saveTimer)
  saveTimer=window.setTimeout(async()=>{
    try{await save(project);savedLabel='All changes saved'}catch{savedLabel='Local save unavailable'}
    renderSave()
  },450)
}
function apply(change:()=>void,message?:string){
  const before=snapshot()
  try{change()}catch(error){project=before;toast((error as Error).message,true);return false}
  undo.push(before);if(undo.length>60)undo.shift();redo=[];scheduleSave();render(true)
  if(message)toast(message)
  return true
}
function useProject(next:Project,selection?:string) {
  project=next;floorId=project.entities.find(e=>e.kind==='floor')?.id??''
  selected=selection??project.entities.find(e=>e.kind==='room')?.id??floorId??project.entities[0].id
  if(!selected)selected=project.entities[0].id
  const finishedModel=project.entities.some(e=>e.kind==='building'&&(e.meta.demoRevision===2||e.meta.archetype))
  isolateRoom=false;isolateFloor=!finishedModel;undo=[];redo=[];draft=[];measurement=[];planZoom=1;activeTool='select';collapsed.clear()
  cutaway=!finishedModel;exploded=false;camera='perspective'
  if(project.entities.filter(e=>e.kind==='building').length>1&&property().meta.district==='Kalos City'){
    startScene()
  }else{
    const b=project.entities.find(e=>e.kind==='building')
    const large=b&&Math.max(...b.size)>24
    if(large&&viewport)layout='3d'
    render(true);viewport?.view(camera,projectCenter(),large?b.size:undefined)
  }
  scheduleSave()
}
function projectCenter():Vec {
  const floor=ground()
  if(floor?.polygon){
    const b=bounds(floor.polygon)
    const centerY=cutaway||isolateFloor?.17:Math.max(1,(get(project,floor.parent)?.size[1]??3)*.43)
    return point(world(project,floor),[(b.minX+b.maxX)/2,centerY,(b.minZ+b.maxZ)/2])
  }
  const site=property()
  if(site.polygon){
    const b=bounds(site.polygon)
    return point(world(project,site),[b.minX+b.width/2,1,b.minZ+b.depth/2])
  }
  return [5,.2,4]
}
function history(reversed:boolean) {
  const from=reversed?redo:undo,to=reversed?undo:redo, state=from.pop()
  if(!state)return
  to.push(snapshot());project=state
  if(!ground())floorId=''
  if(!current())selected=ground()?.id??property().id
  render(true);scheduleSave()
}
function setMode(next:string){if(next==='Scene'){startScene();return}mode=next;sidebar='tools';search='';category='';setTool('select')}
function selectEntity(key:string|null){
  if(!key)return
  const e=get(project,key)
  if(!e)return
  const old=ground()?.id
  selected=key
  const floor=ancestor(project,e,'floor')
  if(floor)floorId=floor.id
  if(isolateRoom&&!currentRoom())isolateRoom=false
  render(old!==ground()?.id||isolateRoom)
}
function setTool(key:string,subtype=''){
  activeTool=key;structureType=subtype;pendingAsset='';draft=[];cursor=undefined;measurement=[]
  if(['room','wall','footprint','measure','parcel','zone','building','polygon','ceiling'].includes(key)&&layout==='3d')layout='split'
  render(false)
}
function renderSave(){byId('save-state').innerHTML=`<span class="save-dot"></span>${esc(savedLabel)}`}
function render(rebuild=false){
  const floor=ground()
  byId('project-name').innerHTML=`<button class="project-button" data-action="rename-project">${esc(project.name)} ${icon('chevron-down',14)}</button><small>LOCAL WORKSPACE</small>`
  renderSave()
  for(const [key,stack] of [['undo',undo],['redo',redo]] as const)document.querySelector<HTMLButtonElement>(`[data-action="${key}"]`)!.disabled=!stack.length
  byId('modes').innerHTML=modes.map(([name,i])=>`<button class="mode ${name===mode?'active':''}" data-mode="${name}">${icon(i,17)}<span>${name}</span></button>`).join('')
  renderLibrary()
  byId('breadcrumb').innerHTML=`${icon('building-2',13)} <span>${esc(currentBuilding()?.name??property().name)}</span>${icon('chevron-right',12)}<span>${esc(floor?.name??'Site plan')}</span>`
  byId('workspace-title').textContent=mode==='Scene'?'Scene creator':'Building workspace'
  const floors=project.entities.filter(e=>e.kind==='floor').sort((a,b)=>a.position[1]-b.position[1])
  byId('floor-selector').innerHTML=`<div class="floor-control"><label>${icon('layers',15)}<select id="choose-floor" aria-label="Active floor"><option value="" ${!floor?'selected':''}>Site plan</option>${floors.map(e=>`<option value="${e.id}" ${e.id===floor?.id?'selected':''}>${esc(e.name)}</option>`).join('')}</select></label>${iconButton('plus','Floor management','floors')}</div>`
  byId('view-tabs').innerHTML=[['plan','2D Plan','grid-2x2'],['3d','3D View','box'],['split','Split View','square-split-horizontal']].map(([key,name,i])=>`<button class="view-tab ${layout===key?'active':''}" data-layout="${key}">${icon(i,15)}${name}</button>`).join('')
  byId('view-actions').innerHTML=`
    ${iconButton('mouse-pointer-2','Select (Esc)','select',activeTool==='select'?'pressed':'')}
    ${iconButton('ruler','Measure distance','measure',activeTool==='measure'?'pressed':'')}
    <span class="thin-divider"></span>
    ${iconButton('focus','Focus selected','focus')}
    ${iconButton('eye','Visibility options','visibility')}
    ${iconButton('layers','Floor isolation','isolate-floor',isolateFloor?'pressed':'')}
    ${iconButton('expand','Expand workspace','expand')}`
  byId('view-frame').className='view-frame layout-'+layout+(activeTool!=='select'?' drawing':'')
  renderPlan()
  renderOverlays()
  renderInspector()
  renderOutliner()
  renderStatus()
  if(rebuild)viewport?.update(project,{floor:isolateFloor?floor?.id:undefined,room:isolateRoom?currentRoom()?.id:undefined,cutaway,explode:exploded,hide:hidden})
  viewport?.select(selected)
}

function renderLibrary(){
  byId('left-tabs').innerHTML=`<div class="panel-tabs"><button class="${sidebar==='tools'?'active':''}" data-action="sidebar-tools">${icon('drafting-compass',14)} Tools</button><button class="${sidebar==='assets'?'active':''}" data-action="sidebar-assets">${icon('library',14)} Assets</button></div>`
  const old=byId('left-body').scrollTop
  const input=`<label class="search">${icon('search',15)}<input id="library-search" type="search" placeholder="Search library..." value="${esc(search)}" aria-label="Search library"><kbd>/</kbd></label>`
  byId('left-body').innerHTML=`<div class="library-inner">${input}<div id="library-results"></div></div>`
  libraryResults()
  byId('left-body').scrollTop=old
}
function libraryResults(){
  const q=search.trim().toLowerCase()
  const cats=modeCategories[mode]
  const list=assets.filter(a=>(q?a.name.toLowerCase().includes(q)||a.category.toLowerCase().includes(q):!category?cats.includes(a.category):a.category===category))
  const categoryList=['All in mode',...new Set(assets.map(a=>a.category))]
  const details=sidebar==='assets'||q? `
    <div class="section-heading"><span>ASSET CATALOG</span><small>${list.length}</small></div>
    <select id="asset-category" class="wide-select" aria-label="Asset category">${selectOptions(categoryList,category||'All in mode')}</select>
    <div class="asset-grid">${list.map(a=>`<button class="asset-tile ${pendingAsset===a.name?'active':''}" data-asset="${esc(a.name)}" title="${esc(a.name)}"><span style="--asset-tint:${a.color}">${icon(assetIcon(a.category,a.shape),23)}</span><strong>${esc(a.name)}</strong><small>${esc(a.category)}</small></button>`).join('')||'<p class="muted">No assets match this selection.</p>'}</div>` : ''
  const options=toolsByMode[mode]
  const tools=`<div class="section-heading"><span>${mode.toUpperCase()} TOOLS</span></div><div class="tool-grid">${options.map(([key,name,i])=>`<button class="tool-tile ${activeTool===key?'active':''}" data-action="${key}" title="${name}">${icon(i,20)}<span>${name}</span></button>`).join('')}</div>`
  const templateCards=`<div class="section-heading template-heading"><span>BUILDING TEMPLATES</span><button data-action="new" class="link-button">View all ${icon('chevron-right',12)}</button></div>
    ${[['Traditional bungalow',0,'house','Single-storey residence'],['Modern bungalow',1,'house','Contemporary residence'],['Duplex',2,'building-2','Two-storey residence']].map(([name,index,i,description])=>`<button class="template-row" data-template="${index}"><span class="template-icon">${icon(String(i),19)}</span><span><strong>${name}</strong><small>${description}</small></span>${icon('chevron-right',14)}</button>`).join('')}`
  const starter=`<div class="left-card"><span class="demo-symbol">${icon('layout-template',17)}</span><div><strong>Kalagun demo</strong><p>Explore the finished, furnished apartment.</p><button class="link-button" data-action="demo">Open demo ${icon('chevron-right',13)}</button></div></div>`
  const pack=`<div class="left-card"><span class="demo-symbol">${icon('package-open',17)}</span><div><strong>Game export assets</strong><button class="link-button" data-action="game-assets">Browse ${gameBuildings.length} building types ${icon('chevron-right',13)}</button></div></div>`
  byId('library-results').innerHTML=q||sidebar==='assets'?details:tools+(mode==='Scene'?sceneControls():mode==='Architecture'?templateCards+starter+pack:`
    <div class="section-heading"><span>QUICK ACCESS</span></div>${button('Browse assets','sidebar-assets','library','wide-button')}${mode==='Interior'?button('Room presets','furnish','sparkles','wide-button'):''}
    ${mode==='Structure'?project.entities.filter(v=>v.type==='elevator'&&v.kind==='stair').map(l=>button('Test '+l.name,'test-lift:'+l.id,'layers','wide-button')).join(''):''}
    ${mode==='Gameplay'?button('Export blueprint','export','file-json','wide-button'):''}`)
}
function assetIcon(category:string,shape:string){
  if(/plant|tree|shrub/.test(shape))return 'trees'
  if(/lamp|pendant|light/.test(shape))return 'lightbulb'
  if(/table|desk|counter/.test(shape))return 'table'
  if(/fan|ac/.test(shape))return 'zap'
  if(/tv|computer|laptop|phone/.test(shape))return 'monitor'
  return ({'Living room':'armchair','Bedroom':'bed-double','Bathroom':'bath','Kitchen & dining':'cooking-pot','Office & school':'case-sensitive','Retail':'package-open','Workshop':'wrench','Small objects':'box','Exterior':'trees','Utilities':'zap','Structure':'construction'} as Record<string,string>)[category]??'box'
}
function planOptions(){return {floor:ground()?.id,room:isolateRoom?currentRoom()?.id:undefined,selected,grid,zoom:planZoom,furniture:furnitureSymbols,dimensions:dimensionLines,vertices:activeTool==='select',draft,cursor,measurement}}
function renderPlan(){byId('plan').innerHTML=planSvg(project,planOptions())}
function renderOverlays(){
  const floor=ground()
  const hints:Record<string,string>={select:mode==='Scene'?'Drag to move · Orbit on ground':'Orbit drag · Pan right drag · Scroll to zoom',footprint:'Click footprint vertices on the plan, then press Enter.',polygon:'Click room vertices on the plan, then press Enter.',parcel:'Click parcel vertices on the plan, then press Enter.',zone:'Click zone vertices on the plan, then press Enter.',building:'Click building vertices on the plan, then press Enter.',ceiling:'Click ceiling vertices on the plan, then press Enter.',room:'Click two opposite room corners on the plan.',wall:'Click a start and an end point on the plan.',measure:'Click two points to measure the distance.',door:'Click a wall to cut an opening and place the door.',window:'Click a wall to cut an opening and place the window.',stair:'Click to place the stairs.',marker:'Click to place the gameplay marker.',asset:'Click a floor or surface to place '+pendingAsset+'.',move:'Click a destination for the selected object.',roof:'Click a building surface to apply the roof.'}
  const tag=layout==='plan'?'FLOOR PLAN':camera==='walk'?'WALKTHROUGH':'PERSPECTIVE'
  byId('view-overlays').innerHTML=`
    <span class="view-chip">${icon(layout==='plan'?'grid-2x2':'box',13)} ${tag}</span>
    ${layout!=='plan'?`<div class="view-orientation"><button data-action="camera-menu" title="Camera views" aria-label="Camera views"><span class="cube-top">TOP</span><span class="cube-left">FRONT</span><span class="cube-right">RIGHT</span></button><span>N</span></div>`:''}
    ${layout==='plan'||layout==='split'?`<div class="plan-zoom">${iconButton('minus','Zoom plan out','plan-out')}<span>${Math.round(planZoom*100)}%</span>${iconButton('plus','Zoom plan in','plan-in')}</div>`:''}
    <div class="viewport-bottom"><span>${icon(camera==='walk'?'footprints':activeTool==='select'?'mouse-pointer-2':'circle-dot',13)} ${esc(camera==='walk'?'W A S D to walk · drag to look':hints[activeTool]??'Click to place')}</span>${activeTool!=='select'?iconButton('x','Cancel tool','select'):''}</div>
    <div class="axis" aria-label="World axes"><span class="axis-y">Y</span><span class="axis-x">X</span><span class="axis-z">Z</span><i></i><b></b><em></em></div>
    `
  byId('view-footer').innerHTML=`<span><i class="footer-dot"></i>${esc(floor?.name??'Site plan')} ${floor?'· '+length(floor.position[1])+' elevation':''}</span>
    <div>${button(cutaway?'Cutaway on':'Cutaway off','cutaway','box-select',cutaway?'footer-active':'')}${button('Camera','camera-menu','camera','')}${button('Grid '+length(grid),'settings','grid-2x2','')}</div>`
}

function input(label:string,key:string,value:unknown,type='text',suffix=''){
  return `<label class="field"><span>${esc(label)}</span><div class="input-wrap"><input data-edit="${esc(key)}" type="${type}" ${type==='number'?'step="any"':''} ${type==='checkbox'?(value?'checked':''):`value="${esc(value)}"`}${type==='number'?' inputmode="decimal"':''}>${suffix?`<small>${esc(suffix)}</small>`:''}</div></label>`
}
const selectField=(label:string,key:string,choices:string[],value:unknown)=>`<label class="field"><span>${esc(label)}</span><select data-edit="${key}">${selectOptions(choices,String(value??''))}</select></label>`
const section=(name:string,content:string,closed=false)=>`<details class="property-section" ${closed?'':'open'}><summary>${esc(name)}${icon('chevron-up',14)}</summary><div class="property-body">${content}</div></details>`
const trio=(labels:string[],prefix:string,v:Vec,unit='',scale=1)=>`<div class="field-grid three">${v.map((n,i)=>input(labels[i],prefix+'.'+i,Number((n*scale).toFixed(3)),'number',unit)).join('')}</div>`
const metaText=(e:Entity,label:string,key:string)=>input(label,'meta.'+key,e.meta[key]??'')
const metaNumber=(e:Entity,label:string,key:string,otherwise:number)=>input(label,'meta.'+key,e.meta[key]??otherwise,'number')
const metaCheck=(e:Entity,label:string,key:string)=>input(label,'meta.'+key,e.meta[key]??false,'checkbox')
function renderInspector(){
  const node=byId('inspector'), old=node.scrollTop,e=current(), floor=ground()
  if(!e){node.innerHTML='<div class="empty-inspector">Select an element in the workspace or project hierarchy.</div>';return}
  const p=e.polygon
  const dimension=trio(['Width','Height','Depth'],'size',e.size,display,scaleUnit())
  const material=`<div class="material-preview"><span style="background:${e.color}"></span><div><strong>${esc(e.meta.floorMaterial??e.meta.interiorMaterial??'Custom finish')}</strong><small>${esc(e.color.toUpperCase())}</small></div><input aria-label="Material color" type="color" value="${e.color}" data-edit="color"></div>
  ${selectField('Material preset','material',['Custom',...Object.keys(materialPresets)],'Custom')}
  <div class="field-grid two">${input('Roughness','roughness',e.roughness,'number')}${input('Metallic','metallic',e.metallic,'number')}</div>`
  const entityDetails: Partial<Record<Entity['kind'],string>>={
    property:`<div class="metric-mini"><div><small>PROPERTY AREA</small><strong>${formatNumber(area(p??[]))} m²</strong></div><div><small>OUTDOOR AREA</small><strong>${formatNumber(Math.max(0,area(p??[])-children(project,e.id).filter(v=>v.kind==='building').reduce((sum,v)=>sum+area(v.polygon??[]),0)))} m²</strong></div></div><div class="field-grid two">${metaText(e,'District','district')}${metaText(e,'Ground surface','surface')}</div>`,
    building:`${selectField('Access','meta.access',['fully-accessible','partially-accessible','exterior-only','mission-interior'],e.meta.access)}${selectField('Detail profile','meta.profile',['standard','background','hero'],e.meta.profile)}${metaText(e,'World building ID','worldBuildingId')}`,
    floor:`<div class="field-grid two">${metaNumber(e,'Clear ceiling','ceiling',2.95)}${metaNumber(e,'Slab thickness','slab',.2)}</div><div class="field-grid two">${metaText(e,'Occupancy','occupancy')}${metaCheck(e,'Streaming zone','streaming')}</div><div class="pair">${button('Isolate floor','isolate-floor','layers')}${button('Manage floors','floors','settings')}</div>`,
    room:`<div class="field-grid two">${selectField('Room type','type',[...new Set([e.type,...roomTypes])],e.type)}${input('Clear ceiling','size.1',e.size[1]*scaleUnit(),'number',display)}</div>
      <div class="metric-mini"><div><small>FLOOR AREA</small><strong>${formatNumber(area(p??[]))} m²</strong></div><div><small>VOLUME</small><strong>${formatNumber(area(p??[])*e.size[1])} m³</strong></div></div>
      <div class="pair">${button('Isolate room','isolate-room','focus')}${button('Furnish','furnish','sparkles')}</div>`,
    unit:`${metaText(e,'Ownership','ownership')}${metaText(e,'Occupancy','occupancy')}${metaText(e,'Access permissions','access')}${metaText(e,'Rental or business','business')}`,
    wall:`${selectField('Wall classification','type',[...new Set([e.type,'exterior','partition','half-height','compound','glass partition','unfinished partition'])],e.type)}<div class="field-grid two">${metaText(e,'Interior material','interiorMaterial')}${metaText(e,'Exterior material','exteriorMaterial')}</div>`,
    door:`${selectField('Hinge','meta.hinge',['left','right'],e.meta.hinge)}${selectField('Opening direction','meta.direction',['in','out'],e.meta.direction??'in')}<div class="field-grid two">${metaNumber(e,'Opening angle','angle',85)}${metaNumber(e,'Frame thickness','frame',.055)}</div><div class="field-grid two">${metaCheck(e,'Locked','locked')}${metaCheck(e,'Sliding','slide')}</div>${button(e.meta.open?'Close preview':'Open preview','toggle-open','door-open','wide-button')}`,
    window:`<div class="field-grid two">${metaNumber(e,'Frame thickness','frame',.055)}${metaNumber(e,'Opening angle','angle',35)}</div><div class="field-grid two">${metaCheck(e,'Security bars','bars')}${metaCheck(e,'Sliding','slide')}</div>${button(e.meta.open?'Close preview':'Open preview','toggle-open','panels-top-left','wide-button')}`,
    roof:`${selectField('Roof system','type',structures.roof,e.type)}<div class="field-grid two">${metaNumber(e,'Overhang','overhang',.3)}${metaNumber(e,'Pitch (°)','pitch',22)}</div><div class="field-grid two">${metaCheck(e,'Parapet','parapet')}${metaText(e,'Drainage','drainage')}</div>`,
    stair:e.kind==='stair'?linkEditor(e):'',
    zone:`${selectField('Zone type','type',['outdoor','streaming','restricted','walkable','parking','driveway','visibility'],e.type)}${metaCheck(e,'Independent loading','streaming')}`,
    marker:`${selectField('Marker type','meta.interaction',['',...markerTypes],e.meta.interaction)}${entitySelect('Linked object','meta.targetId',project.entities.filter(v=>['asset','room','door','utility','stair'].includes(v.kind)),String(e.meta.targetId??''))}`
  }
  if(e.kind==='asset'||e.kind==='utility'){
    entityDetails[e.kind]=`${selectField('Condition','meta.condition',['new','clean','ordinary','worn','damaged','dirty','abandoned'],e.meta.condition)}
    ${metaText(e,'Interaction type','interaction')}
    ${e.meta.interaction?button(e.meta.open?'Reset preview':'Preview interaction','toggle-open','circle-pointer','wide-button'):''}
    ${e.type==='glb'?'<div class="field-grid three">'+['X','Y','Z'].map(axis=>metaNumber(e,'Pivot '+axis,'pivot'+axis,0)).join('')+'</div>':''}
    ${e.kind==='utility'?`${selectField('Network','meta.network',['electrical','plumbing','ventilation'],e.meta.network??'electrical')}${['circuitId','switchId','supplyId','drainId'].map(key=>entitySelect(key.replace('Id',' link'),'meta.'+key,project.entities.filter(v=>v.kind==='utility'&&v!==e),String(e.meta[key]??''))).join('')}${metaNumber(e,'Light intensity','intensity',1)}${metaNumber(e,'Light range','range',4)}`:''}`
  }
  const canParent=['asset','utility','marker','zone','room','unit'].includes(e.kind)
  const parents=canParent?project.entities.filter(v=>v!==e&&!ancestry(project,v).includes(e)&&['property','building','room','unit','floor','asset','utility'].includes(v.kind)&&
    (e.kind==='room'?['floor','unit'].includes(v.kind):e.kind==='unit'?v.kind==='floor':true)):[]
  const objectActions=`<div class="inspect-actions">${iconButton('eye','Hide or show selected','toggle-hide',e.hidden?'pressed':'')}${iconButton(e.locked?'lock':'lock-open','Lock or unlock selected','toggle-lock',e.locked?'pressed':'')}${iconButton('move','Move selected','move-selection')}${iconButton('copy','Duplicate selected','duplicate-object')}${iconButton('trash-2','Delete selected','delete-object')}</div>`
  node.innerHTML=`<div class="selection-card"><span>${icon(kindIcon[e.kind],21)}</span><div><strong>${esc(e.name)}</strong><small>${esc(e.kind==='room'?'Architectural room':e.kind[0].toUpperCase()+e.kind.slice(1))} <i></i> ${esc(floor?.name??'Property')}</small></div>${iconButton('ellipsis','Selection actions','selection-menu')}</div>
  ${isLocked(project,e)?'<div class="lock-note">This selection is locked.</div>':''}
  ${section('Properties',`${input('Name','name',e.name)}${entityDetails[e.kind]??''}${p?button('Edit boundary coordinates','boundary','pen-line','wide-button'):''}`)}
  ${section('Dimensions',dimension)}
  ${section('Transform',`${trio(['X position','Y position','Z position'],'position',e.position,display,scaleUnit())}${trio(['Rotate X','Rotate Y','Rotate Z'],'rotation',e.rotation,'°')}${trio(['Scale X','Scale Y','Scale Z'],'scale',e.scale)}${parents.length?entitySelect('Parent','parent',parents,e.parent??''):''}`,true)}
  ${section('Materials',material,true)}
  ${section('Game metadata',`${selectField('Collision','meta.collision',['none','static','movable','trigger'],e.meta.collision??'none')}${selectField('Proxy shape','meta.proxy',['box','capsule','cylinder','convex','combined'],e.meta.proxy??'box')}${metaCheck(e,'Navigation obstacle','navigationObstacle')}${metaCheck(e,'Intentional overlap','allowOverlap')}${metaText(e,'Construction status','construction')}${metaText(e,'Gameplay event','event')}`,true)}
  ${e.kind==='room'?section('Room checklist',checklist.map((t,i)=>selectField(t,'meta.check'+i,['Pending','Done','Skipped'],e.meta['check'+i]??'Pending')).join(''),true):''}
  ${objectActions}`
  node.scrollTop=old
}
function entitySelect(label:string,key:string,entries:Entity[],value:string){
  return `<label class="field"><span>${esc(label)}</span><select data-edit="${key}"><option value="">Select…</option>${entries.map(e=>`<option value="${e.id}" ${e.id===value?'selected':''}>${esc(e.name)}</option>`).join('')}</select></label>`
}
function renderOutliner(){
  const node=byId('outliner'),old=node.querySelector('.tree-body')?.scrollTop??0
  const q=hierarchySearch.toLowerCase()
  const group=(e:Entity,depth:number):string=>{
    const kids=children(project,e.id),matches=!q||e.name.toLowerCase().includes(q)||tree(project,e.id).some(v=>v.name.toLowerCase().includes(q))
    if(!matches)return ''
    const folded=collapsed.has(e.id)
    return `<div class="tree-row ${selected===e.id?'active':''}" style="--depth:${Math.min(4,depth)}"><button class="tree-toggle" data-toggle="${e.id}" aria-label="${folded?'Expand':'Collapse'} ${esc(e.name)}" ${kids.length?'':'disabled'}>${kids.length?icon(folded?'chevron-right':'chevron-down',13):''}</button><button class="tree-item" data-id="${e.id}" title="${esc(e.name)}">${icon(kindIcon[e.kind],14)}<span>${esc(e.name)}</span>${e.hidden?icon('eye-off',12):e.locked?icon('lock',12):''}</button></div>
    ${!folded||q?kids.map(v=>group(v,depth+1)).join(''):''}`
  }
  node.innerHTML=`<div class="outliner-head"><span>${icon('list-tree',15)} Project hierarchy</span><span>${project.entities.length}</span></div>
    <label class="search tree-search">${icon('search',13)}<input id="hierarchy-search" type="search" placeholder="Find an object…" aria-label="Search hierarchy" value="${esc(hierarchySearch)}"></label>
    <div class="tree-body">${group(property(),0)}</div>`
  node.querySelector('.tree-body')!.scrollTop=old
}
function renderStatus(){
  const e=current(),floor=ground(),room=currentRoom()
  byId('status').innerHTML=`<span class="status-ready"><i></i> Ready</span><span class="status-delimiter"></span><span>${icon('layers',13)} ${esc(floor?.name??'Site plan')}</span><span>${icon('grid-2x2',13)} ${esc(room?.name??'Property')}</span>
  <span class="status-selected">${icon('mouse-pointer-2',13)} ${esc(e?.name??'No selection')}${e?' · '+e.size.map(v=>formatNumber(v)).join(' × ')+' m':''}</span>
  <div class="status-spacer"></div><span title="Current project entities">${project.entities.length} objects</span><span title="Current 3D scene">${formatNumber(stat.triangles,0)} tris</span><span class="status-material">${stat.materials} materials</span><button data-action="validate">${icon('shield-check',13)} Validate</button>`
}

function showModal(title:string,content:string,wide=false){
  modal.className=wide?'wide-modal':''
  modal.innerHTML=`<div class="modal-head"><h2>${esc(title)}</h2>${iconButton('x','Close dialog','close')}</div><div class="modal-content">${content}</div>`
  if(!modal.open)modal.showModal()
}
const close=()=>{if(modal.open)modal.close()}
function chooseNew(){
  const categories=[...new Set(templates.map(t=>t.category))]
  showModal('New building project',`
    <div class="template-picker top-picks"><button data-action="blank"><span>${icon('plus',24)}</span><strong>Blank property</strong><small>Draw your own building footprint</small></button><button data-action="demo"><span>${icon('building-2',24)}</span><strong>Kalagun demo</strong><small>Charles & Reggie’s apartment</small></button></div>
    <h3>Kalos Capital • 300 exterior presets</h3>
    <div class="template-picker">${capitalTypes.filter((_,i)=>i%25===0).map((k,i)=>`<button data-action="capital-group:${i}"><strong>${k.family}</strong><small>25 buildings</small></button>`).join('')}</div>
    <h3>Kalos City • Prologue</h3><div class="template-picker"><button data-action="kalos-campus"><span>${icon('map',22)}</span><strong>Opening district</strong><small>Hotel, car park and tower</small></button>${kalosStyles.map(([name,w,d,n],i)=>`<button data-action="core:${styles.length-kalosStyles.length+i}"><span>${icon('building-2',22)}</span><strong>${esc(name)}</strong><small>${n} floors · ${w} × ${d} m</small></button>`).join('')}</div>
    ${categories.map(category=>`<h3>${category}</h3><div class="template-picker">${templates.map((t,i)=>t.category===category?`<button data-template="${i}"><span>${icon(t.stories>1?'building-2':'house',22)}</span><strong>${esc(t.name)}</strong><small>${t.stories} ${t.stories===1?'floor':'floors'} · ${t.width} × ${t.depth} m</small></button>`:'').join('')}</div>`).join('')}`,true)
}
async function projects(){
  const saved=await list()
  showModal('Local projects',`<label class="search">${icon('search',15)}<input id="projects-search" type="search" placeholder="Search projects…" aria-label="Search projects"></label>
  <div class="modal-list">${saved.map(v=>`<div class="saved-row" data-project-row="${esc(v.project.name.toLowerCase())}"><button data-project="${v.id}">${icon('building-2',21)}<span><strong>${esc(v.project.name)}</strong><small>${v.project.entities.length} elements · ${new Date(v.time).toLocaleDateString()}</small></span></button>${iconButton('trash-2','Delete saved project','remove-project:'+v.id)}</div>`).join('')||'<p>No local projects have been saved yet.</p>'}</div>
  <div class="modal-buttons">${button('Import project','pick-project','file-up')}${button('New project','new','plus','primary')}</div>`)
}
function showFloors(){
  const b=currentBuilding(),floors=b?children(project,b.id).filter(e=>e.kind==='floor').sort((a,b)=>a.position[1]-b.position[1]):[]
  showModal('Manage floors',b?`<div class="modal-list">${floors.map(f=>`<div class="saved-row"><button data-floor="${f.id}">${icon('layers',19)}<span><strong>${esc(f.name)}</strong><small>${length(f.position[1])} elevation · ${esc(f.meta.construction)}</small></span></button>${iconButton('arrow-up','Move floor up','floor-up:'+f.id)}${iconButton('arrow-down','Move floor down','floor-down:'+f.id)}${iconButton('copy','Duplicate floor','floor-copy:'+f.id)}${iconButton('eye','Toggle floor visibility','floor-hide:'+f.id)}${iconButton(f.locked?'lock':'lock-open','Toggle floor lock','floor-lock:'+f.id)}${iconButton('trash-2','Delete floor','floor-delete:'+f.id)}</div>`).join('')}</div>
    <div class="modal-buttons">${button('Add basement','basement','arrow-down')}${button('Add floor above','add-floor','plus','primary')}</div>`:`<p>Create a building footprint to add floors.</p>${button('Draw a footprint','footprint','square-dashed','primary')}`)
}
function gamePackLink(){
  return `<a class="button export-option game-pack-link" href="./${gamePackFile}" download>${icon('download')} Download game asset pack (.zip)</a>`
}
function showGameAssets(){
  const groups=[...new Set(gameBuildings.map(spec=>spec.category))]
  showModal('Game export assets',`<p>Open a building as an editable project, or download the pack with GLB models and KoK blueprints.</p>
    ${import.meta.env.PROD?gamePackLink():''}
    ${groups.map(category=>`<h3>${esc(category)}</h3><div class="template-picker">${gameBuildings.filter(spec=>spec.category===category).map(spec=>
      `<button data-game-building="${spec.key}"><span>${icon(spec.dimensions[2]>1?'building-2':'house',22)}</span><strong>${esc(spec.name)}</strong><small>${spec.dimensions[2]} ${spec.dimensions[2]===1?'floor':'floors'} · ${esc(spec.roof)} roof</small></button>`).join('')}</div>`).join('')}`,true)
}
function showExport(){
  showModal('Export building assets',`<label class="field"><span>Model scope</span><select id="scope">${selectOptions(['property','building','exterior','floor','room','furniture','object','prefab'],currentRoom()?'building':'property')}</select></label>
  <label class="field"><span>Detail profile</span><select id="export-profile">${selectOptions(['standard','background','hero'],String(currentBuilding()?.meta.profile??'standard'))}</select></label>
  <div class="export-list">
    ${button('Download binary GLB','export-glb','box','export-option')}${button('Download KoK blueprint JSON','export-json','file-json','export-option')}${button('Download SVG floor plan','export-svg','grid-2x2','export-option')}${button('Download portable project bundle','export-project','folder','export-option')}
    ${import.meta.env.PROD?gamePackLink():''}
  </div><p class="field-note">GLB files are reimported in a separate preview scene before download. Project bundles include custom GLB assets.</p><div id="export-feedback" aria-live="polite"></div>`)
}
function settings(){
  showModal('Workspace settings',`<div class="field-grid two"><label class="field"><span>Display units</span><select id="setting-unit">${selectOptions(['m','cm','mm'],display)}</select></label><label class="field"><span>Snap grid (metres)</span><select id="setting-grid">${selectOptions(['0.01','0.05','0.1','0.25','0.5','1'],String(grid))}</select></label></div>
  <div class="field-grid two"><label class="field"><span>Asset placement</span><select id="setting-placement">${selectOptions(['auto','floor','wall','ceiling','surface','shelf','free','grid'],placement)}</select></label><label class="field"><span>Preview resolution</span><select id="setting-density">${selectOptions(['0.75','1','1.4','2'],String(density))}</select></label></div>
  <div class="dialog-options">${button(night?'Daylight preview':'Night preview','night',night?'sun':'moon')}${button(shadows?'Disable shadows':'Enable shadows','shadows','sun')}${button(furnitureSymbols?'Hide furniture symbols':'Show furniture symbols','symbols','armchair')}${button(dimensionLines?'Hide dimensions':'Show dimensions','dimension-lines','ruler')}</div>`)
}
function showValidation(){
  const items=validate(project)
  if(stat.triangles>200000)items.push({id:currentBuilding()?.id??property().id,severity:'warning',message:'Current view exceeds 200,000 triangles'})
  showModal('Building validation',`
    <div class="validation-summary"><span>${items.filter(e=>e.severity==='error').length} errors</span><span>${items.filter(e=>e.severity==='warning').length} warnings</span></div>
    <div class="modal-list">${items.map(v=>`<button class="issue ${v.severity}" data-issue="${v.id}">${icon('circle-alert',17)}<span><strong>${esc(v.message)}</strong><small>${esc(get(project,v.id)?.name)}</small></span>${icon('focus',16)}</button>`).join('')||'<p>No issues found by the editor checks.</p>'}</div>`)
}
function showFurnish(){
  const room=currentRoom()
  if(!room){toast('Select a room before furnishing.',true);return}
  showModal('Furnish '+room.name,`<label class="field"><span>Room arrangement</span><select id="furnish-preset">${selectOptions(Object.keys(roomPresets),/bed/i.test(room.type)?'Family bedroom':/kitchen/i.test(room.type)?'Small Nigerian kitchen':'Basic communal living room')}</select></label><div class="field-grid two">
  <label class="field"><span>Density</span><select id="furnish-density">${selectOptions(['light','standard','dense'],'standard')}</select></label>
  <label class="field"><span>Condition</span><select id="furnish-condition">${selectOptions(['ordinary','new','worn','damaged'],'ordinary')}</select></label></div>
  <div class="field-grid two"><label class="field"><span>Seed</span><input id="furnish-seed" type="number" value="21"></label><label class="field"><span>Required asset</span><select id="furnish-required">${selectOptions(['',...assets.map(a=>a.name)],'')}</select></label></div>
  <div id="furnish-summary" class="field-note">Preview checks boundary clearance and existing furnishings.</div>
  <div class="modal-buttons">${button('Preview arrangement','furnish-preview','eye')}${button('Apply furniture','furnish-apply','sparkles','primary')}</div>`)
}

function allow(e:Entity|undefined):e is Entity{
  if(!e){toast('Select an object first.',true);return false}
  if(isLocked(project,e)){toast('Unlock the selection or its parent first.',true);return false}
  return true
}
function chooseStructure(key:string){
  showModal('Add '+key,`<div class="template-picker">${structures[key].map(value=>`<button data-structure="${key}:${esc(value)}"><span>${icon(kindIcon[key],21)}</span><strong>${esc(value)}</strong></button>`).join('')}</div>`)
}
function startScene(){
  mode='Scene';sidebar='tools';search='';category='';activeTool='select'
  layout=viewport?'3d':'plan';cutaway=false;isolateFloor=false;isolateRoom=false;exploded=false
  camera='perspective';selected=property().id;floorId=''
  render(true)
  viewport?.view(camera,projectCenter(),property().size[0]>40?property().size:undefined)
}
function showAccess(index=0){
  const [,w,d,count]=styles[index],capital=index>=styles.length-kalosStyles.length,park=index===styles.length-kalosStyles.length
  const number=(label:string,key:string,v:number,min:number,max:number,step:number)=>
    `<label class="field"><span>${label}</span><input type="number" id="core-${key}" value="${v}" min="${min}" max="${max}" step="${step}"></label>`
  showModal('Connected building',`
    <p>Edit a New Haven or Kalos building floor by floor. ${button('Open Kalos district','kalos-campus','map')}</p>
    <div class="core-choices">${styles.map(([name,width,depth,floors,paint,trim],i)=>`<button data-action="core:${i}" class="${i===index?'chosen':''}">
      <span style="--paint:${paint};--trim:${trim}">${Array.from({length:floors},()=>'<i></i>').join('')}</span>
      <b>${name}</b><small>${width} × ${depth} m</small></button>`).join('')}</div>
    <div class="field-grid two">${number('Width · m','w',w,park?40:capital?26:10,60,.1)}${number('Depth · m','d',d,park?40:capital?21:10,60,.1)}
      ${number('Storeys','n',count,1,12,1)}${number('Floor height · m','h',3.15,2.8,4.5,.05)}</div>
    <label class="field"><span>Floor access</span><select id="core-kind">${selectOptions(['Stairs and lift','Stairs only','Lift only'],index>=4&&!capital?'Stairs only':'Stairs and lift')}</select></label>
    <p>1 unit = 1 metre. ${park?'Vehicle ramps connect adjacent decks.':'Select a floor to adjust door clearances.'} Check clearances with a 1.65 m eye height in Walk mode.</p>
    <div class="modal-buttons">${button('Create new project','generate:'+index,'plus','primary')}</div>`)
}
function startConnection(type:string){
  const f=ground()
  if(!f||!above(project,f).length){showFloors();toast('Choose a lower floor with another floor above it.');return}
  if(!allow(f))return
  isolateFloor=true;isolateRoom=false;cutaway=true;exploded=false
  layout=viewport?'split':'plan'
  camera='perspective';viewport?.view(camera,projectCenter())
  close();setTool('stair',type);render(true)
  toast('Place the centre on the lower floor. Adjust the footprint in Dimensions.')
}
function linkEditor(e:Entity){
  const source=ancestor(project,e,'floor'),lift=e.type==='elevator'
  if(!source)return ''
  const levels=stops(project,e)
  const options=above(project,source).slice(0,lift?undefined:1)
  const checks=accessProblems(project,e)
  return selectField('Connection','type',structures.stair,e.type)+
    entitySelect(lift?'Highest stop':'Upper landing','meta.targetFloor',options,String(e.meta.targetFloor||options.at(-1)?.id||''))+
    (!lift?`<div class="field-grid two">${metaNumber(e,'Step count','steps',16)}${metaCheck(e,'Handrail','handrail')}</div>`:'')+
    navTip(lift?levels.length+' stops · '+length(e.size[1]*e.scale[1])+' travel':'Riser '+length(e.size[1]*e.scale[1]/Number(e.meta.steps??16))+' · Tread '+length(e.size[2]*e.scale[2]/Number(e.meta.steps??16)))+
    button('Fit rise to floors','refit','layers','wide-button')+
    (checks.length?'<div class="access-warning">'+checks.map(esc).join('<br>')+'</div>':'')+
    (lift?'<div class="lift-buttons">'+levels.map(({floor},i)=>button('Ride to '+floor.name,'ride:'+i,'move-up-right')).join('')+'</div>':'')
}
function sceneControls(){
  const items=['Oil palm','Shade tree','Fruit stall','Shrub','Garden bench','Parking bay','Compound wall','Water tank']
  const site=property()
  return `<div class="scene-guide">Drag props or buildings to move them. Drag empty ground to orbit. Use the inspector for height, rotation and scale.</div>
    <div class="section-heading"><span>PLACE IN SCENE</span></div>
    <div class="asset-grid">${items.map(name=>{const a=assetByName(name)!;return `<button class="asset-tile ${pendingAsset===name?'active':''}" data-asset="${name}"><span style="--asset-tint:${a.color}">${icon(/tree|palm|Shrub/.test(name)?'trees':'box',22)}</span><strong>${name}</strong></button>`}).join('')}</div>
    ${button('All assets','sidebar-assets','library','wide-button')}
    <div class="section-heading"><span>WORLD ORIGIN · M</span></div>
    <div class="field-grid three">${['X','Y','Z'].map(k=>`<label class="field"><span>${k}</span><input type="number" step="any" data-anchor="world${k}" value="${Number(site.meta['world'+k]??0)}"></label>`).join('')}</div>
    ${navTip('Save scene keeps an editable project. Place Scene JSON in World Builder and keep Scene GLB with the map.')}`
}

function makeStorey(basement:boolean,copy?:Entity){
  const b=copy?ancestor(project,copy,'building'):currentBuilding()
  if(!allow(b))return
  const floors=children(project,b.id).filter(e=>e.kind==='floor').sort((a,b)=>a.position[1]-b.position[1])
  const bottom=floors[0], top=floors.at(-1)
  const elevation=basement?(bottom?.position[1]??0)-3.15:top?top.position[1]+top.size[1]:0
  if(apply(()=>{
    if(copy){
      const cloned=duplicate(tree(project,copy.id).filter(e=>e.kind!=='stair'),b.id,[0,elevation-copy.position[1],0])
      const f=cloned.find(v=>v.kind==='floor')!
      f.name=copy.name+' copy';project.entities.push(...cloned);floorId=f.id;selected=f.id
    } else {
      const f=floorEntity(b,basement?'Basement':floors.length?'Level '+floors.length:'Ground floor',elevation)
      project.entities.push(f);floorId=f.id;selected=f.id
    }
    if(!basement&&top){
      // Keep lifts which previously served the entire building at the new roof level.
      for(const lift of tree(project,b.id).filter(v=>v.type==='elevator'&&v.meta.targetFloor===top.id)){
        if(isLocked(project,lift))continue
        lift.meta.targetFloor=floorId;fitLink(project,lift)
      }
      const previous=tree(project,b.id).find(v=>v.kind==='stair'&&v.type==='straight'&&v.meta.linked&&v.meta.targetFloor===top.id)
      if(previous&&!isLocked(project,top)&&!children(project,top.id).some(v=>v.kind==='stair')){
        const flight=duplicate([previous],top.id)[0]
        flight.meta.targetFloor=floorId;fitLink(project,flight);project.entities.push(flight)
      }
    }
    if(!basement) for(const roof of children(project,b.id).filter(e=>e.kind==='roof'))roof.position[1]=elevation+Number(ground()?.meta.ceiling??2.95)
  },'Floor added')){close();viewport?.view('perspective',projectCenter())}
}
function deleteEntity(e:Entity|undefined,detach:boolean){
  if(!allow(e))return
  if(e.kind==='property'){toast('The property is the project root.',true);return}
  const parent=get(project,e.parent)
  if(apply(()=>{
    if(detach) for(const child of children(project,e.id)) reparent(project,child,parent)
    const keys=new Set(tree(project,e.id).map(v=>v.id))
    project.entities=project.entities.filter(v=>!keys.has(v.id))
    if(keys.has(floorId))floorId=project.entities.find(v=>v.kind==='floor')?.id??''
    selected=parent?.id??floorId??property().id
  },'Selection deleted'))close()
}
function requestDelete(e:Entity|undefined){
  if(!allow(e))return
  if(e.kind==='property'){toast('The property is the project root.',true);return}
  const count=tree(project,e.id).length-1
  showModal('Delete '+e.name+'?',`<p>${count?`This selection has ${count} descendant${count===1?'':'s'}.`:'You can restore this element with Undo.'}</p><div class="modal-buttons">
    ${button('Cancel','close')}${count&&['asset','utility','marker','zone'].includes(e.kind)?button('Detach children','delete-detach:'+e.id):''}${button(count?'Delete with children':'Delete','delete-confirm:'+e.id,'trash-2','danger')}</div>`)
}
function startAsset(name:string){
  activeTool='asset';pendingAsset=name;draft=[];render()
}
function onPlanLocation(where:Point,svg:SVGSVGElement,target:HTMLElement){
  const floor=ground()
  const fpos=floor?worldPos(project,floor):[0,0,0]
  const selectedElement=target.closest<HTMLElement>('[data-id]')
  let key=selectedElement?.dataset.id??null
  if(activeTool==='door'||activeTool==='window'){
    const hits=document.elementsFromPoint(...lastPointer).filter(e=>svg.contains(e))
    const wallHit=hits.find(e=>get(project,(e.closest('[data-id]') as HTMLElement|null)?.dataset.id)?.kind==='wall')?.closest('[data-id]') as HTMLElement|undefined
    const near=floor?children(project,floor.id).find(e=>{
      if(e.kind!=='wall')return false
      const local=localPoint(project,e,[where[0],fpos[1],where[1]])
      return local[0]>=-.15&&local[0]<=e.size[0]+.15&&Math.abs(local[2])<.26
    }):undefined
    key=wallHit?.dataset.id??near?.id??key
  }
  handlePick(key,[where[0],fpos[1],where[1]],true)
}
function handlePick(key:string|null,where:Vec,plan=false){
  let hit=get(project,key)
  const floor=ground(), tool=activeTool
  if(tool==='select'){selectEntity(key);return}
  if(tool==='door'||tool==='window'){
    if(hit&&(hit.kind==='door'||hit.kind==='window'))hit=get(project,hit.parent)
    if(!hit||hit.kind!=='wall'){toast('Click an existing wall to place an opening.',true);return}
    if(!allow(hit))return
    const wall=hit, coordinate=localPoint(project,wall,where)
    apply(()=>{
      const opening=addOpening(wall,tool,coordinate[0],structureType||tool)
      if(opening.size[1]<.35)throw Error('The wall is too low for this opening.')
      if(children(project,wall.id).some(v=>['door','window'].includes(v.kind)&&Math.abs(v.position[0]-opening.position[0])<(v.size[0]+opening.size[0])/2&&v.position[1]<opening.position[1]+opening.size[1]&&opening.position[1]<v.position[1]+v.size[1]))
        throw Error('This opening overlaps another opening.')
      if(/security/i.test(structureType))opening.color='#677268'
      project.entities.push(opening);selected=opening.id;activeTool='select'
    },'Wall opening created')
    return
  }
  if(tool==='asset'||tool==='marker'||tool==='stair'||tool==='move'){
    const chosen=current()
    const a=assetByName(pendingAsset)
    if(tool==='move'){
      if(!allow(chosen))return
      const pos=localPoint(project,get(project,chosen.parent),where)
      apply(()=>{chosen.position=[mode==='Scene'?pos[0]:snap(pos[0]),chosen.position[1],mode==='Scene'?pos[2]:snap(pos[2])];activeTool='select'},'Selection moved')
      return
    }
    const place=(mode==='Scene'||placement==='free'&&!plan)?where:[snap(where[0]),where[1],snap(where[2])] as Vec
    const roomAtHit=hit?ancestor(project,hit,'room'):undefined
    const floorAtHit=hit?ancestor(project,hit,'floor')??floor:floor
    const room=roomAtHit??(floorAtHit?tree(project,floorAtHit.id).find(e=>{
      if(e.kind!=='room'||!e.polygon)return false
      const local=localPoint(project,e,place);return inPolygon([local[0],local[2]],e.polygon)
    }):undefined)
    const onSurface=mode!=='Scene'&&hit?.kind==='asset'&&(['surface','shelf'].includes(placement)||placement==='auto'&&a?.category==='Small objects')
    const againstWall=mode!=='Scene'&&placement==='wall'&&hit?.kind==='wall'
    const outdoor=mode==='Scene'||a?.category==='Exterior'||mode==='Exterior'
    const parent=tool==='stair'?floorAtHit:onSurface||againstWall?hit:outdoor?property():room??floorAtHit??property()
    if(!allow(parent))return
    const coord=localPoint(project,parent,place)
    if(onSurface&&hit) coord[1]=placement==='shelf'?Math.max(.15,Math.min(hit.size[1],coord[1])):hit.size[1]
    else if(mode!=='Scene'&&placement==='ceiling')coord[1]=Math.max(0,Number(floorAtHit?.meta.ceiling??2.95)-(a?.size[1]??0))
    else if(!againstWall&&(mode==='Scene'||placement!=='free'))coord[1]=0
    if(againstWall)coord[2]=parent.size[2]/2+(a?.size[2]??.1)/2
    apply(()=>{
      let e:Entity
      if(tool==='stair'&&['straight','elevator'].includes(structureType)&&above(project,parent).length){
        const lift=structureType==='elevator'
        e=connector(project,parent,structureType,coord,lift?2.1:1.35,lift?2.25:4.8)
      }
      else if(tool==='stair'&&structureType==='elevator')throw Error('Place the lift on a lower storey.')
      else if(tool==='stair')e=entity('stair','Stair flight',parent.id,{type:structureType||'straight',position:coord,size:[1.1,floorAtHit?.size[1]??3.15,3.1],color:'#aa9d88',meta:{steps:17,handrail:true,collision:'static'}})
      else if(tool==='marker')e=entity('marker',structureType||'Interaction marker',parent.id,{type:slug(structureType||'interaction-marker'),position:coord,size:[.19,.28,.19],color:'#e18b56',meta:{interaction:structureType||'marker'}})
      else if(a)e=assetEntity(a,parent.id,coord)
      else throw Error('Choose an asset from the catalog.')
      if(e.kind==='utility')e.meta.network=/water|pipe|tap/.test(e.name.toLowerCase())?'plumbing':/fan|vent/.test(e.name.toLowerCase())?'ventilation':'electrical'
      project.entities.push(e);selected=e.id;activeTool='select';pendingAsset=''
    },'Element placed')
    return
  }
  if(tool==='roof'){
    const building=hit?ancestor(project,hit,'building')??currentBuilding():currentBuilding()
    if(!allow(building)||!building.polygon)return
    apply(()=>{
      const story=children(project,building.id).filter(e=>e.kind==='floor').sort((a,b)=>b.position[1]-a.position[1])[0]
      const type=structureType||'gable'
      const e=entity('roof',type[0].toUpperCase()+type.slice(1)+' roof',building.id,{type,polygon:structuredClone(building.polygon),position:[0,(story?.position[1]??0)+Number(story?.meta.ceiling??2.95),0],
        size:[building.size[0],/flat|terrace/.test(type)?.22:1.4,building.size[2]],color:'#62726b',meta:{overhang:.28,pitch:22,parapet:type==='terrace',collision:'static'}})
      project.entities.push(e);selected=e.id;activeTool='select';cutaway=false
    },'Roof added')
    return
  }
  if(!plan){toast('Use the 2D plan for this drawing tool.');return}
  const q:Point=[snap(where[0]),snap(where[2])]
  if(tool==='measure'){
    if(measurement.length===2)measurement=[]
    measurement.push(q);renderPlan()
    if(measurement.length===2)toast('Distance '+length(Math.hypot(measurement[0][0]-q[0],measurement[0][1]-q[1])))
    return
  }
  if(draft.length&&q[0]===draft.at(-1)![0]&&q[1]===draft.at(-1)![1])return
  draft.push(q)
  if(draft.length===2&&(tool==='wall'||tool==='room'))finishDraw()
  else renderPlan()
}
function finishDraw(){
  const tool=activeTool
  const points=[...draft]
  if(points.length<(tool==='wall'||tool==='room'?2:3)){toast('Add more points to finish this shape.',true);return}
  const groundFloor=ground()
  const base=tool==='parcel'||tool==='building'||tool==='footprint'&&!groundFloor?property():groundFloor??property()
  if(!allow(base))return
  const elevation=worldPos(project,base)[1]
  let local=points.map(([x,z])=>{const q=localPoint(project,base,[x,elevation,z]);return [q[0],q[2]] as Point})
  if(tool==='room'){
    const [a,b]=local
    local=rect(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]),Math.min(a[0],b[0]),Math.min(a[1],b[1]))
  }
  if(tool!=='wall'&&!validPolygon(local)){toast('Draw a simple, non-intersecting boundary.',true);return}
  if(apply(()=>{
    if(tool==='parcel'){applyFootprint(property(),local);selected=property().id}
    else if(tool==='footprint'&&groundFloor) {
      applyFootprint(groundFloor,local)
      const b=ancestor(project,groundFloor,'building')
      if(b&&Math.abs(groundFloor.position[1])<.01)applyFootprint(b,local)
      for(const [a,c] of edges(local))project.entities.push(makeWall(groundFloor.id,a,c,Number(groundFloor.meta.ceiling??2.95),.2,'exterior'))
      selected=groundFloor.id
    } else if(tool==='building'||tool==='footprint'){
      const {floor}=buildOn(project,'Building '+(project.entities.filter(e=>e.kind==='building').length+1),local)
      floorId=floor.id;selected=floor.id
      for(const [a,b] of edges(local))project.entities.push(makeWall(floor.id,a,b,2.95,.2,'exterior'))
    } else if(tool==='wall'){
      if(!groundFloor)throw Error('Create a building footprint before placing walls.')
      const wall=makeWall(groundFloor.id,local[0],local[1],Number(groundFloor.meta.ceiling??2.95))
      if(wall.size[0]<.05)throw Error('Wall is too short.')
      project.entities.push(wall);selected=wall.id
    } else if(tool==='room'||tool==='polygon'){
      if(!groundFloor)throw Error('Create a building footprint before drawing rooms.')
      const e=makeRoom(groundFloor,local,'Custom room')
      project.entities.push(e);addRoomWalls(project,groundFloor,local);selected=e.id
    } else if(tool==='zone'||tool==='ceiling'){
      const b=bounds(local),e=entity(tool,tool==='zone'?'Outdoor zone':'Ceiling',base.id,{type:tool==='zone'?'outdoor':'ceiling',polygon:local,size:[b.width,.08,b.depth],position:[0,tool==='ceiling'?Number(groundFloor?.meta.ceiling??2.95):.035,0],color:tool==='ceiling'?'#ded9ca':'#9ba67c',meta:{streaming:tool==='zone'}})
      project.entities.push(e);selected=e.id
    }
    draft=[];cursor=undefined;activeTool='select'
  },'Geometry saved'))viewport?.select(selected)
}
function edit(e:Entity,target:HTMLInputElement|HTMLSelectElement){
  if(!allow(e)){renderInspector();return}
  const key=target.dataset.edit!
  const value=target instanceof HTMLInputElement&&target.type==='checkbox'?target.checked:target instanceof HTMLInputElement&&target.type==='number'?target.valueAsNumber:target.value.trim()
  const [category,field]=key.split('.')
  apply(()=>{
    if(typeof value==='number'&&!Number.isFinite(value))throw Error('Enter a valid number.')
    if(key==='name'){if(!value)throw Error('Enter a name.');e.name=String(value)}
    else if(key==='parent'){const parent=get(project,String(value));if(!parent)throw Error('Choose a valid parent.');reparent(project,e,parent)}
    else if(key==='type'){e.type=String(value)}
    else if(key==='material'){if(String(value) in materialPresets)e.color=materialPresets[String(value)];e.meta.floorMaterial=String(value).toLowerCase()}
    else if(key==='color')e.color=String(value)
    else if(key==='roughness'||key==='metallic')e[key]=Math.max(0,Math.min(1,Number(value)))
    else if(category==='meta'){
      e.meta[field]=value
      if(e.kind==='roof'&&field==='pitch'&&e.polygon)e.size[1]=Math.max(.08,Math.tan(rad(Number(value)))*Math.min(e.size[0],e.size[2])*.5)
    } else if(category==='size'||category==='position'||category==='rotation'||category==='scale'){
      const index=Number(field),next=Number(value)/(['size','position'].includes(category)?scaleUnit():1)
      if(['size','scale'].includes(category)&&next<=0)throw Error('Dimensions and scale must be positive.')
      if(category==='size'&&e.polygon&&index!==1){
        const b=bounds(e.polygon),axis=index===0?0:1,min=axis===0?b.minX:b.minZ,factor=next/(axis===0?b.width:b.depth)
        e.polygon=e.polygon.map(v=>v.map((val,i)=>i===axis?min+(val-min)*factor:val) as Point)
      }
      if(category==='size'&&e.kind==='wall'&&index===0) {
        for(const opening of children(project,e.id).filter(v=>v.kind==='door'||v.kind==='window'))opening.position[0]*=next/e.size[0]
      }
      e[category][index]=next
      if(e.kind==='floor'&&index===1&&category==='size'){
        if(next<2.5)throw Error('Floor height must be at least 2.5 m.')
        const oldHeight=Number(e.meta.ceiling)+Number(e.meta.slab)
        const delta=next-oldHeight
        e.meta.ceiling=next-Number(e.meta.slab)
        for(const part of children(project,e.id).filter(v=>v.kind==='wall'&&Math.abs(v.size[1]-Number(oldHeight-Number(e.meta.slab)))<.01))part.size[1]+=delta
        for(const part of tree(project,e.id).filter(v=>v.kind==='room'))part.size[1]=Number(e.meta.ceiling)
        for(const part of children(project,e.id).filter(v=>v.kind==='slab'&&v.name==='Facade band'))part.position[1]+=delta
        for(const f of above(project,e))f.position[1]+=delta
        for(const roof of children(project,e.parent!).filter(v=>v.kind==='roof'))roof.position[1]+=delta
      }
    }
    if(e.kind==='stair'&&(['type','meta.targetFloor'].includes(key)||e.meta.linked&&['scale.1','size.1'].includes(key))){
      if(key==='type')delete e.meta.targetFloor
      fitLink(project,e)
    }
    if(e.kind==='floor'&&['position.1','size.1'].includes(key))refitBuilding(project,e)
  })
}

async function changes(action:string){
  const [key,arg]=action.split(':')
  const e=current(), floor=ground()
  if(toolActions.has(key)){
    if(key in structures)chooseStructure(key)
    else if(key==='marker')showModal('Interaction marker',`<div class="template-picker">${markerTypes.map(t=>`<button data-structure="marker:${esc(t)}"><span>${icon('map-pin',18)}</span><strong>${esc(t)}</strong></button>`).join('')}</div>`,true)
    else {close();setTool(key)}
    return
  }
  switch(key){
    case 'capital-group':{
      const offset=Number(arg)*25
      showModal(capitalTypes[offset].family,`<div class="template-picker">${capitalTypes.slice(offset,offset+25).map((k,i)=>`<button data-action="capital-type:${offset+i}"><strong>${k.name}</strong><small>${k.id} • ${k.width} × ${k.depth} m • ${k.floors} floors</small></button>`).join('')}</div>`,true)
      break
    }
    case 'capital-type':{
      await save(project)
      const next=capitalBuilding(Number(arg))
      close();useProject(next,next.entities[0].id);break
    }
    case 'kalos-campus':{
      await save(project);const scene=kalosCampus();close();useProject(scene,scene.entities[0].id);break
    }
    case 'core':showAccess(Number(arg||0));break
    case 'generate':{
      const number=(key:string)=>$<HTMLInputElement>('#core-'+key).valueAsNumber
      const next=accessibleBuilding(Number(arg),number('n'),number('h'),$<HTMLSelectElement>('#core-kind').value,number('w'),number('d'))
      await save(project);close();mode='Structure';sidebar='tools';category='';search='';useProject(next)
      toast('Choose a floor to edit it. Use the site plan to see the whole building.');break
    }
    case 'connect-stairs':startConnection('straight');break
    case 'connect-lift':startConnection('elevator');break
    case 'refit':if(allow(e))apply(()=>fitLink(project,e),'Connection fitted');break
    case 'test-lift':{
      const lift=get(project,arg)
      if(!lift||!viewport)break
      activeTool='select';selected=arg;floorId=lift.parent??''
      camera='walk';layout='3d';cutaway=isolateFloor=isolateRoom=exploded=false
      viewport.view('walk',point(world(project,lift),[0,0,0]))
      render()
      await viewport.update(project,{hide:hidden})
      viewport.ride(arg,0,true)
      byId('inspector').scrollTop=0
      toast('Use Ride to in the lift inspector to change floors.')
      break
    }
    case 'ride':{
      if(!e||!viewport)break
      if(isolateFloor||isolateRoom||exploded||layout==='plan'){
        layout='3d';isolateFloor=isolateRoom=exploded=false;render()
        await viewport.update(project,{cutaway,hide:hidden})
      }
      const destination=stops(project,e)[Number(arg)]?.floor
      if(!destination)throw Error('Reconnect the lift before riding.')
      viewport.ride(e.id,Number(arg),camera==='walk')
      if(camera==='walk'){
        floorId=destination.id
        render()
        viewport.renderer.domElement.focus({preventScroll:true})
      }
      toast('Lift to '+destination.name)
      break
    }
    case 'walk-in':{
      const f=floor??project.entities.find(o=>o.kind==='floor')
      if(!viewport||!f?.polygon)break
      const door=tree(project,f.id).find(o=>o.kind==='door'&&get(project,o.parent)?.type==='exterior')
      const b=bounds(f.polygon)
      let where=point(world(project,f),[b.minX+b.width*.5,0,b.minZ+b.depth*.74])
      if(door)where=point(world(project,door),[0,0,1.3])
      camera='walk';layout='3d';cutaway=isolateFloor=isolateRoom=exploded=false
      viewport.view('walk',where);render(true);break
    }
    case 'new-scene':{
      showModal('New outdoor scene',`<label class="field"><span>Scene name</span><input id="scene-name" value="Kalagun compound"></label>
        <div class="field-grid two"><label class="field"><span>Width · m</span><input type="number" id="scene-x" value="42"></label>
        <label class="field"><span>Depth · m</span><input type="number" id="scene-z" value="36"></label></div>
        <p>Your current project will be saved locally.</p><div class="modal-buttons">${button('Create scene','create-scene','plus','primary')}</div>`)
      break
    }
    case 'create-scene':{
      const w=$<HTMLInputElement>('#scene-x').valueAsNumber,d=$<HTMLInputElement>('#scene-z').valueAsNumber
      if(![w,d].every(n=>Number.isFinite(n)&&n>=2&&n<=200))throw Error('Use dimensions between 2 and 200 metres.')
      const p=initialProject($<HTMLInputElement>('#scene-name').value.trim()||'Kalagun compound')
      const site=p.entities[0]
      site.polygon=rect(w,d,-w/2,-d/2);site.size=[w,.15,d]
      await save(project);close();useProject(p,site.id);startScene();break
    }
    case 'scene-add':{
      const rows=(await list()).filter(v=>v.project.id!==project.id&&v.project.entities.some(b=>b.kind==='building'))
      showModal('Place a building',`<p>Bring an editable building into this scene. Drag it to its final location.</p>
        <div class="dialog-options">${styles.map(([name],i)=>button(name,'add-style:'+i,'building-2')).join('')}</div>
        <div class="section-heading"><span>SAVED PROJECTS</span></div>
        <div class="dialog-options">${rows.map(r=>button(r.project.name,'add-local:'+r.id,'house')).join('')||'No other saved buildings.'}</div>`)
      break
    }
    case 'add-style':case 'add-local':{
      const i=Number(arg)
      const source=key==='add-local'?parseProject((await list()).find(v=>v.id===arg)?.project):
        accessibleBuilding(i,styles[i][3],3.15,'Stairs and lift',styles[i][1],styles[i][2])
      if(allow(property())&&apply(()=>{selected=appendBuilding(project,source).id;activeTool='select'},'Drag the new building into place.'))close()
      break
    }
    case 'scene-export':case 'scene-json':{
      const issues=validate(project).filter(v=>v.severity==='error')
      if(issues.length){showValidation();return}
      const snapshot=structuredClone(project),manifest=await sceneManifest(snapshot)
      if(key==='scene-json')download(slug(snapshot.name)+'.scene.json',JSON.stringify(manifest,null,2),'application/json')
      else download(manifest.model,await exportGLB(snapshot,'property',undefined,'standard',manifest),'model/gltf-binary')
      toast('Scene exported in metres');break
    }

    case 'close':close();break
    case 'new':chooseNew();break
    case 'blank':close();useProject(initialProject());setTool('footprint');break
    case 'demo':close();useProject(demo());toast('Kalagun demo opened');break
    case 'projects':await projects();break
    case 'save':window.clearTimeout(saveTimer);await save(project);savedLabel='All changes saved';renderSave();toast('Project saved locally');break
    case 'remove-project':showModal('Delete saved project?',`<p>This removes the saved copy from this browser.</p><div class="modal-buttons">${button('Cancel','projects')}${button('Delete project','remove-confirm:'+arg,'trash-2','danger')}</div>`);break
    case 'remove-confirm':await remove(arg);if(project.id===arg)useProject(initialProject());await projects();toast('Saved project deleted');break
    case 'undo':history(false);break
    case 'redo':history(true);break
    case 'rename-project':showModal('Project settings',`<label class="field"><span>Project name</span><input id="name-project" value="${esc(project.name)}"></label><div class="modal-buttons">${button('Duplicate project','duplicate-project','copy')}${button('Rename project','rename-confirm','check','primary')}</div>`);break
    case 'rename-confirm':{const name=$<HTMLInputElement>('#name-project').value.trim();if(name&&apply(()=>{project.name=name},'Project renamed'))close();break}
    case 'duplicate-project':{const next=snapshot();next.id=id();next.name+=' copy';close();useProject(next);toast('Project duplicated');break}
    case 'sidebar-tools':sidebar='tools';search='';renderLibrary();break
    case 'sidebar-assets':sidebar='assets';search='';renderLibrary();break
    case 'select':setTool('select');break
    case 'move-selection':if(allow(e)){close();setTool('move')}break
    case 'plan-in':planZoom=Math.min(5,planZoom*1.2);renderPlan();renderOverlays();break
    case 'plan-out':planZoom=Math.max(.45,planZoom/1.2);renderPlan();renderOverlays();break
    case 'cutaway':cutaway=!cutaway;render(true);break
    case 'isolate-floor':isolateFloor=!isolateFloor;render(true);break
    case 'isolate-room':if(currentRoom()){isolateRoom=!isolateRoom;isolateFloor=true;cutaway=true;render(true)}break
    case 'visibility':showModal('Workspace visibility',`<div class="dialog-options">${['roof','ceiling','exterior','partition','asset','utility','marker'].map(k=>button((hidden.has(k)?'Show ':'Hide ')+({asset:'furniture',exterior:'exterior walls',partition:'partitions'}[k]??k),'hide-kind:'+k,hidden.has(k)?'eye':'eye-off')).join('')}${button(exploded?'Collapse floors':'Explode floors','explode','layers')}${button(cutaway?'Disable cutaway':'Enable cutaway','cutaway','box-select')}</div>`);break
    case 'hide-kind':if(hidden.has(arg))hidden.delete(arg);else hidden.add(arg);render(true);await changes('visibility');break
    case 'explode':exploded=!exploded;isolateFloor=false;render(true);await changes('visibility');break
    case 'expand':byId('app').classList.toggle('expanded');break
    case 'focus':{
      if(layout==='plan'){planZoom=1.35;renderPlan();renderOverlays()}
      if(e){const p=e.polygon?bounds(e.polygon):null;viewport?.view('focus',p?point(world(project,e),[(p.minX+p.maxX)/2,0,(p.minZ+p.maxZ)/2]):worldPos(project,e))}
      break
    }
    case 'camera-menu':showModal('Camera views',`<div class="dialog-options">${[['perspective','Perspective'],['ortho','Orthographic'],['iso','Isometric'],['top','Top'],['front','Front'],['rear','Rear'],['left','Left'],['right','Right'],['walk','Walkthrough']].map(([k,l])=>button(l,'camera:'+k,k==='walk'?'footprints':'camera')).join('')}</div>`);break
    case 'camera':camera=arg;close();if(layout==='plan'&&viewport)layout='3d';viewport?.view(arg,arg==='walk'&&e?worldPos(project,e):projectCenter());render();break
    case 'floors':showFloors();break
    case 'floor-copy':makeStorey(false,get(project,arg));break
    case 'add-floor':makeStorey(false);break
    case 'basement':makeStorey(true);break
    case 'floor-up':case 'floor-down':{
      const f=get(project,arg);if(!allow(f))break
      const floors=children(project,f.parent??'').filter(v=>v.kind==='floor').sort((a,b)=>a.position[1]-b.position[1])
      const other=floors[floors.indexOf(f)+(key==='floor-up'?1:-1)]
      if(other&&allow(other)){apply(()=>{[f.position[1],other.position[1]]=[other.position[1],f.position[1]]});showFloors()}break
    }
    case 'floor-delete':requestDelete(get(project,arg));break
    case 'floor-hide':case 'floor-lock':{const f=get(project,arg);if(f){const property=key==='floor-hide'?'hidden':'locked';apply(()=>{f[property]=!f[property]});showFloors()}break}
    case 'validate':showValidation();break
    case 'settings':settings();break
    case 'night':night=!night;viewport?.lighting(night,shadows,density);settings();break
    case 'shadows':shadows=!shadows;viewport?.lighting(night,shadows,density);settings();break
    case 'symbols':furnitureSymbols=!furnitureSymbols;renderPlan();settings();break
    case 'dimension-lines':dimensionLines=!dimensionLines;renderPlan();settings();break
    case 'toggle-hide':if(e)apply(()=>{e.hidden=!e.hidden});break
    case 'toggle-lock':if(e)apply(()=>{e.locked=!e.locked});break
    case 'toggle-open':if(allow(e)){if(e.meta.locked){toast('Unlock the door to preview opening.',true);break}apply(()=>{e.meta.open=!e.meta.open})}break
    case 'delete-object':requestDelete(e);break
    case 'delete-confirm':case 'delete-detach':deleteEntity(get(project,arg),key==='delete-detach');break
    case 'duplicate-object':if(allow(e)&&e.parent)apply(()=>{const copies=duplicate(tree(project,e.id),e.parent,[grid,0,grid]);copies[0].name+=' copy';project.entities.push(...copies);selected=copies[0].id;close()},'Selection duplicated');break
    case 'selection-menu':if(e)showModal('Selection actions',`<div class="dialog-options">${button('Move','move-selection','move')}${button('Duplicate','duplicate-object','copy')}${button('Save as prefab','prefab-save','boxes')}${button('Copy to another floor','copy-to-floor','layers')}${e.kind==='room'?button('Divide room','split-room','square-split-horizontal')+button('Merge room','merge-room','grid-2x2'):''}${e.kind==='floor'?button('Recognize rooms','recognize','scan-line')+button('Add unit','add-unit','house'):''}${button('Delete','delete-object','trash-2')}</div>`);break
    case 'add-unit':if(allow(floor)) {apply(()=>{const f=entity('unit','New unit',floor.id,{polygon:structuredClone(floor.polygon),meta:{access:'private',occupancy:'vacant'}});project.entities.push(f);selected=f.id});close()}break
    case 'boundary':if(e?.polygon)showModal('Edit boundary',`<label class="field"><span>One X, Z coordinate pair per line (metres, parent-local geometry)</span><textarea id="boundary-values" rows="8">${e.polygon.map(v=>v.join(', ')).join('\n')}</textarea></label><div class="modal-buttons">${button('Apply boundary','boundary-confirm','check','primary')}</div>`);break
    case 'boundary-confirm':if(allow(e)){const polygon=$<HTMLTextAreaElement>('#boundary-values').value.trim().split(/\n+/).map(line=>line.trim().split(/[,\s]+/).map(Number));if(polygon.every(v=>v.length===2)&&apply(()=>applyFootprint(e,polygon as Point[]),'Boundary updated'))close();else if(polygon.some(v=>v.length!==2))toast('Each line needs an X and a Z coordinate.',true)}break
    case 'copy-to-floor':if(e)showModal('Copy to floor',`<div class="dialog-options">${project.entities.filter(f=>f.kind==='floor'&&f!==floor).map(f=>button(f.name,'copy-target:'+f.id,'layers')).join('')||'<p>Add another floor first.</p>'}</div>`);break
    case 'copy-target':{const f=get(project,arg);if(e&&allow(f)&&apply(()=>{const copies=duplicate(tree(project,e.id),f.id);project.entities.push(...copies);floorId=f.id;selected=copies[0].id},'Selection copied to floor'))close();break}
    case 'prefabs':showModal('Reusable prefabs',`<div class="dialog-options">${button('Save selection as prefab','prefab-save','plus')}${project.prefabs.map((v,i)=>button(v.name,'prefab-add:'+i,'boxes')).join('')||'<p>Saved prefabs appear here.</p>'}</div>`);break
    case 'prefab-save':if(e)showModal('Save prefab',`<label class="field"><span>Prefab name</span><input id="prefab-name" value="${esc(e.name)}"></label><div class="modal-buttons">${button('Save prefab','prefab-confirm','save','primary')}</div>`);break
    case 'prefab-confirm':if(e&&apply(()=>{const name=$<HTMLInputElement>('#prefab-name').value.trim()||e.name;const entries=structuredClone(tree(project,e.id));entries[0].position=[0,0,0];project.prefabs.push({name,entries})},'Prefab saved'))close();break
    case 'prefab-add':{const prefab=project.prefabs[Number(arg)], parent=currentRoom()??floor??property();if(prefab&&allow(parent)&&apply(()=>{const entries=duplicate(prefab.entries,parent.id,[grid,0,grid]);project.entities.push(...entries);selected=entries[0].id},'Prefab inserted'))close();break}
    case 'split-room':if(allow(e)&&e.kind==='room'&&e.polygon&&floor){
      const b=bounds(e.polygon)
      if(e.polygon.length!==4){toast('Divide supports rectangular rooms.',true);break}
      if(apply(()=>{
        const second=makeRoom(floor,rect(b.width/2,b.depth,b.minX+b.width/2,b.minZ),e.type,e.parent??floor.id);second.name=e.name+' B'
        applyFootprint(e,rect(b.width/2,b.depth,b.minX,b.minZ));project.entities.push(second);addRoomWalls(project,floor,e.polygon!)
        for(const child of children(project,e.id)){const q=localPoint(project,e,worldPos(project,child));if(q[0]>b.minX+b.width/2)reparent(project,child,second)}
      },'Room divided'))close()
      break
    }
    case 'merge-room':if(e?.kind==='room'&&floor)showModal('Merge adjoining room',`<div class="dialog-options">${tree(project,floor.id).filter(v=>v.kind==='room'&&v!==e).map(v=>button(v.name,'merge-target:'+v.id,'grid-2x2')).join('')}</div>`);break
    case 'merge-target':{
      const other=get(project,arg)
      if(!allow(e)||!allow(other)||!e.polygon||!other.polygon||!floor)break
      const a=bounds(e.polygon),b=bounds(other.polygon),lo=Math.min(a.minX,b.minX),hi=Math.max(a.maxX,b.maxX),z0=Math.min(a.minZ,b.minZ),z1=Math.max(a.maxZ,b.maxZ)
      if(e.polygon.length!==4||other.polygon.length!==4||Math.abs((hi-lo)*(z1-z0)-area(e.polygon)-area(other.polygon))>.015||(![a.maxX-b.minX,b.maxX-a.minX,a.maxZ-b.minZ,b.maxZ-a.minZ].some(n=>Math.abs(n)<.015))){toast('Select two adjoining rooms that form a rectangle.',true);break}
      if(apply(()=>{
        const joined=rect(hi-lo,z1-z0,lo,z0)
        for(const child of children(project,other.id))reparent(project,child,e)
        const shared=children(project,floor.id).filter(w=>{
          if(w.kind!=='wall'||w.type==='exterior')return false
          const mat=world(project,w), u=point(mat,[.01,0,0]),v=point(mat,[w.size[0]-.01,0,0])
          const isInside=(p:Vec)=>p[0]>lo+.015&&p[0]<hi-.015&&p[2]>z0+.015&&p[2]<z1-.015
          return isInside(u)&&isInside(v)
        }).flatMap(w=>tree(project,w.id).map(v=>v.id))
        project.entities=project.entities.filter(v=>v!==other&&!shared.includes(v.id));applyFootprint(e,joined)
      },'Rooms merged'))close();break
    }
    case 'recognize':if(allow(floor)){
      const walls=children(project,floor.id).filter(e=>e.kind==='wall'), segments=walls.map(w=>{
        const a:[number,number]=[w.position[0],w.position[2]],b:[number,number]=[a[0]+w.size[0]*Math.cos(rad(w.rotation[1])),a[1]-w.size[0]*Math.sin(rad(w.rotation[1]))]
        return [a,b] as [Point,Point]
      })
      const same=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.025
      const polygons:Point[][]=[]
      while(segments.length){
        const chain=[...segments.shift()!]
        for(let i=0;i<60&&!same(chain[0],chain.at(-1)!);i++){
          const at=chain.at(-1)!,index=segments.findIndex(([a,b])=>same(at,a)||same(at,b))
          if(index===-1)break
          const [a,b]=segments.splice(index,1)[0];chain.push(same(at,a)?b:a)
        }
        if(same(chain[0],chain.at(-1)!)){chain.pop();if(validPolygon(chain))polygons.push(chain)}
      }
      if(!polygons.length){toast('No simple closed wall loop found.',true);break}
      if(apply(()=>{for(const p of polygons){const r=makeRoom(floor,p,'Recognized room');project.entities.push(r);selected=r.id}},`${polygons.length} room polygons recognized`))close()
      break
    }
    case 'furnish':showFurnish();break
    case 'furnish-preview':case 'furnish-apply':{
      const room=currentRoom();if(!allow(room))break
      const required=$<HTMLSelectElement>('#furnish-required').value, density=$<HTMLSelectElement>('#furnish-density').value
      const names=[...roomPresets[$<HTMLSelectElement>('#furnish-preset').value]]
      if(density==='light')names.splice(2)
      if(density==='dense')names.push('Potted plant','Side table')
      if(required&&!names.includes(required))names.push(required)
      const seed=$<HTMLInputElement>('#furnish-seed').valueAsNumber||1,condition=$<HTMLSelectElement>('#furnish-condition').value
      if(key==='furnish-preview'){
        const proposed=snapshot(), n=furnish(proposed,get(proposed,room.id)!,names,seed,condition)
        byId('furnish-summary').textContent=`${n} of ${names.length} objects fit the room layout.`
      }else if(apply(()=>{const count=furnish(project,room,names,seed,condition);if(!count)throw Error('No clear placements were found. Try a lighter arrangement.')},'Furnishings added'))close()
      break
    }
    case 'route':{
      const room=currentRoom();if(!room){toast('Select a starting room first.',true);break}
      showModal('Room connectivity',`<p>From ${esc(room.name)}. Choose a destination.</p><div class="dialog-options">${project.entities.filter(e=>e.kind==='room'&&e!==room).map(v=>button(v.name,'route-to:'+v.id,'route')).join('')}</div><p id="route-result" aria-live="polite"></p>`);break
    }
    case 'route-to':{const r=currentRoom(), path=r?route(project,r.id,arg):null;byId('route-result').textContent=path?path.map(v=>get(project,v)?.name).join(' → '):'No unlocked route connects these rooms.';break}
    case 'import':showModal('Import into workspace',`<div class="export-list">${button('Open portable project bundle','pick-project','folder','export-option')}${button('Import World Blueprint footprint','pick-world','grid-2x2','export-option')}${button('Import calibrated GLB asset','pick-glb','box','export-option')}${button('Import character or vehicle reference','pick-ref','footprints','export-option')}</div>`);break
    case 'pick-project':case 'pick-world':case 'pick-glb':case 'pick-ref':
      file.value='';file.accept=/glb|ref/.test(key)?'.glb':'.json';fileAction=key;file.click();break
    case 'export':showExport();break
    case 'game-assets':showGameAssets();break
    case 'export-project':download(slug(project.name)+'.kok-project.json',JSON.stringify(project,null,2),'application/json');toast('Project bundle downloaded');break
    case 'export-svg':download(slug(floor?.name??project.name)+'.svg',planSvg(project,{floor:floor?.id,grid,furniture:furnitureSymbols,dimensions:true,showIds:false}),'image/svg+xml');toast('SVG floor plan downloaded');break
    case 'export-json':{
      if($<HTMLSelectElement>('#scope').value==='property'){await changes('scene-json');break}
      const errors=validate(project).filter(issue=>issue.severity==='error')
      if(errors.length)throw Error('Resolve '+errors.length+' validation errors before exporting.')
      const b=currentBuilding(),profile=$<HTMLSelectElement>('#export-profile').value
      const path=slug(b?.name??project.name)
      download(path+'.kok-building.json',JSON.stringify(blueprint(project,b?.id,{complete:path+'-'+profile+'.glb'}),null,2),'application/json');toast('Validated blueprint downloaded');break
    }
    case 'export-glb':{
      if($<HTMLSelectElement>('#scope').value==='property'){await changes('scene-export');break}
      const errors=validate(project).filter(issue=>issue.severity==='error')
      if(errors.length)throw Error('Resolve '+errors.length+' validation errors before exporting.')
      const scope=$<HTMLSelectElement>('#scope').value as Scope,profile=$<HTMLSelectElement>('#export-profile').value
      const target=({building:currentBuilding(),exterior:currentBuilding(),floor,room:currentRoom(),furniture:currentRoom(),object:e,prefab:e} as Partial<Record<Scope,Entity>>)[scope]
      if(!target&&!['property','furniture','exterior'].includes(scope))throw Error('Select the '+scope+' to export first.')
      let source=project,targetId=target?.id
      if(scope==='prefab'){
        const prefab=project.prefabs.find(v=>v.name===e?.name)??project.prefabs.at(-1)
        if(!prefab)throw Error('Save a prefab before exporting.')
        source=initialProject(prefab.name);source.assets=project.assets
        const entries=duplicate(prefab.entries,source.entities[0].id);source.entities.push(...entries);targetId=entries[0].id
      }
      const feedback=byId('export-feedback')
      feedback.textContent='Generating and reimporting GLB…'
      const trigger=modal.querySelector<HTMLButtonElement>('[data-action="export-glb"]')!;trigger.disabled=true
      try{
        const buffer=await exportGLB(source,scope,targetId,profile)
        download(slug(target?.name??project.name)+(scope==='exterior'?'-exterior':'')+'-'+profile+'.glb',buffer,'model/gltf-binary')
        feedback.textContent='GLB verified · '+formatNumber(buffer.byteLength/1024,1)+' KB';toast('GLB exported and reimported successfully')
      }finally{trigger.disabled=false}
      break
    }
  }
}

let lastPointer:[number,number]=[0,0]
app.addEventListener('click',async event=>{
  const target=event.target as HTMLElement
  const control=target.closest<HTMLElement>('button,[data-id]')
  if(control?.dataset.action){
    try{await changes(control.dataset.action)}catch(error){toast((error as Error).message,true);if(modal.open&&document.querySelector('#export-feedback'))byId('export-feedback').textContent=(error as Error).message}
    return
  }
  if(control?.dataset.mode){setMode(control.dataset.mode);return}
  if(control?.dataset.layout){layout=control.dataset.layout;if(layout!=='plan'&&!viewport){layout='plan';toast('WebGL is unavailable in this browser.',true)}render();return}
  if(control?.dataset.gameBuilding){
    const spec=gameBuildings.find(item=>item.key===control.dataset.gameBuilding)
    if(spec){close();useProject(createGameBuilding(spec));toast(spec.name+' opened')}
    return
  }
  if(control?.dataset.template!==undefined){close();useProject(fromTemplate(Number(control.dataset.template)));toast('Building template opened');return}
  if(control?.dataset.asset){startAsset(control.dataset.asset);return}
  if(control?.dataset.structure){const [key,type]=control.dataset.structure.split(':');close();if(type==='elevator')startConnection(type);else setTool(key,type);return}
  if(control?.dataset.project){
    try{const row=(await list()).find(v=>v.id===control.dataset.project);if(row){close();useProject(parseProject(row.project));toast('Project reopened')}}catch(error){toast((error as Error).message,true)}
    return
  }
  if(control?.dataset.floor){floorId=control.dataset.floor;selected=floorId;isolateRoom=false;close();viewport?.view('perspective',projectCenter());render(true);return}
  if(control?.dataset.toggle){const key=control.dataset.toggle;if(collapsed.has(key))collapsed.delete(key);else collapsed.add(key);renderOutliner();return}
  if(control?.dataset.issue){close();selectEntity(control.dataset.issue);await changes('focus');return}
  const planTarget=target.closest<SVGSVGElement>('#plan svg')
  if(planTarget&&!(target as HTMLElement).dataset.vertex){
    lastPointer=[event.clientX,event.clientY]
    onPlanLocation(svgPoint(planTarget,event.clientX,event.clientY),planTarget,target)
    return
  }
  if(control?.dataset.id)selectEntity(control.dataset.id)
})
app.addEventListener('input',event=>{
  const input=event.target as HTMLInputElement
  if(input.id==='library-search'){search=input.value;libraryResults()}
  if(input.id==='hierarchy-search'){
    hierarchySearch=input.value
    const start=input.selectionStart;renderOutliner()
    const next=$<HTMLInputElement>('#hierarchy-search');next.focus();if(start!==null)next.setSelectionRange(start,start)
  }
  if(input.id==='projects-search')document.querySelectorAll<HTMLElement>('[data-project-row]').forEach(v=>{v.hidden=!v.dataset.projectRow?.includes(input.value.toLowerCase())})
})
app.addEventListener('change',event=>{
  const input=event.target as HTMLInputElement|HTMLSelectElement
  if(input.dataset.anchor){
    const key=input.dataset.anchor,value=Number(input.value)
    if(['worldX','worldY','worldZ'].includes(key)&&Number.isFinite(value)&&allow(property()))apply(()=>{property().meta[key]=value})
    return
  }
  if(input.dataset.edit){const e=current();if(e)edit(e,input);return}
  if(input.id==='choose-floor'){
    floorId=input.value;selected=floorId||property().id;isolateRoom=false;isolateFloor=Boolean(floorId);cutaway=isolateFloor;planZoom=1
    viewport?.view(camera,projectCenter());render(true)
  }
  if(input.id==='asset-category'){category=input.value==='All in mode'?'':input.value;libraryResults()}
  if(input.id==='setting-grid'){grid=Number(input.value);renderPlan();renderOverlays();renderStatus()}
  if(input.id==='setting-unit'){display=input.value;render()}
  if(input.id==='setting-placement')placement=input.value
  if(input.id==='setting-density'){density=Number(input.value);viewport?.lighting(night,shadows,density)}
})
app.addEventListener('pointerdown',event=>{
  const target=event.target as HTMLElement, e=current()
  if(activeTool==='select'&&target.dataset.vertex!==undefined&&e?.polygon&&allow(e)){event.preventDefault();vertexDrag=Number(target.dataset.vertex);dragDraft=structuredClone(e.polygon)}
})
app.addEventListener('pointermove',event=>{
  const svg=event.target instanceof Element?event.target.closest<SVGSVGElement>('#plan svg'):null
  if(!svg)return
  const q=svgPoint(svg,event.clientX,event.clientY)
  const e=current()
  if(vertexDrag!==null&&e?.polygon&&dragDraft){
    const np=localPoint(project,e,[q[0],worldPos(project,e)[1],q[1]])
    dragDraft[vertexDrag]=[snap(np[0]),snap(np[2])]
    const saved=e.polygon;e.polygon=dragDraft;renderPlan();e.polygon=saved
  }else if(draft.length){cursor=[snap(q[0]),snap(q[1])];renderPlan()}
})
document.addEventListener('pointerup',()=>{
  if(vertexDrag!==null&&dragDraft){
    const e=current(),next=dragDraft
    vertexDrag=null;dragDraft=null
    if(e&&validPolygon(next))apply(()=>applyFootprint(e,next))
    else {renderPlan();toast('This vertex would make an invalid polygon.',true)}
  }
})
app.addEventListener('dblclick',event=>{
  if((event.target as Element).closest('#plan svg')&&['polygon','parcel','zone','ceiling','building','footprint'].includes(activeTool))finishDraw()
})
document.addEventListener('keydown',event=>{
  if(modal.open)return
  const target=event.target as HTMLElement
  if(['INPUT','TEXTAREA','SELECT'].includes(target.tagName))return
  if(event.key==='Escape'){if(camera==='walk'){camera='perspective';viewport?.view(camera,projectCenter())}setTool('select');return}
  if(event.key==='Enter'&&draft.length>=2){event.preventDefault();finishDraw();return}
  if(event.key==='/'){event.preventDefault();byId('library-search').focus();return}
  if(event.key==='Delete'){requestDelete(current());return}
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'){event.preventDefault();history(event.shiftKey)}
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='s'){event.preventDefault();void changes('save')}
})
file.addEventListener('change',async()=>{
  const source=file.files?.[0];if(!source)return
  try{
    if(fileAction==='pick-project'){
      const next=parseProject(JSON.parse(await source.text()));close();useProject(next);toast('Project bundle imported')
    } else if(fileAction==='pick-world'){
      const json=JSON.parse(await source.text())
      const candidates=Array.isArray(json?.objects)?json.objects.filter((v:{category?:string})=>v?.category==='building'):[]
      if(candidates.length>1){
        showModal('Choose a World Blueprint footprint',`<div class="dialog-options">${candidates.map((v:{name?:string;id:string},i:number)=>button(v.name??v.id,'', 'building-2').replace('data-action=""','data-world-index="'+i+'"')).join('')}</div>`,true)
        showModalWorld(json,candidates)
      } else importWorld(json)
    } else {
      if(source.size>18*1024*1024)throw Error('Use a calibrated GLB under 18 MB for local storage.')
      const buffer=await source.arrayBuffer()
      if(buffer.byteLength<12||new DataView(buffer).getUint32(0,true)!==0x46546c67)throw Error('Choose a valid binary glTF (.glb) asset.')
      const gltf=await new GLTFLoader().parseAsync(buffer,'')
      const dimensions=new Box3().setFromObject(gltf.scene).getSize(new Vector3()).toArray().map(v=>Math.max(.01,v)) as Vec
      if(dimensions.some(v=>!Number.isFinite(v)))throw Error('The GLB has no visible geometry.')
      const uri=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(reader.error);reader.readAsDataURL(new Blob([buffer],{type:'model/gltf-binary'}))})
      const parent=mode==='Scene'?property():currentRoom()??ground()??property()
      const isReference=fileAction==='pick-ref'
      if(allow(parent)&&apply(()=>{
        const assetId=id(),e=entity('asset',source.name.replace(/\.glb$/i,''),parent.id,{type:'glb',size:dimensions,position:localPoint(project,parent,projectCenter()),meta:{assetId,reference:isReference,category:'Custom',collision:'none'}})
        if(mode==='Scene')e.position[1]=0
        project.assets[assetId]=uri;project.entities.push(e);selected=e.id
      },isReference?'Reference imported for editor inspection':'GLB imported. Calibrate its size and pivot in the Inspector.'))close()
    }
  }catch(error){toast((error as Error).message,true)}
})
function showModalWorld(data:unknown,candidates:{id:string}[]){
  modal.querySelectorAll<HTMLElement>('[data-world-index]').forEach(button=>button.addEventListener('click',()=>importWorld(data,candidates[Number(button.dataset.worldIndex)].id)))
}
function importWorld(data:unknown,key?:string){
  try{
    const source=worldBuilding(data,key)
    if(apply(()=>{
      const {building,floor}=buildOn(project,source.name,source.polygon)
      Object.assign(building.meta,source.metadata);floorId=floor.id;selected=building.id
      for(const [a,b] of edges(source.polygon))project.entities.push(makeWall(floor.id,a,b,2.95,.2,'exterior'))
    },'World Blueprint footprint imported')){close();viewport?.view(camera,projectCenter())}
  }catch(error){toast((error as Error).message,true)}
}

viewport?.view('perspective',projectCenter())
render(true)
void list().then(saved=>{if(saved[0]&&!undo.length)useProject(parseProject(saved[0].project));else scheduleSave()}).catch(()=>{savedLabel='Local storage unavailable';renderSave()})
if(import.meta.env.PROD&&'serviceWorker' in navigator)void navigator.serviceWorker.register('./sw.js').catch(()=>{})
