import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { providers, latest, status, type Feed } from '../shared/domain.ts'
import { stateAt } from '../shared/ingest.ts'
import { submission, decodeImage } from '../shared/submissions.ts'
import atlas from '../src/atlas.json' with { type: 'json' }
test('reconcile national totals with published records', () => {
  const rows = Object.values(atlas)
  assert.equal(rows.length, 36)
  assert.equal(+rows.reduce((a, r) => a + r.f23, 0).toFixed(2), 715342.61)
  assert.equal(+rows.reduce((a, r) => a + r.f21, 0).toFixed(2), 715186.2)
  assert.equal(+rows.reduce((a, r) => a + r.tree, 0).toFixed(2), 112014.34)
  assert.equal(stateAt(76.5, 10.15), 'Kerala')
  assert.equal(stateAt(0, 0), undefined)
})
for (const p of providers)
  test('archived ' + p + ' observations have valid keys, units and provenance', () => {
    const f: Feed = JSON.parse(gunzipSync(readFileSync('public/' + p + '.json.gz')).toString())
    assert(f.rows.length > 0)
    assert.equal(f.rows.length, new Set(f.rows.map((r) => r.id)).size)
    assert.equal(f.run.latest, latest(f.rows)[0].at)
    assert(
      f.rows.every(
        (r) =>
          Number.isFinite(r.value) &&
          r.unit &&
          r.state in atlas &&
          r.url.startsWith('https://') &&
          r.kind === p,
      ),
    )
    assert.equal(status({ ...f.run, latest: null }), 'No observations')
    assert.equal(status({ ...f.run, error: 'failure' }), 'Error')
    assert.equal(status({ ...f.run, latest: '2020-01-01T00:00:00Z' }), 'Stale')
  })
test('empty submissions and untrusted upload types are rejected', () => {
  assert(!submission.safeParse({ kind: 'project' }).success)
  assert.throws(() => decodeImage('data:image/svg+xml;base64,AAAA'))
  assert.throws(() => decodeImage('data:image/jpeg;base64,AAAA'))
})
