import type { Connect } from 'vite'
import { gzipSync } from 'node:zlib'
import { timingSafeEqual } from 'node:crypto'
import { handle } from './store.ts'
const callers = new Map<string, number[]>()
export const middleware: Connect.NextHandleFunction = async (req, res, next) => {
  if (!req.url?.startsWith('/api/')) return next()
  function send(code: number, data: unknown) {
    res.statusCode = code
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Cache-Control', 'no-store')
    const json = JSON.stringify(data)
    if (req.headers['accept-encoding']?.includes('gzip') && json.length > 4000) {
      res.setHeader('Content-Encoding', 'gzip')
      res.end(gzipSync(json, { level: 2 }))
    } else res.end(json)
  }
  try {
    const host = req.headers.host || ''
    if (
      !/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host) ||
      (req.headers.origin && new URL(req.headers.origin).host !== host)
    )
      return send(403, { error: 'Local requests only.' })
    const path = req.url.slice(4).split('?')[0]
    let body = {}
    if (req.method === 'POST') {
      if (!req.headers['content-type']?.startsWith('application/json'))
        return send(415, { error: 'JSON required.' })
      const key = req.socket.remoteAddress || 'local'
      const times = (callers.get(key) || []).filter((t) => t > Date.now() - 60000)
      if (times.length >= 30) return send(429, { error: 'Too many requests. Please wait one minute.' })
      times.push(Date.now())
      callers.set(key, times)
      let raw = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        raw += chunk
        if (raw.length > 3000000) return send(413, { error: 'Image too large.' })
      }
      try {
        body = JSON.parse(raw)
      } catch {
        return send(400, { error: 'Invalid JSON.' })
      }
    }
    const required = Buffer.from('Bearer ' + process.env.PB_ADMIN_TOKEN)
    const supplied = Buffer.from(req.headers.authorization || '')
    const admin =
      !!process.env.PB_ADMIN_TOKEN &&
      supplied.length === required.length &&
      timingSafeEqual(supplied, required)
    send(...(await handle(path, req.method || 'GET', body, admin)))
  } catch (e) {
    console.error(e)
    send(500, { error: 'Local storage or ingestion failed. Please retry.' })
  }
}
