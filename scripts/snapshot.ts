import { gzipSync } from 'node:zlib'
import { readFileSync, writeFileSync } from 'node:fs'
import { providers, type Feed } from '../shared/domain.ts'
for (const p of providers) {
  const f: Feed = JSON.parse(readFileSync('.data/' + p + '.json', 'utf8'))
  if (!f.run.lastSuccess || f.run.error) throw Error('Cannot package an unsuccessful collection')
  writeFileSync('public/' + p + '.json.gz', gzipSync(JSON.stringify(f), { level: 9 }))
}
