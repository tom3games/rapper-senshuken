import '../mute-auto.mjs'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
const ROOT = new URL('..', import.meta.url).pathname, PORT = 5463
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 400))
const b = await chromium.launch(); const p = await (await b.newContext()).newPage(); const errs = []
p.on('pageerror', e => errs.push(e.message))
await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.__rapReady)
await p.click('#bStart'); await p.evaluate(() => rap.dbg.speed(10))
for (let i = 0; i < 12; i++) { await p.waitForTimeout(2000); console.log(JSON.stringify(await p.evaluate(() => { const s = rap.state(); return [s.view, s.phase, s.bar, s.slot, s.events.slice(-2)] }))) }
console.log(errs); await b.close(); server.kill()
