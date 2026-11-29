// Builds the demo site into site/: the demo and bench pages loading the built library,
// so it runs from any static host (GitHub Pages serves it from gh-pages). The battle page is built in a
// private repo; its dist/ ($BATTLE_DIR, by default ../xploders-game/web/battle/dist) is copied in when present,
// with a Battle link on the demo. Without it the site has no battle page (publish:site refuses that).
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

execFileSync(process.execPath, ['scripts/build.js'], { stdio: 'inherit' })

rmSync('site', { recursive: true, force: true })
mkdirSync('site')

const from = "from '../src/index.js'"
for (const name of ['main', 'bench']) {
  const script = readFileSync(`demo/${name}.js`, 'utf8')
  if (!script.includes(from)) throw new Error(`build-site: demo/${name}.js no longer imports ${from}`)
  writeFileSync(`site/${name}.js`, script.replace(from, "from './xploders.mjs'"))
}
copyFileSync('demo/index.html', 'site/index.html')
copyFileSync('demo/bench.html', 'site/bench.html')
copyFileSync('dist/xploders.mjs', 'site/xploders.mjs')

const battle = process.env.BATTLE_DIR ?? '../xploders-game/web/battle/dist'
if (existsSync(join(battle, 'battle.min.js')) && existsSync(join(battle, 'battle.html'))) {
  for (const file of ['battle.html', 'battle.min.js']) copyFileSync(join(battle, file), join('site', file))
  const page = readFileSync('site/index.html', 'utf8')
  const clear = '<button id="clear" type="button">Clear</button>'
  if (!page.includes(clear)) throw new Error('build-site: the demo page has no Clear button to put the Battle link after')
  writeFileSync('site/index.html', page.replace(clear, `${clear}\n      <a class="button" href="./battle.html">Battle</a>`))
  console.log(`battle page copied from ${battle}`)
} else {
  console.warn(`build-site: no battle page build at ${battle} (set BATTLE_DIR); the site has no battle page`)
}
writeFileSync('site/.nojekyll', '') // serve files as they are, no Jekyll

console.log('site/ built')
