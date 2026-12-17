import { stories, initiatives } from '../src/catalog.ts'
import { loadEnv } from 'vite'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const origin = (
  process.env.SITE_URL ||
  loadEnv('production', process.cwd(), 'SITE_').SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL
    : 'http://127.0.0.1:5173')
).replace(/\/$/, '')
const pages = {
  '': 'India’s Environmental Intelligence & Action Platform',
  map: 'Map & Analytics',
  'air-monitoring': 'Air monitoring',
  'water-monitoring': 'Water monitoring',
  'land-and-forests': 'Land and forests',
  'forest-fires': 'Satellite fire detections',
  'natural-calamities': 'Recent earthquakes in India',
  projects: 'Environmental projects',
  'get-involved': 'Get involved',
  insights: 'Environmental insights',
  about: 'Sources, methods and mission',
  operations: 'Data operations',
  'live-feeds': 'Live environmental feeds',
}
const html = readFileSync('dist/index.html', 'utf8')
const copy = {}
for (const p of initiatives) {
  pages['projects/' + p.id] = p.name
  copy['projects/' + p.id] = [p.org, p.text, p.impact, p.action]
}
for (const s of stories) {
  pages['insights/' + s.id] = s.headline
  copy['insights/' + s.id] = [s.intro, s.finding, s.method]
}
for (const s of ['report', 'volunteer', 'observation', 'project', 'status'])
  pages['get-involved/' + s] = 'Community · ' + s
for (const [path, title] of Object.entries(pages)) {
  const out = path ? 'dist/' + path : 'dist'
  mkdirSync(out, { recursive: true })
  const clean = title.replaceAll('&', '&amp;')
  const extra =
    '<meta property="og:description" content="' +
    clean +
    ' · Prakirti Bharat">' +
    (origin
      ? '<link rel="canonical" href="' +
        origin +
        '/' +
        path +
        '"><meta property="og:url" content="' +
        origin +
        '/' +
        path +
        '">'
      : '') +
    '<script type="application/ld+json">' +
    JSON.stringify({
      '@context': 'https://schema.org',
      '@type': path.startsWith('insights/') ? 'Article' : 'WebPage',
      name: title,
      isPartOf: { '@type': 'WebSite', name: 'Prakirti Bharat' },
      inLanguage: 'en-IN',
    }) +
    '</script>'
  const output = html
    .replace(/<title>.*?<\/title>/, '<title>' + clean + ' · Prakirti Bharat</title>')
    .replace('content="Prakirti Bharat"', 'content="' + clean + ' · Prakirti Bharat"')
    .replace(/<meta property="og:image" content="[^"]+">/, '<meta property="og:image" content="' + origin + '/photos/mist.webp">')
    .replace('content="Explore India', 'content="' + clean + ' · Explore India')
    .replace('</head>', extra + '</head>')
  const noScript = copy[path]
    ? '<noscript><article><h1>' +
      clean +
      '</h1>' +
      copy[path]
        .map((p) => '<p>' + p.replaceAll('&', '&amp;').replaceAll('<', '&lt;') + '</p>')
        .join('') +
      '</article></noscript>'
    : ''
  writeFileSync(out + '/index.html', output.replace('</body>', noScript + '</body>'))
}
mkdirSync('dist/review', { recursive: true })
writeFileSync(
  'dist/review/index.html',
  html.replace('</head>', '<meta name="robots" content="noindex,nofollow"></head>'),
)
writeFileSync(
  'dist/robots.txt',
  'User-agent: *\nAllow: /\nDisallow: /api/\n' +
    (origin ? 'Sitemap: ' + origin + '/sitemap.xml\n' : ''),
)
writeFileSync('dist/404.html', html)
writeFileSync(
  'dist/sitemap.xml',
  '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    Object.keys(pages)
      .map((p) => '<url><loc>' + origin + '/' + p + '</loc></url>')
      .join('') +
    '</urlset>',
)
