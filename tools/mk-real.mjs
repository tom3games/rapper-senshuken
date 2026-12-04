// 本物の AudioContext を動かして（スピーカーは --mute-audio で無音）、パッドを叩いた時に実際に信号が出るか・同時発音が戻るか・割れないかを測る
// Chromium の --mute-audio で必ず無音（mute-auto は AudioContext を止めてしまうので、ここでは使わない）
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
const ROOT = import.meta.dirname + '/..'
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: '5493' } })
await new Promise(r => setTimeout(r, 500))
const b = await chromium.launch({ args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, locale: 'ja-JP' })
const p = await ctx.newPage(); p.errs = []
p.on('pageerror', e => p.errs.push(e.message))
await p.goto('http://localhost:5493/'); await p.waitForFunction(() => window.__rapReady, null, { timeout: 25000 })
await p.tap('#bStart'); await p.waitForTimeout(800)
const r = await p.evaluate(async () => {
  const c = Snd.ctx, out = { state: c.state, sr: c.sampleRate, base: c.baseLatency, outLat: c.outputLatency }
  // 解析は suspend 版の元の destination ではなく analyser（master の後ろ）で見る
  let peak = 0; const read = () => { peak = Math.max(peak, Snd.level()) }
  const iv = setInterval(read, 8)
  rap.beat.hit(0); await new Promise(r => setTimeout(r, 120)); out.kick = peak; peak = 0
  for (let k = 0; k < 40; k++) { rap.beat.hit(k % 6); await new Promise(r => setTimeout(r, 10)) }
  out.voicesBusy = rap.beat.MK.voices.length
  await new Promise(r => setTimeout(r, 1200)); clearInterval(iv)
  out.mashPeak = peak; out.voicesAfter = rap.beat.MK.voices.length; out.sounded = rap.beat.state().sounded
  return out
})
console.log(JSON.stringify(r), 'errs', p.errs)
await b.close(); server.kill()
