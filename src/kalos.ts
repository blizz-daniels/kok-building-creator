import {
  addOpening,
  edges,
  entity,
  floorEntity,
  makeRoom,
  makeWall,
  rect,
  tree,
  type Point,
  type Project,
  type Entity,
  type Vec,
} from './model'
import { assetEntity, assetByName, buildOn, initialProject } from './catalog'
import { connector } from './access'

export const kalosStyles = [
  ['Mega Park • Car park', 52, 44, 6, '#a49f94', '#f39933', 'Transport'],
  ['Kalos Grand • Hotel', 42, 26, 9, '#f0d8b0', '#924928', 'Hospitality'],
  ['Kala House • Corporate', 32, 28, 12, '#154852', '#5fb2b5', 'Commercial'],
] as const

function tools(p: Project, f: Entity) {
  function push(e: Entity) {
    p.entities.push(e)
    return e
  }
  function prop(name: string, x: number, z: number, y = 0, size?: Vec, color?: string, angle = 0) {
    const e = assetEntity(assetByName(name)!, f.id, [x, y, z])
    if (size) e.size = size
    if (color) e.color = color
    e.rotation[1] = angle
    return push(e)
  }
  function block(name: string, x: number, z: number, w: number, d: number, h: number, color: string, y = 0) {
    return push(
      entity('slab', name, f.id, {
        polygon: rect(w, d, -w / 2, -d / 2),
        position: [x, y + h, z],
        size: [w, h, d],
        color,
        meta: { collision: h < 0.09 ? 'none' : 'static', proxy: 'box' },
      }),
    )
  }
  function mark(label: string, x: number, z: number, type = 'NPC spawn') {
    return push(
      entity('marker', label, f.id, {
        type,
        position: [x, 0.06, z],
        size: [0.37, 0.72, 0.37],
        color: '#f89832',
        meta: { story: label, interaction: type },
      }),
    )
  }
  return { push, prop, block, mark }
}
export function kalosBuilding(index: number, count: number, rise: number, access: string, w: number, d: number) {
  const [name, , , , paint, trim, use] = kalosStyles[index]
  const park = index === 0,
    hotel = index === 1
  if (w < (park ? 40 : 26) || d < (park ? 40 : 21))
    throw Error(
      park
        ? 'Use at least 40 × 40 m for the vehicle aisles.'
        : 'The guest wing and lift lobby need at least 26 × 21 m.',
    )
  const p = initialProject(name),
    site = p.entities[0]
  site.meta.district = 'Kalos City'
  site.polygon = rect(w + 14, d + 20, -7, -7)
  site.size = [w + 14, 0.16, d + 20]
  const { building, floor } = buildOn(p, name, rect(w, d), [0, 0, 0], use)
  building.size[1] = count * rise
  building.meta.archetype = name
  const floors: Entity[] = []
  const bays = Math.floor((w - 27) / 2.75)
  const meeting = Math.min(3, count - 1)
  for (let i = 0; i < count; i++) {
    const f = i ? floorEntity(building, 'Level ' + i, i * rise) : floor
    if (i) p.entities.push(f)
    floors.push(f)
    f.name = park
      ? 'P' + (i + 1) + (i === meeting ? ' • Investor rendezvous' : ' • Parking')
      : !i
        ? hotel
          ? 'Arrivals • Lobby'
          : 'Public atrium'
        : hotel
          ? i === count - 1
            ? 'Penthouse suites'
            : 'Rooms ' + i + '01 – ' + i + '04'
          : i === count - 1
            ? 'Executive floor'
            : 'Office floor ' + i
    f.meta.ceiling = rise - 0.2
    f.size[1] = rise
    f.meta.occupancy = use
    const { push, prop, block, mark } = tools(p, f)
    function wall(a: Point, b: Point, out = false, height = rise - 0.2) {
      const m = makeWall(f.id, a, b, height, 0.18, out ? 'exterior' : 'partition')
      m.color = out ? paint : '#e4ddc8'
      return push(m)
    }
    function door(m: Entity, t: number, wide = 1.16) {
      const ext = m.type === 'exterior'
      const e = addOpening(m, 'door', t, ext ? 'Glass storefront door' : 'Interior door')
      e.size = [wide, 2.24, 0.11]
      e.meta.slide = ext
      e.meta.locked = false
      return push(e)
    }
    function room(x: number, z: number, width: number, depth: number, label: string, color: string) {
      const e = makeRoom(f, rect(width, depth, x, z), label)
      e.color = color
      return push(e)
    }
    if (park) {
      room(0, 0, 8, d, 'Passenger core', '#d1cdc2')
      room(8, 0, w - 8, d, 'Parking deck ' + (i + 1), '#666b6c')
      const divider = wall([8, 0], [8, d])
      for (const z of [4, d - 4]) door(divider, z, 1.65)
      for (const [j, [a, b]] of edges(rect(w, d)).entries()) if (j !== 2) wall(a, b, true, 1.03)
      const lobby = wall([0, d], [8, d], true)
      if (!i) door(lobby, 4, 2)
      const drive = w - 10
      if (i) wall([8, d], [w, d], true, 1.03)
      else {
        wall([8, d], [drive - 4.5, d], true, 1.03)
        wall([drive + 4.5, d], [w, d], true, 1.03)
        mark('Vehicle entry', drive, d - 0.8, 'Building entrance')
        prop('Guardhouse', drive - 5.9, d - 1.6)
      }
      for (const z of [0, d]) {
        block('Concrete fascia', w / 2, z, w + 0.5, 0.54, 0.42, '#383f43', rise - 0.42)
        block('Safety stripe', w / 2, z, w + 0.55, 0.56, 0.14, trim, rise - 0.4)
        for (let j = 0; j <= 6; j++) {
          const x = (w * j) / 6
          if (!i && z === d && Math.abs(x - drive) < 4.7) continue
          block('Deck pier', x, z, 0.56, 0.62, rise, j === 0 || j === 6 ? trim : '#b8b6af')
        }
      }
      for (const x of [0, w]) {
        block('Long beam', x, d / 2, 0.5, d, 0.5, '#404749', rise - 0.5)
        for (let j = 1; j < 5; j++) block('Deck pier', x, (d * j) / 5, 0.55, 0.55, rise, '#b8b6af')
      }
      for (let k = 0; k < bays; k++)
        for (const z of [3.3, d / 2 - 2.65, d / 2 + 2.65]) {
          const bay = prop('Parking bay', 26.5 + 2.75 * k, z, 0.035, [2.68, 0.02, 5], '#727777')
          bay.meta.collision = 'none'
          const rank = z===3.3?0:z<d/2?1:2
          if ((i+2*k+rank)%5<2 && !(i===meeting&&k===0))
            prop('Parked saloon',26.5+2.75*k,z,.057,undefined,['#ad4528','#fff2d6','#303844','#2e7583','#d7ab5e'][(3*i+k+rank)%5],rank===1?180:0)
          bay.name = 'P' + (i + 1) + ' • Bay ' + (1 + k + (z === 3.3 ? 0 : z < d / 2 ? bays : 2 * bays))
        }
      for (let k = 0; k < bays; k += 3)
        block('Structural column', 25.12 + 2.75 * k, d / 2, 0.38, 0.44, rise, '#f8a636')
      if (i === meeting) {
        mark('Investor meeting • IK’s contact', w - 5, d - 10)
        mark('Reggie • meeting', w - 6, d - 8, 'Player spawn')
        mark('Charles • meeting', w - 4, d - 8, 'Player spawn')
        mark('Ambush • pillar', 25.8, d / 2 - 3)
        mark('Escape • stair door', 9, d - 4, 'Building exit')
      }
      continue
    }
    const split = d * 0.38,
      n = i ? 4 : 2,
      unit = w / n
    room(
      0,
      split,
      w,
      d - split,
      !i ? 'Welcome hall' : hotel ? 'Guest lounge' : 'Collaboration floor',
      hotel ? '#c4a482' : '#a9bbba',
    )
    const partition = wall([0, split], [w, split])
    for (let j = 0; j < n; j++) {
      if (j) wall([j * unit, 0], [j * unit, split])
      const mid = (j + 0.5) * unit
      door(partition, mid)
      const label = !i
        ? j
          ? hotel
            ? 'Restaurant'
            : 'Client services'
          : hotel
            ? 'Concierge'
            : 'Security'
        : hotel
          ? 'Suite ' + i + '0' + (j + 1)
          : j === 3
            ? 'Boardroom'
            : 'Office ' + (j + 1)
      room(j * unit, 0, unit, split, label, hotel ? '#dfc4a4' : '#b8c9c7')
      if (hotel && i) {
        prop('Queen-size bed', mid - 1.35, 2)
        prop('Bedside cabinet', mid + 0.1, 1.35)
        prop('Wardrobe', mid + unit * 0.32, 1)
        prop('Armchair', mid + unit * 0.29, split - 1.65)
        prop('Office desk', mid - unit * 0.32, split - 1)
        mark('Suite ' + i + '0' + (j + 1), mid - 1.3, 3.5, 'Sleeping position')
      } else if ((j === 3 && !hotel) || (hotel && j)) {
        prop('Dining table', mid, 3.1, 0, [unit * 0.52, 0.78, 1.7], '#77452d')
        for (const side of [-1, 1])
          for (const col of [-1, 0, 1])
            prop(
              'Dining chair',
              mid + col * unit * 0.18,
              3.1 + side * 1.26,
              0,
              undefined,
              undefined,
              side < 0 ? 180 : 0,
            )
      } else {
        for (const x of [mid - unit * 0.24, mid + unit * 0.24]) {
          const desk = prop('Office desk', x, 2.8)
          prop('Office chair', x, 1.94)
          prop('Desktop computer', 0, 0, 0.75).parent = desk.id
        }
      }
    }
    for (const [side, [a, b]] of edges(rect(w, d)).entries()) {
      const m = wall(a, b, true),
        len = m.size[0],
        num = side % 2 ? 4 : 8
      if (!i && side === 2) door(m, w / 2, 3.3)
      for (let j = 0; j < num; j++) {
        if (!i && side === 2 && (j === 3 || j === 4)) continue
        const e = addOpening(m, 'window', ((j + 0.5) * len) / num, 'Sliding window')
        e.color = trim
        e.position[1] = hotel ? 0.62 : 0.18
        e.size = [(len / num) * (hotel ? 0.69 : 0.925), rise - e.position[1] - 0.39, 0.11]
        push(e)
      }
    }
    const edge = hotel ? 1.4 : 0.36
    block('Ribbon', w / 2, d, w + edge * 2, edge * 2, 0.25, hotel ? '#f8e1b1' : '#123c4b', rise - 0.26)
    for (const x of [0, w]) block('Corner blade', x, d / 2, 0.48, d + 0.25, 0.31, trim, rise - 0.32)
    for (let j = 0; j <= 8; j++) {
      if (!i && j === 4) continue
      block(
        hotel ? 'Sun screen' : 'Curtain wall fin',
        (w * j) / 8,
        d + 0.16,
        hotel ? 0.54 : 0.18,
        hotel ? 1.65 : 0.79,
        rise,
        hotel ? (j % 2 ? trim : '#e8c892') : j % 4 ? '#71a9ae' : '#d6c994',
      )
    }
    if (!i) {
      prop('Reception counter', w * 0.34, d * 0.7, 0, [4.5, 1.1, 0.9])
      mark(hotel ? 'Concierge' : 'Front desk', w * 0.34, d * 0.7 - 1)
      mark(hotel ? 'Hotel arrival • phone call' : 'Corporate lobby', w * 0.52, d - 3, 'Player spawn')
      block('Porte cochère', w / 2, d + 2.7, 13, 6, 0.34, trim, rise - 0.47)
      for (const s of [-1, 1]) block('Portico', w / 2 + s * 5.5, d + 5, 0.52, 0.52, rise - 0.42, paint)
      if (hotel) mark('Chauffeur pickup', w / 2, d + 7.4, 'Building exit')
    } else if (!hotel)
      for (const t of [0.36, 0.58, 0.8]) {
        prop('Office desk', t * w, d * 0.58)
        prop('Office chair', t * w, d * 0.58 - 0.84)
      }
    for (const x of [0.68, 0.87]) {
      prop('Three-seater couch', x * w, d * 0.8)
      prop('Coffee table', x * w, d * 0.8 + 1.25)
      prop('Flower bed', x * w + 1.75, d * 0.8)
    }
  }
  if (count > 1 && access !== 'Lift only')
    for (const f of floors.slice(0, -1))
      p.entities.push(
        connector(p, f, 'straight', [2.1, 0, d * 0.68], 1.86, Math.max(5, Math.ceil(rise / 0.175) * 0.24)),
      )
  if (count > 1 && access !== 'Stairs only')
    p.entities.push(connector(p, floor, 'elevator', [5.6, 0, d * 0.51], 2.5, 2.6))
  const sign=tools(p,building).prop('Entrance marquee',w/2,d+(hotel?1.68:.65),count*rise-.35,[hotel?20:17,2.75,.37],park?'#cc591f':hotel?'#79352b':'#123d48')
  sign.meta.inscription=park?'MEGA PARK':hotel?'KALOS GRAND':'KALA HOUSE'
  if (park) {
    for (const [k, f] of floors.slice(0, -1).entries()) {
      const r = connector(p, f, 'ramp', [k % 2 ? 19.8 : 12.3, 0, d / 2], 6.9, d - 15)
      r.rotation[1] = k % 2 ? 0 : 180
      r.name = 'Drive P' + (k + 1) + ' – P' + (k + 2)
      r.color = '#666c70'
      r.meta.grade = rise / (d - 15)
      p.entities.push(r)
    }
  } else {
    const y = rise * count
    p.entities.push(
      entity('roof', 'Roof cap', building.id, {
        polygon: rect(w, d),
        size: [w, 0.2, d],
        position: [0, y - 0.2, 0],
        type: 'flat',
        color: trim,
        meta: { overhang: 0.3 },
      }),
    )
    const { block } = tools(p, building)
    block('Lift overrun', 5.6, 0.51 * d, 4.6, 4, 2.1, paint, y)
    block('Crown', w * 0.57, d * 0.48, w * 0.48, d * 0.5, 2.4, paint, y)
    block('Crown cap', w * 0.57, d * 0.48, w * 0.49, d * 0.52, 0.32, trim, y + 2.4)
  }
  return p
}
export function kalosCampus() {
  const p = initialProject('Kalos • Opening district'),
    site = p.entities[0]
  site.polygon = rect(172, 88)
  site.size = [172, 0.16, 88]
  site.color = '#73865b'
  site.meta.district = 'Kalos City'
  const { prop, block, mark } = tools(p, site)
  for (const [k, [, , , n]] of kalosStyles.entries()) {
    const [, w, d] = kalosStyles[k]
    const source = kalosBuilding(k, n, 3.15, 'Stairs and lift', w, d)
    const b = source.entities.find((e) => e.kind === 'building')!
    b.position = (
      [
        [70, 0, 9],
        [9, 0, 23],
        [132, 0, 23],
      ] as Vec[]
    )[k]
    b.parent = site.id
    b.meta.worldBuildingId = b.id
    p.entities.push(...tree(source, b.id))
    block('Arrival court', b.position[0] + w / 2, 60, w + 5, 23, 0.14, '#c9bea3', -0.165)
  }
  block('Kalos boulevard', 86, 75, 172, 14, 0.16, '#41494b', -0.166)
  block('Access road', 60, 36, 12, 68, 0.16, '#475052', -0.166)
  block('Park approach', 112, 61, 9, 15.8, 0.15, '#545a5b', -0.155)
  for (let j = 0; j < 26; j++) block('Lane dash', 3 + 6.5 * j, 75, 3.4, 0.18, 0.035, '#fae7a3', -0.03)
  for (const x of [30, 148])
    for (let j = 0; j < 10; j++) block('Crossing', x, 69.5 + j * 1.22, 4, 0.6, 0.035, '#f2ead6', -0.03)
  for (const x of [5, 14, 23, 37, 47, 69, 79, 89, 99, 121, 130, 139, 157, 166]) {
    prop('Oil palm', x, 65)
    prop('Flower bed', x, 65, 0, [3, 0.6, 2])
    prop('Shade tree', x, 85)
  }
  for (const x of [8, 17, 26, 35, 44, 134, 143, 152, 161]) prop('Shade tree', x, 15, 0, [6, 7, 6])
  for (const x of [5, 45, 75, 95, 135, 160]) prop('Garden bench', x, 62)
  prop('Parked saloon',30,57,.01,undefined,'#232938',90)
  prop('Parked saloon',144,60,.01,undefined,'#dfdacb',90)
  mark('01 • Hotel pickup', 30, 59, 'Player spawn')
  mark('02 • Mega Park entrance', 112, 56, 'Building entrance')
  mark('03 • Corporate lobby', 148, 53, 'Building entrance')
  return p
}
