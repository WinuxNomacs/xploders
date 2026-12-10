// Builds the site into site/, for any static host (GitHub Pages serves it from gh-pages). The battle page is the
// landing page (site/index.html); it is built in a private repo, and its dist/ ($BATTLE_DIR, by default
// ../xploders-game/web/battle/dist) is copied in. The library demo and bench pages live in site/demo/, loading the
// built library from the root (site/xploders.mjs, which the battle bundle imports too). site/battle.html, the
// battle page's old address, redirects to the root. Without the battle build the root redirects to the library demo
// (publish:site refuses that). $SITE_DIR builds elsewhere (tests); --site-only skips rebuilding the library.
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

if (!process.argv.includes('--site-only')) execFileSync(process.execPath, ['scripts/build.js'], { stdio: 'inherit' })

const site = process.env.SITE_DIR || 'site'
const out = (/** @type {string} */ file) => join(site, file)
rmSync(site, { recursive: true, force: true })
mkdirSync(out('demo'), { recursive: true })

/** Replaces `from` with `to` in `text`, failing the build if `from` is not there exactly once. */
function swap(text, from, to, what) {
  if (text.split(from).length !== 2) throw new Error(`build-site: ${what}: expected ${JSON.stringify(from)} once`)
  return text.replace(from, to)
}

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
for (const name of ['main', 'bench']) {
  const script = readFileSync(`demo/${name}.js`, 'utf8')
  writeFileSync(out(`demo/${name}.js`), swap(script, "from '../src/index.js'", "from '../xploders.mjs'", `demo/${name}.js`))
}
copyFileSync('demo/bench.html', out('demo/bench.html'))
let demo = readFileSync('demo/index.html', 'utf8')

const battle = process.env.BATTLE_DIR ?? '../xploders-game/web/battle/dist'
if (existsSync(join(battle, 'battle.min.js')) && existsSync(join(battle, 'battle.html'))) {
  // its other files go to the site's root as they are (the bundle, the link preview image, a font and its licence)
  for (const name of readdirSync(battle)) {
    if (name !== 'battle.html' && name !== 'privacy.html') copyFileSync(join(battle, name), out(name))
  }
  const page = readFileSync(join(battle, 'battle.html'), 'utf8')
  const back = '<a class="button" href="./">Back to the demo</a>'
  writeFileSync(out('index.html'), swap(page, back, '<a class="button" href="./demo/">Library demo</a>', 'the battle page'))
  writeFileSync(out('battle.html'), redirect('./'))
  // the privacy page, for the site and the game, written in the private repo with the front page
  if (existsSync(join(battle, 'privacy.html'))) {
    mkdirSync(out('privacy'), { recursive: true })
    copyFileSync(join(battle, 'privacy.html'), out('privacy/index.html'))
  }
  const clear = '<button id="clear" type="button">Clear</button>'
  demo = swap(demo, clear, `${clear}\n      <a class="button" href="../">Battle</a>`, 'the demo page')
  console.log(`battle page copied from ${battle}`)
} else {
  writeFileSync(out('index.html'), redirect('./demo/'))
  console.warn(`build-site: no battle page build at ${battle} (set BATTLE_DIR); the site has no battle page`)
}
writeFileSync(out('demo/index.html'), demo)
writeFileSync(out('.nojekyll'), '') // serve files as they are, no Jekyll
writeFileSync(out('CNAME'), 'xploders.net\n') // the Pages custom domain; a publish without it would drop the domain
// AdSense's ads.txt at the domain root: the publisher ID is public (it is in every ad on the page)
writeFileSync(out('ads.txt'), 'google.com, pub-5865272435231562, DIRECT, f08c47fec0942fa0\n')

console.log(`${site}/ built`)
