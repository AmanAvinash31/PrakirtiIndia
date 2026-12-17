// Production deployment is built with the public Supabase URL and publishable key from the Pages workflow.
import test from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
import { postgis } from '@electric-sql/pglite-postgis'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { providers, type Feed } from '../shared/domain.ts'
test('PostgreSQL migration and PostGIS with actual archived data', async () => {
  const pg = new PGlite({ extensions: { postgis } })
  try {
    // Minimal V2 Supabase role, user and storage prerequisites; no hosted tenant access.
    await pg.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create schema storage;
 create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$ select current_setting('request.user_id',true)::uuid $$;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit integer,allowed_mime_types text[]);`)
    await pg.exec(readFileSync('supabase/migrations/20261217183108_prakirti_bharat_v2_core_schema.sql', 'utf8'))
    await pg.exec(readFileSync('supabase/seed_prakirti_v2.sql', 'utf8'))
    assert.ok((await pg.query('select slug from pb_projects')).rows.length >= 1)
    assert.ok((await pg.query('select slug from pb_insights')).rows.length >= 1)
    assert.ok((await pg.query<{ n: number }>('select count(*)::int as n from pb_sources')).rows[0].n >= 7)
    await pg.exec('set role service_role')
    for (const provider of providers) {
      const f: Feed = JSON.parse(gunzipSync(readFileSync('public/' + provider + '.json.gz')).toString())
      assert.deepEqual((await pg.query('select pb_claim($1) as ok', [provider])).rows, [{ ok: true }])
      assert.deepEqual((await pg.query('select pb_claim($1) as ok', [provider])).rows, [{ ok: false }])
      for (let i = 0; i < 2; i++)
        await pg.query('select pb_apply($1,$2,$3)', [
          provider,
          JSON.stringify(f.run),
          JSON.stringify(f.rows.slice(0, 40)),
        ])
      const result = await pg.query<{ feed: Feed }>('select pb_feed($1) feed', [provider])
      assert.equal(result.rows[0].feed.rows.length, Math.min(40, f.rows.length))
      assert.equal(result.rows[0].feed.run.latest, f.run.latest)
    }
    await pg.exec('reset role')
    const uid = crypto.randomUUID()
    await pg.query('insert into auth.users values ($1)', [uid])
    await pg.query("insert into pb_submissions(owner,kind,body) values ($1,'report','{}')", [uid])
    await pg.exec('set role authenticated')
    await assert.rejects(pg.query('select body from pb_submissions'))
    await assert.rejects(pg.query("select pb_claim('air')"))
    await assert.rejects(pg.query("update pb_submissions set status='verified'"))
    assert.equal((await pg.query('select status from pb_submissions')).rows.length, 0)
    await pg.exec("set request.user_id='" + uid + "'")
    assert.equal((await pg.query('select status from pb_submissions')).rows.length, 1)
    await pg.exec('set role anon')
    await assert.rejects(pg.query('select status from pb_submissions'))
    await assert.rejects(pg.query('select * from pb_observations'))
  } finally {
    await pg.close()
  }
})

// Exercise the latest Supabase-backed content integration in the production build.

// Validate the latest production integration changes.
