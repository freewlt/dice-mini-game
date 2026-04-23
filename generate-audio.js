/**
 * generate-audio.js
 * 纯 Node.js 生成 6 个 WAV 音效，无需任何第三方依赖。
 * 运行方式：node generate-audio.js
 */

const fs   = require('fs')
const path = require('path')

const SAMPLE_RATE = 44100
const OUT_DIR     = path.join(__dirname, 'audio')

if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR)

// ── WAV 封装工具 ──────────────────────────────────────
function writeWav(filename, samples) {
  const numSamples  = samples.length
  const dataBytes   = numSamples * 2          // 16-bit PCM
  const headerBytes = 44
  const buf         = Buffer.alloc(headerBytes + dataBytes)
  let o = 0

  const w4 = (s)  => { buf.write(s, o, 'ascii');              o += 4 }
  const u32 = (v) => { buf.writeUInt32LE(v, o);               o += 4 }
  const u16 = (v) => { buf.writeUInt16LE(v, o);               o += 2 }

  w4('RIFF')
  u32(headerBytes + dataBytes - 8)
  w4('WAVE')
  w4('fmt ')
  u32(16)                // PCM chunk 大小
  u16(1)                 // PCM 格式
  u16(1)                 // 单声道
  u32(SAMPLE_RATE)
  u32(SAMPLE_RATE * 2)   // 字节率
  u16(2)                 // 块对齐
  u16(16)                // 位深
  w4('data')
  u32(dataBytes)

  // 写样本
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]))
    buf.writeInt16LE(Math.round(clamped * 32767), o)
    o += 2
  }

  const outPath = path.join(OUT_DIR, filename)
  fs.writeFileSync(outPath, buf)
  console.log('✅ 生成:', outPath)
}

// ── 工具函数 ─────────────────────────────────────────
const PI2 = Math.PI * 2

/** 线性包络：attack → sustain → decay */
function envelope(t, dur, atk, dec) {
  if (t < atk)           return t / atk
  if (t < dur - dec)     return 1
  return (dur - t) / dec
}

/** 给样本数组叠加音量包络并返回新数组 */
function applyEnv(samples, atk, dec) {
  const dur = samples.length / SAMPLE_RATE
  return samples.map((s, i) => {
    const t = i / SAMPLE_RATE
    return s * envelope(t, dur, atk, dec)
  })
}

function makeSilence(dur) {
  return new Float64Array(Math.floor(SAMPLE_RATE * dur))
}

function makeSine(freq, dur, amp = 1) {
  const n = Math.floor(SAMPLE_RATE * dur)
  const s = new Float64Array(n)
  for (let i = 0; i < n; i++) s[i] = amp * Math.sin(PI2 * freq * i / SAMPLE_RATE)
  return s
}

function makeNoise(dur, amp = 1) {
  const n = Math.floor(SAMPLE_RATE * dur)
  const s = new Float64Array(n)
  for (let i = 0; i < n; i++) s[i] = amp * (Math.random() * 2 - 1)
  return s
}

/** 混合两段样本（取最长） */
function mix(...arrays) {
  const len = Math.max(...arrays.map(a => a.length))
  const out = new Float64Array(len)
  arrays.forEach(arr => arr.forEach((v, i) => { out[i] += v }))
  return out
}

/** 拼接多段 */
function concat(...arrays) {
  const total = arrays.reduce((s, a) => s + a.length, 0)
  const out   = new Float64Array(total)
  let pos = 0
  arrays.forEach(a => { out.set(a, pos); pos += a.length })
  return out
}

/** 低通滤波（简单一阶 IIR，让噪音变柔和） */
function lowPass(samples, alpha = 0.3) {
  const out = new Float64Array(samples.length)
  out[0] = samples[0]
  for (let i = 1; i < samples.length; i++) {
    out[i] = alpha * samples[i] + (1 - alpha) * out[i - 1]
  }
  return out
}

/** 频率随时间滑动 */
function makeSweep(f0, f1, dur, amp = 1) {
  const n = Math.floor(SAMPLE_RATE * dur)
  const s = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const t    = i / SAMPLE_RATE
    const freq = f0 + (f1 - f0) * (t / dur)
    s[i] = amp * Math.sin(PI2 * freq * t)
  }
  return s
}

// ── 1. roll.wav  骰子晃动（多次不规则短促撞击，塑料/木头碰撞感） ──
;(function () {
  const DUR = 1.0
  const n   = Math.floor(SAMPLE_RATE * DUR)
  const out = new Float64Array(n)

  /**
   * 单次"咔哒"：极短的高频正弦衰减 + 一丁点带通噪声
   * freq  : 碰撞主频（800-3000Hz，塑料感）
   * decay : 衰减时间（0.012-0.035s，越短越硬）
   * amp   : 幅度
   */
  function addClick(offsetSec, freq, decay, amp) {
    const start = Math.floor(offsetSec * SAMPLE_RATE)
    const len   = Math.floor(decay * 5 * SAMPLE_RATE)   // 衰减到近乎0约需5倍decay
    for (let i = 0; i < len; i++) {
      const idx = start + i
      if (idx >= n) break
      const t   = i / SAMPLE_RATE
      const env = Math.exp(-t / decay)                  // 指数衰减
      // 主频正弦 + 泛音（freq*1.7，模拟木/塑料材质非谐波）
      const sig = Math.sin(PI2 * freq * t) * 0.7
                + Math.sin(PI2 * freq * 1.7 * t) * 0.2
                + (Math.random() * 2 - 1) * 0.1         // 极少量噪声模拟表面粗糙
      out[idx] += sig * env * amp
    }
  }

  // 模拟骰子在杯/桌上不规则滚动：
  // - 前段密集（刚开始晃动），后段稀疏（减速）
  // - 每次撞击时间、频率、力度都随机
  const hitCount = 18
  for (let k = 0; k < hitCount; k++) {
    // 撞击时间：前半段密集，后半段疏松（用平方压缩分布）
    const progress = k / hitCount
    const t = Math.pow(progress, 1.4) * 0.92 + (Math.random() - 0.5) * 0.04

    // 频率：塑料骰子碰撞主频 1000-2800Hz，随机
    const freq  = 1000 + Math.random() * 1800

    // 衰减：很短，0.010-0.030s（硬质碰撞特征）
    const decay = 0.010 + Math.random() * 0.020

    // 幅度：前段力度大，后段渐弱（模拟减速）
    const amp = (0.5 + Math.random() * 0.5) * (1 - progress * 0.6)

    addClick(t, freq, decay, amp)
  }

  // 整体做一个 0.03s 渐入 + 0.15s 渐出（避免首尾爆音）
  const final = applyEnv(Array.from(out), 0.03, 0.15)
  writeWav('roll.wav', final)
})()

// ── 2. land.wav  落地音（瞬间高频撞击 + 极短桌面共鸣） ──
;(function () {
  const n   = Math.floor(SAMPLE_RATE * 0.18)
  const out = new Float64Array(n)

  // 第一层：瞬间撞击主体
  // 骰子棱角碰桌，主频 1800-2400Hz，衰减极快（约 8ms）
  for (let i = 0; i < n; i++) {
    const t    = i / SAMPLE_RATE
    const env1 = Math.exp(-t / 0.008)                      // 8ms 超快衰减
    const sig1 = Math.sin(PI2 * 2100 * t) * 0.6            // 主撞击频
             + Math.sin(PI2 * 3400 * t) * 0.25             // 泛音（棱角感）
             + (Math.random() * 2 - 1) * 0.15              // 撞击噪声瞬态
    out[i] += sig1 * env1

    // 第二层：桌面短暂共鸣（400-600Hz，衰减约 40ms）
    const env2 = Math.exp(-t / 0.040) * (t > 0.002 ? 1 : 0) // 稍微延后 2ms 出现
    const sig2 = Math.sin(PI2 * 480 * t) * 0.35
             + Math.sin(PI2 * 720 * t) * 0.15
    out[i] += sig2 * env2 * 0.5

    // 第三层：骰子轻微弹起后二次落地（约 55ms 后，幅度 40%）
    const t2   = t - 0.055
    if (t2 > 0) {
      const env3 = Math.exp(-t2 / 0.006)
      const sig3 = Math.sin(PI2 * 2400 * t2) * 0.5
               + (Math.random() * 2 - 1) * 0.1
      out[i] += sig3 * env3 * 0.4
    }
  }

  // 整体渐出（避免尾部爆音），不做渐入（撞击要瞬发）
  const final = applyEnv(Array.from(out), 0.0005, 0.06)
  writeWav('land.wav', final)
})()

// ── 3. unlock.wav  成就解锁（上升音阶三和弦） ──
;(function () {
  const notes = [523, 659, 784, 1047]   // C5 E5 G5 C6
  const parts = notes.map((f, i) => {
    const seg = applyEnv(Array.from(makeSine(f, 0.18, 0.5)), 0.01, 0.10)
    const pad  = makeSilence(i * 0.12)
    return concat(pad, seg)
  })
  const total = mix(...parts)
  const normalized = total.map(v => v * 0.7)
  writeWav('unlock.wav', normalized)
})()

// ── 4. share.wav  分享（轻快双音提示） ──
;(function () {
  const a = applyEnv(Array.from(makeSine(880, 0.10, 0.5)), 0.005, 0.06)
  const b = applyEnv(Array.from(makeSine(1100, 0.10, 0.5)), 0.005, 0.06)
  const out = concat(a, makeSilence(0.04), b)
  writeWav('share.wav', out)
})()

// ── 5. click.wav  普通点击（短促高频"滴"） ──
;(function () {
  const tone  = applyEnv(Array.from(makeSine(1200, 0.06, 0.6)), 0.001, 0.04)
  writeWav('click.wav', tone)
})()

// ── 6. double.wav  对子特效（欢快上行扫频 + 铃声） ──
;(function () {
  const sweep = applyEnv(Array.from(makeSweep(400, 1200, 0.25, 0.5)), 0.01, 0.15)
  const bell1 = applyEnv(Array.from(makeSine(1047, 0.20, 0.4)), 0.005, 0.12)
  const bell2 = applyEnv(Array.from(makeSine(1319, 0.20, 0.4)), 0.005, 0.12)
  const bells = mix(bell1, bell2)
  const out   = concat(sweep, makeSilence(0.02), bells)
  writeWav('double.wav', out)
})()

console.log('\n🎵 全部音效生成完毕！放在 audio/ 目录下。')
