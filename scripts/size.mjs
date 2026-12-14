import {readFileSync, readdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
let total = 0
for (const file of readdirSync('dist',{recursive:true,withFileTypes:true})) {
  if(file.isDirectory()) continue
  const bytes = readFileSync(file.parentPath + '/' + file.name)
  const size = gzipSync(bytes).length
  total += size
  console.log(file.name, size, 'bytes gzip')
}
console.log('Entire dist incl. lazy engine:', (total/1024).toFixed(1),'KiB gzip')

