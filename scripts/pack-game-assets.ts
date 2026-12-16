import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { zipSync, type Zippable } from 'three/addons/libs/fflate.module.js'

const source='game export asset'
const target=process.argv[2]??'dist/game-export-asset.zip'
const records:Zippable={}
const files=(await readdir(source,{recursive:true,withFileTypes:true})).filter(entry=>entry.isFile())
for(const entry of files.sort((a,b)=>`${a.parentPath}/${a.name}`.localeCompare(`${b.parentPath}/${b.name}`))){
  const path=`${entry.parentPath}/${entry.name}`
  records[path]=[new Uint8Array(await readFile(path)),{mtime:new Date(2000,0,1)}]
}
const archive=zipSync(records,{level:7})
await mkdir(dirname(target),{recursive:true})
await writeFile(target,archive)
console.log(`Packaged ${files.length} files into ${target} (${Math.round(archive.byteLength/1024)} KiB)`)
