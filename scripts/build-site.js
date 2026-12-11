// Builds the site into site/, for any static host (GitHub Pages serves it from gh-pages). The battle page is the
// landing page (site/index.html); it is built in a private repo, and its dist/ ($BATTLE_DIR, by default
// ../xploders-game/web/battle/dist) is copied in, with the built library beside it (site/xploders.mjs, which the
// battle bundle imports). The library demo is not on the site (it stays in the repo for `npm run dev`): its old
// address, site/demo/, and the battle page's, site/battle.html, redirect to the root. Without the battle build the
// root says so (publish:site refuses that). $SITE_DIR builds elsewhere (tests); --site-only skips rebuilding the library.
import { execFileSync } from 'node:child_process'
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

if (!process.argv.includes('--site-only')) execFileSync(process.execPath, ['scripts/build.js'], { stdio: 'inherit' })

const site = process.env.SITE_DIR || 'site'
const out = (/** @type {string} */ file) => join(site, file)
rmSync(site, { recursive: true, force: true })
mkdirSync(out('demo'), { recursive: true })

/** A page that sends the visitor to `to` (a relative URL), with a link for when scripts are off. */
const redirect = (to) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>xploders</title>
    <meta http-equiv="refresh" content="0; url=${to}" />
    <link rel="canonical" href="${to}" />
    <script>location.replace(${JSON.stringify(to)} + location.search + location.hash)</script>
  </head>
  <body>
    <p><a href="${to}">xploders</a></p>
  </body>
</html>
`

copyFileSync('dist/xploders.mjs', out('xploders.mjs'))
writeFileSync(out('demo/index.html'), redirect('../'))

const battle = process.env.BATTLE_DIR ?? '../xploders-game/web/battle/dist'
/** The site's pages, for the sitemap: the root, then each page folder (the redirects are left out) */
const pages = ['']
if (existsSync(join(battle, 'battle.min.js')) && existsSync(join(battle, 'battle.html'))) {
  // its other pages (the privacy page and the reading pages, written in the private repo with the front page) are
  // served at /<name>/; its other files and folders go to the site's root as they are (the bundle, images, a font and
  // its licence, the sounds)
  for (const name of readdirSync(battle)) {
    if (name === 'battle.html') continue
    if (name.endsWith('.html')) {
      mkdirSync(out(name.slice(0, -5)), { recursive: true })
      copyFileSync(join(battle, name), out(`${name.slice(0, -5)}/index.html`))
      pages.push(`${name.slice(0, -5)}/`)
    } else if (statSync(join(battle, name)).isDirectory()) cpSync(join(battle, name), out(name), { recursive: true })
    else copyFileSync(join(battle, name), out(name))
  }
  copyFileSync(join(battle, 'battle.html'), out('index.html'))
  writeFileSync(out('battle.html'), redirect('./'))
  console.log(`battle page copied from ${battle}`)
} else {
  writeFileSync(out('index.html'), '<!doctype html>\n<html lang="en"><head><meta charset="utf-8" /><title>xploders</title></head><body><p>No front page in this build.</p></body></html>\n')
  console.warn(`build-site: no battle page build at ${battle} (set BATTLE_DIR); the site has no battle page`)
}
writeFileSync(out('.nojekyll'), '') // serve files as they are, no Jekyll
writeFileSync(out('CNAME'), 'xploders.net\n') // the Pages custom domain; a publish without it would drop the domain
// AdSense's ads.txt and AdMob's app-ads.txt at the domain root (AdMob reads it from the app's marketing URL's
// domain); one publisher ID, public (it is in every ad)
const adsLine = 'google.com, pub-5865272435231562, DIRECT, f08c47fec0942fa0\n'
writeFileSync(out('ads.txt'), adsLine)
writeFileSync(out('app-ads.txt'), adsLine)
// for search engines: everything may be crawled, and the sitemap lists every page
const origin = 'https://xploders.net/'
writeFileSync(out('robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${origin}sitemap.xml\n`)
const urls = pages
  .sort()
  .map((p) => `  <url><loc>${origin}${p}</loc></url>`)
  .join('\n')
writeFileSync(out('sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`)

console.log(`${site}/ built`)
