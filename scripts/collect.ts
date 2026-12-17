import { ingest } from '../shared/ingest.ts'
import { providers } from '../shared/domain.ts'
import { mkdirSync, writeFileSync } from 'node:fs'
mkdirSync('.data', { recursive: true })
await Promise.all(
  providers.map(async (p) => {
    const f = await ingest(p, undefined, process.env.OPENAQ_API_KEY, true)
    console.log(p, f.run, f.rows[0])
    if (!f.run.error) writeFileSync('.data/' + p + '.json', JSON.stringify(f))
    else process.exitCode = 1
  }),
)
