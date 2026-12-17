import { writeFileSync } from 'node:fs'
import { initiatives, stories } from '../src/catalog.ts'
import { links } from '../src/sources.ts'
import atlas from '../src/atlas.json' with { type: 'json' }
import hist from '../src/cultivable.json' with { type: 'json' }
const quote = (s: string) => "'" + s.replaceAll("'", "''") + "'"
const json = (v: unknown) => quote(JSON.stringify(v)) + '::jsonb'
let sql =
  '-- Generated from the published snapshot. Existing content is preserved.\nset search_path=public,extensions;\n'
for (const p of initiatives) {
  sql +=
    'insert into pb_organisations(name,site) values (' +
    quote(p.org) +
    ',' +
    quote(p.url) +
    ') on conflict do nothing;\n'
  sql +=
    'insert into pb_projects(slug,organisation,title,location,record,verified_at) values (' +
    quote(p.id) +
    ',(select id from pb_organisations where name=' +
    quote(p.org) +
    '),' +
    quote(p.name) +
    ',st_setsrid(st_makepoint(' +
    p.lon +
    ',' +
    p.lat +
    '),4326)::geography,' +
    json(p) +
    ',now()) on conflict do nothing;\n'
}
for (const s of stories)
  sql +=
    'insert into pb_insights(slug,record,published_at) values (' +
    quote(s.id) +
    ',' +
    json(s) +
    ',now()) on conflict do nothing;\n'
const records: string[] = []
for (const [state, row] of Object.entries(atlas)) {
  const add = (
    provider: string,
    metric: string,
    period: string,
    value: number,
    unit: string,
    url: string,
  ) =>
    records.push(
      '(' +
        [provider, state, period, metric, unit].map(quote).join(',') +
        ',' +
        value +
        ',' +
        quote(url) +
        ')',
    )
  add('forest', 'forest', '2021', row.f21, 'km²', links.forest)
  add('forest', 'forest', '2023', row.f23, 'km²', links.forest)
  add('forest', 'tree', '2023', row.tree, 'km²', stories[5].source)
  add('water', 'stage', '2025', row.stage, '%', links.water)
  for (const metric of ['recharge', 'resource', 'pumped'] as const)
    add('water', metric, '2025', row[metric], 'BCM', links.water)
  if ('degraded' in row) add('land', 'degraded', '2018–19', row.degraded, 'ha', links.land)
  hist[state as keyof typeof hist].forEach((v, i) =>
    add(
      'agriculture',
      'cultivable',
      String(2020 + i) + '–' + (21 + i),
      v,
      'thousand ha',
      'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2298040&lang=1&reg=3',
    ),
  )
}
sql +=
  'insert into pb_regional_observations(provider,state,period,metric,unit,value,source_url) values\n' +
  records.join(',\n') +
  ' on conflict do nothing;\nreset search_path;\n'
writeFileSync('supabase/seed.sql', sql)
