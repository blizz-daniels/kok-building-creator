import { writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { accessibleBuilding } from '../src/scene'
import { blueprint, validate, exportGLB } from '../src/io'
const dir = resolve(process.argv[2] || 'kalos')
mkdirSync(dir, { recursive: true })
class Reader {
  result: ArrayBuffer | null = null
  onloadend?: () => void
  async readAsArrayBuffer(b: Blob) {
    this.result = await b.arrayBuffer()
    this.onloadend?.()
  }
}
import { kalosCampus, kalosStyles } from '../src/kalos'
import { sceneManifest, styles } from '../src/scene'
Object.assign(globalThis, { FileReader: Reader })
async function generate() {
  for (let k = 0; k < 4; k++) {
    const [, w, d, n] = kalosStyles[k % 3]
    const id = ['mega-park', 'kalos-grand', 'kala-house', 'kalos-opening-district'][k]
    const scene = k === 3
    const p = scene
      ? kalosCampus()
      : accessibleBuilding(styles.length - kalosStyles.length + k, n, 3.15, 'Stairs and lift', w, d)
    const errors = validate(p)
    if (errors.length) throw Error(id + ' ' + JSON.stringify(errors.slice(0, 3)))
    const b = p.entities.find((v) => v.kind === 'building')!
    const data = scene
      ? { ...(await sceneManifest(p)), model: id + '.glb' }
      : blueprint(p, b.id, { complete: id + '.glb' })
    writeFileSync(resolve(dir, id + '.kok-project.json'), JSON.stringify(p))
    writeFileSync(resolve(dir, id + (scene ? '.scene.json' : '.kok-building.json')), JSON.stringify(data))
    writeFileSync(
      resolve(dir, id + '.glb'),
      new Uint8Array(
        await exportGLB(p, scene ? 'property' : 'building', scene ? undefined : b.id, 'standard', data),
      ),
    )
    console.log(id, p.entities.length)
  }
}
await generate()
