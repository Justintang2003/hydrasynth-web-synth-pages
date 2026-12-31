// Standalone Hydrasynth-inspired polyphonic AudioWorklet DSP synthesizer engine (v2).
// Implements ALL major modules in real time inside the dedicated AudioWorklet thread:
//   - 8-voice hardware default / 16-voice extended pool (Poly / Mono / Lo / Hi / TRUE multi-voice Unison with detune & stereo spread + Glide + Analog Feel)
//   - OSC 1–3 (Real 219 Hydrasynth single-cycle wavetables via public/wave-cycles.json + polyBLEP fallback,
//              WaveScan 8-slot smooth interpolation, Semi, Cent, Keytrack, Bit Reduction)
//   - Mutants 1–4 (All 8 modes + real cross-source FM-Linear & Osc Sync: Sine/Tri/Osc1-3/Ring/Noise/Mutant1-4)
//   - Mixer + Noise (7 colors) + Ring Mod
//   - Filter 1 (16 modes incl. Ladder/MS20/3-Ler/Vowel/1-Pole/8-Pole + Drive) + Filter 2 (LP-BP-HP / LP-Notch-HP Morph)
//   - Serial/Parallel routing (`mixerfilterrouting` 0..1)
//   - Amp (Env 2 + Vel + LFO 2)
//   - ENV 1–5 (Delay, Attack, Hold, Decay, Sustain, Release + FULL BPM Sync)
//   - LFO 1–5 (11 waveforms incl. Step 1–64, Phase, Delay, FadeIn, One-Shot, TrigSync + FULL BPM Sync)
//   - 32-slot Mod Matrix + 8 Macros × 8 slots (3-pass fixed-point evaluation for chained modulation!)
//   - Arpeggiator (Up/Down/Up-Down/Order/Random/Chord/Phrase + Oct Mode + Swing + Gate + Latch)
//   - Pre FX & Post FX (Chorus, Flanger, Rotary, Phaser, Lo-Fi, Tremolo, 3-band EQ, Comp, Distortion; param1–5)
//   - Stereo Delay (Mono, Stereo, Pan, LRC, Reverse + FULL BPM Sync + FeedTone)
//   - Stereo Reverb (Hall, Room, Plate, Cloud; PreDelay, Time, HiDamp)
//   - Full MPE (Ch 1–16) + Poly Aftertouch + Channel AT + Pitch Bend + CC 74 + Sustain
//   - Stereo ~11 Hz DC blocker + soft safety limiter

const TWO_PI = Math.PI * 2
const CTRL_BLOCK = 32 // modulation evaluation every 32 samples (~0.67 ms @ 48 kHz)
const HW_VOICES = 8 // DR hardware voice count: default limit, Unison ceiling, pan law span
const MAX_VOICES = 16 // preallocated voice pool (runtime limit = this.voiceLimit, default HW_VOICES)

// Exact beat multipliers matching generated.ts DISPLAY_TABLES[6], [10], [18]
// DISPLAY_TABLES[6] (Delay, 21 entries): '1/64 T' .. '1/1 D'
const SYNC_DELAY_BEATS = [
  4 / 96, 4 / 64, 4 / 48, 6 / 64, 4 / 32, 4 / 24, 6 / 32, 4 / 16, 4 / 12, 6 / 16,
  4 / 8, 4 / 6, 6 / 8, 4 / 4, 4 / 3, 6 / 4, 4 / 2, 4 / 1.5, 6 / 2, 4, 6,
]
// DISPLAY_TABLES[10] (Env & LFO Delay/Fade, 28 entries): '0', '1/64 T' .. '1/1 D', '8','12','16','24','32','64'
const SYNC_ENV_BEATS = [
  0,
  4 / 96, 4 / 64, 4 / 48, 6 / 64, 4 / 32, 4 / 24, 6 / 32, 4 / 16, 4 / 12, 6 / 16,
  4 / 8, 4 / 6, 6 / 8, 4 / 4, 4 / 3, 6 / 4, 4 / 2, 4 / 1.5, 6 / 2, 4, 6,
  32, 48, 64, 96, 128, 256,
]
// DISPLAY_TABLES[18] (LFO Rate, 27 entries): '64','32','24','16','12','8','1/1 D'..'1/64 T'
const SYNC_LFO_RATE_BEATS = [
  256, 128, 96, 64, 48, 32,
  6, 4, 3, 4 / 1.5, 2, 1.5, 4 / 3, 1, 0.75, 4 / 6,
  0.5, 6 / 16, 4 / 12, 4 / 16, 6 / 32, 4 / 24, 4 / 32, 6 / 64, 4 / 48, 4 / 64, 4 / 96,
]
// DISPLAY_TABLES[44] (Voice Vibrato Rate sync off, 128 entries: 0.30..10.00 Hz, 82 -> 3.00 Hz)
const VIB_RATE_HZ_TABLE = [
  0.3,0.31,0.32,0.33,0.34,0.35,0.36,0.37,0.38,0.39,0.4,0.41,0.42,0.43,0.44,0.45,
  0.46,0.47,0.48,0.49,0.5,0.51,0.52,0.53,0.54,0.55,0.56,0.57,0.58,0.59,0.6,0.62,
  0.64,0.66,0.68,0.7,0.72,0.74,0.76,0.78,0.8,0.82,0.84,0.86,0.88,0.9,0.92,0.94,
  0.96,0.98,1,1.04,1.08,1.12,1.16,1.2,1.24,1.28,1.32,1.36,1.4,1.44,1.48,1.52,
  1.56,1.6,1.64,1.68,1.72,1.76,1.8,1.9,2,2.1,2.2,2.3,2.4,2.5,2.6,2.7,
  2.8,2.9,3,3.1,3.2,3.3,3.4,3.5,3.6,3.7,3.8,3.9,4,4.1,4.2,4.3,
  4.4,4.5,4.6,4.7,4.8,4.9,5,5.2,5.4,5.6,5.8,6,6.2,6.4,6.6,6.8,
  7,7.2,7.4,7.6,7.8,8,8.2,8.4,8.6,8.8,9,9.2,9.4,9.6,9.8,10,
]
// DISPLAY_TABLES[45] (Voice Vibrato Rate sync on, 16 entries: '1/4'..'1/32 D')
const SYNC_VIB_BEATS = [
  1, 0.5, 0.25, 0.125,
  4 / 1.5, 4 / 3, 4 / 6, 4 / 12, 4 / 24, 4 / 48,
  6, 3, 1.5, 0.75, 0.375, 0.1875,
]

function beatsToSec(beats, bpm) {
  return (60 / Math.max(20, bpm)) * beats
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v
}

function tanhApprox(x) {
  if (x > 3) return 1
  if (x < -3) return -1
  const x2 = x * x
  return (x * (27 + x2)) / (27 + 9 * x2)
}

function midiToHz(note) {
  return 440 * Math.pow(2, (note - 69) / 12)
}

function cutoffNormToHz(norm, sr) {
  const maxHz = Math.min(20000, sr * 0.44)
  return clamp(20 * Math.pow(maxHz / 20, clamp(norm, 0, 1)), 20, maxHz)
}

// LP Ladder 12 (f1Type=0) cutoff multiplier anchors.
// Batch 6K P0-2 low-cut anchors kept at cn=0/0.125; cn=0.19/0.25/0.5 re-calibrated
// from batch-a008-hw clean probes ldr_c195_d0/ldr_c256_d0/ldr_c512_d0:
//   0.19 -> 0.95 (H1 match), 0.25 -> 0.86 (B003 cn=0.2745 restraint), 0.5 -> 1.05 (fitFc 654 Hz match).
function ldr12CutoffMul(cn) {
  const cn0 = clamp(cn, 0, 1)
  if (cn0 <= 0.125) return 0.60 + (0.66 - 0.60) * (cn0 / 0.125)
  if (cn0 <= 0.19) return 0.66 + (0.95 - 0.66) * ((cn0 - 0.125) / 0.065)
  if (cn0 <= 0.25) return 0.95 + (0.86 - 0.95) * ((cn0 - 0.19) / 0.06)
  if (cn0 <= 0.5) return 0.86 + (1.05 - 0.86) * ((cn0 - 0.25) / 0.25)
  return 1.05 + (1.18 - 1.05) * clamp((cn0 - 0.5) / 0.5, 0, 1)
}

// LP Ladder 12 (f1Type=0) drive level target curve (PCHIP smooth monotone through
// batch-a008-hw cut=256 clean-saw drive sweep at d=0/0.2422/0.5/0.6953/1:
// 0/+0.45/+4.61/+9.34/+15.36 dB relative to drive=0).
// Piecewise cubic Hermite coefficients keep the curve continuous and monotone at HRP nodes.
function ldr12DriveTargetDb(d) {
  const dd = clamp(d, 0, 1)
  if (dd <= 0.2421875) {
    const t = dd / 0.2421875
    return t * t * (0.54955115 - 0.09955115 * t)
  }
  if (dd <= 0.5) {
    const t = (dd - 0.2421875) / 0.2578125
    return 0.45 + t * (0.85209072 + t * (5.73626207 - 2.42835279 * t))
  }
  if (dd <= 0.6953125) {
    const t = (dd - 0.5) / 0.1953125
    return 4.61 + t * (3.81784583 + t * (2.27232373 - 1.36016956 * t))
  }
  const t = (dd - 0.6953125) / 0.3046875
  return 9.34 + t * (6.67989600 + t * (-0.49177325 - 0.16812275 * t))
}

function timeNormToSec(norm, maxSec = 8.0) {
  const n = clamp(norm, 0, 1)
  return 0.001 + Math.pow(n, 3.0) * maxSec
}

function lfoRateNormToHz(norm) {
  const n = clamp(norm, 0, 1)
  return 0.02 * Math.pow(7500, n) // exact DISPLAY_TABLES[17]: 0.02 .. 150 Hz (512->1.73, 768->16.12)
}

// Glide time (seconds per octave) calibrated from Batch 6G + 6H HW:
// t=32/64/80/96/120 -> 0.1857/0.5641/1.4860/2.965/11.515 s/oct (12-semi constant-rate ramp).
// Base formula holds for t<=64 and t>=96; inside (64, 96), monotonic log-linear interpolation
// matches HW t=80 = 1.4860 s/oct while keeping t=32/64/96/120 unchanged.
const GLIDE_T64 = 0.115 + 2.85 * Math.pow(2, -32 / 12)
const GLIDE_T80 = 1.486
const GLIDE_T96 = 2.965
const GLIDE_R64_80 = GLIDE_T80 / GLIDE_T64
const GLIDE_R80_96 = GLIDE_T96 / GLIDE_T80
function glideTimePerOctave(t) {
  const x = clamp(t, 0, 127)
  if (x <= 64 || x >= 96) return 0.115 + 2.85 * Math.pow(2, (x - 96) / 12)
  if (x <= 80) return GLIDE_T64 * Math.pow(GLIDE_R64_80, (x - 64) / 16)
  return GLIDE_T80 * Math.pow(GLIDE_R80_96, (x - 80) / 16)
}

function polyBlep(t, dt) {
  if (t < dt) {
    t /= dt
    return t + t - t * t - 1
  }
  if (t > 1 - dt) {
    t = (t - 1) / dt
    return t * t + t + t + 1
  }
  return 0
}

// ---- Quantize / curve helpers (match src/ui/shapes.ts + src/app/liveMod.ts) ----
function quantizeLfoValue(v, qIndex) {
  const q = Math.round(qIndex)
  if (q <= 0 || q > 8) return v
  const half = (1 << (9 - q)) / 2
  return Math.max(-1, Math.min(1, Math.round(v * half) / half))
}

function curveAt(x, curve) {
  const c = Number.isFinite(curve) ? curve : 64
  const a = -(c - 64) / 8.5
  if (Math.abs(a) < 1e-3) return x
  return (Math.exp(a * x) - 1) / (Math.exp(a) - 1)
}

// DSP 9D (Batch 9B F082 Env1 probes + diag-12/old24 regression):
// Attack-only curve slope scale keeps Decay (decayCurveAt) and Release (curveAt) bit-exact.
// Neutral c=64 stays linear (a=0). Paired with future ENV_TIME_ATTACK_TABLE (~1.5x) calibration.
const ENV_ATK_CURVE_SCALE = 0.4
function attackCurveAt(x, curve) {
  const c = Number.isFinite(curve) ? curve : 64
  const a = (-(c - 64) / 8.5) * ENV_ATK_CURVE_SCALE
  if (Math.abs(a) < 1e-3) return x
  return (Math.exp(a * x) - 1) / (Math.exp(a) - 1)
}

function decayCurveAt(x, curve) {
  const c = Number.isFinite(curve) ? curve : 64
  const base = curveAt(x, c)
  if (c <= 96) return base
  // Batch 6H (h_env_decc_127) + final-gaps (j_env_decc_127) HW calibration:
  // extreme positive decay curvature drops sharply early (-6/-12/-20 dB at ~40/72/128 ms)
  // while keeping a gentle tail to zero (-30/-40 dB at ~240/480 ms).
  // Smoothly blend only for c > 96 so c <= 96 (incl. neutral c=64) stays bit-exact.
  const u = clamp((c - 96) / 31, 0, 1)
  const w = u * u
  const ext = 1 - (1 - x) * (0.935 * Math.exp(-16.5 * x) + 0.065 * Math.exp(-1.6 * x))
  return base + (ext - base) * w
}

function hashRandom(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return (x - Math.floor(x)) * 2 - 1
}

// ---- Band-limited mipmap wavetables (FFT harmonic limiting + cubic Hermite) ----
const MIP_N = 512
// Cap tier 2 at 64 harmonics (16.74 kHz @ C4) matching tier 1 (note=48) and tier 5 (C6),
// eliminating the B082 note=60 16-22 kHz harshness jump (DSP 8G).
const MIP_LIMITS = [256, 128, 64, 64, 32, 16, 8, 4, 2, 1]
const MIP_MAX_LEVEL = MIP_LIMITS.length - 1
const FFT_BITS = 9
const FFT_REV = new Uint16Array(MIP_N)
for (let i = 0; i < MIP_N; i++) {
  let r = 0
  for (let b = 0; b < FFT_BITS; b++) r = (r << 1) | ((i >> b) & 1)
  FFT_REV[i] = r
}
const FFT_COS = new Float64Array(MIP_N / 2)
const FFT_SIN = new Float64Array(MIP_N / 2)
for (let i = 0; i < MIP_N / 2; i++) {
  FFT_COS[i] = Math.cos(-TWO_PI * i / MIP_N)
  FFT_SIN[i] = Math.sin(-TWO_PI * i / MIP_N)
}

function fft512(re, im, inverse) {
  for (let i = 0; i < MIP_N; i++) {
    const j = FFT_REV[i]
    if (j > i) {
      const tr = re[i]; re[i] = re[j]; re[j] = tr
      const ti = im[i]; im[i] = im[j]; im[j] = ti
    }
  }
  for (let size = 2; size <= MIP_N; size <<= 1) {
    const half = size >> 1
    const step = MIP_N / size
    for (let i = 0; i < MIP_N; i += size) {
      for (let k = 0; k < half; k++) {
        const c = FFT_COS[k * step]
        const s = (inverse ? -1 : 1) * FFT_SIN[k * step]
        const a = i + k
        const b = a + half
        const tre = re[b] * c - im[b] * s
        const tim = re[b] * s + im[b] * c
        re[b] = re[a] - tre
        im[b] = im[a] - tim
        re[a] += tre
        im[a] += tim
      }
    }
  }
  if (inverse) {
    for (let i = 0; i < MIP_N; i++) { re[i] /= MIP_N; im[i] /= MIP_N }
  }
}

// DSP 9L P2: optional 1024-pt FFT for lvl=0 of hires sidecar waves (H1..H511 @ C2 -> full 22 kHz).
const MIP_N_HI = 1024
const FFT1024_BITS = 10
const FFT1024_REV = new Uint16Array(MIP_N_HI)
for (let i = 0; i < MIP_N_HI; i++) {
  let r = 0
  for (let b = 0; b < FFT1024_BITS; b++) r = (r << 1) | ((i >> b) & 1)
  FFT1024_REV[i] = r
}
const FFT1024_COS = new Float64Array(MIP_N_HI / 2)
const FFT1024_SIN = new Float64Array(MIP_N_HI / 2)
for (let i = 0; i < MIP_N_HI / 2; i++) {
  FFT1024_COS[i] = Math.cos(-TWO_PI * i / MIP_N_HI)
  FFT1024_SIN[i] = Math.sin(-TWO_PI * i / MIP_N_HI)
}

function fft1024(re, im, inverse) {
  for (let i = 0; i < MIP_N_HI; i++) {
    const j = FFT1024_REV[i]
    if (j > i) {
      const tr = re[i]; re[i] = re[j]; re[j] = tr
      const ti = im[i]; im[i] = im[j]; im[j] = ti
    }
  }
  for (let size = 2; size <= MIP_N_HI; size <<= 1) {
    const half = size >> 1
    const step = MIP_N_HI / size
    for (let i = 0; i < MIP_N_HI; i += size) {
      for (let k = 0; k < half; k++) {
        const c = FFT1024_COS[k * step]
        const s = (inverse ? -1 : 1) * FFT1024_SIN[k * step]
        const a = i + k
        const b = a + half
        const tre = re[b] * c - im[b] * s
        const tim = re[b] * s + im[b] * c
        re[b] = re[a] - tre
        im[b] = im[a] - tim
        re[a] += tre
        im[a] += tim
      }
    }
  }
  if (inverse) {
    for (let i = 0; i < MIP_N_HI; i++) { re[i] /= MIP_N_HI; im[i] /= MIP_N_HI }
  }
}

function fallbackCycle(w) {
  const out = new Float32Array(MIP_N)
  for (let i = 0; i < MIP_N; i++) {
    const p = i / MIP_N
    let v
    if (w === 0) v = Math.sin(TWO_PI * p)
    else if (w === 1) v = p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4
    else if (w === 2) {
      const saw = 2 * p - 1
      const tri = p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4
      v = 0.55 * saw + 0.45 * tri
    } else if (w === 3) v = 2 * p - 1
    else if (w === 4) v = p < 0.5 ? 1 : -1
    else if (w === 5) v = p < 0.25 ? 1 : -1
    else if (w === 6) v = p < 0.125 ? 1 : -1
    else {
      const h2 = 2 + (w % 5)
      const h3 = 3 + (Math.floor(w / 5) % 7)
      const m = 0.5 + 0.45 * Math.sin(w * 0.37)
      const s1 = Math.sin(TWO_PI * p)
      const s2 = Math.sin(TWO_PI * p * h2 + w * 0.41)
      const s3 = Math.sin(TWO_PI * p * h3 + w * 0.83)
      const saw = 2 * p - 1
      const blend = (w % 11) / 10
      v = clamp((s1 * 0.55 + s2 * 0.28 * m + s3 * 0.18 * (1 - m)) * (1 - blend * 0.35) + saw * blend * 0.45, -1, 1)
    }
    out[i] = v
  }
  return out
}

function buildMipLevels(cycle) {
  // DSP 9L P2: when a 1024-pt hires sidecar cycle is supplied, keep lvl=0 at 1024 pts
  // (full H1..H511 bandwidth below ~C3) and spectrally truncate to 512 pts for lvl=1..9.
  if (cycle && cycle.length === MIP_N_HI) {
    const reHi = new Float64Array(MIP_N_HI)
    const imHi = new Float64Array(MIP_N_HI)
    for (let i = 0; i < MIP_N_HI; i++) reHi[i] = cycle[i]
    fft1024(reHi, imHi, false)
    const lvl0 = new Float32Array(MIP_N_HI)
    for (let i = 0; i < MIP_N_HI; i++) lvl0[i] = cycle[i]
    // Build alias-free 512-pt base spectrum (<= 255 harmonics) for lvl=1..9.
    const re = new Float64Array(MIP_N)
    const im = new Float64Array(MIP_N)
    re[0] = reHi[0] * 0.5
    im[0] = imHi[0] * 0.5
    for (let k = 1; k < MIP_N / 2; k++) {
      re[k] = reHi[k] * 0.5
      im[k] = imHi[k] * 0.5
      re[MIP_N - k] = reHi[MIP_N_HI - k] * 0.5
      im[MIP_N - k] = imHi[MIP_N_HI - k] * 0.5
    }
    const levels = [lvl0]
    for (let lvl = 1; lvl <= MIP_MAX_LEVEL; lvl++) {
      const h = MIP_LIMITS[lvl]
      const lr = new Float64Array(MIP_N)
      const li = new Float64Array(MIP_N)
      for (let k = 0; k < MIP_N; k++) {
        const kk = k <= MIP_N / 2 ? k : MIP_N - k
        if (kk <= h) { lr[k] = re[k]; li[k] = im[k] }
      }
      fft512(lr, li, true)
      const out = new Float32Array(MIP_N)
      for (let i = 0; i < MIP_N; i++) out[i] = lr[i]
      levels.push(out)
    }
    return levels
  }
  const re = new Float64Array(MIP_N)
  const im = new Float64Array(MIP_N)
  if (cycle && cycle.length > 1) {
    const len = cycle.length
    for (let i = 0; i < MIP_N; i++) {
      if (len === MIP_N) re[i] = cycle[i]
      else {
        const f = (i * len) / MIP_N
        const i0 = Math.floor(f) % len
        const i1 = (i0 + 1) % len
        const frac = f - Math.floor(f)
        re[i] = cycle[i0] * (1 - frac) + cycle[i1] * frac
      }
    }
  }
  fft512(re, im, false)
  const levels = []
  for (let lvl = 0; lvl <= MIP_MAX_LEVEL; lvl++) {
    const h = MIP_LIMITS[lvl]
    const lr = new Float64Array(MIP_N)
    const li = new Float64Array(MIP_N)
    for (let k = 0; k < MIP_N; k++) {
      const kk = k <= MIP_N / 2 ? k : MIP_N - k
      if (kk <= h) { lr[k] = re[k]; li[k] = im[k] }
    }
    fft512(lr, li, true)
    const out = new Float32Array(MIP_N)
    for (let i = 0; i < MIP_N; i++) out[i] = lr[i]
    levels.push(out)
  }
  return levels
}

function hermiteN(tbl, n, p) {
  const ph = p - Math.floor(p)
  const f = ph * n
  const i1 = f | 0
  const frac = f - i1
  const mask = n - 1
  const i0 = (i1 - 1) & mask
  const i2 = (i1 + 1) & mask
  const i3 = (i1 + 2) & mask
  const y0 = tbl[i0]
  const y1 = tbl[i1]
  const y2 = tbl[i2]
  const y3 = tbl[i3]
  const c1 = 0.5 * (y2 - y0)
  const c2 = 0.5 * (2 * y0 - 5 * y1 + 4 * y2 - y3)
  const c3 = 0.5 * (-y0 + 3 * y1 - 3 * y2 + y3)
  const out = ((c3 * frac + c2) * frac + c1) * frac + y1
  return Number.isFinite(out) ? out : y1
}

// ---- DSP 8K: Independent static Saw/Square multi-size shared table bank ----
// Switchable prototype flag for clean A/B comparison.
// Prebuilt once at module initialization (zero allocations and zero table builds in process()).
// Covers C0..C5 static fundamental Saw (w=3) & Square (w=4) up to B=min(21000, 0.45*Fs),
// blending T_{i-1} -> T_i via smoothstep when H_i <= K < H_{i+1} (never mixing H > K),
// and smoothly fading back to the legacy 512-pt mip path across 560..640 Hz.
const HIRES_SAW_SQ_ENABLED = true
const HIRES_SAW_SQ_HARMS = [
  32, 34, 36, 38, 40, 44, 48, 52, 56, 60, 64, 68, 72, 76, 80, 88, 96, 108, 120, 128,
  136, 144, 152, 160, 176, 192, 224, 240, 256, 272, 288, 304, 320, 352, 384, 448, 512,
  544, 576, 608, 640, 704, 768, 896, 1024, 1088, 1152, 1216, 1280,
]
// Exact phase/amplitude calibration matching wave-cycles.json[3] H1..H12 without per-table peak norm.
const HIRES_SAW_H1_AMP = 0.60011
const HIRES_SAW_P0 = 10.41 / 360.0

function radix2Ifft(re, im) {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      const tr = re[i]; re[i] = re[j]; re[j] = tr
      const ti = im[i]; im[i] = im[j]; im[j] = ti
    }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1
    const ang = TWO_PI / size
    const wr0 = Math.cos(ang)
    const wi0 = Math.sin(ang)
    for (let i = 0; i < n; i += size) {
      let wr = 1
      let wi = 0
      for (let k = 0; k < half; k++) {
        const a = i + k
        const b = a + half
        const tre = re[b] * wr - im[b] * wi
        const tim = re[b] * wi + im[b] * wr
        re[b] = re[a] - tre
        im[b] = im[a] - tim
        re[a] += tre
        im[a] += tim
        const nwr = wr * wr0 - wi * wi0
        wi = wr * wi0 + wi * wr0
        wr = nwr
      }
    }
  }
  const invN = 1 / n
  for (let i = 0; i < n; i++) re[i] *= invN
}

function buildHiResSawSqBank() {
  const count = HIRES_SAW_SQ_HARMS.length
  const saw = new Array(count)
  const sq = new Array(count)
  const sizes = new Int32Array(count)
  let totalBytes = 0
  // Reuse FFT scratch buffers per size to minimize startup GC.
  const reByN = new Map()
  const imByN = new Map()
  for (let ti = 0; ti < count; ti++) {
    const hMax = HIRES_SAW_SQ_HARMS[ti]
    let n = 512
    while (n < hMax * 4) n <<= 1
    sizes[ti] = n
    let re = reByN.get(n)
    let im = imByN.get(n)
    if (!re) {
      re = new Float64Array(n)
      im = new Float64Array(n)
      reByN.set(n, re)
      imByN.set(n, im)
    }
    const halfScale = 0.5 * n

    // Sawtooth (w=3): exact 1/h harmonics aligned to wave-cycles.json[3] phase.
    re.fill(0); im.fill(0)
    for (let h = 1; h <= hMax; h++) {
      const amp = (HIRES_SAW_H1_AMP / h) * halfScale
      const ph = ((h & 1) ? -Math.PI * 0.5 : Math.PI * 0.5) - TWO_PI * h * HIRES_SAW_P0
      const r = amp * Math.cos(ph)
      const ii = amp * Math.sin(ph)
      re[h] = r; im[h] = ii
      re[n - h] = r; im[n - h] = -ii
    }
    radix2Ifft(re, im)
    const sawTbl = new Float32Array(n)
    for (let i = 0; i < n; i++) sawTbl[i] = re[i]
    saw[ti] = sawTbl

    // Square (w=4): exact odd-only 4/(pi*h) harmonics matching fallbackCycle(4).
    re.fill(0); im.fill(0)
    const sqBase = (4 / Math.PI) * halfScale
    for (let h = 1; h <= hMax; h += 2) {
      const ii = -sqBase / h
      im[h] = ii
      im[n - h] = -ii
    }
    radix2Ifft(re, im)
    const sqTbl = new Float32Array(n)
    for (let i = 0; i < n; i++) sqTbl[i] = re[i]
    sq[ti] = sqTbl

    totalBytes += n * 8 // Float32Array * 2 waveforms * 4 bytes
  }
  return { harms: HIRES_SAW_SQ_HARMS, sizes, saw, sq, count, totalBytes }
}

const HIRES_SAW_SQ_BANK = buildHiResSawSqBank()

let _hrLastF = -1
let _hrLastSr = -1
let _hrLastLo = 0
let _hrLastS = 1

function sampleHiResSawSq(w, p, fHz, sr) {
  const bank = HIRES_SAW_SQ_BANK
  const harms = bank.harms
  const sizes = bank.sizes
  const tbls = w === 3 ? bank.saw : bank.sq
  let lo = _hrLastLo
  let s = _hrLastS
  if (fHz !== _hrLastF || sr !== _hrLastSr) {
    _hrLastF = fHz
    _hrLastSr = sr
    const bMax = Math.min(21000, 0.45 * sr)
    const k = bMax / (fHz > 1 ? fHz : 1)
    const last = bank.count - 1
    if (k < harms[0]) { lo = 0; s = 1 }
    else if (k >= harms[last]) { lo = last; s = 1 }
    else {
      let a = 0
      let b = last - 1
      while (a < b) {
        const mid = (a + b + 1) >> 1
        if (harms[mid] <= k) a = mid
        else b = mid - 1
      }
      lo = a
      if (lo === 0) s = 1
      else {
        const u = (k - harms[lo]) / (harms[lo + 1] - harms[lo])
        s = u * u * (3 - 2 * u)
      }
    }
    _hrLastLo = lo
    _hrLastS = s
  }
  const y1 = hermiteN(tbls[lo], sizes[lo], p)
  if (lo === 0 || s >= 0.999) return y1
  const y0 = hermiteN(tbls[lo - 1], sizes[lo - 1], p)
  if (s <= 0.001) return y0
  return y0 + (y1 - y0) * s
}

function hermite512(tbl, p) {
  const ph = p - Math.floor(p)
  const f = ph * MIP_N
  const i1 = Math.floor(f) % MIP_N
  const frac = f - Math.floor(f)
  const i0 = (i1 + MIP_N - 1) % MIP_N
  const i2 = (i1 + 1) % MIP_N
  const i3 = (i1 + 2) % MIP_N
  const y0 = tbl[i0]
  const y1 = tbl[i1]
  const y2 = tbl[i2]
  const y3 = tbl[i3]
  const c0 = y1
  const c1 = 0.5 * (y2 - y0)
  const c2 = 0.5 * (2 * y0 - 5 * y1 + 4 * y2 - y3)
  const c3 = 0.5 * (-y0 + 3 * y1 - 3 * y2 + y3)
  const out = ((c3 * frac + c2) * frac + c1) * frac + c0
  return Number.isFinite(out) ? out : y1
}

// Per-wave level calibration against Batch 6G HW steady-window (0.15..0.42 s) RMS.
// w=0..9 retain the existing manual calibration values (already within +/-1.5 dB and used
// as the 92-case / Init / A001 baseline); w=10..218 are scaled by HW/Web RMS ratio so the
// peak-normalized wave-cycles.json matches the hardware level layering (incl. Harmon 196..218).
const WAVE_GAIN = new Float32Array([
  1.095000, 0.841000, 1.170000, 1.000000, 0.542200, 1.828000, 1.257000, 1.820000, 1.869000, 1.832000, 1.013072, 1.459264,
  1.199181, 1.512662, 1.246816, 1.460529, 1.469225, 1.684640, 1.217054, 0.968569, 1.170473, 1.052706, 1.070699, 1.141909,
  1.392803, 1.208679, 1.461650, 1.873783, 1.476271, 1.314847, 1.096180, 1.744953, 1.759259, 1.783465, 0.910866, 0.961643,
  0.958751, 1.067975, 1.153337, 1.206255, 1.202164, 1.895668, 1.927653, 1.932100, 1.924455, 1.935090, 1.879658, 1.935615,
  1.464433, 1.317055, 1.873077, 1.464083, 1.742028, 1.101341, 1.350877, 1.892884, 1.197117, 1.890869, 1.311199, 1.591224,
  1.868398, 1.759275, 1.863037, 1.560741, 1.493031, 1.921793, 1.761035, 1.923281, 1.328618, 1.503735, 1.120550, 1.176680,
  1.011779, 1.183342, 1.547766, 1.716892, 1.098321, 1.148505, 1.908210, 1.196022, 1.325767, 1.711516, 1.474954, 1.893379,
  1.688222, 1.967558, 1.773290, 1.724347, 1.736844, 1.753136, 1.819285, 1.886086, 1.911897, 1.381737, 1.335432, 1.299290,
  1.578357, 1.810376, 1.632000, 1.617352, 1.628511, 1.284196, 0.839704, 1.268043, 1.206295, 1.470582, 1.850029, 1.298456,
  1.913466, 1.219679, 1.885991, 1.864343, 1.744909, 1.746300, 1.394719, 1.262739, 1.722985, 1.577072, 0.918945, 1.910393,
  1.520417, 1.308243, 1.541501, 1.665653, 1.511409, 1.668162, 1.334921, 1.312965, 1.529421, 1.678982, 1.868004, 1.205798,
  1.101052, 1.259649, 1.769492, 1.371768, 1.878608, 1.781157, 1.882109, 1.398286, 1.364377, 1.374455, 1.069884, 1.911294,
  1.611244, 1.653127, 1.289306, 1.892256, 1.588931, 1.746170, 1.899039, 1.223491, 1.316360, 0.885795, 1.909106, 1.369981,
  1.931655, 1.780820, 1.402000, 1.314461, 1.338671, 1.389571, 1.176466, 1.883081, 1.173106, 1.318224, 1.460116, 1.483243,
  1.780841, 1.844597, 1.516936, 1.634001, 1.469450, 1.340892, 1.258956, 1.855491, 1.467857, 1.134839, 1.176466, 1.086135,
  1.690848, 0.874226, 0.932996, 1.560151, 1.241240, 1.456953, 1.319302, 0.997016, 0.820546, 1.121137, 1.593202, 0.769447,
  1.849437, 1.484942, 1.211017, 1.178760, 0.653714, 0.651498, 0.651282, 0.649696, 0.649908, 0.649995, 0.649186, 0.650891,
  0.651089, 0.651950, 0.652493, 0.653605, 0.652545, 0.652243, 0.650841, 0.649726, 0.648379, 0.646898, 0.648826, 0.650426,
  0.650902, 0.652947, 0.653632,
])

// Per-voice smoothing slot indices (one-pole de-zipper filters, snap on first use)
const SM_OSC_FREQ = 0
const SM_OSC_SCAN = 3
const SM_F1_HZ = 6
const SM_F1_RES = 7
const SM_F1_DRV = 8
const SM_F2_HZ = 9
const SM_F2_RES = 10
const SM_F2_MORPH = 11
const SM_MIX_V1 = 12
const SM_MIX_V2 = 13
const SM_MIX_V3 = 14
const SM_MIX_VN = 15
const SM_MIX_VR = 16
const SM_RING_DEPTH = 17
const SM_AMP_LVL = 18
const SM_PAN = 19
const SM_MUT_DEPTH = 20
const SM_MUT_WET = 24
const SM_MIX_PAN_L = 28 // 5 slots: 28..32 (osc1, osc2, osc3, noise, ringmod)
const SM_MIX_PAN_R = 33 // 5 slots: 33..37
const SM_COUNT = 38

// ---- Calibration tables (match src/params/generated.ts DISPLAY_TABLES) ----
// DISPLAY_TABLES[24]: mutant ratio (0->0.25 ... 1024->64.0)
const MUTANT_RATIO_ANCHORS = [
  [0, 0.25], [128, 0.4], [256, 0.6], [384, 0.75], [512, 1.0],
  [640, 3.0], [768, 6.0], [896, 16.0], [1024, 64.0],
]
function mutantRatioFromParam(raw) {
  const x = clamp(Number.isFinite(raw) ? raw : 512, 0, 1024)
  for (let i = 0; i < MUTANT_RATIO_ANCHORS.length - 1; i++) {
    const [x0, y0] = MUTANT_RATIO_ANCHORS[i]
    const [x1, y1] = MUTANT_RATIO_ANCHORS[i + 1]
    if (x <= x1) return y0 + (y1 - y0) * ((x - x0) / (x1 - x0))
  }
  return 64
}

// DISPLAY_TABLES[15]: filter keytrack (0=-200%, 256=-100%, 512=0%, 768=+100%, 1024=+200%)
function keytrackSemisPerOctave(raw) {
  return clamp(((Number.isFinite(raw) ? raw : 512) - 512) / 256, -2, 2)
}

// Osc Bit Reduction (aligned to CHOICE_TABLES[21] + Batch 9B H128 HW capture):
//   [0:"Off", 1:"16", 2:"12", 3:"10", 4:"9", 5:"8", 6:"7", 7:"6", 8:"5", 9:"4", 10:"3", 11:"2"]
// Hardware uses a floor-truncation quantizer (no +0.5 mid-riser centering) with ~4.1x headroom
// (step = H / 2^(bits-1)) and maps exact/near-zero plateaus (e.g. PW-Orig wet=1024) to the lower
// step via a small bias (0.01). The resulting -step/2 DC offset is stripped on AC-coupled mixer
// outputs, while RingMod AM-modulates it onto the carrier (verified on batch-9e-probes-hw).
// Off (bit===0) is a strict pass-through. Mixer runs post-Mutant; RingMod taps pre-Mutant post-BitRedux.
const BIT_REDUX_HALF_STEPS = [0, 32768, 2048, 512, 256, 128, 64, 32, 16, 8, 4, 2]
const BIT_REDUX_HEADROOM = 4.1
const BIT_REDUX_ZERO_BIAS = 0.01
function applyBitReduction(x, bit) {
  const b = clamp(Math.round(bit), 0, 11)
  if (b === 0) return x
  const half = BIT_REDUX_HALF_STEPS[b]
  const step = BIT_REDUX_HEADROOM / half
  return Math.floor((x - BIT_REDUX_ZERO_BIAS) / step) * step
}

// Voice stereo positions (Manual p.76): Rotate/Random spread voices linearly L->R;
// Alter alternates outward from center (V1 center/left-of-center, V2 right, V3 further left...).
function voicePanPos(idx, stereoMode) {
  // Always normalize over the hardware 8-voice pan span; extended voices 8..15 reuse 0..7's
  // exact pan positions so 8V output and diag/old baselines stay bit-identical.
  const p = idx % HW_VOICES
  const n = HW_VOICES - 1
  if (Math.round(stereoMode) === 1) {
    const mag = (2 * Math.floor(p / 2) + 1) / n
    return (p & 1) ? mag : -mag
  }
  return (p / n) * 2 - 1
}

// Asymmetric soft clipper (diode-ish, for MS-20 / Steiner-Parker character)
function asymClip(x) {
  if (x > 0.65) return 0.65 + tanhApprox((x - 0.65) * 3.2) * 0.35
  if (x < -0.45) return -0.45 + tanhApprox((x + 0.45) * 4.2) * 0.35
  return x
}

// 4-point Catmull-Rom / Hermite cubic fractional delay interpolation.
// Eliminates linear/allpass-stepped zipper imaging noise in modulated delay FX (Batch 8F).
function readHermite(buf, writeIdx, delaySamples) {
  const len = buf.length
  let d = delaySamples
  if (!Number.isFinite(d)) d = 2
  if (d < 2) d = 2
  else if (d > len - 3) d = len - 3
  let pos = writeIdx - d
  while (pos < 0) pos += len
  while (pos >= len) pos -= len
  const i1 = Math.floor(pos)
  const t = pos - i1
  const i0 = i1 === 0 ? len - 1 : i1 - 1
  const i2 = i1 + 1 < len ? i1 + 1 : 0
  const i3 = i2 + 1 < len ? i2 + 1 : 0
  const y0 = buf[i0]
  const y1 = buf[i1]
  const y2 = buf[i2]
  const y3 = buf[i3]
  const c1 = 0.5 * (y2 - y0)
  const c2 = y0 - 2.5 * y1 + 2 * y2 - 0.5 * y3
  const c3 = 0.5 * (y3 - y0) + 1.5 * (y1 - y2)
  return ((c3 * t + c2) * t + c1) * t + y1
}

// One-pole smoothed circular buffer fractional read (linear interpolation).
function readFrac(buf, writeIdx, delaySamples) {
  const len = buf.length
  let d = delaySamples
  if (!Number.isFinite(d)) d = 1
  d = clamp(d, 1, len - 2)
  let pos = (writeIdx - d) % len
  if (pos < 0) pos += len
  // IEEE-754 rounding: when writeIdx - d is a tiny negative (-1e-13), adding len rounds to len exactly.
  if (pos >= len) pos = 0
  const i0 = Math.floor(pos)
  const frac = pos - i0
  const i1 = i0 + 1 < len ? i0 + 1 : 0
  return buf[i0] * (1 - frac) + buf[i1] * frac
}

// First-order allpass fractional delay for feedback loops: unity magnitude at all
// frequencies (linear interpolation loses up to 3 dB per pass at half-sample delays).
const AP_C_TABLE = new Float64Array(1025)
for (let i = 0; i < 1025; i++) {
  const f = i / 1024
  AP_C_TABLE[i] = (1 - f) / (1 + f)
}
const _fracDual = { lin: 0, ap: 0 }
function readFracDual(buf, writeIdx, delaySamples, ap) {
  const len = buf.length
  let d = delaySamples
  if (!Number.isFinite(d)) d = 1
  if (d < 2) d = 2
  else if (d > len - 3) d = len - 3
  const n = d | 0
  const frac = d - n
  let pos = writeIdx - n
  if (pos < 0) pos += len
  const x = buf[pos]
  const i1 = pos + 1 < len ? pos + 1 : 0
  _fracDual.lin = x * (1 - frac) + buf[i1] * frac
  if (frac < 1e-5) { _fracDual.ap = x; return _fracDual }
  const c = AP_C_TABLE[(frac * 1024 + 0.5) | 0]
  const y = c * x + ap.x - c * ap.y
  ap.x = x
  ap.y = Number.isFinite(y) ? y : 0
  _fracDual.ap = ap.y
  return _fracDual
}

// Shared TPT SVF core (no per-sample allocations)
const _svfOut = { lp: 0, bp: 0, hp: 0, notch: 0 }
function svfRun(x, f, k, sr, st, off) {
  const g = Math.tan(Math.PI * clamp(f, 20, sr * 0.44) / sr)
  const a1 = 1 / (1 + g * (g + k))
  const a2 = g * a1
  const a3 = g * a2
  const s1 = st[off]
  const s2 = st[off + 1]
  const v3 = x - s2
  const v1 = a1 * s1 + a2 * v3
  const v2 = s2 + a2 * s1 + a3 * v3
  st[off] = 2 * v1 - s1
  st[off + 1] = 2 * v2 - s2
  _svfOut.lp = v2
  _svfOut.bp = v1
  _svfOut.hp = x - k * v1 - v2
  _svfOut.notch = x - k * v1
  return v2
}

// Variant with explicit minimum cutoff (LP 3-Ler needs sub-20 Hz corners at low cutoff).
function svfRunMin(x, f, k, sr, st, off, minF) {
  const g = Math.tan(Math.PI * clamp(f, minF, sr * 0.44) / sr)
  const a1 = 1 / (1 + g * (g + k))
  const a2 = g * a1
  const a3 = g * a2
  const s1 = st[off]
  const s2 = st[off + 1]
  const v3 = x - s2
  const v1 = a1 * s1 + a2 * v3
  const v2 = s2 + a2 * s1 + a3 * v3
  st[off] = 2 * v1 - s1
  st[off + 1] = 2 * v2 - s2
  _svfOut.lp = v2
  _svfOut.bp = v1
  _svfOut.hp = x - k * v1 - v2
  _svfOut.notch = x - k * v1
  return v2
}

function envQuant(v, quant) {
  return quant > 0 ? quantizeLfoValue(v * 2 - 1, quant) * 0.5 + 0.5 : v
}

function distortShape(x, drive, bias, curve) {
  const y = x * drive + bias
  const soft = tanhApprox(y)
  const hard = (clamp(y, -0.78, 0.78) / 0.78) * 0.9
  let z = soft * (1 - curve) + hard * curve
  // DSP 8J: subtract exact zero-input output so asym bias (e.g. F095 p3=24) emits zero DC at silence
  // (old `bias * 0.35` left -0.112 DC -> -0.0089 startup thump). Zero impact when bias=0 (6K P1).
  if (bias !== 0) {
    const dcSoft = tanhApprox(bias)
    const dcHard = (clamp(bias, -0.78, 0.78) / 0.78) * 0.9
    z -= dcSoft * (1 - curve) + dcHard * curve
  }
  return Number.isFinite(z) ? z : 0
}

// Vowel formant centres (Hz) for A / E / I / O / U (Batch 6K HW measured, ctrl=512, res=640)
const VOWEL_FORMANTS_4 = [
  [673, 1199, 2691, 4032], // A
  [424, 2136, 3020, 3805], // E
  [224, 2397, 3200, 4271], // I
  [476, 800, 2136, 3390],  // O
  [238, 599, 2540, 4271],  // U
]
// CHOICE_TABLES[9]: filter1vowelorder (0..7)
const VOWEL_ORDERS = [
  [0, 1, 2, 3, 4], // AEIOU
  [0, 2, 4, 1, 3], // AIUEO
  [0, 4, 2, 3, 1], // AUIOE
  [0, 3, 4, 2, 1], // AOUIE
  [2, 3, 4, 0, 1], // IOUAE
  [4, 1, 0, 3, 2], // UEAOI
  [2, 3, 1, 0, 4], // IOEAU
  [4, 2, 1, 0, 3], // UIEAO
]
const VOWEL_KS_4 = [0.274, 0.125, 0.180, 0.163]
const VOWEL_AMPS_4 = [1.334, 0.900, 0.719, 0.821]

// DISPLAY_TABLES[5] (Delay time, raw 0..1024 -> seconds)
const DELAY_TIME_ANCHORS = [
  [0, 0.001], [32, 0.005], [64, 0.009], [128, 0.025], [192, 0.055], [256, 0.095],
  [320, 0.135], [384, 0.200], [400, 0.220], [448, 0.280], [512, 0.360], [576, 0.480],
  [640, 0.640], [704, 0.850], [768, 1.090], [832, 1.500], [896, 1.900], [960, 2.300],
  [1024, 3.000],
]
function delayTimeNormToSec(raw) {
  const x = clamp(Number.isFinite(raw) ? raw : 380, 0, 1024)
  for (let i = 0; i < DELAY_TIME_ANCHORS.length - 1; i++) {
    const [x0, y0] = DELAY_TIME_ANCHORS[i]
    const [x1, y1] = DELAY_TIME_ANCHORS[i + 1]
    if (x <= x1) return y0 + (y1 - y0) * ((x - x0) / (x1 - x0))
  }
  return 3.0
}

// DISPLAY_TABLES[9] (Env attack/hold, raw 0..1024), DISPLAY_TABLES[11] (decay/release),
// DISPLAY_TABLES[13] (Env delay, raw 0..127), DISPLAY_TABLES[40] (Reverb time, raw 0..1024)
const ENV_TIME_ATTACK_TABLE = [0.0, 0.002, 0.004, 0.006, 0.008, 0.01, 0.012, 0.014, 0.016, 0.018, 0.02, 0.024, 0.028, 0.032, 0.036, 0.04, 0.048, 0.056, 0.064, 0.072, 0.08, 0.096, 0.112, 0.128, 0.144, 0.16, 0.192, 0.224, 0.256, 0.288, 0.32, 0.384, 0.448, 0.512, 0.576, 0.64, 0.768, 0.896, 1.02, 1.15, 1.28, 1.53, 1.79, 2.04, 2.3, 2.56, 3.07, 3.58, 4.09, 4.6, 5.12, 6.14, 7.16, 8.19, 9.21, 10.0, 12.0, 14.0, 16.0, 18.0, 20.0, 24.0, 28.0, 32.0, 36.0]
const ENV_TIME_DECAY_TABLE = [0.0, 0.004, 0.008, 0.012, 0.016, 0.02, 0.024, 0.028, 0.032, 0.036, 0.04, 0.048, 0.056, 0.064, 0.072, 0.08, 0.096, 0.112, 0.128, 0.144, 0.16, 0.192, 0.224, 0.256, 0.288, 0.32, 0.384, 0.448, 0.512, 0.576, 0.64, 0.768, 0.896, 1.02, 1.15, 1.28, 1.53, 1.79, 2.04, 2.3, 2.56, 3.07, 3.58, 4.09, 4.6, 5.12, 6.14, 7.16, 8.19, 9.21, 10.0, 12.0, 14.0, 16.0, 20.0, 24.0, 28.0, 32.0, 36.0, 40.0, 44.0, 48.0, 52.0, 56.0, 60.0]
const ENV_TIME_DELAY_TABLE = [0.0, 0.004, 0.008, 0.012, 0.016, 0.02, 0.028, 0.036, 0.048, 0.064, 0.08, 0.112, 0.144, 0.192, 0.256, 0.32, 0.448, 0.544, 0.704, 0.96, 1.22, 1.66, 2.17, 2.81, 3.84, 4.86, 6.65, 8.7, 11.0, 15.0, 19.0, 24.0, 32.0]
const REVERB_TIME_TABLE = [0.12, 0.17, 0.23, 0.3, 0.4, 0.48, 0.56, 0.66, 0.8, 1.02, 1.1, 1.3, 1.5, 1.75, 2.05, 2.25, 2.5, 2.9, 3.3, 3.7, 4.0, 4.6, 5.4, 6.5, 8.0, 11.0, 15.0, 19.0, 23.0, 29.0, 38.0, 58.0, 90.0]
const OUTPUT_TRIM = 0.50

// Precomputed param key tables (eliminates per-sample template string allocations)
const OSC_KEYS = [0, 1, 2].map((i) => {
  const op = `osc${i + 1}`
  return {
    op,
    semi: `${op}semi`,
    pitch: `${op}pitch`,
    cent: `${op}cent`,
    keytrack: `${op}keytrack`,
    mode: `${op}mode`,
    type: `${op}type`,
    wavscan: `${op}wavscan`,
    bitreduction: `${op}bitreduction`,
    scanWaves: [1, 2, 3, 4, 5, 6, 7, 8].map((k) => `${op}wavscanwave${k}`),
  }
})
const DEST_ALL_OSC_PITCH_KEYS = ['alloscpitch']
const MIX_PAN_KEYS = ['mixerosc1pan', 'mixerosc2pan', 'mixerosc3pan', 'mixernoisepan', 'mixerringmodpan']
function isGlobalModKey(k) {
  return k.startsWith('prefx') || k.startsWith('postfx') || k.startsWith('delay') || k.startsWith('reverb') || k.startsWith('lfo')
}
const MUT_KEYS = [1, 2, 3, 4].map((m) => {
  const mp = `mutant${m}`
  return {
    mp,
    mode: `${mp}mode`,
    depth: `${mp}depth`,
    wet: `${mp}wet`,
    ratio: `${mp}ratio`,
    window: `${mp}window`,
    feedback: `${mp}feedback`,
    sourcefmlin: `${mp}sourcefmlin`,
    sourceoscsync: `${mp}sourceoscsync`,
    warps: [1, 2, 3, 4, 5, 6, 7, 8].map((k) => `${mp}warp${k}`),
  }
})
const ENV_KEYS = [1, 2, 3, 4, 5].map((e) => {
  const ep = `env${e}`
  return {
    ep,
    bpmsync: `${ep}bpmsync`,
    sustain: `${ep}sustain`,
    reset: `${ep}reset`,
    legato: `${ep}legato`,
    freerun: `${ep}freerun`,
    atkcurve: `${ep}atkcurve`,
    deccurve: `${ep}deccurve`,
    relcurve: `${ep}relcurve`,
    quantize: `${ep}quantize`,
    loop: `${ep}loop`,
    trigs: [1, 2, 3, 4].map((k) => `${ep}trigsrc${k}`),
    off: {
      delay: `${ep}delaysyncoff`,
      attack: `${ep}attacksyncoff`,
      hold: `${ep}holdsyncoff`,
      decay: `${ep}decaysyncoff`,
      release: `${ep}releasesyncoff`,
    },
    on: {
      delay: `${ep}delaysyncon`,
      attack: `${ep}attacksyncon`,
      hold: `${ep}holdsyncon`,
      decay: `${ep}decaysyncon`,
      release: `${ep}releasesyncon`,
    },
  }
})
const LFO_KEYS = [1, 2, 3, 4, 5].map((l) => {
  const lp = `lfo${l}`
  return {
    lp,
    bpmsync: `${lp}bpmsync`,
    trigsync: `${lp}trigsync`,
    ratesyncon: `${lp}ratesyncon`,
    ratesyncoff: `${lp}ratesyncoff`,
    delaysyncon: `${lp}delaysyncon`,
    delaysyncoff: `${lp}delaysyncoff`,
    fadeinsyncon: `${lp}fadeinsyncon`,
    fadeinsyncoff: `${lp}fadeinsyncoff`,
    oneshot: `${lp}oneshot`,
    wave: `${lp}wave`,
    level: `${lp}level`,
    phase: `${lp}phase`,
    steps: `${lp}steps`,
    smooth: `${lp}smooth`,
    quantize: `${lp}quantize`,
    stepKeys: Array.from({ length: 64 }, (_, k) => `${lp}step${k + 1}`),
  }
})
const ARP_DIV_BEATS = [4, 2, 1, 0.5, 0.25, 0.125, 8 / 3, 4 / 3, 2 / 3, 1 / 3, 1 / 6, 1 / 12]
// Hardware-captured Hydrasynth DR Arp Phrases 1..64 (scripts/ab-bench/out/arp-phrases-hw.json).
// Entry: [steps (16|32), [[startStep, lenSteps, semi], ...]]; 0-indexed by (arpphrase - 1).
const ARP_PHRASES = [
  [32, [[0,2,0],[3,2,0],[6,1,0],[8,5.5,0],[14,1,0],[16,2,0],[19,2,0],[22,1,0],[24,3,1],[27,3,1],[30,2,-2]]], // P01
  [16, [[0,3,-12],[3,1,-5],[6,2,-2],[8,3,0],[11,1,-2],[14,2,-5]]], // P02
  [16, [[0,1,-12],[1,1,-5],[2,1,-2],[3,1,3],[4,1,5],[5,1,10],[6,1,5],[7,1,3],[8,1,-12],[9,1,-5],[10,1,-2],[11,1,3],[12,1,5],[13,1,-2],[14,1,10],[15,1,3]]], // P03
  [16, [[0,2,0],[2,1,5],[3,1,7],[4,1,12],[5,1,7],[6,1,5],[7,1,0],[8,2,3],[10,1,5],[11,1,7],[12,1,10],[13,1,7],[14,1,5],[15,1,3]]], // P04
  [16, [[0,2,0],[2,1,12],[4,1,0],[5,1,10],[7,1,0],[8,1,12],[9,1,7],[10,1,0],[11,1,0],[12,1,10],[13,1,0],[14,1,12]]], // P05
  [16, [[0,2,0],[2,1,-5],[3,1,-5],[4,2,-2],[6,2,0],[8,2,0],[10,1,-5],[11,1,-5],[12,2,-2],[14,2,0]]], // P06
  [16, [[0,1,-12],[1,1,0],[2,1,0],[3,1,0],[4,2,1],[6,1,0],[7,1,0],[8,1,0],[9,1,0],[10,1,0],[11,1,0],[12,1,1],[13,1,1],[14,1,0],[15,1,0]]], // P07
  [16, [[0,1,0],[1,1,7],[2,1,8],[3,1,12],[4,1,15],[5,1,12],[6,1,12],[7,1,8],[9,1,8],[10,1,7],[11,1,7],[12,1,3],[13,1,3],[14,1,7],[15,1,7]]], // P08
  [32, [[0,1,0],[2,1,0],[4,1,0],[6,1,12],[7,1,0],[9,1,0],[10,1,0],[12,1,0],[14,1,8],[15,1,7],[16,1,0],[18,1,0],[20,1,0],[22,1,0],[23,1,12],[25,1,0],[26,1,0],[28,1,0],[30,1,10],[31,1,12]]], // P09
  [16, [[0,1,0],[1,1,10],[2,1,12],[3,1,0],[4,1,10],[5,1,12],[6,1,0],[7,1,10],[8,1,12],[9,1,0],[10,1,10],[11,1,12],[12,1,0],[13,1,10],[14,1,7],[15,1,0]]], // P10
  [16, [[0,1,0],[1,1,-12],[2,1,-12],[3,1,-2],[4,1,0],[6,1,-12],[7,1,0],[9,1,1],[11,1,1],[12,1,1],[13,1,-12],[14,1,3]]], // P11
  [32, [[0,1,0],[1,1,0],[2,1,0],[3,1,0],[5,1,0],[6,1,0],[7,1,0],[8,1,0],[9,1,0],[10,1,0],[12,1,0],[14,1,7],[16,1,1],[17,1,1],[18,1,1],[19,1,1],[21,1,1],[22,1,1],[23,1,1],[24,1,1],[25,1,1],[26,1,1],[28,1,3],[30,1,5]]], // P12
  [16, [[0,1,0],[2,1,5],[4,1,3],[5,1,0],[7,1,7],[8,1,3],[10,1,10],[12,1,12],[13,1,7],[15,1,-2]]], // P13
  [32, [[0,1,0],[2,1,0],[3,1,0],[4,1,0],[6,1,0],[7,1,0],[8,1,0],[9,1,0],[10,1,0],[11,1,0],[12,1,7],[14,1,7],[16,1,3],[17,1,3],[18,1,3],[20,1,3],[22,1,3],[23,1,3],[24,1,3],[25,1,3],[26,1,3],[27,1,3],[28,1,10],[30,1,10]]], // P14
  [16, [[0,1,0],[1,1,7],[2,1,10],[3,1,14],[4,1,15],[5,1,14],[6,1,10],[7,1,7]]], // P15
  [16, [[0,1,12],[1,1,0],[2,1,4],[3,1,0],[4,1,7],[5,1,0],[6,1,4],[7,1,0]]], // P16
  [32, [[0,1,0],[1,2,7],[3,1,8],[4,3,7],[9,2,7],[11,1,7],[12,1,19],[14,1,7],[16,1,0],[17,2,7],[19,1,8],[20,3,7],[25,2,7],[27,1,7],[28,1,15],[30,1,12]]], // P17
  [16, [[0,1,0],[3,1,0],[6,1,0],[10,1,3],[12,1,3],[14,1,1]]], // P18
  [16, [[0,1,0],[1,1,12],[2,1,15],[3,1,17],[4,1,0],[5,1,12],[6,1,14],[7,1,15],[8,1,0],[9,1,7],[10,1,10],[11,1,12],[12,1,0],[13,1,0],[14,1,7],[15,1,8]]], // P19
  [16, [[0,1,-12],[1,1,-5],[2,1,3],[3,1,5],[4,1,8],[5,1,7],[6,1,3],[7,1,5],[8,1,2],[9,1,3],[10,1,0],[11,1,2],[12,1,-2],[13,1,-5],[14,1,-2],[15,1,0]]], // P20
  [32, [[0,1,0],[3,1,12],[5,1,0],[6,1,13],[8,1,0],[10,1,12],[12,1,10],[13,1,12],[14,1,-2],[15,1,0],[16,1,0],[19,1,12],[21,1,0],[22,1,13],[24,1,0],[25,1,0],[26,1,12],[28,1,16],[29,1,0],[30,1,12]]], // P21
  [16, [[0,1,0],[2,1,12],[4,1,0],[5,1,14],[7,1,0],[8,1,15],[10,1,0],[11,1,14],[13,1,0],[14,1,12]]], // P22
  [16, [[0,1,0],[1,1,0],[2,1,12],[3,1,0],[4,1,15],[5,1,0],[6,1,14],[7,1,0],[8,1,15],[9,1,0],[10,1,17],[11,1,0],[12,1,15],[13,1,0],[14,1,14],[15,1,0]]], // P23
  [16, [[0,1,0],[2,0.5,0],[3,0.5,0],[5,0.5,0],[7,0.5,-4],[9,0.5,-4],[11,0.5,-2],[13,0.5,-2],[14,0.5,-2]]], // P24
  [16, [[0,2,0],[4,1,0],[6,1,0],[7,1,12],[8,1,0],[10,1,0],[11,1,0],[13,1,0],[14,2,0]]], // P25
  [16, [[0,1,0],[1,1,0],[2,1,12],[3,1,0],[4,1,14],[5,1,0],[6,1,17],[7,1,0],[8,1,16],[9,1,0],[10,1,12],[11,1,0],[12,1,14],[13,1,0],[14,1,7],[15,1,0]]], // P26
  [32, [[0,1,0],[3,1,3],[6,1,5],[8,1,6],[10,1,5],[12,1,3],[13,1,0],[16,1,0],[19,1,12],[22,1,5],[24,1,6],[25,1,5],[26,1,3],[27,1,0],[28,1,-2],[29,1,0]]], // P27
  [32, [[0,1,0],[1,1,0],[2,1,0],[4,1,0],[6,1,0],[7,1,0],[8,1,-1],[9,1,-1],[10,1,-1],[12,1,-1],[14,1,-1],[15,1,-1],[16,1,-2],[17,1,-2],[18,1,-2],[19,1,-2],[20,1,-2],[22,1,-2],[23,1,-2],[24,1,-3],[26,1,-3],[28,1,-3],[30,1,-3]]], // P28
  [16, [[0,1,0],[2,1,4],[4,1,5],[5,1,4],[7,1,0],[9,1,12],[11,1,12],[12,1,12],[14,1,12],[15,1,7]]], // P29
  [16, [[0,1,0],[1,1,-3],[2,1,-5],[3,1,-8],[4,1,-3],[5,1,-5],[6,1,-8],[7,1,-12]]], // P30
  [16, [[0,1,0],[1,1,4],[2,1,7],[3,1,0],[4,1,12],[5,1,7],[6,1,4],[7,1,0]]], // P31
  [32, [[0,1,0],[1,1,-12],[2,1,-12],[3,1,-2],[5,1,-12],[6,1,0],[8,1,-12],[9,1,-12],[10,1,-2],[11,1,-12],[12,1,3],[14,1,4],[16,1,5],[17,1,-7],[18,1,-7],[19,1,3],[21,1,-7],[22,1,5],[24,1,-7],[25,1,-7],[26,1,6],[27,1,-7],[28,1,5],[30,1,3]]], // P32
  [32, [[0,1,0],[1,1,0],[2,1,12],[3,1,0],[4,1,12],[5,1,0],[6,1,0],[7,1,13],[8,1,0],[9,1,0],[10,1,12],[11,1,10],[12,1,0],[13,1,0],[14,1,7],[15,1,0],[16,1,0],[17,1,0],[18,1,12],[19,1,0],[20,1,12],[21,1,0],[22,1,0],[23,1,13],[24,1,12],[25,1,0],[26,1,24],[27,1,0],[28,1,0],[29,1,7],[30,1,0],[31,1,0]]], // P33
  [16, [[0,1,0],[1,1,0],[2,1,3],[4,1,5],[7,1,0],[9,1,0],[10,1,3],[12,1,5]]], // P34
  [16, [[0,1,0],[1,1,0],[2,1,4],[3,1,4],[4,1,7],[5,1,7],[6,1,12],[7,1,12]]], // P35
  [16, [[0,1,0],[1,1,6],[2,1,11],[3,1,16],[4,1,18],[5,1,16],[6,1,11],[7,1,6]]], // P36
  [16, [[0,1,0],[2,1,-2],[3,1,0],[5,1,-12],[7,1,-12],[8,1,0],[10,1,-2],[11,1,0],[13,1,3],[14,1,0],[15,1,-2]]], // P37
  [16, [[0,1,0],[2,1,0],[3,1,0],[4,1,12],[5,1,0],[7,1,0],[9,1,10],[10,1,0],[11,1,10],[12,1,8],[14,1,7],[15,1,0]]], // P38
  [16, [[0,1,0],[3,1,-5],[6,1,0],[8,1,1],[11,1,-4],[14,1,1]]], // P39
  [16, [[0,1,0],[1,1,3],[2,1,7],[3,1,8],[4,1,7],[5,1,3],[6,1,0],[7,1,3]]], // P40
  [16, [[0,1,-12],[1,1,-12],[2,1,0],[3,1,-2],[4,1,0],[5,1,-12],[6,1,-2],[7,1,0],[8,1,-12],[9,1,-12],[10,1,0],[11,1,-2],[12,1,3],[13,1,2],[14,1,-2],[15,1,0]]], // P41
  [16, [[0,1,0],[2,1,-2],[4,1,-12],[5,1,0],[7,1,-12],[8,1,-5],[10,1,-2],[12,1,-12],[13,1,0],[14,1,-5],[15,1,-12]]], // P42
  [16, [[0,1,0],[2,1,15],[3,1,14],[4,1,10],[5,1,12],[6,1,7],[7,1,5],[8,1,12],[9,1,0],[10,1,3],[11,1,7],[12,1,8],[13,1,7],[14,1,3],[15,1,5]]], // P43
  [16, [[0,1,-12],[1,1,0],[2,1,0],[3,1,-12],[4,1,0],[5,1,-12],[6,1,-2],[7,1,0],[8,1,-12],[9,1,0],[10,1,0],[11,1,0],[12,1,-12],[13,1,3],[14,1,3],[15,1,4]]], // P44
  [16, [[0,1,0],[3,1,0],[11,1,0],[12,1,12],[14,1,19]]], // P45
  [16, [[0,1,0],[1,1,9],[2,1,7],[3,1,9],[4,1,5],[5,1,7],[6,1,4],[7,1,5]]], // P46
  [32, [[0,2,-12],[2,1,4],[3,1,4],[6,1,5],[8,1,4],[11,1,0],[14,2,-12],[16,2,-12],[18,1,4],[19,1,4],[22,1,5],[24,4,4]]], // P47
  [16, [[0,1,0],[1,1,0],[2,1,-12],[3,1,2],[5,1,-12],[6,1,0],[8,1,3],[9,1,3],[10,1,-12],[11,1,5],[13,1,-12],[14,1,3]]], // P48
  [16, [[0,1,0],[1,1,5],[2,1,7],[3,1,8],[5,2,7],[7,1,5]]], // P49
  [16, [[0,1,0],[1,1,5],[2,1,9],[3,1,9],[4,1,12],[5,1,17],[6,1,21],[7,1,17],[8,1,12],[9,1,12],[10,1,9],[11,1,5]]], // P50
  [16, [[0,1,0],[1,1,-16],[2,1,-9],[3,1,0],[4,1,3],[5,1,-16],[6,1,-9],[7,1,0],[8,1,8],[9,1,-16],[10,1,-9],[11,1,0],[12,1,3],[13,1,-16],[14,1,-9],[15,1,0]]], // P51
  [16, [[0,1,0],[1,1,0],[2,1,-5],[3,1,3],[6,1,2],[8,1,0],[9,1,0],[10,1,-5],[11,1,-2],[14,1,0]]], // P52
  [16, [[0,1,0],[1,1,0],[2,1,0],[3,1,12],[4,1,0],[5,1,0],[6,1,12],[7,1,0],[8,1,0],[9,1,12],[10,1,0],[11,1,0],[12,1,0],[13,1,0],[14,1,12],[15,1,0]]], // P53
  [16, [[0,1,0],[1,1,0],[2,1,12],[3,1,0],[4,1,0],[5,3,15],[8,1,0],[9,1,14],[10,1,0],[12,1,0],[13,1,7],[14,1,0],[15,1,0]]], // P54
  [32, [[0,1,0],[3,1,0],[6,3,3],[10,1,2],[12,1,2],[13,1,0],[16,1,0],[18,1,0],[19,1,0],[22,3,-2],[26,1,-5],[28,1,-2],[29,1,0]]], // P55
  [16, [[0,1,0],[1,1,0],[3,1,3],[6,1,0],[8,1,5],[10,1,0],[11,1,3],[14,1,0]]], // P56
  [16, [[0,1,0],[1,1,0],[2,4,12],[6,1,10],[8,1,0],[10,1,7],[12,1,5],[14,1,3]]], // P57
  [16, [[0,1,-12],[1,1,-12],[2,2,0],[4,1,-2],[5,1,0],[6,1,-12],[7,3,0],[10,2,3],[12,1,-2],[13,3,0]]], // P58
  [32, [[0,1,0],[1,1,0],[2,2,12],[4,1,16],[6,1,0],[7,1,12],[10,2,14],[12,1,10],[13,1,12],[14,2,7],[16,1,0],[18,1,0],[19,1,0],[20,1,16],[22,1,0],[23,1,17],[26,2,24],[28,1,19],[29,1,12],[30,1,7],[31,1,4]]], // P59
  [16, [[0,1,0],[1,1,3],[2,1,7],[3,1,10],[4,1,15],[5,1,10],[6,1,7],[7,1,3]]], // P60
  [16, [[0,1,0],[2,1,4],[3,1,7],[4,1,12],[6,1,7],[7,1,4]]], // P61
  [16, [[0,1,0],[1,1,12],[2,1,0],[3,1,14],[4,1,0],[5,1,7],[6,1,16],[7,1,12],[8,1,0],[9,1,12],[10,1,0],[11,1,14],[12,1,19],[13,1,7],[14,1,12],[15,1,0]]], // P62
  [16, [[0,1,0],[1,1,12],[2,1,0],[3,2,14],[5,1,12],[6,1,7],[7,1,0],[8,1,0],[9,1,12],[10,1,14],[11,2,19],[13,1,14],[14,1,7],[15,1,0]]], // P63
  [16, [[0,1,0],[1,1,7],[2,1,12],[3,1,0],[4,1,13],[5,1,12],[6,1,7],[7,1,12],[8,1,0],[9,1,7],[10,1,12],[11,1,7],[12,1,19],[13,1,7],[14,1,12],[15,1,0]]], // P64
]
// Orthogonal Walsh-sign FDN output taps (dot product = 0.000) eliminate L/R anti-phase cancellation.
const REV_OUT_WEIGHTS_L = [1, -0.8, 0.6, -0.5, 0.75, -0.65, 0.5, -0.85]
const REV_OUT_WEIGHTS_R = [0.85, 0.5, -0.65, -0.75, -0.5, -0.6, 0.8, 1]
const REV_MOD_LINES = [1, 0, 1, 0, 0, 1, 0, 1]
const REV_TYPE_CONFIGS = [
  { len: 1.32, rt: 1.0, damp: 0.9, diff: 0.62, modRate: 0.28, modDepth: 2.5, predelay: 1.0, outGain: 0.500, hiScale: 1.0, bloomSec: 0 },
  { len: 0.78, rt: 1.0, damp: 1.02, diff: 0.58, modRate: 0.5, modDepth: 1.2, predelay: 1.0, outGain: 0.433, hiScale: 1.0, bloomSec: 0 },
  { len: 0.62, rt: 0.97, damp: 0.7, diff: 0.72, modRate: 0.2, modDepth: 0.8, predelay: 1.0, outGain: 0.396, hiScale: 0.78, bloomSec: 0 },
  { len: 1.55, rt: 1.03, damp: 1.18, diff: 0.66, modRate: 0.16, modDepth: 5.0, predelay: 1.0, outGain: 0.205, hiScale: 1.0, bloomSec: 0 },
]
// Cloud Reverb two-stage discrete onset post-predelay (HW Batch 6H h_revc_pre0/256/512/lgate):
// Stage 1 pre-tap @ +140 ms (-17.0 dB rel Stage 2, no tail); Stage 2 main @ +220 ms (0 dB).
const CLOUD_STAGE2_GAIN = 0.28
const CLOUD_STAGE1_GAIN = CLOUD_STAGE2_GAIN * 0.14125375 // -17.0 dB relative to Stage 2
// Reverb control-law anchor tables (module-level, zero per-block allocation).
const R_T = [0, 128, 256, 512, 768, 960, 1023]
const R_S = [0.12, 0.5, 1.255, 3.16, 10.71, 49.3, 90]
const R_H = [0, 7.5, 10.9, 12, 12]
const R_W = [0, 0.0519, 0.2344, 0.5012, 1]
const R_D = [1, 0.881, 0.767, 0.569, 0]
function revTimeLog(r) {
  let j = 1
  while (j < 6 && r > R_T[j]) j++
  return R_S[j - 1] * Math.pow(R_S[j] / R_S[j - 1], (r - R_T[j - 1]) / (R_T[j] - R_T[j - 1]))
}

function lerpAnchors(table, pos) {
  const n = table.length - 1
  const x = clamp(pos, 0, n)
  const i = Math.min(n - 1, Math.floor(x))
  const f = x - i
  return table[i] + (table[i + 1] - table[i]) * f
}

class SVF {
  constructor() {
    this.ic1eq = 0; this.ic2eq = 0
    this.ic1eq2 = 0; this.ic2eq2 = 0
    this.y1 = 0
    this.lad2 = new Float64Array(2)
    this.lad3 = new Float64Array(3)
    this.lad4 = new Float64Array(4)
    this.ladTaps = new Float64Array(3)
    this.ladTapsA = new Float64Array(3)
    this.ladU = 0
    this.ladPrevIn = 0
    this.ladOsPrev = 0
    this.msSt = new Float64Array(2)
    this.stnSt = new Float64Array(2)
    this.gateSt = new Float64Array(4)
    this.fatSt = new Float64Array(4)
    this.vowSt = new Float64Array(8)
    this.l8St = new Float64Array(8)
    this.bw4St = new Float64Array(4)
    this.lastF1Type = -1
    this.driveCompType = -1
    this.driveCompD = -1
    this.driveCompR = -1
    this.driveCompGain = 1
    this.ladLiftD = -1
    this.ladLiftCn = -1
    this.ladLiftGain = 1
    this.t7Cn = -1
    this.t7Mult = 0.57
    this.t7Gain = 1
    this.bp8Cn = -1
    this.bp8Mult = 1
    this.bp8Lp = 0
  }
  reset() {
    this.ic1eq = 0; this.ic2eq = 0
    this.ic1eq2 = 0; this.ic2eq2 = 0
    this.y1 = 0
    this.lad2.fill(0); this.lad3.fill(0); this.lad4.fill(0)
    this.msSt.fill(0); this.stnSt.fill(0)
    this.gateSt.fill(0); this.fatSt.fill(0); this.vowSt.fill(0); this.l8St.fill(0); this.bw4St.fill(0)
    this.ladTaps.fill(0); this.ladTapsA.fill(0); this.ladU = 0
    this.ladPrevIn = 0; this.ladOsPrev = 0
    this.lastF1Type = -1
    this.driveCompType = -1
    this.driveCompD = -1; this.driveCompR = -1; this.driveCompGain = 1
    this.ladLiftD = -1; this.ladLiftCn = -1; this.ladLiftGain = 1
    this.bp8Lp = 0
  }
  resetF1States() {
    this.lad2.fill(0); this.lad3.fill(0); this.lad4.fill(0)
    this.msSt.fill(0); this.stnSt.fill(0)
    this.gateSt.fill(0); this.fatSt.fill(0); this.vowSt.fill(0); this.l8St.fill(0); this.bw4St.fill(0)
    this.ladTaps.fill(0); this.ladTapsA.fill(0); this.ladU = 0
    this.ladPrevIn = 0; this.ladOsPrev = 0
    this.y1 = 0
    this.driveCompType = -1
    this.driveCompD = -1; this.driveCompR = -1; this.driveCompGain = 1
    this.ladLiftD = -1; this.ladLiftCn = -1; this.ladLiftGain = 1
    this.bp8Lp = 0
  }
  stepSVF(x, freqHz, res, sr) {
    const g = Math.tan(Math.PI * clamp(freqHz, 20, sr * 0.43) / sr)
    const k = clamp(2.0 - 1.92 * clamp(res, 0, 0.96), 0.08, 2.0)
    const a1 = 1 / (1 + g * (g + k))
    const a2 = g * a1
    const a3 = g * a2
    const v3 = x - this.ic2eq
    const v1 = a1 * this.ic1eq + a2 * v3
    const v2 = this.ic2eq + a2 * this.ic1eq + a3 * v3
    this.ic1eq = 2 * v1 - this.ic1eq
    this.ic2eq = 2 * v2 - this.ic2eq
    return { lp: v2, bp: v1, hp: x - k * v1 - v2, notch: x - k * v1 }
  }
  stepSVF2(x, freqHz, res, sr) {
    const g = Math.tan(Math.PI * clamp(freqHz, 20, sr * 0.43) / sr)
    const k = clamp(2.0 - 1.92 * clamp(res, 0, 0.96), 0.08, 2.0)
    const a1 = 1 / (1 + g * (g + k))
    const a2 = g * a1
    const a3 = g * a2
    const v3 = x - this.ic2eq2
    const v1 = a1 * this.ic1eq2 + a2 * v3
    const v2 = this.ic2eq2 + a2 * this.ic1eq2 + a3 * v3
    this.ic1eq2 = 2 * v1 - this.ic1eq2
    this.ic2eq2 = 2 * v2 - this.ic2eq2
    return { lp: v2, bp: v1, hp: x - k * v1 - v2 }
  }

  // One ladder sub-step at a given TPT coefficient G (used by linear and 2x oversampled paths).
  ladderStep(x, G, k, comp, poles, st, sat, useAsym) {
    let S = 0
    let Gpow = 1
    for (let i = poles - 1; i >= 0; i--) {
      S += Gpow * (1 - G) * st[i]
      Gpow *= G
    }
    const gN = Gpow
    let yN = (gN * comp * x + S) / (1 + k * gN)
    let u = comp * x - k * yN
    if (!Number.isFinite(u)) { st.fill(0); u = x }
    const nl = sat > 0.001
    if (nl) {
      const sg = 1 + sat * 1.5
      u = (useAsym ? asymClip(u * sg) : tanhApprox(u * sg)) / sg
    }
    let sig = u
    for (let i = 0; i < poles; i++) {
      const s = st[i]
      const v = (sig - s) * G
      let y = v + s
      st[i] = y + v
      if (nl) {
        const g2 = 1 + sat * 0.8
        y = (useAsym ? asymClip(y * g2) : tanhApprox(y * g2)) / g2
        st[i] = clamp(st[i], -12, 12)
      }
      if (i < 3) this.ladTaps[i] = y
      sig = y
    }
    this.ladU = u
    return sig
  }

  // ZDF N-stage ladder core (N=2,3,4). Linear when sat<=0 (no added harmonics/alias);
  // when saturation is active (drive/high resonance) it runs a light 2x oversampled path
  // with midpoint interpolation and 3-tap decimation to keep aliasing down.
  ladderCore(x, f, r, poles, sr, st, sat, useAsym) {
    const satAmt = Math.max(0, Number.isFinite(sat) ? sat : 0)
    const kBase = poles === 4 ? 4.15 : poles === 3 ? 2.85 : 2.05
    const k = clamp(r, 0, 0.94) * kBase
    const comp = 1 + k * 0.55 // subtle low-end resonance compensation
    const fc = clamp(f, 20, sr * 0.44)
    if (satAmt <= 0.001) {
      const g = Math.tan(Math.PI * fc / sr)
      const G = g / (1 + g)
      this.ladTaps.fill(0)
      return this.ladderStep(x, G, k, comp, poles, st, 0, useAsym)
    }
    // 2x oversampling with midpoint input interpolation
    const g2 = Math.tan(Math.PI * fc / (sr * 2))
    const G2 = g2 / (1 + g2)
    const xm = 0.5 * (this.ladPrevIn + x)
    this.ladPrevIn = x
    this.ladTaps.fill(0)
    const ya = this.ladderStep(xm, G2, k, comp, poles, st, satAmt, useAsym)
    for (let i = 0; i < 3; i++) this.ladTapsA[i] = this.ladTaps[i]
    const ua = this.ladU
    const yb = this.ladderStep(x, G2, k, comp, poles, st, satAmt, useAsym)
    for (let i = 0; i < 3; i++) this.ladTaps[i] = 0.5 * (this.ladTapsA[i] + this.ladTaps[i])
    this.ladU = 0.5 * (ua + this.ladU)
    // 3-tap lowpass decimation: 0.25 * prev(2x) + 0.5 * mid + 0.25 * current
    const out = 0.25 * this.ladOsPrev + 0.5 * ya + 0.25 * yb
    this.ladOsPrev = yb
    return out
  }

  processF1(x, type, freqHz, res, drive, sr, preDrive = true, special = 512, cutoffNorm = 0.5, vowelOrder = 0) {
    if (type !== this.lastF1Type) {
      this.resetF1States()
      this.lastF1Type = type
    }
    const d = clamp(drive, 0, 1)
    const r = clamp(res, 0, 0.94)
    const f = clamp(freqHz, 20, sr * 0.43)
    // Level-compensated drive: saturates harmonics without blowing up the peak level,
    // with HW-calibrated high-drive curve (d=0->0 dB, d=0.5->+1.4 dB, d=1->+8.0 dB) for Ladder24/Fat24.
    const drvG = 1 + d * 3.5
    const drvComp = d > 0.003 ? (1 / Math.pow(drvG, 0.35)) * Math.pow(10, (d * d * 10.5 - d * 2.5) / 20) : 1
    // DSP 9G: LP Ladder 12 (type===0) uses 4x saturation headroom (s=0.25) with small-signal
    // compensation to eliminate WavStack crest intermodulation (A008 20-250 Hz -18.6..-20.1 dB);
    // all other filter models stay bit-exact on the existing tanh(x * drvG) * drvComp curve.
    let s = preDrive && d > 0.003
      ? (type === 0 ? tanhApprox(x * 0.25 * drvG) * drvComp * 4.0 : tanhApprox(x * drvG) * drvComp)
      : x
    if (!Number.isFinite(s)) s = 0
    let out = s
    const nl = d > 0.003 || r > 0.55
    const sat = d * 0.85 + Math.max(0, r - 0.55) * 0.9

    if (type === 0) {
      // LP Ladder 12: 2-pole SVF calibrated to out/filter-hw (res=0/256/512/800) + LDR12 P0 low-end anchors.
      // DSP 9G: drive-coupled linear Q-damping (+1.80 * d * r^2) tames high-res drive peaks (C075 dPk +2.78->+0.18,
      // B003 dPk +5.11->+2.70) while leaving d=0/r=0 exact and avoiding odd-harmonic explosion on B003 (hRmse ~7.2).
      const f0 = clamp(f * ldr12CutoffMul(cutoffNorm), 20, sr * 0.43)
      const k = clamp(1.68 - 1.92 * r + (d > 0.003 ? 1.80 * d * r * r : 0), 0.11, 2.0)
      svfRun(s, f0, k, sr, this.lad2, 0)
      const y = _svfOut.lp
      // DSP 9F: remove duplicate internal post-SVF tanh on type===0 (HW batch-9e-probes-hw
      // confirmed LP Ladder 12 is single-stage: Pre uses preDrive tanh; Post uses shared :1430 tanh).
      out = y * (1.03 + r * 0.28)
      // DSP LDR12 P1 + 9F + 9G: recalibrated smooth drive-level trim for single-stage s=0.25 headroom.
      // Target = HW cut=256 Pre sweep (+0.45/+4.61/+9.34/+15.36 dB at d=.242/.5/.695/1);
      // nbDb is the fitted s=0.25 baseline gain in dB (0 at d=0). d<=0.003 strictly bypassed.
      if (d > 0.003) {
        const nbDb = d * (15.97 + d * (-10.9475 + d * (17.1366 - d * 5.8458)))
        out *= Math.pow(10, (ldr12DriveTargetDb(d) - nbDb) / 20)
      }
    } else if (type === 1) {
      // LP Ladder 24: 4-pole cascade calibrated to out/filter-hw (res=0/512/800)
      // Low-end cutoff curve: Batch 6K P0-2 measured Ladder24 cutoff multipliers (fc/base) anchors.
      const cn1 = clamp(cutoffNorm, 0, 1)
      let ldr24Mul
      if (cn1 <= 0.167) ldr24Mul = 0.90 + (0.872 - 0.90) * (cn1 / 0.167)
      else if (cn1 <= 0.211) ldr24Mul = 0.872 + (0.914 - 0.872) * ((cn1 - 0.167) / (0.211 - 0.167))
      else if (cn1 <= 0.5) ldr24Mul = 0.914 + (0.947 - 0.914) * ((cn1 - 0.211) / (0.5 - 0.211))
      else ldr24Mul = 0.947 + (1.09 - 0.947) * clamp((cn1 - 0.5) / 0.5, 0, 1)
      const f1 = clamp(f * ldr24Mul, 5, sr * 0.43)
      const kA = clamp(1.55 - 1.32 * r, 0.12, 2.0)
      const kB = clamp(1.42 - 1.05 * r, 0.08, 2.0)
      svfRun(s, f1, kA, sr, this.bw4St, 0)
      let mid = _svfOut.lp
      // Post-stage tanh saturation is disabled for drive>0: it generated unfiltered odd
      // harmonics (h6..h40 up to +40 dB vs HW, flat HF slope). Zero-drive path stays identical.
      if (nl && d <= 0.003) mid = tanhApprox(mid * (1 + d * 0.8)) / (1 + d * 0.15)
      svfRun(mid, f1, kB, sr, this.bw4St, 2)
      let y = _svfOut.lp
      if (nl && d <= 0.003) y = tanhApprox(y * (1 + d * 1.2 + r * 0.4)) / (1 + d * 0.15)
      out = y * 0.96
      // Batch 6K P0-2: LP Ladder 24 drive deficit compensation (d452 +0.7..+1.8 dB, d650 +2.2 dB base
      // + low-cut lift below cn=0.15 for c36 d650; zero at d=0 and tapers to 0 at d=1.0 to protect drv100 anchor).
      if (d > 0.003) {
        const baseDb = d <= 0.65
          ? 2.3 * Math.pow(d / 0.65, 2.5)
          : 2.3 * clamp((1 - d) / 0.35, 0, 1)
        let lowDb = 0
        if (cn1 < 0.15) {
          const tC = clamp((0.15 - cn1) / 0.115, 0, 1)
          const dBell = d <= 0.635 ? Math.pow(d / 0.635, 4.0) : clamp((1 - d) / 0.365, 0, 1)
          lowDb = 10.5 * tC * tC * (3 - 2 * tC) * dBell
        }
        out *= Math.pow(10, (baseDb + lowDb) / 20)
      }
    } else if (type === 2) {
      // LP Fat 12: warm saturated 2-pole SVF calibrated to out/filter-hw
      const k = clamp(1.85 - 2.15 * r, 0.10, 2.0)
      const ff = clamp(f * 1.00, 20, sr * 0.43)
      if (nl) {
        const fx = tanhApprox(s * (1 + d * 1.2)) / (1 + d * 0.35)
        svfRun(fx, ff, k, sr, this.fatSt, 0)
        let y = tanhApprox(_svfOut.lp * (1.25 + r * 0.3)) / (1.25 + r * 0.3)
        out = y * 1.14
      } else {
        svfRun(s, ff, k, sr, this.fatSt, 0)
        out = _svfOut.lp * 1.14
      }
    } else if (type === 3) {
      // LP Fat 24: two cascaded SVF stages calibrated to out/filter-hw
      const k1 = clamp(1.55 - 1.35 * r, 0.15, 2.0)
      const k2 = clamp(1.45 - 1.05 * r, 0.10, 2.0)
      const ff = clamp(f * 0.99, 20, sr * 0.43)
      svfRun(s, ff, k1, sr, this.fatSt, 0)
      let y1 = nl ? tanhApprox(_svfOut.lp * 1.15) / 1.15 : _svfOut.lp
      // Move the final stage saturation ahead of the second LP (d>0) so its harmonics are
      // filtered like the analog ladder core instead of piling up post-filter.
      if (d > 0.003) y1 = tanhApprox(y1 * (1.1 + r * 0.25)) / (1.1 + r * 0.25)
      svfRun(y1, ff, k2, sr, this.fatSt, 2)
      let y2 = nl && d <= 0.003 ? tanhApprox(_svfOut.lp * (1.1 + r * 0.25)) / (1.1 + r * 0.25) : _svfOut.lp
      out = y2 * 1.09
    } else if (type === 4) {
      // LP Gate (DSP 8G): calibrated across 5 HW anchors (g8_c256/c458/flt_m_04_gate/c768/mm25):
      //   cut=256->145 Hz (RMSE 0.37 dB), cut=458->1412 Hz, cut=512->2591 Hz, cut=768->16857 Hz.
      // Steeper ~16.2 oct/unit curve vs base 9.8 oct/unit; MM/Macro scale = 1.0 (g8_mm25 === g8_c768).
      const k = clamp(1.80 - 1.50 * r, 0.12, 2.0)
      const fg = clamp(2450 * Math.pow(f / 600, 1.64), 20, sr * 0.43)
      if (nl) {
        svfRun(s, fg, k, sr, this.gateSt, 0)
        let y = tanhApprox(_svfOut.lp * 2.2) / 2.2
        const gate = clamp(0.18 + Math.abs(y) * 9, 0, 1)
        svfRun(y * gate, fg, k, sr, this.gateSt, 2)
        out = _svfOut.lp * 1.00
      } else {
        svfRun(s, fg, k, sr, this.gateSt, 0)
        out = _svfOut.lp * 1.00
      }
    } else if (type === 5 || type === 6) {
      // LP/HP MS20: asymmetric clipping on input (NOT inside integrator state, which has slope>1 and self-oscillates).
      // Batch 6H+6J calibration (strictly type === 5 LP MS20; HP MS20 type === 6 untouched):
      //   1. Smoothstep lowScale below cut=0.35 aligns cut=218 (cn=0.2129) from 79.2 -> 48.3 Hz (HW 48.37 Hz)
      //      while staying identically 1.0 for cut>=0.35 (mid/high cutoff sweeps unchanged).
      //   2. Remove post-filter tanh saturation on type === 5 (eliminates +23..+25 dB H3/H5/H7 overshoot at high drive×res).
      const k = type === 5 ? clamp(2.15 - 2.55 * r, 0.09, 2.2) : clamp(1.75 - 1.85 * r, 0.08, 2.0)
      let fm
      if (type === 6) {
        fm = clamp(f * 0.45, 20, sr * 0.43)
      } else {
        const cn5 = clamp(cutoffNorm, 0, 1)
        const tL5 = clamp((0.35 - cn5) / 0.137, 0, 1)
        const lowS5 = 1 - 0.39 * tL5 * tL5 * (3 - 2 * tL5)
        fm = clamp(f * 0.91 * lowS5, 20, sr * 0.43)
      }
      if (nl) {
        const inG = 1 + d * 1.2
        const uA = asymClip(s * inG * 1.15) / inG
        // Above 50% drive, deep asymmetric clipping collapses even harmonics (h2 -11 dB,
        // flat 250-500 Hz slope). Blend a fraction of clean pre-filter drive back in;
        // zero below d=0.5 so the 50% point and the zero-drive baseline are untouched.
        const blend = type === 5 ? 0.5 * clamp((d - 0.5) / 0.5, 0, 1) : 0
        const u = (1 - blend) * uA + blend * s / inG
        svfRun(u, fm, k, sr, this.msSt, 0)
        if (type === 6) {
          const y = tanhApprox(_svfOut.hp * (1 + r * 0.45 + d * 0.4)) / (1 + r * 0.25 + d * 0.15)
          out = y * 1.31
        } else {
          out = _svfOut.lp * 1.02
        }
      } else {
        svfRun(s, fm, k, sr, this.msSt, 0)
        out = (type === 5 ? _svfOut.lp : _svfOut.hp) * (type === 5 ? 1.02 : 1.31)
      }
    } else if (type === 7) {
      // LP 3-Ler: HW 2-pole SVF (-12 dB/oct). Batch 8B-W3 re-calibration from filter-hw
      // (cut=256/512/768 res=256/512) + A001 (cut=364 kt=+2 oct): the hardware cutoff span
      // is much wider than the preset table, so use log-linear multiplicity anchors.
      const cn = clamp(cutoffNorm, 0, 1)
      // Cache cutoff-dependent multiplier/gain (control-rate changes only, avoids per-sample pow).
      if (cn !== this.t7Cn) {
        this.t7Cn = cn
        if (cn <= 0.125) this.t7Mult = 0.13 * Math.pow(0.124 / 0.13, cn / 0.125)
        else if (cn <= 0.25) this.t7Mult = 0.124 * Math.pow(0.120 / 0.124, (cn - 0.125) / 0.125)
        else if (cn <= 0.355) this.t7Mult = 0.120 * Math.pow(0.175 / 0.120, (cn - 0.25) / 0.105)
        else if (cn <= 0.5) this.t7Mult = 0.175 * Math.pow(0.588 / 0.175, (cn - 0.355) / 0.145)
        else if (cn <= 0.75) this.t7Mult = 0.588 * Math.pow(2.373 / 0.588, (cn - 0.5) / 0.25)
        else this.t7Mult = 2.373 * Math.pow(8.085 / 2.373, (cn - 0.75) / 0.25)
        if (cn > 0.5) {
          const tG = clamp((cn - 0.5) / 0.25, 0, 1)
          this.t7Gain = 1.00 * (1 - 0.35 * tG * tG * (3 - 2 * tG))
        } else this.t7Gain = 1.00
      }
      const f3 = clamp(f * this.t7Mult, 0.25, sr * 0.43)
      const k = clamp(1.65 - 2.38 * r, 0.08, 2.0)
      const g3 = this.t7Gain
      if (nl) {
        const u = tanhApprox(s * (1 + d * 1.1)) / (1 + d * 0.25)
        svfRunMin(u, f3, k, sr, this.lad3, 0, 0.25)
        out = (tanhApprox(_svfOut.lp * (1 + d * 0.8 + r * 0.25)) / (1 + d * 0.15)) * g3
        // Batch 6K P0-1: LP 3-Ler drive trim above cut=0.25 (d=750 was +1.8..+3.6 dB hot; zero at d=0).
        if (d > 0.003 && cn > 0.15) {
          const td = clamp((cn - 0.15) / 0.10, 0, 1)
          out *= Math.pow(10, (-3.2 * d * td * td * (3 - 2 * td)) / 20)
        }
      } else {
        svfRunMin(s, f3, k, sr, this.lad3, 0, 0.25)
        out = _svfOut.lp * g3
      }
    } else if (type === 8 || type === 9) {
      if (type === 8) {
        // DSP 9J BP 3-Ler: state-saturated 2-pole TPT SVF calibrated to batch-9j-bp3-hw
        // (14 res x drive probes + blind validation) and batch-9j-hw (DR B087).
        // Cutoff tracks hardware upward span above cn=0.5 and downward shift with resonance;
        // piecewise damping matches measured r=0..0.94 slope; tanhApprox feedback saturation
        // caps high-Q/high-drive overload without distorting the linear r=0 passband.
        const cn8 = clamp(cutoffNorm, 0, 1)
        if (cn8 !== this.bp8Cn) {
          this.bp8Cn = cn8
          this.bp8Mult = cn8 <= 0.5 ? 1.0 : Math.pow(2.8 / 1.23, (cn8 - 0.5) / 0.2266)
        }
        const f3 = clamp(f * this.bp8Mult * Math.max(0.72, 1.235 - 0.78 * r), 20, sr * 0.43)
        const k = clamp(
          r <= 0.25 ? 1.06 - 0.88 * r : (r <= 0.50 ? 0.84 - 2.84 * (r - 0.25) : 0.13 - 0.60 * (r - 0.50)),
          0.02, 1.8,
        )
        const g = Math.tan(Math.PI * Math.min(f3, sr * 0.45) / sr)
        const a1 = 1 / (1 + g * (g + k))
        const a2 = g * a1
        const a3 = g * a2
        const ic1 = this.lad3[0]
        const ic2 = this.lad3[1]
        const v3 = s - ic2
        const v1 = a1 * ic1 + a2 * v3
        const v2 = ic2 + a2 * ic1 + a3 * v3
        const sat1 = tanhApprox(v1 * 0.40) * 2.5
        this.lad3[0] = 2 * sat1 - ic1
        this.lad3[1] = 2 * v2 - ic2
        out = sat1 * 1.05
        // DSP 9M: drive-coupled 1-pole HF rolloff (batch-9m-isol-hw / batch-9j-bp3-hw) tames
        // preDrive broadband clipping shelf above ~3.5 kHz while keeping d=0 exact and
        // sat1=0.40 raising H7/H8 and bp3_r960_d0_c515 headroom without overload.
        if (d > 0.003) {
          const fLp = clamp(10000 * Math.pow(0.18, d), 1400, sr * 0.43)
          const aLp = 1 - Math.exp(-TWO_PI * fLp / sr)
          this.bp8Lp += (out - this.bp8Lp) * aLp
          out = this.bp8Lp
        } else {
          this.bp8Lp = out
        }
      } else {
        // DSP 8Y HP 3-Ler calibrated on batch-8y-hw (cut/res/drive/keytrack saw probes):
        // hardware cutoff multiplier has a low-cut deadzone below cn~0.31 and rises through
        // measured anchors 0.375/0.4375/0.50; resonance controls both damping k and passband
        // gain g (1.0x at res=0, ~1.93x at res=512); drive is handled once by the shared
        // Pre/Post drive stage (no extra input tanh inside the filter).
        const cn9 = clamp(cutoffNorm, 0, 1)
        if (cn9 !== this.hp9Cn) {
          this.hp9Cn = cn9
          if (cn9 <= 0.25) this.hp9Mult = 0.12
          else if (cn9 <= 0.3125) this.hp9Mult = 0.12 * Math.pow(0.245 / 0.12, (cn9 - 0.25) / 0.0625)
          else if (cn9 <= 0.375) this.hp9Mult = 0.245 * Math.pow(0.47 / 0.245, (cn9 - 0.3125) / 0.0625)
          else if (cn9 <= 0.4375) this.hp9Mult = 0.47 * Math.pow(0.90 / 0.47, (cn9 - 0.375) / 0.0625)
          else if (cn9 <= 0.5) this.hp9Mult = 0.90 * Math.pow(1.35 / 0.90, (cn9 - 0.4375) / 0.0625)
          else this.hp9Mult = 1.35 * Math.pow(1.5, (cn9 - 0.5) / 0.125)
        }
        const f3 = clamp(f * this.hp9Mult, 20, sr * 0.43)
        const k = clamp(1.38 - 1.76 * r, 0.08, 2.0)
        svfRun(s, f3, k, sr, this.lad3, 0)
        out = _svfOut.hp * (1 + r * (0.35 + 2.92 * r))
      }
    } else if (type === 10) {
      // DSP 8E Vowel (Batch 6K HW measured): 4 parallel SVF BP formants, 5 vowels A/E/I/O/U
      // ordered by filter1vowelorder (CHOICE_TABLES[9]). Cutoff selects position pos=clamp(cn*4,0,4)
      // (already shifted by Keytrack in updateControlRate); Control scales Hz by 2^((special-512)/512).
      const ord = VOWEL_ORDERS[clamp(Math.round(vowelOrder), 0, 7)]
      const pos = clamp(cutoffNorm * 4, 0, 4)
      const i0 = Math.min(3, Math.floor(pos))
      const frac = pos - i0
      const vA = VOWEL_FORMANTS_4[ord[i0]]
      const vB = VOWEL_FORMANTS_4[ord[i0 + 1]]
      const vowShift = Math.pow(2, (clamp(special, 0, 1024) - 512) / 512)
      const resScale = clamp(Math.exp((0.625 - r) * 1.645), 0.2, 4.0)
      let acc = 0
      for (let j = 0; j < 4; j++) {
        const baseF = vA[j] + (vB[j] - vA[j]) * frac
        const hz = clamp(baseF * vowShift, 40, sr * 0.43)
        const kj = clamp(VOWEL_KS_4[j] * resScale, 0.04, 2.5)
        svfRun(s, hz, kj, sr, this.vowSt, j * 2)
        acc += _svfOut.bp * VOWEL_AMPS_4[j]
      }
      out = acc * 0.70
    } else if (type === 11 || type === 12 || type === 13) {
      // Steiner-Parker 12dB: HW corner ~4.55x base cutoff (~2874 Hz @ cut=512), RMSE 1.1-1.4 dB
      const k = clamp(1.68 - 1.84 * r, 0.12, 2.0)
      const fs = clamp(f * 4.55, 20, sr * 0.43)
      if (nl) {
        const inG = 1 + d * 1.4
        const u = asymClip(s * inG) / (1 + d * 0.35)
        svfRun(u, fs, k, sr, this.stnSt, 0)
        this.stnSt[0] = asymClip(this.stnSt[0] * 1.3) / 1.3
        this.stnSt[1] = asymClip(this.stnSt[1] * 1.3) / 1.3
      } else {
        svfRun(s, fs, k, sr, this.stnSt, 0)
      }
      if (type === 11) out = _svfOut.lp * 0.92
      else if (type === 12) out = _svfOut.bp * 1.41
      else out = _svfOut.hp * 0.98
    } else if (type === 14) {
      // LP 1 Pole: pure 6 dB/oct LP at res=0 (no leakage floor), resonant peak at 1.6x cutoff when res>0
      const f1p = clamp(f * 1.15, 20, sr * 0.43)
      const a = Math.exp((-TWO_PI * f1p) / sr)
      this.y1 = (1 - a) * s + a * this.y1
      if (r > 0.02) {
        const fr = clamp(f * 1.60, 20, sr * 0.43)
        const kr = clamp(0.65 - 0.98 * r, 0.07, 1.2)
        svfRun(s, fr, kr, sr, this.lad2, 0)
        out = this.y1 * (1 - r * 0.55) + _svfOut.bp * r * 1.95
      } else {
        out = this.y1
      }
    } else if (type === 15) {
      // LP 8 Pole: HW measures -39 dB/oct (~3 cascaded 2-pole SVFs), peak +13.1 dB @ 570-640 Hz
      const f8 = clamp(f * 1.02, 20, sr * 0.43)
      const q2 = clamp(0.85 - r * 1.45, 0.08, 1.5)
      svfRun(s, f8, 1.80, sr, this.l8St, 0)
      let sig = _svfOut.lp
      if (nl) sig = tanhApprox(sig * 1.05) / 1.05
      svfRun(sig, f8, 1.30, sr, this.l8St, 2)
      sig = _svfOut.lp
      if (nl) sig = tanhApprox(sig * 1.05) / 1.05
      svfRun(sig, f8, q2, sr, this.l8St, 4)
      sig = _svfOut.lp
      if (nl) sig = tanhApprox(sig * 1.05) / 1.05
      out = sig * 1.50
    } else {
      out = this.stepSVF(s, f, r, sr).lp
    }
    if (!preDrive && d > 0.003) {
      out = type === 0 ? tanhApprox(out * 0.25 * drvG) * drvComp * 4.0 : tanhApprox(out * drvG) * drvComp
    }
    // Per-model Filter 1 Drive level compensation (HW RMS calibrated; zero-drive strictly bypassed).
    // m = midpoint (d=0.5) dB trim, e = full-drive (d=1) dB trim; cached gain avoids per-sample pow.
    if (d > 0 && (type === 1 || type === 3 || type === 5)) {
      // Per-model drive level trim. Ladder24(-3.2/-0.65) & MS20 e(+5.9) calibrated after
      // tanh convergence; MS20 m ramps smoothly from -3.8 dB (low/mid res<=0.55) to 0 dB
      // (res>=0.75) because high resonance already matches HW level without the low-res trim.
      let m = type === 1 ? -3.2 : type === 3 ? -1.5 : -3.8
      const e = type === 1 ? -0.65 : type === 3 ? 4.2 : 5.9
      if (type === 5) {
        // DSP 8L: A006 MS20 2x2 Txy interaction I (drive gain rises +1.1 dB with resonance:
        // l_08->B HW +7.45 vs l_06->l_07 +6.31; Web had -0.04). Narrow bell around the anchored
        // resonance region r≈0.582 (3x3 d512/d1024_r0596 + A006): +2.35 dB low-res trim lift
        // gives +1.12 dB at d=.762 (A006) and leaves G064 r=.528, A120 r=.347, C021 r=.15,
        // C063 r=.71 and r>=.75 bit-exact.
        const tr = clamp((r - 0.55) / 0.20, 0, 1)
        const ts = tr * tr * (3 - 2 * tr)
        m = -3.8 * (1 - ts)
        const b1 = clamp((r - 0.54) / 0.03, 0, 1)
        const b2 = clamp((r - 0.62) / 0.06, 0, 1)
        const bw = b1 * b1 * (3 - 2 * b1) * (1 - b2 * b2 * (3 - 2 * b2))
        m += 2.35 * bw
      }
      if (type !== this.driveCompType || Math.abs(d - this.driveCompD) > 1e-4 || Math.abs(r - this.driveCompR) > 1e-4) {
        this.driveCompType = type
        this.driveCompD = d
        this.driveCompR = r
        const db = d <= 0.5 ? 2 * d * m : m + (2 * d - 1) * (e - m)
        this.driveCompGain = Math.pow(10, db / 20)
      }
      out *= this.driveCompGain
      // Ladder24 low-drive / open-cutoff level anchor (banka_002_venus_pluck):
      // restores the removed post-tanh small-signal boost only for 25-43% drive with
      // cutoffNorm open (smooth 0.50..0.65), zero outside this window so 50%/100% & d=0 stay exact.
      if (type === 1 && d > 0.25 && d < 0.43 && cutoffNorm > 0.50) {
        if (Math.abs(d - this.ladLiftD) > 1e-4 || Math.abs(cutoffNorm - this.ladLiftCn) > 1e-3) {
          this.ladLiftD = d
          this.ladLiftCn = cutoffNorm
          const sd = clamp((d - 0.25) / 0.10, 0, 1)
          const rise = sd * sd * (3 - 2 * sd)
          const sf = clamp((d - 0.35) / 0.08, 0, 1)
          const fall = sf * sf * (3 - 2 * sf)
          const sc = clamp((cutoffNorm - 0.50) / 0.15, 0, 1)
          const cutW = sc * sc * (3 - 2 * sc)
          const liftDb = 6.0 * rise * (1 - fall) * cutW
          this.ladLiftGain = Math.pow(10, liftDb / 20)
        }
        out *= this.ladLiftGain
      }
    }
    if (!Number.isFinite(out)) {
      this.resetF1States()
      return 0
    }
    return clamp(out, -4, 4)
  }

  processF2(x, type, freqHz, res, morph, sr) {
    const r = clamp(res, 0, 0.94)
    const mRaw = clamp(morph, 0, 1)
    // DSP 8J (verified on genuine HW Init j_init_c3/c4/c5): when F2 is at the Init default
    // (LP-BP-HP, cutoff=0 / <=20.5 Hz, res=0, morph=1024 HP), HW bypasses F2 completely;
    // running a 2-pole HPF at 20 Hz skewed Init C3 H2 phase from -96.7° to -121.6° and
    // crest |min/max| from 1.15 to 1.87 (dcBlock alone matches HW at -97.4° / 1.10).
    // DSP 9N: symmetric Open-LP bypass (cut=1024 / >=sr*0.43*0.995, res=0, morph=0 LP) verified
    // on batch-9n step0_core where F2 at 15.93 kHz caused -22.7 dB rolloff @ 20.3 kHz.
    if (type === 0 && r < 0.005 && ((freqHz <= 20.5 && mRaw >= 0.995) || (freqHz >= Math.min(20000, sr * 0.43) * 0.995 && mRaw <= 0.005))) {
      return Number.isFinite(x) ? clamp(x, -4, 4) : 0
    }
    // Batch 8B-W3: hardware LP-BP-HP (type 0) retains a quadrature BP component at mid/low cutoffs
    // ([0.204, 0.796], fitted over filter-hw flt_f2_0_0000..1024 at cut=512 / 632.5 Hz).
    // DSP 9L/9N: smoothly transition across 2..6 kHz (and taper off above r=0.25) from the
    // mid-cutoff model to the 3-way (LP, BP, HP) law fitted on batch-9l-f2morph-hw (m=0/512/1024)
    // and batch-9n sub_s2_f2_only (m=453, cut=888 / 7.78 kHz, res=0): m=0.5 keeps flat HF
    // (~-1.2 dB) and m=1.0 reaches ~+6 dB HP gain matching genuine HW.
    let m = mRaw
    let hiW = 0
    if (type === 0 && freqHz > 40) {
      const compLo = freqHz >= 140 ? 1 : (freqHz - 40) / 100
      let compHi = 1
      if (freqHz > 2000) {
        const u = clamp((freqHz - 2000) / 4000, 0, 1)
        const ss = u * u * (3 - 2 * u)
        compHi = 1 - ss
        hiW = ss * (1 - clamp(r / 0.25, 0, 1))
      }
      const compW = compLo * compHi
      m = mRaw + (0.204 + 0.592 * mRaw - mRaw) * compW
    }
    const k = type === 1 ? clamp(1.50 - 1.75 * r, 0.12, 2.0) : clamp(1.85 - 3.40 * r, 0.10, 2.0)
    const fAdj = type === 1 ? clamp(freqHz * 0.62, 20, sr * 0.43) : clamp(freqHz * 0.84, 20, sr * 0.43)
    const g = Math.tan(Math.PI * fAdj / sr)
    const a1 = 1 / (1 + g * (g + k))
    const a2 = g * a1
    const a3 = g * a2
    const v3 = x - this.ic2eq
    const v1 = a1 * this.ic1eq + a2 * v3
    const v2 = this.ic2eq + a2 * this.ic1eq + a3 * v3
    this.ic1eq = 2 * v1 - this.ic1eq
    this.ic2eq = 2 * v2 - this.ic2eq
    const lp = v2
    const bp = v1
    const hp = x - k * v1 - v2
    const notch = x - k * v1
    const mid = type === 1 ? (notch * 0.44 + x * 0.015) : bp * 0.90
    let out
    if (m < 0.5) {
      const t = m * 2
      if (type === 1) out = lp * (1 - t) + mid * t
      else {
        const th = t * Math.PI * 0.5
        const c = Math.cos(th), s = Math.sin(th)
        out = (lp * c + mid * s) / Math.max(c, s)
      }
    } else {
      const t = (m - 0.5) * 2
      if (type === 1) out = mid * (1 - t) + hp * t
      else {
        const th = t * Math.PI * 0.5
        const c = Math.cos(th), s = Math.sin(th)
        out = (mid * c + hp * s) / Math.max(c, s)
      }
    }
    if (hiW > 0 && type === 0) {
      let cL, cB, cH
      if (mRaw < 0.5) {
        const t = mRaw * 2
        cL = 1.05 * (1 - t)
        cB = 0.95 + (1.35 - 0.95) * t
        cH = 0.25 + (0.85 - 0.25) * t
      } else {
        const t = (mRaw - 0.5) * 2
        cL = 0
        cB = 1.35 * (1 - t)
        cH = 0.85 + (2.00 - 0.85) * t
      }
      const hiOut = cL * lp + cB * bp + cH * hp
      out = out + (hiOut - out) * hiW
    }
    if (!Number.isFinite(out)) {
      this.reset()
      return 0
    }
    return clamp(out, -4, 4)
  }
}

class Env {
  constructor() {
    this.phase = 'idle'
    this.level = 0
    this.t = 0
    this.relStart = 0
    this.attackFrom = 0
    this.loopCount = 0
    this.freerun = false
    this.pendingRelease = false
  }
  trigger(fromZero = true, startLevel = 0) {
    this.phase = 'delay'
    this.t = 0
    this.loopCount = 0
    this.relStart = 0
    this.pendingRelease = false
    this.attackFrom = fromZero ? 0 : clamp(startLevel, 0, 1)
    this.level = this.attackFrom
  }
  release() {
    if (this.phase === 'idle' || this.phase === 'release') return
    // Manual p.60: Free Run envelopes always complete Delay->Attack->Hold->Decay
    // after an early note release, then enter Release from the end of Decay.
    if (this.freerun && (this.phase === 'delay' || this.phase === 'attack' || this.phase === 'hold' || this.phase === 'decay')) {
      this.pendingRelease = true
      return
    }
    this.phase = 'release'
    this.t = 0
    this.relStart = this.level
  }
  advance(dt, delay, atk, hold, dec, sus, rel, atkCurve = 64, decCurve = 64, relCurve = 64, quant = 0, loop = 0) {
    if (this.phase === 'idle') return 0
    this.t += dt
    for (let guard = 0; guard < 10; guard++) {
      if (this.phase === 'delay') {
        if (this.t >= delay) {
          this.t -= delay
          this.phase = 'attack'
          continue
        }
        return envQuant(clamp(this.level, 0, 1), quant)
      }
      if (this.phase === 'attack') {
        const a = Math.max(0.00025, atk)
        if (this.t >= a) {
          this.t -= a
          this.level = 1
          this.phase = 'hold'
          continue
        }
        const p = clamp(this.t / a, 0, 1)
        this.level = this.attackFrom + (1 - this.attackFrom) * attackCurveAt(p, atkCurve)
        return envQuant(clamp(this.level, 0, 1), quant)
      }
      if (this.phase === 'hold') {
        if (this.t >= hold) {
          this.t -= hold
          this.phase = 'decay'
          continue
        }
        this.level = 1
        return envQuant(1, quant)
      }
      if (this.phase === 'decay') {
        const d = Math.max(0.0005, dec)
        if (this.t >= d) {
          this.t -= d
          this.level = sus
          // Free Run pendingRelease must win over loop: a note released during D/A/H/D
          // completes the current Decay then enters Release instead of re-attacking.
          if (this.pendingRelease) {
            this.pendingRelease = false
            this.phase = 'release'
            this.t = 0
            this.relStart = this.level
            return envQuant(clamp(this.level, 0, 1), quant)
          }
          if (loop > 0) {
            this.loopCount++
            const target = loop >= 50 ? Infinity : loop + 1
            if (this.loopCount < target) {
              this.phase = 'attack'
              this.attackFrom = 0
              this.level = 0
              continue
            }
          }
          this.phase = 'sustain'
          continue
        }
        const p = clamp(this.t / d, 0, 1)
        this.level = 1 + (sus - 1) * decayCurveAt(p, decCurve)
        return envQuant(clamp(this.level, 0, 1), quant)
      }
      if (this.phase === 'sustain') {
        this.level = sus
        return envQuant(sus, quant)
      }
      if (this.phase === 'release') {
        const r = Math.max(0.00025, rel)
        if (this.t >= r) {
          this.phase = 'idle'
          this.level = 0
          return 0
        }
        const p = clamp(this.t / r, 0, 1)
        this.level = this.relStart * (1 - curveAt(p, relCurve))
        if (this.level < 0.0004) {
          this.phase = 'idle'
          this.level = 0
          return 0
        }
        return envQuant(clamp(this.level, 0, 1), quant)
      }
      break
    }
    return envQuant(clamp(this.level, 0, 1), quant)
  }
}

class NoiseGen {
  constructor() {
    this.b0 = 0; this.b1 = 0; this.b2 = 0; this.b3 = 0; this.b4 = 0; this.b5 = 0; this.b6 = 0
    this.brown = 0
    this.red = 0
    this.prev = 0
    this.prevD1 = 0
    this.greyZ0 = 0
    this.greyZ1 = 0
    this.greyLp = 0
  }
  sample(type) {
    const w = Math.random() * 2 - 1
    if (type === 0) return w
    if (type === 1) {
      // Pink: Paul Kellet (-3 dB/oct, RMSE ~1.0 dB), gain calibrated to HW init-base-hw/base_noise_1_pink
      this.b0 = 0.99886 * this.b0 + w * 0.0555179
      this.b1 = 0.99332 * this.b1 + w * 0.0750759
      this.b2 = 0.96900 * this.b2 + w * 0.1538520
      this.b3 = 0.86650 * this.b3 + w * 0.3104856
      this.b4 = 0.55000 * this.b4 + w * 0.5329522
      this.b5 = -0.7616 * this.b5 - w * 0.0168980
      const out = (this.b0 + this.b1 + this.b2 + this.b3 + this.b4 + this.b5 + this.b6 + w * 0.5362) * 0.3528
      this.b6 = w * 0.115926
      return clamp(out, -4, 4)
    }
    if (type === 2) {
      // Brown: 1-pole LP (a=0.012, -6 dB/oct, RMSE 0.44 dB vs HW)
      this.brown = this.brown * 0.988 + 0.012 * w
      return clamp(this.brown * 13.96, -4, 4)
    }
    if (type === 3) {
      // Red: steeper 2-stage LP (a=0.003 + c=0.7, RMSE 0.60 dB vs HW)
      this.brown = this.brown * 0.997 + 0.003 * w
      this.red = this.red * 0.3 + 0.7 * this.brown
      return clamp(this.red * 39.63, -4, 4)
    }
    if (type === 4) {
      // Blue: gentle HF tilt w - 0.65*prev (RMSE 0.55 dB vs HW)
      const out = (w - 0.65 * this.prev) * 1.045
      this.prev = w
      return clamp(out, -4, 4)
    }
    if (type === 5) {
      // Violet: 1st+2nd diff blend (d1 + 0.45*d2) compensates Ladder12 20kHz rolloff (RMSE 0.80 dB across 62..16k)
      const d1 = w - this.prev
      const d2 = d1 - this.prevD1
      this.prev = w
      this.prevD1 = d1
      return clamp((d1 + 0.45 * d2) * 1.18, -6, 6)
    }
    // Grey (type 6): peaking EQ (5.5 kHz, Q=0.5, +7 dB @ 48 kHz) + 1-pole LP (a=0.8), RMSE 0.93 dB vs HW
    const y = 1.37889804 * w + this.greyZ0
    this.greyZ0 = -1.0437365 * w + 1.0437365 * y + this.greyZ1
    this.greyZ1 = 0.00934515 * w - 0.3882432 * y
    this.greyLp = this.greyLp * 0.2 + 0.8 * y
    return clamp(this.greyLp * 0.772, -4, 4)
  }
}

class Voice {
  constructor(idx) {
    this.idx = idx
    this.active = false
    this.held = false
    this.sustained = false
    this.sostenuto = false
    this.note = 60
    this.currentNote = 60
    this.lastPitch = NaN
    this.glideActive = false
    this.glideFrom = 0
    this.glideTo = 0
    this.glideN = 0
    this.glideC = 0
    this.glideMode = 0
    this.glideIdx = 0
    this.channel = 0
    this.vel = 0.8
    this.offVel = 0
    this.polyAt = 0
    this.mpeX = 0
    this.mpeY = 0
    this.age = 0
    this.unisonOffset = 0 // detune offset (-1..1) for true multi-voice Unison
    this.unisonPan = 0 // stereo spread offset (-1..1) for true Unison
    this.unisonGain = 1
    if (idx < HW_VOICES) {
      this.analogPitch = (Math.random() * 2 - 1) * 0.15
      this.analogCut = (Math.random() * 2 - 1) * 0.02
    } else {
      // Preallocating voices 8..15 must not consume extra Math.random() draws, otherwise the
      // seeded 8V (default) sequence would shift and break bit-exact regression. Deterministic
      // analog offsets are used until the extended voices are actually enabled.
      const p = idx % HW_VOICES
      this.analogPitch = (((p + 0.5) / HW_VOICES) * 2 - 1) * 0.15
      this.analogCut = (((((p * 5) % HW_VOICES) + 0.5) / HW_VOICES) * 2 - 1) * 0.02
    }
    const panIdx = idx % HW_VOICES
    this.panPos = (panIdx % 2 === 0 ? -1 : 1) * (0.2 + (panIdx / HW_VOICES) * 0.6)
    this.oscPhase = new Float64Array(3)
    this.mutPrev = new Float64Array(4)
    this.mutOut = new Float32Array(4)
    this.mutFmPhase = new Float64Array(4)
    this.mutHarmSt = new Float64Array(8)
    this.envs = Array.from({ length: 5 }, () => new Env())
    this.lfoPhase = new Float64Array(5)
    this.lfoElapsed = new Float64Array(5)
    this.lfoVals = new Float32Array(5)
    this.lfoSh = new Float32Array(5)
    this.f1L = new SVF()
    this.f1R = new SVF()
    this.f2L = new SVF()
    this.f2R = new SVF()
    this.f2SerialR = new SVF()
    this.f2ParR = new SVF()
    this.noise = new NoiseGen()
    this.mods = {}
    this.modKeys = []
    this.modScratch = {}
    this.modScratchKeys = []
    this.lastOsc = new Float32Array(3)
    this.lastRing = 0
    this.lastNoise = 0
    this.smValue = new Float64Array(SM_COUNT)
    this.smInit = new Uint8Array(SM_COUNT)
    this.lfoStepIdx = new Int32Array(5).fill(-1)
    this.mutStackPhase = new Float64Array(32)
    for (let i = 0; i < 32; i++) this.mutStackPhase[i] = (i * 0.61803398875) % 1
    this.mutSyncMasterPh = new Float32Array(4).fill(-1)
    this.mutSyncLast = new Float32Array(4)
    this.mutSyncCorr = new Float32Array(4)
    this.mutSyncLp = new Float64Array(16)
    this.mutPwoLp = new Float64Array(28)
    // Control-rate cached targets (updated every CTRL_BLOCK samples)
    this.ctrlOscDtT = new Float64Array(3)
    this.ctrlOscScanT = new Float64Array(3)
    this.ctrlOscWIdxT = new Int16Array(3).fill(-1)
    this.ctrlMutDepthT = new Float64Array(4)
    this.ctrlMutWetT = new Float64Array(4)
    this.ctrlMixT = new Float64Array(5)
    this.ctrlMixPanLT = new Float64Array([1, 1, 1, 1, 1])
    this.ctrlMixPanRT = new Float64Array([1, 1, 1, 1, 1])
    this.ctrlRingDepthT = 0
    this.ctrlF1HzT = 1000
    this.ctrlF1ResT = 0
    this.ctrlF1DrvT = 0
    this.ctrlF1CutN = 1
    this.ctrlF1SpecT = 512
    this.ctrlF2HzT = 20
    this.ctrlF2ResT = 0
    this.ctrlF2MorphT = 1
    this.ctrlAmpGain = 0.7
    this.ampGainCur = 0
    this.ampGainStep = 0
    this.ampGainRem = 0
    this.ctrlGL = 0.7071
    this.ctrlGR = 0.7071
    this.ctrlPanT = 0
    this.ctrlPanChanged = true
    this.ctrlReady = false
  }
}

function makeFxState() {
  return {
    apL: { x: 0, y: 0 },
    apR: { x: 0, y: 0 },
    chorusLfo: 0,
    phaserLfo: 0,
    rotaryLowPhase: 0,
    rotaryHiPhase: 0,
    tremLfo: 0,
    phaser: {
      xL: new Float64Array(6), yL: new Float64Array(6),
      xR: new Float64Array(6), yR: new Float64Array(6),
      fbL: 0, fbR: 0, dcL: 0, dcR: 0,
    },
    eq: {
      k1: -1, k2: -1, k3: -1, k4: -1, k5: -1,
      gL: 1, gM: 1, gH: 1,
      lpLoC: [1, 0, 0, 0, 0], hpLoC: [1, 0, 0, 0, 0],
      lpHiC: [1, 0, 0, 0, 0], hpHiC: [1, 0, 0, 0, 0],
      apHiC: [1, 0, 0, 0, 0],
      wKey: -1,
      egL: 1, egM: 1, egH: 1,
      lo1L: new Float64Array(2), lo2L: new Float64Array(2),
      hp1L: new Float64Array(2), hp2L: new Float64Array(2),
      apL: new Float64Array(2),
      ml1L: new Float64Array(2), ml2L: new Float64Array(2),
      mh1L: new Float64Array(2), mh2L: new Float64Array(2),
      lo1R: new Float64Array(2), lo2R: new Float64Array(2),
      hp1R: new Float64Array(2), hp2R: new Float64Array(2),
      apR: new Float64Array(2),
      ml1R: new Float64Array(2), ml2R: new Float64Array(2),
      mh1R: new Float64Array(2), mh2R: new Float64Array(2),
    },
    comp: { env: 0, envL: 0, envR: 0 },
    lofi: {
      holdL: 0, holdR: 0, cnt: 0,
      fStL: new Float64Array(2), fStR: new Float64Array(2),
    },
    trem: {
      bufL: new Float32Array(1024),
      bufR: new Float32Array(1024),
      w: 0,
    },
    distort: { toneL: 0, toneR: 0, hpL: 0, hpR: 0, lastKey: -1, lastG: 0, lastA: 1, lastMode: 0 },
  }
}

const FX_PARAM_RANGES = {
  1: [[0, 1024], [0, 1024], [0, 360], [1, 127], [0, 1]],
  2: [[0, 1024], [0, 1024], [0, 360], [1, 127], [0, 1]],
  3: [[0, 1024], [0, 1024], [0, 127], [0, 127], [1, 127]],
  4: [[0, 1024], [0, 1024], [0, 127], [0, 127], [0, 360]],
  5: [[0, 1024], [0, 1023], [0, 5], [58, 100], [1, 16]],
  6: [[0, 1024], [0, 1024], [0, 1], [0, 360], [0, 127]],
  7: [[0, 1020], [0, 1020], [0, 600], [16, 1000], [32, 1000]],
  8: [[51, 1020], [0, 1024], [1, 400], [5, 560], [0, 512]],
  9: [[0, 1024], [0, 1024], [0, 128], [0, 128], [0, 600]],
}
const FX_PARAM_KEYS = { prefx: new Array(10), postfx: new Array(10) }
for (let t = 1; t <= 9; t++) {
  FX_PARAM_KEYS.prefx[t] = [1, 2, 3, 4, 5].map((i) => `prefx${t}param${i}`)
  FX_PARAM_KEYS.postfx[t] = [1, 2, 3, 4, 5].map((i) => `postfx${t}param${i}`)
}

function fxRateHz(norm) {
  return 0.02 * Math.pow(500, clamp(norm, 0, 1)) // 0.02 .. 10 Hz
}

// RBJ biquad coefficient builders: return [b0, b1, b2, a1, a2] normalized by a0.
function biquadLowShelf(freq, db, sr) {
  const A = Math.pow(10, db / 40)
  const w0 = (TWO_PI * clamp(freq, 20, sr * 0.44)) / sr
  const cw = Math.cos(w0), sw = Math.sin(w0)
  const alpha = (sw / 2) * Math.sqrt(2)
  const sA = Math.sqrt(A)
  const a0 = (A + 1) + (A - 1) * cw + 2 * sA * alpha
  return [
    (A * ((A + 1) - (A - 1) * cw + 2 * sA * alpha)) / a0,
    (2 * A * ((A - 1) - (A + 1) * cw)) / a0,
    (A * ((A + 1) - (A - 1) * cw - 2 * sA * alpha)) / a0,
    (-2 * ((A - 1) + (A + 1) * cw)) / a0,
    ((A + 1) + (A - 1) * cw - 2 * sA * alpha) / a0,
  ]
}
function biquadHighShelf(freq, db, sr) {
  const A = Math.pow(10, db / 40)
  const w0 = (TWO_PI * clamp(freq, 20, sr * 0.44)) / sr
  const cw = Math.cos(w0), sw = Math.sin(w0)
  const alpha = (sw / 2) * Math.sqrt(2)
  const sA = Math.sqrt(A)
  const a0 = (A + 1) - (A - 1) * cw + 2 * sA * alpha
  return [
    (A * ((A + 1) + (A - 1) * cw + 2 * sA * alpha)) / a0,
    (-2 * A * ((A - 1) + (A + 1) * cw)) / a0,
    (A * ((A + 1) + (A - 1) * cw - 2 * sA * alpha)) / a0,
    (2 * ((A - 1) - (A + 1) * cw)) / a0,
    ((A + 1) - (A - 1) * cw - 2 * sA * alpha) / a0,
  ]
}
function biquadPeaking(freq, db, sr) {
  const A = Math.pow(10, db / 40)
  const w0 = (TWO_PI * clamp(freq, 20, sr * 0.44)) / sr
  const cw = Math.cos(w0), sw = Math.sin(w0)
  const alpha = sw / 2 * 1.1
  const a0 = 1 + alpha / A
  return [
    (1 + alpha * A) / a0,
    (-2 * cw) / a0,
    (1 - alpha * A) / a0,
    (-2 * cw) / a0,
    (1 - alpha / A) / a0,
  ]
}
function biquadBw2LP(freq, sr) {
  const w0 = (TWO_PI * clamp(freq, 15, sr * 0.44)) / sr
  const cw = Math.cos(w0)
  const alpha = Math.sin(w0) * Math.SQRT1_2
  const invA0 = 1 / (1 + alpha)
  const c = (1 - cw) * invA0
  return [c * 0.5, c, c * 0.5, -2 * cw * invA0, (1 - alpha) * invA0]
}
function biquadBw2HP(freq, sr) {
  const w0 = (TWO_PI * clamp(freq, 15, sr * 0.44)) / sr
  const cw = Math.cos(w0)
  const alpha = Math.sin(w0) * Math.SQRT1_2
  const invA0 = 1 / (1 + alpha)
  const c = (1 + cw) * invA0
  return [c * 0.5, -c, c * 0.5, -2 * cw * invA0, (1 - alpha) * invA0]
}
function biquadAp2(freq, sr) {
  const w0 = (TWO_PI * clamp(freq, 15, sr * 0.44)) / sr
  const cw = Math.cos(w0)
  const alpha = Math.sin(w0) * Math.SQRT1_2
  const invA0 = 1 / (1 + alpha)
  return [(1 - alpha) * invA0, -2 * cw * invA0, 1, -2 * cw * invA0, (1 - alpha) * invA0]
}
function biquadRun(c, z, x) {
  // Transposed Direct Form II
  const y = c[0] * x + z[0]
  z[0] = c[1] * x - c[3] * y + z[1]
  z[1] = c[2] * x - c[4] * y
  return Number.isFinite(y) ? y : 0
}

function makeReverbLineConfigs(sr) {
  const scale = sr / 48000
  const base = [1427, 1601, 1867, 2053, 2297, 2551, 2797, 3083]
  return base.map((n) => n * scale)
}
// Prime-spaced FDN delays exclusively for Plate (type === 2) to reduce low-mid modal clustering
// (Batch 6H h_revp_lo0); Hall/Room/Cloud continue using fdnBaseDelays unchanged.
const PLATE_FDN_DELAYS = [677, 821, 983, 1163, 1367, 1597, 1861, 2153]

class HydrasynthProcessor extends AudioWorkletProcessor {
  constructor() {
    super()
    this.sr = sampleRate
    this.params = {}
    this.destKeys = {}
    this.sourceLabels = {}
    this.wavetables = null // Array(219) of Float32Array(512) | null
    this.waveMipCache = new Array(219) // waveIdx -> Float32Array[] mip levels
    this.oscOut = new Float64Array(3)
    this.activeMacros = []
    this.activeMods = []
    this.hasChainedMod = false
    this.globalMods = {}
    this.globalModKeys = []
    this.globalModScratch = {}
    this.globalModScratchKeys = []
    this.activeGlobalMods = []
    this.hasGlobalModMatrix = false
    this.prevArpEnable = false
    this.prevArpLatch = false
    this.envTrigCache = [[1], [1], [1], [1], [1]]
    this.snap = {}
    this.paramDirty = true
    this.dlyCfgObj = { wet: 0, dryGain: 1, wetGain: 0, type: 1, delaySamples: 1000, fb: 0.35, fbLp: 0.7, wetLp: 0.7, smCoeff: 0.001 }
    this.revCfgObj = {
      rt60: 2.5,
      delays: new Float64Array(8),
      gains: new Float64Array(8),
      modLines: REV_MOD_LINES,
      hiCoeff: 0.5,
      loCoeff: 0.01,
      hAmt: new Float64Array(8),
      lAmt: new Float64Array(8),
      hStep: 0,
      lStep: 0,
      hpNorm: 1,
      hpStep: 0,
      useNormHp: false,
      freeze: false,
      wetTone: 0.5,
      preSamples: 1,
      diff: 0.6,
      modRate: 0.28,
      modDepth: 2.5,
      inGain: 0.72,
      outGain: 1.72,
      outWeightsL: REV_OUT_WEIGHTS_L,
      outWeightsR: REV_OUT_WEIGHTS_R,
    }
    this.revKeyType = -1
    this.revKeyTime = -1
    this.revKeyHi = -1
    this.revKeyLo = -1
    this.revKeyTone = -1
    this.revKeyPre = -1
    this.preFxRaw = new Float64Array(5)
    this.preFxNorm = new Float64Array(5)
    this.postFxRaw = new Float64Array(5)
    this.postFxNorm = new Float64Array(5)
    this.fxScratchRaw = new Float64Array(5)
    this.fxScratchNorm = new Float64Array(5)
    this.voices = Array.from({ length: MAX_VOICES }, (_, i) => new Voice(i))
    this.voiceLimit = HW_VOICES // 8 = hardware/bit-exact default; 16 = extended polyphony
    this.masterGain = 0.75
    this.globalAge = 0
    this.heldKeys = new Map()
    this.heldOrder = [] // preserves play order for Arp Order mode
    // Arp Off + Latch held notes (separate from Arp's arpLatched): `${ch}:${note}` -> {note,ch,vel}
    this.noteLatched = new Map()
    this.sustain = false
    this.rotateVoiceIdx = 0
    this.sostNotes = new Set()
    this.globalAT = 0
    this.globalPB = 0
    this.cc = new Float32Array(128)
    this.lastNote = 60
    this.lastMono = NaN

    this.globLfoPhase = new Float64Array(5)
    this.globLfoVals = new Float32Array(5)
    this.globLfoSh = new Float32Array(5)
    this.globLfoElapsed = new Float64Array(5)
    this.globLfoRunning = [false, false, false, false, false]
    this.globLfoStepIdx = new Int32Array(5).fill(-1)
    this.vibPhase = 0

    // Arpeggiator state
    this.arpPhase = 0
    this.arpIdx = 0
    this.arpStepCount = 0
    this.arpDir = 1
    this.arpActiveNotes = []
    this.arpGateLeft = 0
    this.arpLatched = new Set()
    this.arpLatchedOrder = [] // preserves Arp Latch press order for Order mode
    this.arpPendingStart = false
    this.arpStepSec = 0
    this.arpRandFn = null
    this.arpRatchetLeft = 0
    this.arpRatchetPhase = 0
    this.arpRatchetSubSec = 0
    this.arpRatchetGateSec = 0
    this.arpRatchetNotes = []
    this.arpPhraseOctIdx = 0
    this.arpPhraseFreshStart = false
    this.prevArpMode = -1
    this.prevArpPhrase = -1

    // Delay line state (fractional reads, all 5 types incl. Reverse window)
    // 6.1s supports max 3.0s Reverse Delay (2*win readback margin without wrap collision)
    const maxDelay = Math.ceil(this.sr * 6.1)
    this.dlyL = new Float32Array(maxDelay)
    this.dlyR = new Float32Array(maxDelay)
    this.dlyW = 0
    this.dlyLpL = 0
    this.dlyLpR = 0
    this.dlyFbKey = -1
    this.dlyFbBypass = true
    this.dlyFbB0 = 1; this.dlyFbB1 = 0; this.dlyFbB2 = 0; this.dlyFbA1 = 0; this.dlyFbA2 = 0
    this.dlyFbZ1L = 0; this.dlyFbZ2L = 0; this.dlyFbZ1R = 0; this.dlyFbZ2R = 0
    this.dlyWetLpL = 0
    this.dlyWetLpR = 0
    this.dlyWtKey = -1
    this.dlyWtMode = 0
    this.dlyWtB0 = 1; this.dlyWtB1 = 0; this.dlyWtB2 = 0; this.dlyWtA1 = 0; this.dlyWtA2 = 0
    this.dlyWtZ1L = 0; this.dlyWtZ2L = 0; this.dlyWtZ1R = 0; this.dlyWtZ2R = 0
    this.dlyWtPrevMode = 0
    this.dlyWtPrevB0 = 1; this.dlyWtPrevB1 = 0; this.dlyWtPrevB2 = 0; this.dlyWtPrevA1 = 0; this.dlyWtPrevA2 = 0
    this.dlyWtPrevZ1L = 0; this.dlyWtPrevZ2L = 0; this.dlyWtPrevZ1R = 0; this.dlyWtPrevZ2R = 0
    this.dlyWtFadeTotal = Math.max(1, Math.round(this.sr * 0.004))
    this.dlyWtFadeLeft = 0
    this.dlySmL = -1
    this.dlySmR = -1
    this.dlySmCoeff = 1 - Math.exp(-1 / (0.045 * this.sr))
    this.dlyTypeLast = -1
    this.dlyRevCntL = 0
    this.dlyRevCntR = 0
    this.dlyRevWinL = 0
    this.dlyRevWinR = 0
    this.dlyRevPosL = 0
    this.dlyRevPosR = 0
    this.dlyRevStepL = 0
    this.dlyRevFadeL = 0
    this.dlyRevFwd = -1
    this.dlyCfg = null
    this.fxOutL = 0
    this.fxOutR = 0

    // Pre/Post FX buffers (modulated delay lines)
    const modLen = Math.ceil(this.sr * 0.08)
    this.preModL = new Float32Array(modLen)
    this.preModR = new Float32Array(modLen)
    this.preModW = 0
    this.postModL = new Float32Array(modLen)
    this.postModR = new Float32Array(modLen)
    this.postModW = 0
    this.fxState = { prefx: makeFxState(), postfx: makeFxState() }

    // Stereo diffused modulated 8-line FDN reverb
    this.preDlyLen = Math.ceil(this.sr * 0.35)
    this.revPreDlyL = new Float32Array(this.preDlyLen)
    this.revPreDlyR = new Float32Array(this.preDlyLen)
    this.revPreW = 0
    this.fdnLen = Math.ceil(this.sr * 0.14)
    this.fdnBufs = Array.from({ length: 8 }, () => new Float32Array(this.fdnLen))
    this.fdnW = 0
    this.fdnBaseDelays = makeReverbLineConfigs(this.sr)
    this.fdnLp = new Float64Array(8) // z_h state per FDN line
    this.fdnHp = new Float64Array(8) // z_l state per FDN line
    this.fdnTmp = new Float64Array(8)
    this.fdnOut = new Float64Array(8)
    const diffLensL = [211, 337, 457, 613].map((n) => Math.max(16, Math.round(n * (this.sr / 48000))))
    const diffLensR = [223, 349, 479, 631].map((n) => Math.max(16, Math.round(n * (this.sr / 48000))))
    this.revDiffL = diffLensL.map((n) => ({ buf: new Float32Array(n), idx: 0 }))
    this.revDiffR = diffLensR.map((n) => ({ buf: new Float32Array(n), idx: 0 }))
    this.revModPhase = 0
    this.revCloudBloom = 0
    this.revCloudTrig = 0
    this.revCloudLen = Math.ceil(0.24 * this.sr)
    this.revCloudBufL = new Float32Array(this.revCloudLen)
    this.revCloudBufR = new Float32Array(this.revCloudLen)
    this.revCloudW = 0
    this.revCloudTap1 = Math.round(0.140 * this.sr)
    this.revCloudTap2 = Math.round(0.220 * this.sr)
    this.revOutLpL = 0
    this.revOutLpR = 0
    this.revToneLpL = 0
    this.revToneLpR = 0
    this.revToneHpL = 0
    this.revToneHpR = 0
    this.revToneHpZL = 0
    this.revToneHpZR = 0
    this.revCfg = null

    // Stereo DC blocker (~11 Hz @ 48 kHz)
    this.dcXL = 0; this.dcYL = 0
    this.dcXR = 0; this.dcYR = 0

    // Voice Warm Mode: overdamped 2nd-order digital LPF @ 15000 Hz, Q=0.35, +3.25 dB static gain.
    // Fits HW Batch 6H h_voice_warm_on/off across H1..H60 to RMSE 0.176 dB (vs 1.958 dB for
    // Butterworth Q=0.7071 @ 11582 Hz, because the analysis report fit g/(1+(f/fc)^2) = Q=0.5).
    {
      const fc = Math.min(15000, this.sr * 0.48)
      const w0 = TWO_PI * fc / this.sr
      const cosW = Math.cos(w0)
      const alpha = Math.sin(w0) / (2 * 0.35)
      const invA0 = 1 / (1 + alpha)
      const gain = Math.pow(10, 3.25 / 20)
      const c = (1 - cosW) * invA0 * gain
      this.warmB0 = c * 0.5; this.warmB1 = c; this.warmB2 = c * 0.5
      this.warmA1 = -2 * cosW * invA0
      this.warmA2 = (1 - alpha) * invA0
    }
    this.warmZ1L = 0; this.warmZ2L = 0
    this.warmZ1R = 0; this.warmZ2R = 0
    this.warmActive = false
    this.warmMixCur = 0
    this.warmFadeFrom = 0
    this.warmFadeTo = 0
    this.warmFadeTotal = Math.max(1, Math.round(this.sr * 0.004))
    this.warmFadeLeft = 0

    // Telemetry scope ring
    this.scopeBuf = new Float32Array(512)
    this.scopeW = 0
    this.scopeTimer = 0
    this.peak = 0
    this.lastBlockPeak = 0
    this.silentBlocks = 4
    this.ctrlCount = 0
    // Patch-switch soft cut: 4 ms fade-out then atomic clear + load (0 ms when silent)
    this.resetFadeLeft = 0
    this.resetFadeTotal = Math.max(1, Math.round(this.sr * 0.004))
    this.pendingResetSnap = null
    const pk = (tau) => 1 - Math.exp(-1 / (Math.max(0.0002, tau) * this.sr))
    this.smCoeff = {
      freq: pk(0.0025),
      scan: pk(0.004),
      filter: pk(0.002),
      filterParam: pk(0.003),
      mix: pk(0.002),
      pan: pk(0.003),
      amp: pk(0.003),
      mut: pk(0.004),
    }

    {
      // DSP 9A step 2: PW-Orig band-limited output — 2-pole Butterworth lowpass at 9 kHz.
      // HW batch-8z ws_pwo_only / m_pwo_saw_d* + A002 HW spectra show PW-Orig harmonics roll off
      // ~12 dB/oct above ~9 kHz (10-18 kHz Web excess +8.4 dB before this filter); the gate +
      // compressed-phase pulse otherwise keeps a flat alias/harmonic shelf to ~20 kHz that is
      // amplitude-modulated by LFO -> PW depth (audible crackle). Dry/other mutant paths unchanged.
      const w0 = 2 * Math.PI * 9000 / this.sr
      const cw = Math.cos(w0), alpha = Math.sin(w0) * Math.SQRT1_2
      const a0 = 1 + alpha
      this.pwoLpB0 = (1 - cw) / 2 / a0
      this.pwoLpB1 = (1 - cw) / a0
      this.pwoLpB2 = this.pwoLpB0
      this.pwoLpA1 = -2 * cw / a0
      this.pwoLpA2 = (1 - alpha) / a0
    }
    this.port.onmessage = (ev) => this.onMessage(ev.data)
  }

  applySnapshot(msg) {
    this.params = Object.assign({}, msg.params)
    if (msg.destKeys) this.destKeys = msg.destKeys
    if (msg.sourceLabels) this.sourceLabels = msg.sourceLabels
    this.paramDirty = true
    this.rebuildParamCache()
  }

  /** Full audio/FX/control clear used by a patch reset (keeps lastMono glide history). */
  clearForReset() {
    this.panic()
    // panic() already clears voices/envs/LFOs/filters/FX/DC/held/arp/sustain.
    for (const v of this.voices) {
      v.smInit.fill(0)
      v.ctrlReady = false
      v.oscPhase.fill(0)
      v.mutPrev.fill(0)
      v.mutOut.fill(0)
      v.lastPitch = NaN
    }
    this.scopeBuf.fill(0)
    this.scopeW = 0
    this.peak = 0
    this.lastBlockPeak = 0
    this.silentBlocks = 4
    // lastMono is intentionally preserved across patch switches (6G HW Mono glide behavior).
  }

  requestPatchReset(msg) {
    if (this.resetFadeLeft <= 0) {
      const noVoices = !this.voices.some((v) => v.active)
      const silent =
        noVoices &&
        this.arpActiveNotes.length === 0 &&
        this.arpLatched.size === 0 &&
        this.silentBlocks >= 2 &&
        this.lastBlockPeak < 1e-5
      if (silent) {
        // Zero-latency path: nothing audible/FX buffers are silent, load immediately.
        this.pendingResetSnap = null
        this.clearForReset()
        this.applySnapshot(msg)
        return
      }
      this.resetFadeTotal = Math.max(1, Math.round(this.sr * 0.004))
      this.resetFadeLeft = this.resetFadeTotal
    }
    // Store the latest snapshot atomically; repeated resets during the fade just overwrite it.
    this.pendingResetSnap = {
      params: Object.assign({}, msg.params),
      destKeys: msg.destKeys ?? this.destKeys,
      sourceLabels: msg.sourceLabels ?? this.sourceLabels,
    }
  }

  completePendingReset() {
    const snap = this.pendingResetSnap
    this.pendingResetSnap = null
    this.resetFadeLeft = 0
    this.clearForReset()
    if (snap) this.applySnapshot(snap)
  }

  onMessage(msg) {
    if (!msg) return
    if (msg.type === 'snapshot') {
      if (msg.reset) {
        this.requestPatchReset(msg)
      } else if (this.resetFadeLeft > 0 && this.pendingResetSnap) {
        // A regular snapshot during the fade updates the patch that is about to load.
        this.pendingResetSnap = {
          params: Object.assign({}, msg.params),
          destKeys: msg.destKeys ?? this.pendingResetSnap.destKeys,
          sourceLabels: msg.sourceLabels ?? this.pendingResetSnap.sourceLabels,
        }
      } else {
        this.applySnapshot(msg)
      }
    } else if (msg.type === 'wavetables') {
      this.wavetables = msg.tables
      this.waveMipCache = new Array(219)
    } else if (msg.type === 'param') {
      if (this.resetFadeLeft > 0 && this.pendingResetSnap) {
        // Do not lose live edits made while a reset fade is pending.
        this.pendingResetSnap.params[msg.key] = msg.value
      } else {
        this.params[msg.key] = msg.value
        this.paramDirty = true
        if (msg.key === 'arpenable' || msg.key === 'arplatch') this.rebuildParamCache()
      }
    } else if (msg.type === 'gain') {
      this.masterGain = clamp(Number(msg.value) || 0, 0, 2)
    } else if (msg.type === 'midi') {
      this.handleMidi(msg.data)
    } else if (msg.type === 'noteOn') {
      this.noteOn(msg.note, msg.velocity ?? 100, msg.channel ?? 0)
    } else if (msg.type === 'noteOff') {
      this.noteOff(msg.note, msg.velocity ?? 0, msg.channel ?? 0)
    } else if (msg.type === 'voiceLimit') {
      this.setVoiceLimit(msg.value)
    } else if (msg.type === 'panic') {
      this.panic()
    }
  }

  setVoiceLimit(value) {
    const next = value === 16 ? 16 : HW_VOICES
    const prev = this.voiceLimit
    this.voiceLimit = next
    if (prev > next) {
      // 16 -> 8: retire voices 8..15 immediately, zero envelopes/ramps so no stuck or NaN
      // tail can remain outside the active render range, and drop stale Arp note refs.
      for (let i = next; i < this.voices.length; i++) {
        const v = this.voices[i]
        if (!v.active && !v.held && !v.sustained && !v.sostenuto) continue
        v.active = false
        v.held = false
        v.sustained = false
        v.sostenuto = false
        v.glideActive = false
        v.ctrlReady = false
        v.smInit.fill(0)
        v.ctrlAmpGain = 0
        v.ampGainCur = 0
        v.ampGainStep = 0
        v.ampGainRem = 0
        for (const e of v.envs) { e.phase = 'idle'; e.level = 0; e.t = 0; e.loopCount = 0 }
      }
      if (this.arpActiveNotes.length || this.arpRatchetNotes.length) {
        const sounding = new Set()
        for (let i = 0; i < next; i++) if (this.voices[i].active) sounding.add(this.voices[i].note)
        if (this.arpActiveNotes.length) this.arpActiveNotes = this.arpActiveNotes.filter((n) => sounding.has(n))
        if (this.arpRatchetNotes.length) this.arpRatchetNotes = this.arpRatchetNotes.filter((n) => sounding.has(n))
      }
      if (this.noteLatched.size) {
        const soundingKeys = new Set()
        for (let i = 0; i < next; i++) {
          const v = this.voices[i]
          if (v.active) soundingKeys.add(`${v.channel}:${v.note}`)
        }
        for (const k of [...this.noteLatched.keys()]) {
          if (!soundingKeys.has(k)) this.noteLatched.delete(k)
        }
      }
    }
    this.rotateVoiceIdx %= next
  }

  rebuildParamCache() {
    this.paramDirty = false
    const params = this.params
    const get = (k, fb) => {
      const v = params[k]
      return typeof v === 'number' && Number.isFinite(v) ? v : fb
    }
    const osc = new Array(3)
    for (let oi = 0; oi < 3; oi++) {
      const ok = OSC_KEYS[oi]
      const scanWaves = new Int16Array(8)
      const wIdx = Math.floor(get(ok.type, oi === 0 ? 3 : 0))
      // WaveScan slot 1 uses CHOICE_TABLES[23] (0..218 = Sine..Harmon23, never Off/Silence).
      // WaveScan slots 2..8 use CHOICE_TABLES[24] (0=Off, 1=Silence, 2..220 = Sine..Harmon23).
      // Manual p.36: Off slots are skipped (later waves compact earlier); Silence outputs 0.
      let scanCount = 0
      scanWaves[scanCount++] = clamp(Math.floor(get(ok.scanWaves[0], wIdx)), 0, 218)
      for (let s = 1; s < 8; s++) {
        const raw = Math.floor(get(ok.scanWaves[s], 0))
        if (raw <= 0) continue
        scanWaves[scanCount++] = raw === 1 ? -1 : clamp(raw - 2, 0, 218)
      }
      osc[oi] = {
        semi: get(ok.semi, 0),
        cent: get(ok.cent, 0) / 100,
        kt: clamp(get(ok.keytrack, 100) / 100, 0, 2),
        mode: Math.round(get(ok.mode, 0)),
        wIdx,
        wavscan: get(ok.wavscan, 0) / 1024,
        bit: Math.round(get(ok.bitreduction, 0)),
        scanWaves,
        scanCount,
      }
    }
    const mut = new Array(4)
    for (let mi = 0; mi < 4; mi++) {
      const mk = MUT_KEYS[mi]
      const warps = new Float64Array(8)
      for (let k = 0; k < 8; k++) warps[k] = clamp(get(mk.warps[k], 512) / 1024, 0, 1)
      mut[mi] = {
        mode: Math.round(get(mk.mode, 0)),
        depthBase: get(mk.depth, 0) / 1024,
        wetBase: get(mk.wet, 0) / 1024,
        ratio: mutantRatioFromParam(get(mk.ratio, 512)),
        win: clamp(get(mk.window, 0) / 1024, 0, 1),
        feedback: clamp(get(mk.feedback, 0) / 1024, 0, 1),
        srcFm: Math.round(get(mk.sourcefmlin, 0)),
        srcSync: clamp(Math.round(get(mk.sourceoscsync, 0)), 0, 2),
        warps,
      }
    }
    const env = new Array(5)
    for (let ei = 0; ei < 5; ei++) {
      const ek = ENV_KEYS[ei]
      const trigs = []
      for (let k = 1; k <= 4; k++) {
        const key = ek.trigs[k - 1]
        if (ei === 1 && k === 1) trigs.push(1)
        else if (Object.prototype.hasOwnProperty.call(params, key)) trigs.push(Math.round(params[key]))
      }
      this.envTrigCache[ei] = trigs
      env[ei] = {
        bpmSync: get(ek.bpmsync, 0) > 0,
        sus: clamp(get(ek.sustain, 1024) / 1024, 0, 1),
        resetOn: get(ek.reset, 1) > 0,
        legato: get(ek.legato, 0) > 0,
        freerun: get(ek.freerun, 0) > 0,
        atkCurve: get(ek.atkcurve, 64),
        decCurve: get(ek.deccurve, 64),
        relCurve: get(ek.relcurve, 64),
        quant: Math.round(get(ek.quantize, 0)),
        loop: clamp(Math.round(get(ek.loop, 0)), 0, 50),
        offDelay: get(ek.off.delay, 0),
        offAttack: get(ek.off.attack, 0),
        offHold: get(ek.off.hold, 0),
        offDecay: get(ek.off.decay, 220),
        offRelease: get(ek.off.release, 120),
        onDelay: get(ek.on.delay, 0),
        onAttack: get(ek.on.attack, 0),
        onHold: get(ek.on.hold, 0),
        onDecay: get(ek.on.decay, 0),
        onRelease: get(ek.on.release, 0),
      }
    }
    const lfo = new Array(5)
    for (let li = 0; li < 5; li++) {
      const lk = LFO_KEYS[li]
      lfo[li] = {
        trigSync: Math.round(get(lk.trigsync, 0)),
        bpmSync: get(lk.bpmsync, 0) > 0,
        rateOff: get(lk.ratesyncoff, 320),
        rateOn: clamp(Math.round(get(lk.ratesyncon, 13)), 0, SYNC_LFO_RATE_BEATS.length - 1),
        spec: this.lfoSpec(lk.lp),
      }
    }
    const activeMacros = []
    const activeMods = []
    let hasChained = false
    let macroHitsGlobal = false
    let modHitsGlobal = false
    let modHitsMacroOrMatrix = false
    for (let m = 1; m <= 8; m++) {
      const valKey = `macro${m}panelvalue`
      const valBase = get(valKey, 0) / 1024
      const btnOn = get(`macro${m}panelbuttonstate`, 0) > 0
      for (let s = 1; s <= 8; s++) {
        const dest = Math.round(get(`macro${m}target${s}`, 0))
        if (!dest) continue
        const rawKeys = this.destKeys[dest]
        const keys = (rawKeys && rawKeys.length > 0) ? rawKeys : (dest === 19 ? DEST_ALL_OSC_PITCH_KEYS : null)
        if (!keys || keys.length === 0) continue
        const depthKey = `macro${m}depth${s}`
        const baseDepth = (get(depthKey, 512) - 512) / 512
        const btnVal = (get(`macro${m}buttonvalue${s}`, 512) - 512) / 512
        for (let ki = 0; ki < keys.length; ki++) {
          const k = keys[ki]
          if (k.startsWith('modmatrix') || k.startsWith('macro')) hasChained = true
          if (isGlobalModKey(k)) macroHitsGlobal = true
        }
        activeMacros.push({ valKey, valBase, depthKey, baseDepth, keys, btnOn, btnVal })
      }
    }
    for (let r = 1; r <= 32; r++) {
      const src = Math.round(get(`modmatrix${r}modsource`, 0))
      const dest = Math.round(get(`modmatrix${r}modtarget`, 0))
      if (!src || !dest) continue
      const rawKeys = this.destKeys[dest]
      const keys = (rawKeys && rawKeys.length > 0) ? rawKeys : (dest === 19 ? DEST_ALL_OSC_PITCH_KEYS : null)
      if (!keys || keys.length === 0) continue
      const depthKey = `modmatrix${r}depth`
      const baseDepth = (get(depthKey, 512) - 512) / 512
      let hitsGlobal = false
      let hitsChain = false
      for (let ki = 0; ki < keys.length; ki++) {
        const k = keys[ki]
        if (k.startsWith('modmatrix') || k.startsWith('macro')) {
          hasChained = true
          modHitsMacroOrMatrix = true
          hitsChain = true
        }
        if (isGlobalModKey(k)) {
          modHitsGlobal = true
          hitsGlobal = true
        }
      }
      const ktOscType = src === 18 && keys.every((k) => k === 'osc1type' || k === 'osc2type' || k === 'osc3type')
      activeMods.push({ src, dest, depthKey, baseDepth, keys, hitsGlobal, hitsChain, ktOscType })
    }
    const activeGlobalMods = []
    if (modHitsGlobal || (macroHitsGlobal && modHitsMacroOrMatrix)) {
      for (let i = 0; i < activeMods.length; i++) {
        const md = activeMods[i]
        if (md.hitsGlobal || (hasChained && md.hitsChain)) activeGlobalMods.push(md)
      }
    }
    this.activeMacros = activeMacros
    this.activeMods = activeMods
    this.activeGlobalMods = activeGlobalMods
    this.hasGlobalModMatrix = activeGlobalMods.length > 0
    this.hasChainedMod = hasChained

    const mixPan = new Float64Array(5)
    mixPan[0] = clamp((get('mixerosc1pan', 512) - 512) / 512, -1, 1)
    mixPan[1] = clamp((get('mixerosc2pan', 512) - 512) / 512, -1, 1)
    mixPan[2] = clamp((get('mixerosc3pan', 512) - 512) / 512, -1, 1)
    mixPan[3] = clamp((get('mixernoisepan', 512) - 512) / 512, -1, 1)
    mixPan[4] = clamp((get('mixerringmodpan', 512) - 512) / 512, -1, 1)
    let hasMixerPan = false
    for (let c = 0; c < 5; c++) if (Math.abs(mixPan[c]) > 1e-4) hasMixerPan = true
    if (!hasMixerPan) {
      for (let i = 0; i < activeMacros.length && !hasMixerPan; i++) {
        const ks = activeMacros[i].keys
        for (let ki = 0; ki < ks.length; ki++) if (MIX_PAN_KEYS.indexOf(ks[ki]) !== -1) { hasMixerPan = true; break }
      }
      for (let i = 0; i < activeMods.length && !hasMixerPan; i++) {
        const ks = activeMods[i].keys
        for (let ki = 0; ki < ks.length; ki++) if (MIX_PAN_KEYS.indexOf(ks[ki]) !== -1) { hasMixerPan = true; break }
      }
    }

    const arpEnable = get('arpenable', 0) > 0
    const arpLatch = get('arplatch', 0) > 0
    const arpMode = Math.round(get('arpmode', 0))
    const arpPhrase = clamp(Math.round(get('arpphrase', 1)), 1, ARP_PHRASES.length)
    if (this.prevArpEnable && !arpEnable) {
      for (const n of this.arpActiveNotes) this.releaseVoice(n, 0, 0)
      this.arpActiveNotes = []
      this.arpLatched.clear()
      this.arpLatchedOrder = []
      this.arpPendingStart = false
      this.arpGateLeft = 0
      this.arpPhase = 0
      this.arpIdx = 0
      this.arpStepCount = 0
      this.arpStepSec = 0
      this.arpRatchetLeft = 0
      this.arpRatchetPhase = 0
      this.arpRatchetNotes = []
      this.arpPhraseOctIdx = 0
      this.arpPhraseFreshStart = false
    } else if (!this.prevArpEnable && arpEnable) {
      // Enabling Arp must only inherit keys currently held down, never historical released notes.
      // Hand off Arp Off + Latch voices: release them so the heldKeys-fed Arp starts cleanly
      // without an old held voice hanging underneath (and physically held keys still enter Arp).
      if (this.noteLatched.size) {
        for (const ent of this.noteLatched.values()) this.releaseVoice(ent.note, 0, ent.ch, true)
        this.noteLatched.clear()
      }
      this.arpLatched.clear()
      for (const k of this.heldKeys.values()) this.arpLatched.add(k.note)
      this.rebuildArpLatchedOrder()
      this.arpIdx = 0
      this.arpStepCount = 0
      this.arpPhraseOctIdx = 0
      this.arpPhraseFreshStart = arpMode === 7 && this.arpLatched.size > 0
      this.arpPendingStart = this.arpLatched.size > 0
    } else if (this.prevArpLatch && !arpLatch) {
      // Arp Off + Latch -> Off: release latched notes no longer physically held; held keys keep sounding.
      if (this.noteLatched.size) {
        for (const [k, ent] of this.noteLatched) {
          if (!this.heldKeys.has(k)) this.releaseVoice(ent.note, 0, ent.ch, true)
        }
        this.noteLatched.clear()
      }
      this.arpLatched.clear()
      for (const k of this.heldKeys.values()) this.arpLatched.add(k.note)
      this.rebuildArpLatchedOrder()
      if (this.arpLatched.size === 0) {
        for (const n of this.arpActiveNotes) this.releaseVoice(n, 0, 0)
        this.arpActiveNotes = []
        this.arpGateLeft = 0
        this.arpPendingStart = false
        this.arpPhraseOctIdx = 0
        this.arpPhraseFreshStart = false
      }
    } else if (!this.prevArpLatch && arpLatch && !arpEnable) {
      // Turning Latch on while Arp is off: notes currently held down become latched too.
      this.noteLatched.clear()
      for (const [k, kk] of this.heldKeys) this.noteLatched.set(k, { note: kk.note, ch: kk.ch, vel: kk.vel })
    } else if (
      this.prevArpMode >= 0 &&
      (this.prevArpMode === 7 || arpMode === 7) &&
      (arpMode !== this.prevArpMode || (arpMode === 7 && arpPhrase !== this.prevArpPhrase))
    ) {
      // Entering/leaving Phrase mode or switching phrase resets cursor & releases active notes cleanly.
      for (const n of this.arpActiveNotes) this.releaseVoice(n, 0, 0)
      this.arpActiveNotes = []
      this.arpGateLeft = 0
      this.arpPhase = 0
      this.arpIdx = 0
      this.arpStepCount = 0
      this.arpStepSec = 0
      this.arpRatchetLeft = 0
      this.arpRatchetPhase = 0
      this.arpRatchetNotes = []
      this.arpPhraseOctIdx = 0
      this.arpPhraseFreshStart = arpMode === 7 && arpEnable && this.arpLatched.size > 0
      this.arpPendingStart = arpEnable && this.arpLatched.size > 0
    }
    this.prevArpEnable = arpEnable
    this.prevArpLatch = arpLatch
    this.prevArpMode = arpMode
    this.prevArpPhrase = arpPhrase

    this.snap = {
      osc, mut, env, lfo,
      analog: get('voiceanalogfeel', 0) / 127,
      pbRange: Math.max(1, get('voicepitchbend', 2)),
      detuneSemis: (get('voicedetune', 0) / 127) * 0.5,
      stWidth: clamp(get('voicestereowidth', 64) / 127, 0, 1),
      glideMode: clamp(Math.round(get('voiceglide', 0)), 0, 2),
      glideT: clamp(get('voiceglidetime', 0), 0, 127),
      glideCurve: get('voiceglidecurve', 64),
      glideLegato: get('voiceglidelegato', 0) > 0,
      polyMode: Math.round(get('voicepolyphony', 0)),
      warmMode: get('voicewarmmode', 0) > 0,
      glideOn: get('voiceglide', 0) > 0,
      vibAmount: clamp(get('voicevibratoamount', 0), 0, 120),
      vibBpmSync: get('voicevibratobpmsync', 0) > 0,
      vibRateOff: clamp(Math.round(get('voicevibratoratesyncoff', 82)), 0, 127),
      vibRateOn: clamp(Math.round(get('voicevibratoratesyncon', 0)), 0, SYNC_VIB_BEATS.length - 1),
      noiseType: Math.round(get('noisetype', 0)),
      rSrc1: Math.round(get('ringmodsource1', 0)),
      rSrc2: Math.round(get('ringmodsource2', 1)),
      rDepthBase: get('ringmoddepth', 0) / 1024,
      mix1: get('mixerosc1vol', 1024) / 1024,
      mix2: get('mixerosc2vol', 0) / 1024,
      mix3: get('mixerosc3vol', 0) / 1024,
      mixN: get('mixernoisevol', 0) / 1024,
      mixR: get('mixerringmodvol', 0) / 1024,
      mixPan,
      hasMixerPan,
      fr1: clamp(get('mixerosc1filterratio', 0) / 1024, 0, 1),
      fr2: clamp(get('mixerosc2filterratio', 0) / 1024, 0, 1),
      fr3: clamp(get('mixerosc3filterratio', 0) / 1024, 0, 1),
      frN: clamp(get('mixernoisefilterratio', 0) / 1024, 0, 1),
      frR: clamp(get('mixerringmodfilterratio', 0) / 1024, 0, 1),
      routing: clamp(get('mixerfilterrouting', 0), 0, 1),
      f1Type: Math.round(get('filter1type', 0)),
      f1CutBase: get('filter1cutoff', 1024) / 1024,
      f1ResBase: get('filter1resonance', 0) / 1024,
      f1DrvBase: get('filter1drive', 0) / 1024,
      f1PreDrive: Math.round(get('filter1positionofdrive', 0)) === 0,
      f1Env1: (get('filter1env1amount', 512) - 512) / 512,
      f1Lfo1: ((get('filter1lfo1amount', 512) - 512) / 512) * 0.65,
      f1VelRaw: get('filter1velenv', 512),
      f1KtRaw: get('filter1keytrack', 512),
      f1Special: get('filter1special', 512),
      f1VowelOrder: clamp(Math.round(get('filter1vowelorder', 0)), 0, 7),
      f2Type: Math.round(get('filter2type', 0)),
      f2CutBase: get('filter2cutoff', 0) / 1024,
      f2ResBase: get('filter2resonance', 0) / 1024,
      f2MorphBase: get('filter2morph', 1024) / 1024,
      f2Env1: (get('filter2env1amount', 512) - 512) / 512,
      f2Lfo1: ((get('filter2lfo1amount', 512) - 512) / 512) * 0.65,
      f2VelRaw: get('filter2velenv', 512),
      f2KtRaw: get('filter2keytrack', 512),
      ampVel: clamp((get('ampvelenv', 512) - 512) / 512, -1, 1),
      ampLfo2: (get('amplfo2amount', 512) - 512) / 512,
      ampLvlBase: get('amplevel', 700) / 1024,
      arpEnable,
      arpDivIdx: Math.round(get('arpdivision', 4)),
      arpSwing: clamp(get('arpswing', 50), 50, 75) / 50,
      bpm: clamp(get('arptempo', 1200) / 10, 30, 240),
      dlyWetBase: get('delaywet', 0) / 1024,
      dlyType: Math.round(get('delaytype', 1)),
      dlyBpmSync: get('delaybpmsync', 0) > 0,
      dlyTimeOn: Math.round(get('delaytimesyncon', 10)),
      dlyTimeOff: get('delaytimesyncoff', 380),
      dlyFbBase: get('delayfeedback', 350) / 1024,
      dlyFeedToneBase: get('delayfeedtone', 700) / 1024,
      dlyWetToneBase: get('delaywettone', 700) / 1024,
      revWetBase: get('reverbwet', 0) / 1024,
      revType: Math.round(get('reverbtype', 0)),
      revTimeBase: get('reverbtime', 480),
      revHiBase: get('reverbhidamp', 400),
      revLoBase: get('reverblodamp', 400),
      revToneBase: get('reverbtone', 512),
      revPreBase: get('reverbpredelay', 0),
      preFxType: Math.round(get('prefxtype', 0)),
      preFxWetBase: get('prefxwet', 0) / 1024,
      postFxType: Math.round(get('postfxtype', 0)),
      postFxWetBase: get('postfxwet', 0) / 1024,
    }
    this.evalGlobalMacros()
    this.revKeyType = -1
  }

  latestActiveVoice() {
    let best = null
    let bestAge = -1
    const voices = this.voices
    for (let i = 0; i < this.voiceLimit; i++) {
      const v = voices[i]
      if (v.active && v.age > bestAge) {
        best = v
        bestAge = v.age
      }
    }
    return best
  }

  globalSourceValue(srcId, latestVoice) {
    let val = 0
    if (srcId >= 1 && srcId <= 5) val = latestVoice ? latestVoice.envs[srcId - 1].level : 0
    else if (srcId >= 6 && srcId <= 10) {
      const li = srcId - 6
      val = (this.snap.lfo && this.snap.lfo[li] && this.snap.lfo[li].trigSync !== 0)
        ? this.globLfoVals[li]
        : (latestVoice ? latestVoice.lfoVals[li] : 0)
    } else if (srcId >= 11 && srcId <= 15) {
      const li = srcId - 11
      const lv = (this.snap.lfo && this.snap.lfo[li] && this.snap.lfo[li].trigSync !== 0)
        ? this.globLfoVals[li]
        : (latestVoice ? latestVoice.lfoVals[li] : 0)
      val = (lv + 1) * 0.5
    } else if (srcId === 16) val = this.globalAT
    else if (srcId === 17) val = latestVoice ? latestVoice.polyAt : 0
    else if (srcId === 18) val = latestVoice ? clamp((latestVoice.note - 60) / 60, -1, 1) : clamp((this.lastNote - 60) / 60, -1, 1)
    else if (srcId === 19) val = latestVoice ? latestVoice.vel : 0
    else if (srcId === 20) val = latestVoice ? latestVoice.offVel : 0
    else if (srcId === 21) val = this.globalPB
    else if (srcId === 22) val = this.cc[1] / 127
    else if (srcId === 26) val = this.cc[11] / 127
    else if (srcId === 27) val = this.sustain ? 1 : 0
    else if (srcId === 30) val = latestVoice ? latestVoice.mpeX : this.globalPB
    else if (srcId === 31) val = latestVoice ? latestVoice.mpeY : this.cc[74] / 127
    else if (srcId === 32) val = clamp(((latestVoice ? latestVoice.mpeY : this.cc[74] / 127) - 0.5) * 2, -1, 1)
    else if (srcId >= 35 && srcId <= 162) val = this.cc[srcId - 35] / 127
    return Number.isFinite(val) ? val : 0
  }

  lfoModHz(lc, lk, bpm, mods) {
    if (lc.bpmSync) {
      const md = mods[lk.ratesyncon] || 0
      if (md === 0) return lc.spec.hz
      const idx = clamp(Math.round(lc.rateOn + md * (SYNC_LFO_RATE_BEATS.length - 1)), 0, SYNC_LFO_RATE_BEATS.length - 1)
      return 1 / Math.max(0.01, beatsToSec(SYNC_LFO_RATE_BEATS[idx], bpm))
    }
    const md = mods[lk.ratesyncoff] || 0
    if (md === 0) return lc.spec.hz
    return Math.max(0.01, lfoRateNormToHz(clamp(lc.rateOff / 1024 + md, 0, 1)))
  }

  evalGlobalMods() {
    let cur = this.globalMods
    let curKeys = this.globalModKeys
    const macros = this.activeMacros
    const gMods = this.activeGlobalMods
    for (let i = 0; i < curKeys.length; i++) cur[curKeys[i]] = 0
    if (macros.length === 0 && gMods.length === 0) return
    const latestVoice = gMods.length > 0 ? this.latestActiveVoice() : null
    if (!this.hasChainedMod) {
      for (let i = 0; i < macros.length; i++) {
        const mc = macros[i]
        const d = mc.btnOn ? clamp(mc.btnVal, -1, 1) : clamp(mc.valBase, 0, 1) * clamp(mc.baseDepth, -1, 1)
        if (d > -1e-6 && d < 1e-6) continue
        const keys = mc.keys
        for (let ki = 0; ki < keys.length; ki++) {
          const k = keys[ki]
          if (cur[k] === undefined) curKeys.push(k)
          cur[k] = (cur[k] || 0) + d
        }
      }
      for (let i = 0; i < gMods.length; i++) {
        const md = gMods[i]
        const depth = clamp(md.baseDepth, -1, 1)
        if (depth > -1e-4 && depth < 1e-4) continue
        const sv = this.globalSourceValue(md.src, latestVoice)
        if (sv > -1e-4 && sv < 1e-4) continue
        const d = sv * depth
        if (d > -1e-6 && d < 1e-6) continue
        const keys = md.keys
        for (let ki = 0; ki < keys.length; ki++) {
          const k = keys[ki]
          if (cur[k] === undefined) curKeys.push(k)
          cur[k] = (cur[k] || 0) + d
        }
      }
      return
    }
    let nxt = this.globalModScratch
    let nxtKeys = this.globalModScratchKeys
    for (let pass = 0; pass < 3; pass++) {
      for (let ki = 0; ki < nxtKeys.length; ki++) nxt[nxtKeys[ki]] = 0
      for (let i = 0; i < macros.length; i++) {
        const mc = macros[i]
        let d
        if (mc.btnOn) {
          d = clamp(mc.btnVal, -1, 1)
        } else {
          const mv = clamp(mc.valBase + (cur[mc.valKey] || 0), 0, 1)
          if (mv > -1e-4 && mv < 1e-4) continue
          const depth = clamp(mc.baseDepth + (cur[mc.depthKey] || 0) * 2, -1, 1)
          if (depth > -1e-4 && depth < 1e-4) continue
          d = mv * depth
        }
        if (d > -1e-6 && d < 1e-6) continue
        const keys = mc.keys
        for (let ki = 0; ki < keys.length; ki++) {
          const k = keys[ki]
          if (nxt[k] === undefined) nxtKeys.push(k)
          nxt[k] = (nxt[k] || 0) + d
        }
      }
      for (let i = 0; i < gMods.length; i++) {
        const md = gMods[i]
        const depth = clamp(md.baseDepth + (cur[md.depthKey] || 0) * 2, -1, 1)
        if (depth > -1e-4 && depth < 1e-4) continue
        const sv = this.globalSourceValue(md.src, latestVoice)
        if (sv > -1e-4 && sv < 1e-4) continue
        const d = sv * depth
        if (d > -1e-6 && d < 1e-6) continue
        const keys = md.keys
        for (let ki = 0; ki < keys.length; ki++) {
          const k = keys[ki]
          if (nxt[k] === undefined) nxtKeys.push(k)
          nxt[k] = (nxt[k] || 0) + d
        }
      }
      const tmpM = cur; cur = nxt; nxt = tmpM
      const tmpK = curKeys; curKeys = nxtKeys; nxtKeys = tmpK
    }
    this.globalMods = cur; this.globalModKeys = curKeys
    this.globalModScratch = nxt; this.globalModScratchKeys = nxtKeys
  }

  evalGlobalMacros() {
    this.evalGlobalMods()
  }

  p(key, fallback = 0) {
    const v = this.params[key]
    return typeof v === 'number' && Number.isFinite(v) ? v : fallback
  }

  bpm() {
    return clamp(this.p('arptempo', 1200) / 10, 30, 240)
  }

  envTimeSec(ep, stage, fallbackOff, maxSec, mods = null) {
    if (this.p(`${ep}bpmsync`, 0) > 0) {
      const kOn = `${ep}${stage}syncon`
      const md = mods ? (mods[kOn] || 0) : 0
      const idx = clamp(Math.round(this.p(kOn, 0) + md * (SYNC_ENV_BEATS.length - 1)), 0, SYNC_ENV_BEATS.length - 1)
      const sec = beatsToSec(SYNC_ENV_BEATS[idx], this.bpm())
      return stage === 'attack' ? Math.max(0.00025, sec) : sec
    }
    const kOff = `${ep}${stage}syncoff`
    const md = mods ? (mods[kOff] || 0) : 0
    const maxRaw = stage === 'delay' ? 127 : 1024
    const raw = clamp(this.p(kOff, fallbackOff) + md * maxRaw, 0, maxRaw)
    let sec
    if (stage === 'delay') sec = lerpAnchors(ENV_TIME_DELAY_TABLE, (raw / 127) * 32)
    else if (stage === 'attack' || stage === 'hold') sec = lerpAnchors(ENV_TIME_ATTACK_TABLE, (raw / 1024) * 64)
    else sec = lerpAnchors(ENV_TIME_DECAY_TABLE, (raw / 1024) * 64)
    if (stage === 'attack') return Math.max(0.00025, sec)
    return sec
  }

  envTimeSecCached(ec, ek, stage, bpm, mods) {
    const offDef = stage === 'delay' ? ec.offDelay : stage === 'attack' ? ec.offAttack : stage === 'hold' ? ec.offHold : stage === 'decay' ? ec.offDecay : ec.offRelease
    if (ec.bpmSync) {
      const onDef = stage === 'delay' ? ec.onDelay : stage === 'attack' ? ec.onAttack : stage === 'hold' ? ec.onHold : stage === 'decay' ? ec.onDecay : ec.onRelease
      const md = mods[ek.on[stage]] || 0
      const idx = clamp(Math.round(onDef + md * (SYNC_ENV_BEATS.length - 1)), 0, SYNC_ENV_BEATS.length - 1)
      const sec = beatsToSec(SYNC_ENV_BEATS[idx], bpm)
      return stage === 'attack' ? Math.max(0.00025, sec) : sec
    }
    const md = mods[ek.off[stage]] || 0
    const maxRaw = stage === 'delay' ? 127 : 1024
    const raw = clamp(offDef + md * maxRaw, 0, maxRaw)
    let sec
    if (stage === 'delay') sec = lerpAnchors(ENV_TIME_DELAY_TABLE, (raw / 127) * 32)
    else if (stage === 'attack' || stage === 'hold') sec = lerpAnchors(ENV_TIME_ATTACK_TABLE, (raw / 1024) * 64)
    else sec = lerpAnchors(ENV_TIME_DECAY_TABLE, (raw / 1024) * 64)
    return stage === 'attack' ? Math.max(0.00025, sec) : sec
  }

  mutantRatioFor(raw) {
    return mutantRatioFromParam(raw)
  }

  // One-pole per-voice parameter smoother (snaps to target on first use).
  smVal(v, idx, target, coeff) {
    if (!Number.isFinite(target)) target = 0
    if (!v.smInit[idx]) {
      v.smInit[idx] = 1
      v.smValue[idx] = target
      return target
    }
    const cur = v.smValue[idx]
    const next = cur + (target - cur) * coeff
    v.smValue[idx] = Number.isFinite(next) ? next : target
    return v.smValue[idx]
  }

  // Band-limited wavetable lookup: choose harmonic-limited mip level for the current pitch
  // step and interpolate with cubic Hermite (Catmull-Rom).
  sampleWaveAt(p, dt, waveIdx, allowHiRes = false) {
    const w = clamp(Math.floor(waveIdx), 0, 218)
    const dtAbs = dt < 0 ? -dt : dt
    if (HIRES_SAW_SQ_ENABLED && allowHiRes && (w === 3 || w === 4)) {
      const fHz = dtAbs * this.sr
      if (fHz > 0 && fHz < 640) {
        const hi = sampleHiResSawSq(w, p, fHz, this.sr) * WAVE_GAIN[w]
        if (fHz <= 560) return hi
        // Smoothstep crossfade back to legacy 512-pt mip path across 560..640 Hz.
        const t = (fHz - 560) / 80
        const alpha = 1 - t * t * (3 - 2 * t)
        return hi * alpha + this.sampleWaveAt(p, dt, w, false) * (1 - alpha)
      }
    }
    let levels = this.waveMipCache[w]
    if (!levels) {
      const src = this.wavetables && this.wavetables[w]
      // Square: clean 50% square (removes recorded even-harmonic residue), RMS matched to Saw.
      const cycle = w === 4 ? fallbackCycle(4) : src && src.length > 1 ? src : fallbackCycle(w)
      levels = buildMipLevels(cycle)
      this.waveMipCache[w] = levels
    }
    const maxHarm = dtAbs > 1e-5 ? 0.45 / dtAbs : 45000
    let lvl = 0
    if (maxHarm < 256) {
      if (maxHarm < 2) lvl = 9
      else if (maxHarm < 4) lvl = 8
      else if (maxHarm < 8) lvl = 7
      else if (maxHarm < 16) lvl = 6
      else if (maxHarm < 32) lvl = 5
      else if (maxHarm < 64) lvl = 4
      else if (maxHarm < 80) lvl = 3
      else if (maxHarm < 128) lvl = 2
      else lvl = 1
    }
    const tbl = levels[lvl]
    let out = tbl.length === MIP_N_HI ? hermiteN(tbl, MIP_N_HI, p) : hermite512(tbl, p)
    out *= WAVE_GAIN[w]
    return out
  }

  sampleOscCached(oc, dt, ph, dtScale = 1, scan = 0, wIdxOverride = -1, allowHiRes = false) {
    const dtx = dt * dtScale
    if (oc.mode === 1) {
      const last = oc.scanCount - 1
      const sw = oc.scanWaves
      if (last <= 0) {
        const w0 = sw[0]
        return w0 < 0 ? 0 : this.sampleWaveAt(ph, dtx, w0, false)
      }
      const sc = clamp(scan, 0, last)
      const s0 = sc | 0
      const s1 = s0 < last ? s0 + 1 : last
      const f = sc - s0
      const w0 = sw[s0]
      const w1 = sw[s1]
      const y0 = w0 < 0 ? 0 : this.sampleWaveAt(ph, dtx, w0, false)
      const y1 = w1 < 0 ? 0 : this.sampleWaveAt(ph, dtx, w1, false)
      return y0 * (1 - f) + y1 * f
    }
    return this.sampleWaveAt(ph, dtx, wIdxOverride >= 0 ? wIdxOverride : oc.wIdx, allowHiRes && dtScale === 1)
  }

  sampleOscFor(op, oscMode, wIdx, scan, dt, ph, dtScale = 1) {
    const dtx = dt * dtScale
    if (oscMode === 1) {
      const s0 = Math.floor(scan)
      const s1 = Math.min(7, s0 + 1)
      const f = scan - s0
      const w0 = this.p(`${op}wavscanwave${s0 + 1}`, wIdx)
      const w1 = this.p(`${op}wavscanwave${s1 + 1}`, wIdx)
      return this.sampleWaveAt(ph, dtx, w0) * (1 - f) + this.sampleWaveAt(ph, dtx, w1) * f
    }
    return this.sampleWaveAt(ph, dtx, wIdx)
  }

  envTriggerSources(envIndex) {
    if (this.paramDirty) this.rebuildParamCache()
    return this.envTrigCache[envIndex]
  }

  envTriggersOn(envIndex, source) {
    const srcs = this.envTriggerSources(envIndex)
    if (!srcs.length) return source === 1
    if (srcs.indexOf(source) !== -1) return true
    if (source === 1 && srcs.every((s) => s === 0)) return true
    return false
  }

  triggerVoiceEnv(v, envIndex, opts = {}) {
    const env = v.envs[envIndex]
    const ep = `env${envIndex + 1}`
    env.freerun = this.p(`${ep}freerun`, 0) > 0
    if (opts.legato && env.phase !== 'idle' && env.phase !== 'release') return
    const resetOn = this.p(`${ep}reset`, 1) > 0
    const fromZero = resetOn || env.phase === 'idle' || env.phase === 'release'
    const cur = clamp(env.level, 0, 1)
    env.trigger(fromZero, fromZero ? 0 : cur)
  }

  /** LFO-clock env re-triggers only while the voice is still gated (key, CC64 Sustain, or Sostenuto).
   *  Released voices (including Free Run pendingRelease tails) must finish their Release, not restart. */
  lfoEnvRetriggerAllowed(v) {
    return v.held || v.sustained || v.sostenuto
  }

  triggerEnvsBySource(v, source, fresh = true) {
    const polyMode = Math.round(this.p('voicepolyphony', 0))
    for (let i = 0; i < 5; i++) {
      if (!this.envTriggersOn(i, source)) continue
      // Manual p.52: envelope Legato is hidden/ignored in Poly voice mode.
      const legato = fresh && polyMode > 0 && this.p(`env${i + 1}legato`, 0) > 0
      this.triggerVoiceEnv(v, i, { legato })
    }
  }

  lfoRateHz(lp) {
    if (this.p(`${lp}bpmsync`, 0) > 0) {
      const idx = clamp(Math.round(this.p(`${lp}ratesyncon`, 13)), 0, SYNC_LFO_RATE_BEATS.length - 1)
      const sec = Math.max(0.01, beatsToSec(SYNC_LFO_RATE_BEATS[idx], this.bpm()))
      return 1 / sec
    }
    return lfoRateNormToHz(this.p(`${lp}ratesyncoff`, 320) / 1024)
  }

  lfoTimingSec(lp, stage) {
    if (this.p(`${lp}bpmsync`, 0) > 0) {
      const idx = clamp(Math.round(this.p(`${lp}${stage}syncon`, 0)), 0, SYNC_ENV_BEATS.length - 1)
      return beatsToSec(SYNC_ENV_BEATS[idx], this.bpm())
    }
    const raw = clamp(this.p(`${lp}${stage}syncoff`, 0), 0, 127)
    if (stage === 'delay') {
      // Exact DISPLAY_TABLES[13] outside (40, 60); local HW Batch 6H calibration at
      // raw=50 (172.7 -> 157.0 ms) matches h_lfo_dly50_f0 exit-silence/t10 (~176.7 ms)
      // monotonically without shifting raw=0, raw<=40, raw>=60, or Env Delay.
      if (raw > 40 && raw < 60) {
        const y40 = lerpAnchors(ENV_TIME_DELAY_TABLE, (40 / 127) * 32)
        const y50 = 0.157
        const y60 = lerpAnchors(ENV_TIME_DELAY_TABLE, (60 / 127) * 32)
        if (raw <= 50) return y40 + (y50 - y40) * ((raw - 40) / 10)
        return y50 + (y60 - y50) * ((raw - 50) / 10)
      }
      return lerpAnchors(ENV_TIME_DELAY_TABLE, (raw / 127) * 32)
    }
    // Fade-in: DISPLAY_TABLES[16] in seconds (0->0, 25->0.578, 50->1.158, 64->1.485, 75->1.697, 100->2.501, 127->5.943)
    const anchors = [0, 0.578, 1.158, 1.485, 1.697, 2.501, 5.943]
    const stops = [0, 25, 50, 64, 75, 100, 127]
    for (let i = 0; i < stops.length - 1; i++) {
      if (raw <= stops[i + 1]) {
        const t = (raw - stops[i]) / (stops[i + 1] - stops[i])
        return anchors[i] + (anchors[i + 1] - anchors[i]) * t
      }
    }
    return anchors[anchors.length - 1]
  }

  panic() {
    this.heldKeys.clear()
    this.heldOrder = []
    this.noteLatched.clear()
    this.arpLatched.clear()
    this.arpLatchedOrder = []
    this.sustain = false
    this.rotateVoiceIdx = 0
    this.sostNotes.clear()
    this.arpActiveNotes = []
    this.arpPendingStart = false
    this.arpGateLeft = 0
    this.arpPhase = 0
    this.arpIdx = 0
    this.arpStepCount = 0
    this.arpRatchetLeft = 0
    this.arpRatchetPhase = 0
    this.arpRatchetNotes = []
    this.arpStepSec = 0
    this.arpPhraseOctIdx = 0
    this.arpPhraseFreshStart = false
    for (const v of this.voices) {
      v.active = false
      v.held = false
      v.sustained = false
      v.sostenuto = false
      v.smInit.fill(0)
      v.ctrlAmpGain = 0
      v.ampGainCur = 0
      v.ampGainStep = 0
      v.ampGainRem = 0
      for (const e of v.envs) { e.phase = 'idle'; e.level = 0; e.t = 0; e.loopCount = 0 }
      for (let li = 0; li < 5; li++) { v.lfoPhase[li] = 0; v.lfoElapsed[li] = 0; v.lfoVals[li] = 0; v.lfoStepIdx[li] = -1 }
      v.f1L.reset(); v.f1R.reset(); v.f2L.reset(); v.f2R.reset(); v.f2SerialR.reset(); v.f2ParR.reset()
    }
    for (let li = 0; li < 5; li++) {
      this.globLfoPhase[li] = 0; this.globLfoElapsed[li] = 0; this.globLfoVals[li] = 0
      this.globLfoSh[li] = 0; this.globLfoRunning[li] = false; this.globLfoStepIdx[li] = -1
    }
    this.vibPhase = 0
    // Clear FX & DC-blocker buffers so Panic guarantees instant silence on all patches.
    this.dlyL.fill(0); this.dlyR.fill(0); this.dlyW = 0
    this.dlyLpL = 0; this.dlyLpR = 0; this.dlyWetLpL = 0; this.dlyWetLpR = 0
    this.dlyFbZ1L = 0; this.dlyFbZ2L = 0; this.dlyFbZ1R = 0; this.dlyFbZ2R = 0
    this.dlyWtKey = -1; this.dlyWtMode = 0; this.dlyWtPrevMode = 0; this.dlyWtFadeLeft = 0
    this.dlyWtB0 = 1; this.dlyWtB1 = 0; this.dlyWtB2 = 0; this.dlyWtA1 = 0; this.dlyWtA2 = 0
    this.dlyWtZ1L = 0; this.dlyWtZ2L = 0; this.dlyWtZ1R = 0; this.dlyWtZ2R = 0
    this.dlyWtPrevB0 = 1; this.dlyWtPrevB1 = 0; this.dlyWtPrevB2 = 0; this.dlyWtPrevA1 = 0; this.dlyWtPrevA2 = 0
    this.dlyWtPrevZ1L = 0; this.dlyWtPrevZ2L = 0; this.dlyWtPrevZ1R = 0; this.dlyWtPrevZ2R = 0
    this.dlySmL = -1; this.dlySmR = -1
    this.dlyTypeLast = -1; this.dlyRevCntL = 0; this.dlyRevCntR = 0; this.dlyRevWinL = 0; this.dlyRevWinR = 0; this.dlyRevPosL = 0; this.dlyRevPosR = 0; this.dlyRevStepL = 0; this.dlyRevFadeL = 0; this.dlyRevFwd = -1
    this.preModL.fill(0); this.preModR.fill(0); this.preModW = 0
    this.postModL.fill(0); this.postModR.fill(0); this.postModW = 0
    this.fxState = { prefx: makeFxState(), postfx: makeFxState() }
    this.revPreDlyL.fill(0); this.revPreDlyR.fill(0); this.revPreW = 0
    for (const b of this.fdnBufs) b.fill(0)
    this.fdnW = 0
    this.fdnLp.fill(0); this.fdnHp.fill(0); this.fdnTmp.fill(0); this.fdnOut.fill(0)
    for (const a of this.revDiffL) { a.buf.fill(0); a.idx = 0 }
    for (const a of this.revDiffR) { a.buf.fill(0); a.idx = 0 }
    this.revModPhase = 0; this.revCloudBloom = 0; this.revCloudTrig = 0; this.revOutLpL = 0; this.revOutLpR = 0
    this.revCloudBufL.fill(0); this.revCloudBufR.fill(0); this.revCloudW = 0
    this.revToneLpL = 0; this.revToneLpR = 0; this.revToneHpL = 0; this.revToneHpR = 0
    this.revToneHpZL = 0; this.revToneHpZR = 0
    this.dcXL = 0; this.dcYL = 0; this.dcXR = 0; this.dcYR = 0
    this.warmZ1L = 0; this.warmZ2L = 0; this.warmZ1R = 0; this.warmZ2R = 0
    this.warmActive = false; this.warmMixCur = 0; this.warmFadeFrom = 0; this.warmFadeTo = 0; this.warmFadeLeft = 0
  }

  handleMidi(data) {
    if (!data || data.length < 2) return
    const status = data[0] & 0xf0
    const ch = data[0] & 0x0f
    const d1 = data[1] & 0x7f
    const d2 = data.length > 2 ? data[2] & 0x7f : 0
    if (status === 0x90 && d2 > 0) this.noteOn(d1, d2, ch)
    else if (status === 0x80 || (status === 0x90 && d2 === 0)) this.noteOff(d1, d2, ch)
    else if (status === 0xa0) {
      for (let vi = 0; vi < this.voiceLimit; vi++) {
        const v = this.voices[vi]
        if (v.active && v.note === d1) v.polyAt = d2 / 127
      }
    } else if (status === 0xb0) {
      this.cc[d1] = d2
      if (d1 === 64) {
        const down = d2 >= 64
        const susMode = Math.round(this.p('voicesustain', 0)) // 0=Sustain 1=Sostenuto 2=Mod Only
        if (down && !this.sustain) {
          for (let vi = 0; vi < this.voiceLimit; vi++) {
            const v = this.voices[vi]
            if (v.active) this.triggerEnvsBySource(v, 9, true)
          }
          if (susMode === 1) {
            // Sostenuto: latch notes held at pedal down; they sustain and are protected from stealing.
            this.sostNotes.clear()
            for (let vi = 0; vi < this.voiceLimit; vi++) {
              const v = this.voices[vi]
              if (v.active && v.held) {
                v.sostenuto = true
                this.sostNotes.add(`${v.channel}:${v.note}`)
              }
            }
          }
        }
        if (this.sustain && !down) {
          for (let vi = 0; vi < this.voiceLimit; vi++) {
            const v = this.voices[vi]
            if (susMode === 1) {
              if (v.sostenuto && !v.held) {
                v.sostenuto = false
                for (const e of v.envs) e.release()
              } else if (v.sostenuto) {
                v.sostenuto = false
              }
            } else if (susMode === 0 && v.sustained && !v.held) {
              v.sustained = false
              for (const e of v.envs) e.release()
            }
          }
          if (susMode === 1) this.sostNotes.clear()
        }
        this.sustain = down
      } else if (d1 === 74) {
        for (let vi = 0; vi < this.voiceLimit; vi++) {
          const v = this.voices[vi]
          if (v.active && v.channel === ch) v.mpeY = d2 / 127
        }
      } else if (d1 === 123 || d1 === 120) {
        this.panic()
      }
    } else if (status === 0xd0) {
      this.globalAT = d1 / 127
      for (let vi = 0; vi < this.voiceLimit; vi++) {
        const v = this.voices[vi]
        if (v.active && v.channel === ch) v.polyAt = d1 / 127
      }
    } else if (status === 0xe0) {
      const norm = ((d1 + (d2 << 7)) - 8192) / 8192
      this.globalPB = norm
      for (let vi = 0; vi < this.voiceLimit; vi++) {
        const v = this.voices[vi]
        if (v.active && v.channel === ch) v.mpeX = norm
      }
    }
  }

  noteOn(note, velByte, ch = 0) {
    const vel = clamp(velByte / 127, 0.01, 1)
    const firstTrigger = !this.voices.some((v) => v.active)
    // Determine key overlap from the current held-key set BEFORE inserting this note.
    const overlap = this.heldKeys.size > 0
    const arpOn = this.p('arpenable', 0) > 0
    const arpLatch = this.p('arplatch', 0) > 0
    // Arp Off + Latch: a new key after all physical keys were released starts a fresh
    // latched note set, releasing every previously latched voice first (never accumulative).
    // Release BEFORE inserting the new key so Mono fallback sees no phantom held key.
    if (!arpOn && arpLatch && !overlap) {
      if (this.noteLatched.size) {
        for (const ent of this.noteLatched.values()) this.releaseVoice(ent.note, 0, ent.ch, true)
        this.noteLatched.clear()
      }
    }
    this.heldKeys.set(`${ch}:${note}`, { note, ch, vel })
    if (!this.heldOrder.includes(note)) this.heldOrder.push(note)
    const wasEmpty = this.arpLatched.size === 0
    const freshLatch = arpOn && arpLatch && !overlap
    if (freshLatch) {
      // Latch: pressing a new key after all keys were released starts a brand-new pattern.
      this.arpLatched.clear()
      this.arpLatchedOrder = []
      this.arpIdx = 0
      this.arpStepCount = 0
      this.arpDir = 1
      // Also switches immediately when a previous latched step is still sounding.
      this.arpPendingStart = true
    }
    if (arpOn) {
      this.arpLatched.add(note)
      if (!this.arpLatchedOrder.includes(note)) this.arpLatchedOrder.push(note)
    }
    this.lastNote = note
    if (firstTrigger) this.vibPhase = 0
    // Manual p.56: TrigSync = Single (1) is one shared LFO that is retriggered by EVERY new note.
    for (let i = 0; i < 5; i++) {
      const lp = `lfo${i + 1}`
      if (Math.round(this.p(`${lp}trigsync`, 0)) !== 1) continue
      this.globLfoElapsed[i] = 0
      this.globLfoSh[i] = Math.random() * 2 - 1
      this.globLfoRunning[i] = true
      const wave = Math.round(this.p(`${lp}wave`, 0))
      const oneShotMode = Math.round(this.p(`${lp}oneshot`, 0))
      if (oneShotMode === 2 && wave === 10) {
        const steps = clamp(Math.round(this.p(`${lp}steps`, 8)), 2, 64)
        const prev = this.globLfoStepIdx[i]
        const idx = prev < 0 ? 0 : (prev + 1) % steps
        this.globLfoStepIdx[i] = idx
        this.globLfoPhase[i] = idx / steps
      } else {
        this.globLfoStepIdx[i] = -1
        this.globLfoPhase[i] = 0
      }
    }
    if (arpOn) {
      // Defer the first Arp step to the next control tick so simultaneous note-ons
      // (chords / Down / Chord modes) are all latched before the first step runs.
      if (!freshLatch && wasEmpty && this.arpActiveNotes.length === 0) this.arpPendingStart = true
      return
    }
    this.triggerVoice(note, vel, ch, overlap)
    if (arpLatch) this.noteLatched.set(`${ch}:${note}`, { note, ch, vel })
  }

  noteOff(note, velByte, ch = 0) {
    this.heldKeys.delete(`${ch}:${note}`)
    this.heldOrder = this.heldOrder.filter((n) => n !== note)
    if (this.p('arpenable', 0) > 0) {
      if (this.p('arplatch', 0) <= 0) {
        let stillHeld = false
        for (const k of this.heldKeys.values()) {
          if (k.note === note) { stillHeld = true; break }
        }
        if (!stillHeld) {
          this.arpLatched.delete(note)
          this.arpLatchedOrder = this.arpLatchedOrder.filter((n) => n !== note)
        }
        if (this.heldKeys.size === 0) {
          this.arpLatched.clear()
          this.arpLatchedOrder = []
        }
      }
      return
    }
    this.arpLatched.delete(note)
    this.arpLatchedOrder = this.arpLatchedOrder.filter((n) => n !== note)
    // Arp Off + Latch: keep latched voices held after the physical key is released.
    if (this.p('arplatch', 0) > 0) return
    this.releaseVoice(note, velByte / 127, ch, true)
  }

  initVoiceState(v, note, vel, ch, unisonOff, unisonPan, unisonGain, monoLegato, overlap = false, isMono = false) {
    const sr = this.sr
    const wasSounding = v.active && v.ctrlReady && (v.envs[1].phase !== 'idle' || v.ampGainCur > 1e-4)
    const mode = clamp(Math.round(this.p('voiceglide', 0)), 0, 2)
    const from = isMono ? this.lastMono : v.lastPitch
    v.note = note
    let sliding = false
    if (mode !== 0 && Number.isFinite(from) && from !== note) {
      const legatoOnly = this.p('voiceglidelegato', 0) > 0
      if (!legatoOnly || overlap) sliding = true
    }
    if (sliding) {
      const tRaw = clamp(this.p('voiceglidetime', 0), 0, 127)
      const curve = clamp((this.p('voiceglidecurve', 64) - 64) / 64, -1, 1)
      const N = Math.max(1, Math.round(sr * glideTimePerOctave(tRaw) * Math.abs(note - from) / 12))
      v.currentNote = from
      v.glideActive = true
      v.glideFrom = from
      v.glideTo = note
      v.glideN = N
      v.glideC = curve
      v.glideMode = mode
      v.glideIdx = 0
      v.lastPitch = from
    } else {
      v.currentNote = note
      v.glideActive = false
      v.glideFrom = note
      v.glideTo = note
      v.glideN = 0
      v.glideC = 0
      v.glideMode = mode
      v.glideIdx = 0
      v.lastPitch = note
    }
    if (isMono) this.lastMono = v.currentNote
    v.channel = ch
    v.vel = vel
    v.offVel = 0
    v.polyAt = 0
    v.mpeX = 0
    v.mpeY = this.cc[74] / 127
    v.unisonOffset = unisonOff
    v.unisonPan = unisonPan
    v.unisonGain = unisonGain
    v.panPos = voicePanPos(v.idx, this.p('voicestereomode', 1))
    v.held = true
    v.sustained = false
    v.sostenuto = this.sustain && Math.round(this.p('voicesustain', 0)) === 1 &&
      (this.sostNotes.has(`${ch}:${note}`) || this.sostNotes.has(`0:${note}`))
    v.active = true
    if (!monoLegato && !wasSounding) {
      // Fresh trigger starts the per-sample amp ramp from zero (no envelope step click)
      // and clears smoothing init flags so stale values from a retired voice cannot sweep.
      // Legato re-triggers and stolen sounding voices keep their current ramp & smoothing state.
      v.ampGainCur = 0
      v.ampGainStep = 0
      v.ampGainRem = 0
      v.smInit.fill(0)
    }
    v.age = ++this.globalAge
    if (!monoLegato) {
      v.mutFmPhase.fill(0)
      v.mutHarmSt.fill(0)
      v.mutPwoLp.fill(0)
      if (this.p('voicerandomphase', 1) > 0) {
        v.oscPhase[0] = Math.random()
        v.oscPhase[1] = Math.random()
        v.oscPhase[2] = Math.random()
      } else {
        // Manual p.68: Random Phase Off resets oscillators to 0 deg on every trigger
        // (HW Batch M m_v_randph_off repeats the same phase; On is random).
        v.oscPhase[0] = 0
        v.oscPhase[1] = 0
        v.oscPhase[2] = 0
      }
    }
    const polyNow = Math.round(this.p('voicepolyphony', 0)) === 0
    for (let i = 0; i < 5; i++) {
      const ep = `env${i + 1}`
      // Manual p.52: Legato is hidden when Voice mode = Poly (must not suppress retrigger on steal).
      const envLegato = !polyNow && this.p(`${ep}legato`, 0) > 0
      if (monoLegato && envLegato) continue
      if (this.envTriggersOn(i, 1)) this.triggerVoiceEnv(v, i, { legato: envLegato })
    }
    for (let i = 0; i < 5; i++) {
      const lp = `lfo${i + 1}`
      if (Math.round(this.p(`${lp}trigsync`, 0)) !== 0) continue
      v.lfoElapsed[i] = 0
      v.lfoSh[i] = Math.random() * 2 - 1
      const wave = Math.round(this.p(`${lp}wave`, 0))
      const oneShotMode = Math.round(this.p(`${lp}oneshot`, 0))
      if (oneShotMode === 2 && wave === 10) {
        const steps = clamp(Math.round(this.p(`${lp}steps`, 8)), 2, 64)
        const prev = v.lfoStepIdx[i]
        const idx = prev < 0 ? 0 : (prev + 1) % steps
        v.lfoStepIdx[i] = idx
        v.lfoPhase[i] = idx / steps
      } else {
        v.lfoStepIdx[i] = -1
        v.lfoPhase[i] = 0
      }
    }
  }

  triggerUnison(note, vel, ch, overlap, forceLegato = null) {
    // Unison stays capped at the hardware 8 voices regardless of the 16V polyphony setting.
    const count = clamp(Math.round(this.p('voicedensity', 4)), 1, HW_VOICES)
    const gain = Math.min(1, 0.80 / Math.pow(count, 0.22))
    const ref = this.voices[0]
    const legato = forceLegato !== null ? forceLegato
      : (ref.active && ref.envs[1].phase !== 'idle' && ref.envs[1].phase !== 'release')
    for (let i = 0; i < this.voiceLimit; i++) {
      if (i < count) {
        const norm = count === 1 ? 0 : (i / (count - 1)) * 2 - 1 // -1..+1
        this.initVoiceState(this.voices[i], note, vel, ch, norm, norm, gain, legato, overlap, true)
      } else {
        this.voices[i].active = false
        this.voices[i].held = false
        this.voices[i].sostenuto = false
      }
    }
  }

  triggerVoice(note, vel, ch, overlap = false, reuseSameNote = false) {
    const polyMode = Math.round(this.p('voicepolyphony', 0)) // 0=Poly, 1..3=Mono, 4..6=Unison
    const prio = (polyMode === 2 || polyMode === 5) ? -1 : ((polyMode === 3 || polyMode === 6) ? 1 : 0)
    if (polyMode >= 4) {
      // TRUE multi-voice Unison (density 1..8, detuned & stereo spread; HW RMS grows with voice count)
      const ref = this.voices[0]
      if (ref.active && ref.held && ref.note !== note) {
        if ((prio < 0 && note > ref.note) || (prio > 0 && note < ref.note)) return
      }
      this.triggerUnison(note, vel, ch, overlap)
      return
    }
    if (polyMode >= 1) {
      // Mono / Mono Lo / Mono Hi
      const v = this.voices[0]
      for (let i = 1; i < this.voiceLimit; i++) {
        this.voices[i].active = false
        this.voices[i].held = false
        this.voices[i].sostenuto = false
      }
      if (v.active && v.held && v.note !== note) {
        if ((prio < 0 && note > v.note) || (prio > 0 && note < v.note)) return
      }
      const legato = v.active && v.envs[1].phase !== 'idle' && v.envs[1].phase !== 'release'
      this.initVoiceState(v, note, vel, ch, 0, 0, 1, legato, overlap, true)
      return
    }
    // Polyphonic: Stereo Mode allocation (only Poly; Manual p.76)
    const stereoMode = Math.round(this.p('voicestereomode', 1))
    const limit = this.voiceLimit
    let v = null
    // DSP 8J: Arp ratchet retriggers reuse an existing active/releasing voice on the exact
    // same note (when not sostenuto-locked) instead of stacking 4-8 duplicate voices in
    // Rotate/Random mode (keeps A086 CPU near b8h without changing onset rhythm).
    if (reuseSameNote) {
      for (let i = 0; i < limit; i++) {
        const cand = this.voices[i]
        if (cand.active && !cand.sostenuto && cand.note === note) { v = cand; break }
      }
    }
    if (v) {
      // reuse matching voice
    } else if (stereoMode === 0) {
      // Rotate: round-robin across left->right voice order, even repeated notes.
      for (let k = 0; k < limit; k++) {
        const idx = (this.rotateVoiceIdx + k) % limit
        const cand = this.voices[idx]
        if (cand.sostenuto) continue
        v = cand
        this.rotateVoiceIdx = (idx + 1) % limit
        break
      }
    } else if (stereoMode === 2) {
      // Random: choose a random free voice; fall back to random unprotected active voice.
      const free = []
      for (let i = 0; i < limit; i++) if (!this.voices[i].active && !this.voices[i].sostenuto) free.push(this.voices[i])
      if (free.length) v = free[Math.floor(Math.random() * free.length)]
      else {
        const avail = []
        for (let i = 0; i < limit; i++) if (!this.voices[i].sostenuto) avail.push(this.voices[i])
        if (avail.length) v = avail[Math.floor(Math.random() * avail.length)]
      }
    } else {
      // Alter: lowest free voice; all released resets order naturally to V1.
      for (let i = 0; i < limit; i++) {
        const x = this.voices[i]
        if (!x.active && !x.sostenuto) { v = x; break }
      }
      if (!v) {
        const cands = []
        for (let i = 0; i < limit; i++) if (!this.voices[i].sostenuto) cands.push(this.voices[i])
        if (cands.length) {
          v = cands.reduce((best, x) => {
            const bRel = best.envs[1].phase === 'release' ? 1 : 0
            const xRel = x.envs[1].phase === 'release' ? 1 : 0
            if (xRel !== bRel) return xRel > bRel ? x : best
            return x.age < best.age ? x : best
          }, cands[0])
        }
      }
    }
    if (!v) return
    this.initVoiceState(v, note, vel, ch, 0, 0, 1, false, overlap, false)
  }

  pickMonoFallback(polyMode) {
    const prio = (polyMode === 2 || polyMode === 5) ? -1 : ((polyMode === 3 || polyMode === 6) ? 1 : 0)
    let best = null
    if (prio === 0) {
      for (let i = this.heldOrder.length - 1; i >= 0 && !best; i--) {
        const n = this.heldOrder[i]
        for (const k of this.heldKeys.values()) if (k.note === n) { best = k; break }
      }
      return best
    }
    for (const k of this.heldKeys.values()) {
      if (!best) best = k
      else if (prio < 0 ? k.note < best.note : k.note > best.note) best = k
    }
    return best
  }

  applyReleaseOrSustain(v) {
    const susMode = Math.round(this.p('voicesustain', 0))
    if (v.sostenuto) return
    if (susMode === 0 && this.sustain) { v.sustained = true; return }
    for (const e of v.envs) e.release()
  }

  releaseVoice(note, offVel, ch, allowMonoFallback = false) {
    const polyMode = Math.round(this.p('voicepolyphony', 0))
    if (polyMode >= 1) {
      const v0 = this.voices[0]
      const matches = v0.active && v0.note === note && (v0.channel === ch || ch === 0)
      if (matches) {
        const latchedSost = v0.sostenuto && Math.round(this.p('voicesustain', 0)) === 1
        for (let i = 0; i < this.voiceLimit; i++) {
          const v = this.voices[i]
          if (v.active && v.note === note && (v.channel === ch || ch === 0)) {
            v.held = false
            v.offVel = offVel
          }
        }
        if (latchedSost) return
        if (allowMonoFallback) {
          const fb = this.pickMonoFallback(polyMode)
          if (fb) {
            if (polyMode >= 4) {
              const legato = v0.active && v0.envs[1].phase !== 'idle' && v0.envs[1].phase !== 'release'
              this.triggerUnison(fb.note, fb.vel, fb.ch, true, legato)
            } else {
              const v = this.voices[0]
              for (let i = 1; i < this.voiceLimit; i++) {
                this.voices[i].active = false
                this.voices[i].held = false
                this.voices[i].sostenuto = false
              }
              const legato = v.active && v.envs[1].phase !== 'idle' && v.envs[1].phase !== 'release'
              this.initVoiceState(v, fb.note, fb.vel, fb.ch, 0, 0, 1, legato, true, true)
            }
            return
          }
        }
      } else {
        return
      }
    }
    for (let i = 0; i < this.voiceLimit; i++) {
      const v = this.voices[i]
      if (!v.active || v.note !== note) continue
      if (polyMode < 4 && v.channel !== ch && ch !== 0) continue
      v.held = false
      v.offVel = offVel
      this.applyReleaseOrSustain(v)
    }
  }

  lfoSpec(lp) {
    const hz = Math.max(0.01, this.lfoRateHz(lp))
    const period = 1 / hz
    const delay = Math.max(0, this.lfoTimingSec(lp, 'delay'))
    const fadeIn = Math.max(0, this.lfoTimingSec(lp, 'fadein'))
    const oneShotMode = Math.round(this.p(`${lp}oneshot`, 0))
    const wave = Math.round(this.p(`${lp}wave`, 0))
    return {
      hz,
      period,
      delay,
      fadeIn,
      oneShotMode,
      oneShot: oneShotMode !== 0,
      wave,
      level: clamp(this.p(`${lp}level`, 1024) / 1024, 0, 1),
      phaseOff: clamp(this.p(`${lp}phase`, 0) / 360, 0, 1),
      steps: clamp(Math.round(this.p(`${lp}steps`, 8)), 2, 64),
      smooth: clamp(this.p(`${lp}smooth`, 0) / 127, 0, 1),
      quantize: Math.round(this.p(`${lp}quantize`, 0)),
    }
  }

  evalLfoWaveSpec(lp, spec, phaseCyc, shVal, levelOverride = spec.level) {
    const ph = (((phaseCyc + spec.phaseOff) % 1) + 1) % 1
    const wave = spec.wave
    let v = 0
    if (wave === 0) v = Math.sin(TWO_PI * ph)
    else if (wave === 1) v = ph < 0.25 ? 4 * ph : ph < 0.75 ? 2 - 4 * ph : 4 * ph - 4
    else if (wave === 2) v = 2 * ph - 1
    else if (wave === 3) v = 1 - 2 * ph
    else if (wave === 4) v = ph < 0.5 ? 1 : -1
    // HW Batch K k_lfo_w5_p27 measured exact 60.00% high / 40.00% low (starts High)
    else if (wave === 5) v = ph < 0.60 ? 1 : -1
    else if (wave === 6) v = ph < 0.13 ? 1 : -1
    else if (wave === 7) v = shVal
    else if (wave === 8) v = shVal
    else if (wave === 9) v = hashRandom(Math.floor(phaseCyc) + 29) * 0.65 + hashRandom(Math.floor(phaseCyc * 4) + 31) * 0.35
    else if (wave === 10) {
      const steps = spec.steps
      const lk = LFO_KEYS[(lp.charCodeAt(3) - 49) | 0]
      const stepKeys = lk ? lk.stepKeys : null
      const pos = ph * steps
      const idx = Math.floor(pos)
      const f = pos - idx
      const k0 = ((idx % steps) + steps) % steps
      const v0 = clamp((this.p(stepKeys ? stepKeys[k0] : `${lp}step${k0 + 1}`, 512) - 512) / 512, -1, 1)
      if (spec.smooth <= 0 || f < 1 - spec.smooth) v = v0
      else {
        const k1 = (k0 + 1) % steps
        const v1 = clamp((this.p(stepKeys ? stepKeys[k1] : `${lp}step${k1 + 1}`, 512) - 512) / 512, -1, 1)
        const g = (f - (1 - spec.smooth)) / spec.smooth
        v = v0 + (v1 - v0) * g
      }
    } else v = Math.sin(TWO_PI * ph)
    return quantizeLfoValue(v, spec.quantize) * levelOverride
  }

  evalLfoStepValue(lp, spec, idx, levelOverride = spec.level) {
    const steps = spec.steps
    const k = ((Math.round(idx) % steps) + steps) % steps
    const raw = clamp((this.p(`${lp}step${k + 1}`, 512) - 512) / 512, -1, 1)
    return quantizeLfoValue(raw, spec.quantize) * levelOverride
  }

  sourceValue(srcId, v, modsNow) {
    const label = this.sourceLabels[srcId] || ''
    if (!label || label === 'Off') return 0
    if (srcId >= 1 && srcId <= 5) return v.envs[srcId - 1].level
    if (srcId >= 6 && srcId <= 10) return v.lfoVals[srcId - 6]
    if (srcId >= 11 && srcId <= 15) return (v.lfoVals[srcId - 11] + 1) * 0.5
    if (srcId === 16) return this.globalAT
    if (srcId === 17) return v.polyAt
    if (srcId === 18) return clamp((v.note - 60) / 60, -1, 1)
    if (srcId === 19) return v.vel
    if (srcId === 20) return v.offVel
    if (srcId === 21) return this.globalPB
    if (srcId === 22) return this.cc[1] / 127
    if (srcId === 26) return this.cc[11] / 127
    if (srcId === 27) return this.sustain ? 1 : 0
    if (srcId === 30) return v.mpeX
    if (srcId === 31) return v.mpeY
    if (srcId === 32) return clamp((v.mpeY - 0.5) * 2, -1, 1)
    if (srcId >= 35 && srcId <= 162) return this.cc[srcId - 35] / 127
    // Ribbon (23-25), Mod In (28-29), Voice Mod (33-34): no hardware/external input in standalone web engine.
    if (srcId === 23 || srcId === 24 || srcId === 25 || srcId === 28 || srcId === 29 || srcId === 33 || srcId === 34) {
      return 0
    }
    if (/Env\s*(\d)/i.test(label)) return v.envs[Number(RegExp.$1) - 1]?.level ?? 0
    if (/LFO\s*(\d)/i.test(label)) {
      const lv = v.lfoVals[Number(RegExp.$1) - 1] ?? 0
      return /Unipolar/i.test(label) ? (lv + 1) * 0.5 : lv
    }
    return 0
  }

  buildArpOctaves(octaves, octMode) {
    const octs = []
    if (octMode === 1) {
      // Manual p.77: Down plays original octave then repeats lower (0, -1, -2, ...)
      for (let o = 0; o < octaves; o++) octs.push(-o)
    } else if (octMode === 2 && octaves > 1) {
      // Manual p.77: Up/Down plays 0..oct-1 then oct-2..1
      for (let o = 0; o < octaves; o++) octs.push(o)
      for (let o = octaves - 2; o > 0; o--) octs.push(o)
    } else {
      // Up (0), Alt (3), Alt 2 (4) start ascending 0..oct-1
      for (let o = 0; o < octaves; o++) octs.push(o)
    }
    return octs
  }

  rebuildArpLatchedOrder() {
    const next = []
    const add = (n) => {
      if (this.arpLatched.has(n) && !next.includes(n)) next.push(n)
    }
    for (const n of this.heldOrder) add(n)
    for (const n of this.arpLatchedOrder) add(n)
    for (const n of this.arpLatched) add(n)
    this.arpLatchedOrder = next
  }

  buildArpPool() {
    const mode = Math.round(this.p('arpmode', 0))
    let base
    if (mode === 4) {
      const ordered = this.arpLatchedOrder.filter((n) => this.arpLatched.has(n))
      base = ordered.length > 0 ? ordered : [...this.arpLatched].sort((a, b) => a - b)
    } else {
      base = [...this.arpLatched].sort((a, b) => a - b)
    }
    if (base.length === 0) return []
    const octaves = clamp(Math.round(this.p('arpoctave', 1)), 1, 6)
    const octMode = Math.round(this.p('arpoctmode', 0)) // 0=Up, 1=Down, 2=Up/Down, 3=Alt, 4=Alt 2
    const octs = this.buildArpOctaves(octaves, octMode)
    // Manual p.78: Down/UpDn/Up&Dn shape each octave pattern individually
    let perOct
    if (mode === 1) {
      perOct = [...base].reverse()
    } else if (mode === 2) {
      // Up/Down: top and bottom notes repeated at turnarounds (HW m_arp_updown)
      perOct = [...base, ...[...base].reverse()]
    } else if (mode === 3) {
      // Up & Down: top and bottom notes not repeated (HW m_arp_upanddown)
      perOct = base.length <= 1 ? [...base] : [...base, ...base.slice(1, -1).reverse()]
    } else {
      perOct = base
    }
    const fwd = []
    for (const o of octs) {
      for (const n of perOct) fwd.push(clamp(n + o * 12, 12, 120))
    }
    if (octaves > 1 && fwd.length > 1 && mode !== 5) {
      if (octMode === 3) {
        // Manual p.77: Alt reverses entire pattern, repeating top and bottom notes
        return [...fwd, ...[...fwd].reverse()]
      }
      if (octMode === 4) {
        // Manual p.77-78: Alt 2 reverses entire pattern without repeating endpoints
        return [...fwd, ...fwd.slice(1, -1).reverse()]
      }
    }
    return fwd
  }

  arpNextRand() {
    return typeof this.arpRandFn === 'function' ? this.arpRandFn() : Math.random()
  }

  fireArpStep() {
    const bpm = this.bpm()
    const divIdx = Math.round(this.p('arpdivision', 4))
    const divBeats = ARP_DIV_BEATS[divIdx] ?? 0.25
    const baseStep = (60 / bpm) * divBeats
    const swing = clamp(this.p('arpswing', 50), 50, 75) / 50
    const stepSec = this.arpStepCount % 2 === 0 ? baseStep * swing : baseStep * (2 - swing)
    this.arpStepSec = stepSec
    this.arpStepCount++
    const mode = Math.round(this.p('arpmode', 0))
    const arpLen = clamp(Math.round(this.p('arplength', 0)), 0, 32)
    // Mode 7 (Phrase): Manual p.78-79 + hardware-captured ARP_PHRASES (64 phrases).
    // Multi-key root uses the most recently pressed held/latched note (fallback lowest held note),
    // repeating across arpoctave / arpoctmode. Gate scales each event's baked-in duration linearly
    // (including 100% = 1.0 and 0.5-step values in Phrase 01/24); ties keep sounding without retrigger,
    // rests stay silent, and consecutive same-pitch events release & retrigger cleanly.
    if (mode === 7) {
      const baseOrdered = this.arpLatchedOrder.filter((n) => this.arpLatched.has(n))
      const rootNote = baseOrdered.length > 0
        ? baseOrdered[baseOrdered.length - 1]
        : (this.arpLatched.size > 0 ? [...this.arpLatched].sort((a, b) => a - b)[0] : -1)
      if (rootNote < 0) {
        for (const n of this.arpActiveNotes) this.releaseVoice(n, 0, 0)
        this.arpActiveNotes = []
        this.arpGateLeft = 0
        this.arpRatchetLeft = 0
        this.arpRatchetPhase = 0
        this.arpRatchetNotes = []
        this.arpIdx = 0
        this.arpPhraseOctIdx = 0
        return stepSec
      }
      const phraseIdx = clamp(Math.round(this.p('arpphrase', 1)), 1, ARP_PHRASES.length) - 1
      const [phraseSteps, events] = ARP_PHRASES[phraseIdx]
      const patLen = arpLen > 0 ? arpLen : phraseSteps
      if (this.arpPhraseFreshStart) {
        this.arpPhraseFreshStart = false
        // Manual p.79: raw 0..64 centered at 32 -> -32..+32; start at stepOff mod patLen, then loop 0..patLen-1.
        const stepOff = clamp(Math.round(this.p('arpstepoffset', 32)) - 32, -32, 32)
        this.arpIdx = ((stepOff % patLen) + patLen) % patLen
        this.arpPhraseOctIdx = 0
      }
      const octaves = clamp(Math.round(this.p('arpoctave', 1)), 1, 6)
      const octMode = Math.round(this.p('arpoctmode', 0))
      const baseOcts = this.buildArpOctaves(octaves, octMode)
      let phraseOcts = baseOcts
      if (octMode === 3 && octaves > 1) phraseOcts = [...baseOcts, ...[...baseOcts].reverse()]
      else if (octMode === 4 && octaves > 1) phraseOcts = [...baseOcts, ...baseOcts.slice(1, -1).reverse()]
      const curIdx = ((this.arpIdx % patLen) + patLen) % patLen
      const stepInPhrase = curIdx % phraseSteps
      const octOff = phraseOcts[this.arpPhraseOctIdx % phraseOcts.length] ?? 0
      const nextIdx = (curIdx + 1) % patLen
      this.arpIdx = nextIdx
      if (nextIdx === 0 && phraseOcts.length > 1) {
        this.arpPhraseOctIdx = (this.arpPhraseOctIdx + 1) % phraseOcts.length
      }
      let ev = null
      for (let i = 0; i < events.length; i++) {
        if (events[i][0] === stepInPhrase) { ev = events[i]; break }
      }
      if (!ev) {
        this.arpRatchetLeft = 0
        this.arpRatchetPhase = 0
        this.arpRatchetNotes = []
        return stepSec
      }
      const evLen = Math.min(ev[1], patLen - curIdx)
      const note = clamp(rootNote + octOff * 12 + ev[2], 12, 120)
      for (const n of this.arpActiveNotes) this.releaseVoice(n, 0, 0)
      this.arpActiveNotes = []
      this.arpRatchetLeft = 0
      this.arpRatchetPhase = 0
      this.arpRatchetNotes = []
      // Pass reuseSameNote=true so back-to-back same-pitch notes (even when gate=100% releases
      // on the same control block) reuse the voice cleanly with a fresh envelope instead of stacking.
      this.triggerVoice(note, 0.85, 0, false, true)
      this.arpActiveNotes.push(note)
      // Allow exact 100% gate (1.0) in Phrase mode so baked-in durations (incl. 5.5 and 0.5) match HW.
      const phraseGateFrac = clamp(this.p('arpgate', 50) / 100, 0.05, 1)
      const refStep = evLen <= 1 ? stepSec : baseStep
      const ratchetRaw = clamp(Math.round(this.p('arpratchet', 0)), 0, 127)
      const chance = clamp(this.p('arpchance', 0), 0, 100) / 100
      let subdivs = 1
      if (ratchetRaw >= 32 && chance > 0 && this.arpNextRand() < chance) {
        if (ratchetRaw >= 96) {
          const r = this.arpNextRand()
          subdivs = r < 0.34 ? 2 : r < 0.67 ? 4 : 8
        } else if (ratchetRaw >= 64) {
          subdivs = this.arpNextRand() < 0.5 ? 2 : 4
        } else {
          subdivs = 2
        }
      }
      if (subdivs > 1) {
        const subSec = stepSec / subdivs
        this.arpRatchetSubSec = subSec
        this.arpRatchetGateSec = subSec * phraseGateFrac
        this.arpRatchetPhase = 0
        this.arpRatchetLeft = subdivs - 1
        this.arpRatchetNotes = [note]
        this.arpGateLeft = this.arpRatchetGateSec
      } else {
        this.arpGateLeft = refStep * evLen * phraseGateFrac
      }
      return stepSec
    }
    const gateFrac = clamp(this.p('arpgate', 50) / 100, 0.05, 0.98)
    for (const n of this.arpActiveNotes) this.releaseVoice(n, 0, 0)
    this.arpActiveNotes = []
    this.arpRatchetLeft = 0
    this.arpRatchetPhase = 0
    this.arpRatchetNotes = []

    const stepNotes = []
    if (mode === 6) {
      const baseNotes = [...this.arpLatched].sort((a, b) => a - b).slice(0, this.voiceLimit)
      if (baseNotes.length === 0) return stepSec
      const octaves = clamp(Math.round(this.p('arpoctave', 1)), 1, 6)
      const octMode = Math.round(this.p('arpoctmode', 0))
      const baseOcts = this.buildArpOctaves(octaves, octMode)
      let chordOcts = baseOcts
      if (octMode === 3 && octaves > 1) chordOcts = [...baseOcts, ...[...baseOcts].reverse()]
      else if (octMode === 4 && octaves > 1) chordOcts = [...baseOcts, ...baseOcts.slice(1, -1).reverse()]
      const patLen = arpLen > 0 ? arpLen : chordOcts.length
      const o = chordOcts[(this.arpIdx % patLen) % chordOcts.length]
      this.arpIdx = (this.arpIdx + 1) % patLen
      for (const n of baseNotes) {
        const note = clamp(n + o * 12, 12, 120)
        this.triggerVoice(note, 0.85, 0)
        this.arpActiveNotes.push(note)
        stepNotes.push(note)
      }
    } else {
      const pool = this.buildArpPool()
      if (pool.length === 0) return stepSec
      let pick = pool[0]
      if (mode === 5) {
        pick = pool[Math.floor(this.arpNextRand() * pool.length)]
      } else {
        // Manual p.78: arplength (1..32) caps pattern steps before repeating; 0 = full pool length
        const patLen = arpLen > 0 ? arpLen : pool.length
        pick = pool[(this.arpIdx % patLen) % pool.length]
        this.arpIdx = (this.arpIdx + 1) % patLen
      }
      this.triggerVoice(pick, 0.85, 0)
      this.arpActiveNotes.push(pick)
      stepNotes.push(pick)
    }

    // Manual p.78 + Batch 8I HW (i_arp_ratchet_81: ratchet=81, chance=100 -> 2x & 4x subdivisions):
    // Chance (0..100%) determines likelihood of a ratchet event on this step.
    // Ratchet (raw 0..127) caps subdivisions (1 / 2 / 4 / 8).
    const ratchetRaw = clamp(Math.round(this.p('arpratchet', 0)), 0, 127)
    const chance = clamp(this.p('arpchance', 0), 0, 100) / 100
    let subdivs = 1
    if (ratchetRaw >= 32 && chance > 0 && stepNotes.length > 0 && this.arpNextRand() < chance) {
      if (ratchetRaw >= 96) {
        const r = this.arpNextRand()
        subdivs = r < 0.34 ? 2 : r < 0.67 ? 4 : 8
      } else if (ratchetRaw >= 64) {
        subdivs = this.arpNextRand() < 0.5 ? 2 : 4
      } else {
        subdivs = 2
      }
    }
    if (subdivs > 1) {
      const subSec = stepSec / subdivs
      this.arpRatchetSubSec = subSec
      this.arpRatchetGateSec = subSec * gateFrac
      this.arpRatchetPhase = 0
      this.arpRatchetLeft = subdivs - 1
      this.arpRatchetNotes = stepNotes
      this.arpGateLeft = this.arpRatchetGateSec
    } else {
      this.arpGateLeft = stepSec * gateFrac
    }
    return stepSec
  }

  updateControlRate(dt) {
    if (this.paramDirty) this.rebuildParamCache()
    const snap = this.snap
    const sr = this.sr
    const bpm = snap.bpm

    // Arpeggiator clock with Swing, Chord, Order, Oct Mode
    if (snap.arpEnable) {
      const divBeats = ARP_DIV_BEATS[snap.arpDivIdx] ?? 0.25
      const baseStep = (60 / bpm) * divBeats

      if (this.arpPendingStart) {
        this.arpPendingStart = false
        this.arpPhase = 0
        this.arpStepCount = 0
        this.arpIdx = 0
        this.arpDir = 1
        this.arpStepSec = 0
        this.arpPhraseOctIdx = 0
        this.arpPhraseFreshStart = true
        this.fireArpStep()
      }
      // Duration of the step that is currently sounding (keeps Swing long/short phase
      // attached to the step that was actually fired).
      const stepSec = this.arpStepSec > 0 ? this.arpStepSec : baseStep
      this.arpPhase += dt
      if (this.arpGateLeft > 0) {
        this.arpGateLeft -= dt
        if (this.arpGateLeft <= 0 && this.arpActiveNotes.length > 0) {
          for (const n of this.arpActiveNotes) this.releaseVoice(n, 0, 0)
          this.arpActiveNotes = []
        }
      }
      if (this.arpRatchetLeft > 0 && this.arpRatchetSubSec > 0) {
        this.arpRatchetPhase += dt
        if (this.arpRatchetPhase >= this.arpRatchetSubSec && this.arpPhase < stepSec - this.arpRatchetSubSec * 0.25) {
          this.arpRatchetPhase -= this.arpRatchetSubSec
          this.arpRatchetLeft--
          for (const n of this.arpActiveNotes) this.releaseVoice(n, 0, 0)
          this.arpActiveNotes = []
          for (const note of this.arpRatchetNotes) {
            this.triggerVoice(note, 0.85, 0, false, true)
            this.arpActiveNotes.push(note)
          }
          this.arpGateLeft = this.arpRatchetGateSec
        }
      }
      if (this.arpPhase >= stepSec) {
        this.arpPhase = 0
        this.fireArpStep()
      }
    }

    if (this.hasGlobalModMatrix) this.evalGlobalMods()
    const gm = this.globalMods

    // Global LFOs (Single / Off: shared across voices) with One-Shot, Step, smooth, quantize
    for (let i = 0; i < 5; i++) {
      const lc = snap.lfo[i]
      const trigSync = lc.trigSync
      if (trigSync === 0) continue
      const lk = LFO_KEYS[i]
      const lp = lk.lp
      const spec = lc.spec
      const hz = this.lfoModHz(lc, lk, bpm, gm)
      const effLvl = clamp(spec.level + (gm[lk.level] || 0), 0, 1)
      const stepMode = spec.oneShotMode === 2 && spec.wave === 10
      if (stepMode) {
        if (trigSync === 2) {
          this.globLfoElapsed[i] += dt
          const steps = spec.steps
          const idx = ((Math.floor(this.globLfoElapsed[i] * hz) % steps) + steps) % steps
          this.globLfoStepIdx[i] = idx
          this.globLfoPhase[i] = idx / steps
          this.globLfoVals[i] = this.evalLfoStepValue(lp, spec, idx, effLvl)
        } else if (trigSync === 1) {
          const steps = spec.steps
          const idx = ((Math.round(this.globLfoStepIdx[i]) % steps) + steps) % steps
          this.globLfoPhase[i] = idx / steps
          this.globLfoVals[i] = this.globLfoRunning[i] ? this.evalLfoStepValue(lp, spec, idx, effLvl) : 0
        }
      } else {
        // Step LFO (wave=10): Rate is the per-step rate (Manual p.58 & HW k_lfo_w10_step),
        // so one full sequence of `steps` steps has frequency hz / spec.steps.
        const effHz = spec.wave === 10 ? hz / spec.steps : hz
        const effPeriod = 1 / effHz
        const prevFloor = Math.floor(this.globLfoPhase[i])
        const shouldRun = trigSync === 2 || this.globLfoRunning[i]
        if (shouldRun) {
          this.globLfoElapsed[i] += dt
          if (spec.oneShot) {
            const cap = spec.delay + spec.fadeIn + 2 * effPeriod
            if (this.globLfoElapsed[i] > cap) this.globLfoElapsed[i] = cap
          }
          const inDelay = (trigSync !== 2 || spec.oneShot) && spec.delay > 0 && this.globLfoElapsed[i] < spec.delay
          if (!inDelay) {
            if (spec.oneShot) {
              const rawCycle = (this.globLfoElapsed[i] - spec.delay) * effHz
              this.globLfoPhase[i] = rawCycle >= 1 ? 0 : Math.max(0, rawCycle)
            } else if (trigSync !== 2) {
              this.globLfoPhase[i] = Math.max(0, this.globLfoElapsed[i] - spec.delay) * effHz
            } else {
              this.globLfoPhase[i] += dt * effHz
            }
          }
          if (!spec.oneShot && Math.floor(this.globLfoPhase[i]) > prevFloor) {
            this.globLfoSh[i] = Math.random() * 2 - 1
            for (let vi = 0; vi < this.voiceLimit; vi++) {
              const v = this.voices[vi]
              if (v.active && this.lfoEnvRetriggerAllowed(v)) this.triggerEnvsBySource(v, 2 + i, true)
            }
          }
          if (inDelay) {
            this.globLfoVals[i] = 0
          } else {
            const fade = (trigSync !== 2 || spec.oneShot) && spec.fadeIn > 0.005
              ? clamp((this.globLfoElapsed[i] - spec.delay) / spec.fadeIn, 0, 1)
              : 1
            const cyc = spec.oneShot ? Math.min(1 - 1e-6, this.globLfoPhase[i]) : this.globLfoPhase[i]
            this.globLfoVals[i] = this.evalLfoWaveSpec(lp, spec, cyc, this.globLfoSh[i], effLvl) * fade
          }
        } else {
          this.globLfoVals[i] = 0
        }
      }
    }

    const polyMode = snap.polyMode
    const isMonoMode = polyMode >= 1
    const activeMacros = this.activeMacros
    const activeMods = this.activeMods
    const passes = this.hasChainedMod ? 3 : 1
    const maxHz = Math.min(20000, sr * 0.44)
    const maxCut = sr * 0.43
    const analog = snap.analog
    const pbRange = snap.pbRange
    const detuneSemis = snap.detuneSemis
    const stWidth = snap.stWidth
    const ampVel = snap.ampVel
    const ampLfo2 = snap.ampLfo2
    // Batch 6J j_vib_clean: independent 6th LFO (pure Sine, linear w/ CC1 up to ±vibAmount/10 semitones).
    // Zero-overhead fast path when voicevibratoamount === 0 or CC1 === 0.
    let vibSemi = 0
    if (snap.vibAmount > 0 && this.cc[1] > 0) {
      const vibHz = snap.vibBpmSync
        ? 1 / Math.max(0.01, beatsToSec(SYNC_VIB_BEATS[snap.vibRateOn], bpm))
        : VIB_RATE_HZ_TABLE[snap.vibRateOff]
      this.vibPhase = (this.vibPhase + dt * vibHz) % 1
      vibSemi = (snap.vibAmount * 0.1) * (this.cc[1] / 127) * Math.sin(TWO_PI * this.vibPhase)
    }

    for (let vi = 0; vi < this.voiceLimit; vi++) {
      const v = this.voices[vi]
      if (!v.active) continue
      if (v.glideActive) {
        const idx = v.glideIdx
        const p = clamp(idx / v.glideN, 0, 1)
        const u = p + v.glideC * p * (1 - p)
        const x = (v.glideTo - v.glideFrom) * u
        if (idx >= v.glideN) {
          v.currentNote = v.glideTo
          v.glideActive = false
        } else {
          v.currentNote = v.glideMode === 2
            ? v.glideFrom + Math.sign(x) * Math.floor(Math.abs(x) + 0.5)
            : v.glideFrom + x
          v.glideIdx = idx + CTRL_BLOCK
        }
      } else {
        v.currentNote = v.note
      }
      v.lastPitch = v.currentNote
      if (vi === 0 && isMonoMode) this.lastMono = v.currentNote

      // Envs 1–5: advance using PREVIOUS control tick's mods (eliminates circular wait, updates every 0.67 ms)
      const prevMods = v.mods
      for (let i = 0; i < 5; i++) {
        const ec = snap.env[i]
        const ek = ENV_KEYS[i]
        const delay = this.envTimeSecCached(ec, ek, 'delay', bpm, prevMods)
        const atk = this.envTimeSecCached(ec, ek, 'attack', bpm, prevMods)
        const hold = this.envTimeSecCached(ec, ek, 'hold', bpm, prevMods)
        const dec = this.envTimeSecCached(ec, ek, 'decay', bpm, prevMods)
        const sus = clamp(ec.sus + (prevMods[ek.sustain] || 0), 0, 1)
        const rel = this.envTimeSecCached(ec, ek, 'release', bpm, prevMods)
        v.envs[i].freerun = ec.freerun
        v.envs[i].advance(
          dt, delay, atk, hold, dec, sus, rel,
          ec.atkCurve, ec.decCurve, ec.relCurve, ec.quant, ec.loop,
        )
      }
      if (v.envs[1].phase === 'idle') {
        if (v.ampGainCur <= 1e-4) {
          // Ramp has already reached zero: safe to retire the voice now.
          v.ampGainCur = 0
          v.ampGainStep = 0
          v.ampGainRem = 0
          v.ctrlAmpGain = 0
          v.active = false
          v.ctrlReady = false
          v.smInit.fill(0)
          continue
        }
        // Envelope reached idle while still audible: fade target to 0 over this block,
        // then retire the voice on the next control tick (zero-click release tail).
      }

      // LFOs 1–5: Poly (per-voice) / Single / Off (global) with One-Shot, Step, smooth, quantize
      for (let i = 0; i < 5; i++) {
        const lc = snap.lfo[i]
        if (lc.trigSync !== 0) {
          v.lfoVals[i] = this.globLfoVals[i]
          continue
        }
        const lk = LFO_KEYS[i]
        const lp = lk.lp
        const spec = lc.spec
        const hz = this.lfoModHz(lc, lk, bpm, prevMods)
        const effLvl = clamp(spec.level + (prevMods[lk.level] || 0), 0, 1)
        const stepMode = spec.oneShotMode === 2 && spec.wave === 10
        if (stepMode) {
          const steps = spec.steps
          const idx = ((Math.round(v.lfoStepIdx[i]) % steps) + steps) % steps
          v.lfoPhase[i] = idx / steps
          v.lfoVals[i] = this.evalLfoStepValue(lp, spec, idx, effLvl)
          continue
        }
        const effHz = spec.wave === 10 ? hz / spec.steps : hz
        const effPeriod = 1 / effHz
        v.lfoElapsed[i] += dt
        if (spec.oneShot) {
          const cap = spec.delay + spec.fadeIn + 2 * effPeriod
          if (v.lfoElapsed[i] > cap) v.lfoElapsed[i] = cap
        }
        const inDelay = spec.delay > 0 && v.lfoElapsed[i] < spec.delay
        const prevFloor = Math.floor(v.lfoPhase[i])
        if (!inDelay) {
          if (spec.oneShot) {
            const rawCycle = (v.lfoElapsed[i] - spec.delay) * effHz
            v.lfoPhase[i] = rawCycle >= 1 ? 0 : Math.max(0, rawCycle)
          } else {
            v.lfoPhase[i] += dt * effHz
          }
        }
        if (!spec.oneShot && Math.floor(v.lfoPhase[i]) > prevFloor) {
          v.lfoSh[i] = Math.random() * 2 - 1
          if (this.lfoEnvRetriggerAllowed(v)) this.triggerEnvsBySource(v, 2 + i, true)
        }
        if (inDelay) {
          v.lfoVals[i] = 0
        } else {
          const fade = spec.fadeIn > 0.005 ? clamp((v.lfoElapsed[i] - spec.delay) / spec.fadeIn, 0, 1) : 1
          const cyc = spec.oneShot ? Math.min(1 - 1e-6, v.lfoPhase[i]) : v.lfoPhase[i]
          v.lfoVals[i] = this.evalLfoWaveSpec(lp, spec, cyc, v.lfoSh[i], effLvl) * fade
        }
      }

      // Active Macro + Mod Matrix evaluation (1 pass when no chained targets, 3-pass fixed-point otherwise)
      // Reuses v.mods / v.modScratch in-place to eliminate per-tick object allocations.
      let cur = v.mods
      let curKeys = v.modKeys
      let nxt = v.modScratch
      let nxtKeys = v.modScratchKeys
      if (passes === 1) {
        for (let ki = 0; ki < curKeys.length; ki++) cur[curKeys[ki]] = 0
        for (let i = 0; i < activeMacros.length; i++) {
          const mc = activeMacros[i]
          const d = mc.btnOn ? clamp(mc.btnVal, -1, 1) : clamp(mc.valBase, 0, 1) * clamp(mc.baseDepth, -1, 1)
          if (d > -1e-6 && d < 1e-6) continue
          const keys = mc.keys
          for (let ki = 0; ki < keys.length; ki++) {
            const k = keys[ki]
            if (cur[k] === undefined) curKeys.push(k)
            cur[k] = (cur[k] || 0) + d
          }
        }
        for (let i = 0; i < activeMods.length; i++) {
          const md = activeMods[i]
          const depth = clamp(md.baseDepth, -1, 1)
          if (depth > -1e-4 && depth < 1e-4) continue
          const sv = md.ktOscType ? clamp((v.note - 60) / 32, -1, 1) : this.sourceValue(md.src, v, cur)
          if (sv > -1e-4 && sv < 1e-4) continue
          const d = sv * depth
          if (d > -1e-6 && d < 1e-6) continue
          const keys = md.keys
          for (let ki = 0; ki < keys.length; ki++) {
            const k = keys[ki]
            if (cur[k] === undefined) curKeys.push(k)
            cur[k] = (cur[k] || 0) + d
          }
        }
      } else {
        for (let ki = 0; ki < curKeys.length; ki++) cur[curKeys[ki]] = 0
        for (let pass = 0; pass < passes; pass++) {
          for (let ki = 0; ki < nxtKeys.length; ki++) nxt[nxtKeys[ki]] = 0
          for (let i = 0; i < activeMacros.length; i++) {
            const mc = activeMacros[i]
            let d
            if (mc.btnOn) {
              d = clamp(mc.btnVal, -1, 1)
            } else {
              const mv = clamp(mc.valBase + (cur[mc.valKey] || 0), 0, 1)
              if (mv > -1e-4 && mv < 1e-4) continue
              const depth = clamp(mc.baseDepth + (cur[mc.depthKey] || 0) * 2, -1, 1)
              if (depth > -1e-4 && depth < 1e-4) continue
              d = mv * depth
            }
            if (d > -1e-6 && d < 1e-6) continue
            const keys = mc.keys
            for (let ki = 0; ki < keys.length; ki++) {
              const k = keys[ki]
              if (nxt[k] === undefined) nxtKeys.push(k)
              nxt[k] = (nxt[k] || 0) + d
            }
          }
          for (let i = 0; i < activeMods.length; i++) {
            const md = activeMods[i]
            const depth = clamp(md.baseDepth + (cur[md.depthKey] || 0) * 2, -1, 1)
            if (depth > -1e-4 && depth < 1e-4) continue
            const sv = md.ktOscType ? clamp((v.note - 60) / 32, -1, 1) : this.sourceValue(md.src, v, nxt)
            if (sv > -1e-4 && sv < 1e-4) continue
            const d = sv * depth
            if (d > -1e-6 && d < 1e-6) continue
            const keys = md.keys
            for (let ki = 0; ki < keys.length; ki++) {
              const k = keys[ki]
              if (nxt[k] === undefined) nxtKeys.push(k)
              nxt[k] = (nxt[k] || 0) + d
            }
          }
          const tmpM = cur; cur = nxt; nxt = tmpM
          const tmpK = curKeys; curKeys = nxtKeys; nxtKeys = tmpK
        }
        v.mods = cur; v.modKeys = curKeys
        v.modScratch = nxt; v.modScratchKeys = nxtKeys
      }

      const m = v.mods
      const baseNote =
        v.currentNote +
        this.globalPB * pbRange +
        v.mpeX * pbRange +
        v.unisonOffset * detuneSemis +
        v.analogPitch * analog +
        vibSemi

      for (let oi = 0; oi < 3; oi++) {
        const oc = snap.osc[oi]
        const ok = OSC_KEYS[oi]
        // DESTINATION_KEYS maps Osc* Pitch to ['osc*semi', 'osc*cent']; read one to avoid doubling.
        // destId 19 (All Osc Pitch) maps internally to 'alloscpitch' (±12.8 semitones, additive with per-osc pitch).
        // HW k_lfo_w0_sin (depth=640, +0.25) sweeps -320..+320 cents => +/-12.8 semitones full scale.
        const pitchMod = (m[ok.semi] || m[ok.cent] || m[ok.pitch] || 0) + (m.alloscpitch || 0)
        const semi = oc.semi + pitchMod * 12.8
        const note = 60 + (baseNote - 60) * oc.kt + semi + oc.cent
        const freqT = clamp(440 * Math.pow(2, (note - 69) / 12), 12, maxCut)
        v.ctrlOscDtT[oi] = freqT / sr
        const scanSpan = oc.scanCount > 1 ? oc.scanCount - 1 : 0
        // Manual p.36: WaveScan 1.0..8.0 maps 1:1 to positions 0..7 (WAV 1 = 1.0, WAV 2 = 2.0, ...),
        // with OFF slots compacted earlier and positions beyond the last active wave clamped to scanSpan.
        v.ctrlOscScanT[oi] = oc.mode === 1 ? clamp((oc.wavscan + (m[ok.wavscan] || 0)) * 7, 0, scanSpan) : 0
        // DSP 8E/8F: Mod Matrix / Macro -> osc*type dynamic wave index (Batch 6K P0-3 + Batch 6L F002).
        // HW uses C-style trunc-toward-zero delta: waveIdx = clamp(baseWave + trunc(modValue * 127), 0, 218),
        // with 1e-6 epsilon to guard exact integer floats (e.g. 89.0-1e-13 -> 89).
        // Batch 6L l_f002_mm8_mm13_v100: 183.9844 -> wave 183 (RMSE 0.08 dB vs wave 184 15.66 dB).
        // Batch 6K p03_b035_osc3 n36/48/60/72 with ktOscType /32: 49 + trunc(±32.649) -> 0/17/49/81 exact.
        const typeMod = m[ok.type] || 0
        const typeDelta = typeMod * 127
        v.ctrlOscWIdxT[oi] = (oc.mode !== 1 && (typeMod > 1e-6 || typeMod < -1e-6))
          ? clamp(oc.wIdx + Math.trunc(typeDelta + (typeDelta >= 0 ? 1e-6 : -1e-6)), 0, 218)
          : oc.wIdx
      }

      for (let mi = 0; mi < 4; mi++) {
        const mc = snap.mut[mi]
        const mk = MUT_KEYS[mi]
        v.ctrlMutDepthT[mi] = clamp(mc.depthBase + (m[mk.depth] || 0), 0, 1)
        v.ctrlMutWetT[mi] = clamp(mc.wetBase + (m[mk.wet] || 0), 0, 1)
      }

      v.ctrlRingDepthT = clamp(snap.rDepthBase + (m.ringmoddepth || 0), 0, 1)
      // DSP 9M: mixer channel level follows quadratic taper v^2 on [0, 1] (batch-9m-isol-hw
      // mix_v256/512/768/1024: -24.15/-12.10/-5.06/0.00 dB vs v^2 = -24.08/-12.04/-5.00/0.00 dB;
      // env3_mm2_dec14_c64 matches HW to 0.2-1.6 dB while env2_amp_dec14_c64 stays exact).
      // Above unity (modulation boost), continue linearly to avoid 1.5^2 = 2.25 overload.
      const mv0 = clamp(snap.mix1 + (m.mixerosc1vol || 0), 0, 1.5); v.ctrlMixT[0] = mv0 <= 1 ? mv0 * mv0 : mv0
      const mv1 = clamp(snap.mix2 + (m.mixerosc2vol || 0), 0, 1.5); v.ctrlMixT[1] = mv1 <= 1 ? mv1 * mv1 : mv1
      const mv2 = clamp(snap.mix3 + (m.mixerosc3vol || 0), 0, 1.5); v.ctrlMixT[2] = mv2 <= 1 ? mv2 * mv2 : mv2
      const mv3 = clamp(snap.mixN + (m.mixernoisevol || 0), 0, 1.5); v.ctrlMixT[3] = mv3 <= 1 ? mv3 * mv3 : mv3
      const mv4 = clamp(snap.mixR + (m.mixerringmodvol || 0), 0, 1.5); v.ctrlMixT[4] = mv4 <= 1 ? mv4 * mv4 : mv4
      if (snap.hasMixerPan) {
        // DSP 9A step 1: HW batch-8z-wavstack-hw pan probes verified Macro/MM -> Osc Pan
        // modulation scale is 2.0x (val +0.25 == knob +0.50) and the Mixer Pan Law is 0 dB
        // linear balance (gL = p<=0 ? 1 : 1-p, gR = p>=0 ? 1 : 1+p), not constant-power.
        for (let c = 0; c < 5; c++) {
          const p = clamp(snap.mixPan[c] + (m[MIX_PAN_KEYS[c]] || 0) * 2, -1, 1)
          v.ctrlMixPanLT[c] = p <= 0 ? 1 : 1 - p
          v.ctrlMixPanRT[c] = p >= 0 ? 1 : 1 + p
        }
      }

      const env0 = v.envs[0].level
      const lfo0 = v.lfoVals[0]
      const f1Env1Eff = clamp(snap.f1Env1 + (m.filter1env1amount || 0), -1, 1)
      const f1Lfo1Eff = clamp(snap.f1Lfo1 + (m.filter1lfo1amount || 0) * 0.65, -0.65, 0.65)
      const f2Env1Eff = clamp(snap.f2Env1 + (m.filter2env1amount || 0), -1, 1)
      const f2Lfo1Eff = clamp(snap.f2Lfo1 + (m.filter2lfo1amount || 0) * 0.65, -0.65, 0.65)
      // Hardware Hydrasynth Mod Matrix depth spans 2x cutoff range for filter1/filter2 cutoff
      // (fitted on a001_pat_000..127 PolyAT->f1cutoff: scale=2.0 hits 266/269/305/383/469 vs HW 265/281/340/384/477 Hz)
      // Manual p.46/48: Vel Env scales Env 1 Amount (if Env1 Amount is 0, Vel Env does nothing).
      const f1Vel = clamp((snap.f1VelRaw + (m.filter1velenv || 0) * 1024 - 512) / 512, -1, 1)
      const f1VelGain = f1Vel >= 0 ? 1 - f1Vel + f1Vel * v.vel : 1 + f1Vel * v.vel
      // DSP 8D/9E P0: LP Ladder 24 (type 1) and LP Ladder 12 (type 0) env1->cutoff span calibration
      // (type 0 from batch-a008-hw ldr_env_e670/e768: 1.0 -> 0.72; effective fc 548->303 Hz vs HW 322 Hz).
      const f1EnvScale = (snap.f1Type === 1 || snap.f1Type === 0) ? 0.72 : 1.0
      // DSP 8D: LP 3-Ler (type 7) already has ~2x steeper cutoff curve after 8B-2e t7Mult;
      // keeping *2.0 double-counted MM/Macro->f1cutoff (a001_pat 0..127: 267/351/512/679/778 vs HW 266/287/354/424/517;
      // with *1.0: 267/281/345/425/505 Hz and C121 13.4->5.3 dB). Other models stay *2.0 (protects C021 MS20).
      // DSP 8D/8F: LP 3-Ler (type 7) and LP Ldr24 (type 1) use unity 1.0x MM/Macro->f1cutoff scale.
      // Batch 6L B082 M4 vs MM confirmed Macro and MM share identical scaling (~1.02-1.06x);
      // 1.0 improves BOTH B082 (H_RMSE 6.75->3.08 dB) and F095 MM9 (H_RMSE 1.96->1.27 dB, |dRMS|<=0.47 dB).
      // DSP 8D/8F/8G: LP 3-Ler (7), LP Ldr24 (1), and LP Gate (4) use unity 1.0x MM/Macro->f1cutoff scale.
      // LP Gate verified on HW g8_lpgate_mm_c256_d768 (-39.07 dB) vs g8_lpgate_wn_c768 (-39.05 dB).
      // DSP 8T: LP Fat 12 (2) also unity 1.0x, verified on HW batch-8t-hw (cut=256 + MM/Macro +0.25 === cut=512:
      // MM 0.66 dB / Macro 1.07 dB vs c512, 17.6 dB vs c768; repeat 0.72 dB).
      // DSP B003 P0 (verified on HW batch-b003-hw DR B003 + old24 A008/A086/B122): LP Ladder 12 (0)
      // also uses unity 1.0x MM/Macro->f1cutoff scale (B003 f1Hz 408->133 Hz vs HW peak 130.8 Hz,
      // tRMSE 15.40->7.27 dB; old24 A008 tRMSE 10.52->6.74 dB).
      const f1MmCutScale = (snap.f1Type === 0 || snap.f1Type === 7 || snap.f1Type === 1 || snap.f1Type === 4 || snap.f1Type === 2) ? 1.0 : 2.0
      let f1ModSum =
        (m.filter1cutoff || 0) * f1MmCutScale +
        env0 * f1Env1Eff * f1VelGain * f1EnvScale +
        lfo0 * f1Lfo1Eff
      // DSP 8I (verified on HW batch-8i-hw F095 MM9 x Env1 2D grid: v127_e512 ~4.2 kHz,
      // v64_e866 ~4.5 kHz, v127_e866 ~5.5 kHz vs unclamped 20 kHz / +30.8 dB @ 12-22 kHz):
      // Soft-saturate positive cutoff modulation above +0.50 on LP Ldr24 (type 1) while
      // leaving f1EnvScale=0.72, static cutoff knobs, and modSum<=0.50 (6K v32/64/100 & F014) exact.
      if (snap.f1Type === 1 && f1ModSum > 0.5) {
        f1ModSum = 0.5 + 0.15 * Math.tanh((f1ModSum - 0.5) / 0.15)
      }
      const f1CutN = clamp(
        snap.f1CutBase + f1ModSum + v.analogCut * analog,
        0, 1,
      )
      const f1Kt = keytrackSemisPerOctave(snap.f1KtRaw + (m.filter1keytrack || 0) * 1024)
      // DSP 8E: Vowel (type 10) Keytrack shifts vowel selection position instead of formant Hz.
      v.ctrlF1CutN = snap.f1Type === 10
        ? clamp(f1CutN + (((v.note - 36) / 12) * f1Kt) / 10, 0, 1)
        : f1CutN
      v.ctrlF1ResT = clamp(snap.f1ResBase + (m.filter1resonance || 0), 0, 0.94)
      v.ctrlF1DrvT = clamp(snap.f1DrvBase + (m.filter1drive || 0), 0, 1)
      v.ctrlF1SpecT = clamp(snap.f1Special + (m.filter1special || 0) * 1024, 0, 1024)
      v.ctrlF1HzT = clamp(
        clamp(20 * Math.pow(maxHz / 20, f1CutN), 20, maxHz) * Math.pow(2, ((v.note - 36) / 12) * f1Kt),
        20, maxCut,
      )

      const f2Vel = clamp((snap.f2VelRaw + (m.filter2velenv || 0) * 1024 - 512) / 512, -1, 1)
      const f2VelGain = f2Vel >= 0 ? 1 - f2Vel + f2Vel * v.vel : 1 + f2Vel * v.vel
      const f2CutN = clamp(
        snap.f2CutBase +
          (m.filter2cutoff || 0) * 2.0 +
          env0 * f2Env1Eff * f2VelGain +
          lfo0 * f2Lfo1Eff,
        0, 1,
      )
      const f2Kt = keytrackSemisPerOctave(snap.f2KtRaw + (m.filter2keytrack || 0) * 1024)
      v.ctrlF2ResT = clamp(snap.f2ResBase + (m.filter2resonance || 0), 0, 0.94)
      v.ctrlF2MorphT = clamp(snap.f2MorphBase + (m.filter2morph || 0), 0, 1)
      v.ctrlF2HzT = clamp(
        clamp(20 * Math.pow(maxHz / 20, f2CutN), 20, maxHz) * Math.pow(2, ((v.note - 36) / 12) * f2Kt),
        20, maxCut,
      )

      // Bipolar ampvelenv (512 = 0% no attenuation, 1024 = +100%, 0 = -100% inverted)
      const velGain = ampVel >= 0 ? 1 - ampVel + ampVel * v.vel : 1 + ampVel * v.vel
      const ampLfo2Eff = clamp(ampLfo2 + (m.amplfo2amount || 0), -1, 1)
      const lfo2Gain = clamp(1 + v.lfoVals[1] * ampLfo2Eff, 0, 1.5)
      const ampTarget = v.envs[1].phase === 'idle'
        ? 0
        : v.envs[1].level * velGain * lfo2Gain * v.unisonGain
      v.ctrlAmpGain = ampTarget
      // Batch 8F: tighten fresh atk=0 onset ramp from 32 (0.67ms) to 8 samples (0.17ms) with exact
      // hold after rampN samples (no overshoot). Preserves 32-sample smoothing for atk>0/legato/mod.
      const env2ZeroAtk = Math.round(this.p('env2attacksyncoff', 0)) === 0 && Math.round(this.p('env2bpmsync', 0)) === 0
      const rampN = (!v.ctrlReady && v.ampGainCur === 0 && ampTarget > 0 && env2ZeroAtk) ? 8 : CTRL_BLOCK
      v.ampGainStep = (ampTarget - v.ampGainCur) / rampN
      v.ampGainRem = rampN
      const ampN = clamp(snap.ampLvlBase + (m.amplevel || 0), 0, 1.2)
      // Batch 6I i_amp_sweep: quadratic law anchored at amplevel=512 (0.500 -> 0 dB unchanged).
      v.ctrlAmpLvlT = 2 * ampN * ampN
      // Stereo Width has no effect in Mono modes (Manual p.75); Unison keeps its spread.
      let panT
      if (polyMode >= 1 && polyMode < 4) panT = 0
      else if (polyMode >= 4) panT = clamp(v.unisonPan * stWidth, -0.9, 0.9)
      else panT = clamp(v.panPos * stWidth, -0.9, 0.9)
      if (!v.ctrlReady || Math.abs(panT - v.ctrlPanT) > 1e-5) {
        v.ctrlPanT = panT
        v.ctrlGL = Math.cos((panT + 1) * Math.PI * 0.25)
        v.ctrlGR = Math.sin((panT + 1) * Math.PI * 0.25)
      }
      v.ctrlReady = true
    }
  }

  readFmSource(srcId, phase, ratio, v) {
    let out = 0
    if (srcId === 0) out = Math.cos(TWO_PI * phase * ratio - 0.178) // integrated Sine, aligned to table phase
    else if (srcId === 1) {
      const ph = ((phase * ratio) % 1 + 1) % 1
      out = ph < 0.25 ? 4 * ph : ph < 0.75 ? 2 - 4 * ph : 4 * ph - 4
    } else if (srcId === 2) out = v.lastOsc[0] * 0.25
    else if (srcId === 3) out = v.lastOsc[1]
    else if (srcId === 4) out = v.lastOsc[2]
    else if (srcId === 5) out = v.lastRing
    else if (srcId === 6) out = v.lastNoise
    else if (srcId >= 7 && srcId <= 10) out = v.mutOut[srcId - 7]
    else if (srcId === 11 || srcId === 12) out = 0 // Mod In 1/2 (no external inputs)
    else out = Math.sin(TWO_PI * phase * ratio)
    return Number.isFinite(out) ? clamp(out, -4, 4) : 0
  }

  /** Per-mutant (direct slots 0..7) / per-WavStack-tap (slots 8..27) 2-pole LP state. */
  pwoLpRun(st, off, x) {
    const z1 = st[off], z2 = st[off + 1]
    const y = this.pwoLpB0 * x + z1
    st[off] = this.pwoLpB1 * x - this.pwoLpA1 * y + z2
    st[off + 1] = this.pwoLpB2 * x - this.pwoLpA2 * y
    return y
  }

  /** Stateless single-tap evaluation of a preceding Mutant (Mut 1/3) so chained WavStack
   *  (Mut 2/4) stacks the wet-blended mutated waveform instead of re-sampling the dry Osc. */
  sampleChainedMutantTap(phase, dt, dtScale, oc, scan, prevMc, prevDepth, prevWet, wIdxOverride = -1, pwoSt = null, pwoOff = 0) {
    const dry = this.sampleOscCached(oc, dt, phase, dtScale, scan, wIdxOverride)
    const pMode = prevMc.mode
    let mut = dry
    if (pMode === 3) {
      const pw = clamp(1 - prevDepth * 0.945, 0.045, 1.0)
      const start = 0.5 * (1 - pw)
      mut = (phase >= start && phase < start + pw)
        ? this.sampleOscCached(oc, dt, (phase - start) / pw, dtScale / pw, scan, wIdxOverride)
        : 0
      // Band-limited PW-Orig output (same 9 kHz 2-pole LP as direct mode).
      if (pwoSt !== null) mut = this.pwoLpRun(pwoSt, pwoOff, mut)
    } else if (pMode === 4) {
      const pow = 1 + prevDepth * 18
      const c = phase < 0.5 ? phase : phase - 1
      const wp = 0.5 + Math.sign(c) * Math.pow(Math.abs(c) * 2, pow) * 0.5
      mut = this.sampleOscCached(oc, dt, wp, dtScale * (1 + prevDepth * 5), scan, wIdxOverride) * (1 - prevDepth * 0.65)
    } else if (pMode === 5) {
      const warps = prevMc.warps
      let sum = 0
      const seg = Math.min(7, Math.floor(phase * 8))
      const f = phase * 8 - seg
      let cum = 0
      let segWeight = 1
      for (let k = 0; k < 8; k++) {
        const sw = (0.35 + warps[k] * 2.3) * (1 + prevDepth * 0.9 * Math.sin((k + 1) * 1.9))
        if (k < seg) cum += sw
        else if (k === seg) segWeight = sw
        sum += sw
      }
      const wpWarp = (cum + segWeight * f) / sum
      const wp = phase + (wpWarp - phase) * prevDepth
      mut = this.sampleOscCached(oc, dt, wp, dtScale * (1 + prevDepth * 1.5), scan, wIdxOverride)
    } else if (pMode === 7) {
      const shift = clamp(prevDepth, 0.01, 0.99)
      const shifted = this.sampleOscCached(oc, dt, phase + shift, dtScale, scan, wIdxOverride)
      mut = (dry - shifted * 0.945) * 0.98
    } else {
      return dry
    }
    if (!Number.isFinite(mut)) mut = dry
    mut = clamp(mut, -4, 4)
    return dry * (1 - prevWet) + mut * prevWet
  }

  applyMutant(raw, phase, dt, mIdx, v, oc, scan, mc, depthT, wetT, wIdxOverride = -1, prevMc = null) {
    const smD = SM_MUT_DEPTH + (mIdx - 1)
    const smW = SM_MUT_WET + (mIdx - 1)
    if (wetT < 0.002 && (!v.smInit[smW] || v.smValue[smW] < 0.002)) {
      v.smValue[smW] = 0; v.smInit[smW] = 1
      v.smValue[smD] = depthT; v.smInit[smD] = 1
      v.mutOut[mIdx - 1] = raw
      v.mutPrev[mIdx - 1] = raw
      return raw
    }
    const depth = this.smVal(v, smD, depthT, this.smCoeff.mut)
    const wet = this.smVal(v, smW, wetT, this.smCoeff.mut)
    if (wet < 0.002 || depth < 0.002) {
      v.mutOut[mIdx - 1] = raw
      v.mutPrev[mIdx - 1] = raw
      return raw
    }
    const mode = mc.mode
    const ratio = mc.ratio
    const win = mc.win
    const feedback = mc.feedback
    const warps = mc.warps
    let mut = raw
    if (mode === 0) {
      // FM-Linear: free-running modulator phase accumulator (fixes non-integer ratios like r=256 / 0.60x)
      const fmDt = dt * ratio
      const fmPh = v.mutFmPhase[mIdx - 1]
      v.mutFmPhase[mIdx - 1] = (fmPh + fmDt) % 1
      let modSig = this.readFmSource(mc.srcFm, fmPh, 1, v)
      const prev = Number.isFinite(v.mutPrev[mIdx - 1]) ? v.mutPrev[mIdx - 1] : 0
      // DSP 8J (verified on HW A006 + j_a006_mut3_fb0/win0/win0_fb0):
      // Scaling Osc1 FM tap (srcId=2) to 0.25 and feedback 0.9->0.20 brings A006 fb=0
      // (1-2k -66.2 vs -67.8, 2-4k -86.2 vs -88.5) and fb=592 (2-4k -77.1 vs -75.3,
      // 4-8k -83.5 vs -89.3) in line with HW while keeping srcFm=0/1 fb=0 (B082/C035) exact.
      if (feedback > 0.001) modSig += prev * feedback * 0.20
      modSig = clamp(modSig, -4, 4)
      // DSP 9I: smoothstep Nyquist taper when modulator frequency approaches Nyquist
      // (fmDt in [0.35, 0.46], i.e. 16.8..22.08 kHz @ 48 kHz). Keeps low/mid notes and
      // all diag-12 / old24 presets (max fmDt=0.335) bit-exact while eliminating severe
      // phase-wrap ghost aliasing on extreme high-note ratios (e.g. Del A012 C7 r=1013).
      let mTaper = 1
      if (fmDt > 0.35) {
        const u = clamp((0.46 - fmDt) / 0.11, 0, 1)
        mTaper = u * u * (3 - 2 * u)
      }
      // Hardware calibrated index: beta_rad ~= 12.0 * depth -> cycles = beta/(2pi) ~= 1.91 * depth
      const index = depth * (1.91 + win * 0.45) * mTaper
      const offCycles = clamp(modSig * index, -3.2, 3.2)
      // Constant per-note bandlimit factor tied to FM index (NOT |offCycles|):
      // avoids peak-slew under-limiting at modSig zero crossings and mid-cycle mip switching
      // that caused +22..+28 dB 22-24 kHz aliasing in B082 MUT3 (DSP 8G).
      const dts = 1 + index * 3.5
      mut = this.sampleOscCached(oc, dt, phase + offCycles, dts, scan, wIdxOverride)
      v.mutPrev[mIdx - 1] = mut
    } else if (mode === 1) {
      // WavStack: 5-voice detuned stack calibrated to HW m_ws_sin_d0256..1024 peak spacing.
      // HW batch-8z-wavstack-hw verified Mut 2/4 stacks the chained Mut 1/3 wet-blended output
      // (PW-Orig/PW-Sqeez/PW-ASM/PhazDiff) when prevWet > 0.002; otherwise bit-exact dry Osc.
      const n = 5
      const spread = 0.018 + depth * 0.012
      const base = (mIdx - 1) * 8
      const prevIdx = mIdx - 2
      const prevWet = (prevMc && prevIdx >= 0)
        ? (v.smInit[SM_MUT_WET + prevIdx] ? v.smValue[SM_MUT_WET + prevIdx] : v.ctrlMutWetT[prevIdx])
        : 0
      const chainPrev = prevMc !== null && prevWet > 0.002 && (
        prevMc.mode === 3 || prevMc.mode === 4 || prevMc.mode === 5 || prevMc.mode === 7
      )
      const prevDepth = chainPrev
        ? (v.smInit[SM_MUT_DEPTH + prevIdx] ? v.smValue[SM_MUT_DEPTH + prevIdx] : v.ctrlMutDepthT[prevIdx])
        : 0
      let acc = 0
      for (let k = 0; k < n; k++) {
        const t = (k / (n - 1)) * 2 - 1
        const det = 1 + t * spread
        const detScale = det > 0.25 ? det : 0.25
        const ph = v.mutStackPhase[base + k]
        acc += chainPrev
          ? this.sampleChainedMutantTap(ph, dt, detScale, oc, scan, prevMc, prevDepth, prevWet, wIdxOverride, v.mutPwoLp, 8 + (((mIdx >> 1) - 1) * 10) + k * 2)
          : this.sampleOscCached(oc, dt, ph, detScale, scan, wIdxOverride)
        v.mutStackPhase[base + k] = (ph + dt * det) % 1
      }
      mut = (acc / Math.sqrt(n)) * 0.82
      v.mutPrev[mIdx - 1] = mut
    } else if (mode === 2) {
      // Osc Sync: hard-sync the CURRENT oscillator wave to the selected master oscillator
      const masterPhase = v.oscPhase[mc.srcSync]
      // Hardware sync ratio doubles per 25% depth: 0->x1, 25%->x2, 50%->x4, 75%->x8, 100%->x16
      const factor = Math.pow(2, depth * 4)
      const slavePh = ((masterPhase * factor) % 1 + 1) % 1
      const val = this.sampleOscCached(oc, dt, slavePh, factor > 1 ? factor : 1, scan, wIdxOverride)
      if (Math.abs(factor - Math.round(factor)) < 0.001) {
        mut = val
        v.mutSyncMasterPh[mIdx - 1] = masterPhase
        v.mutSyncLast[mIdx - 1] = val
        v.mutSyncCorr[mIdx - 1] = 0
      } else {
        const lastMaster = v.mutSyncMasterPh[mIdx - 1]
        let corr = (v.mutSyncCorr[mIdx - 1] || 0) * 0.986
        if (lastMaster >= 0 && masterPhase < lastMaster - 0.5) {
          corr = clamp(v.mutSyncLast[mIdx - 1] - val, -1.5, 1.5)
        }
        mut = val + corr
        v.mutSyncMasterPh[mIdx - 1] = masterPhase
        v.mutSyncLast[mIdx - 1] = Number.isFinite(mut) ? mut : 0
        v.mutSyncCorr[mIdx - 1] = corr
      }
      // DSP 9K P1: removed hardcoded 4-pole 12 kHz brickwall lowpass (cut 16-22 kHz by -28 dB on
      // batch-9k Osc Sync probes and -23.6 dB on mutant-hw m_sync_sin_*). Keep tiny carrier bleed.
      mut = mut + raw * 0.0006
      v.mutPrev[mIdx - 1] = mut
    } else if (mode === 3) {
      // PW-Orig: duty-cycle window + HW high-frequency rolloff (DSP 9A step 2)
      const pw = clamp(1 - depth * 0.945, 0.045, 1.0)
      const start = 0.5 * (1 - pw)
      if (phase >= start && phase < start + pw) {
        mut = this.sampleOscCached(oc, dt, (phase - start) / pw, 1 / pw, scan, wIdxOverride)
      } else {
        mut = 0
      }
      mut = this.pwoLpRun(v.mutPwoLp, (mIdx - 1) * 2, mut)
      v.mutPrev[mIdx - 1] = mut
    } else if (mode === 4) {
      // PW-Sqeez: calibrated narrow pulse squeeze (HW depth=512 -> crest ~12.6 dB, H1 -40.9 dB)
      const pow = 1 + depth * 18
      const c = phase < 0.5 ? phase : phase - 1
      const wp = 0.5 + Math.sign(c) * Math.pow(Math.abs(c) * 2, pow) * 0.5
      mut = this.sampleOscCached(oc, dt, wp, 1 + depth * 5, scan, wIdxOverride) * (1 - depth * 0.65)
      v.mutPrev[mIdx - 1] = mut
    } else if (mode === 5) {
      // PW-ASM: 8-segment warp driven by Warp 1..8 (piecewise phase remapping)
      let sum = 0
      const seg = Math.min(7, Math.floor(phase * 8))
      const f = phase * 8 - seg
      let cum = 0
      let segWeight = 1
      for (let k = 0; k < 8; k++) {
        const sw = (0.35 + warps[k] * 2.3) * (1 + depth * 0.9 * Math.sin((k + 1) * 1.9))
        if (k < seg) cum += sw
        else if (k === seg) segWeight = sw
        sum += sw
      }
      const outStart = cum / sum
      const outEnd = (cum + segWeight) / sum
      const wpWarp = outStart + (outEnd - outStart) * f
      const wp = phase + (wpWarp - phase) * depth
      mut = this.sampleOscCached(oc, dt, wp, 1 + depth * 1.5, scan, wIdxOverride)
      v.mutPrev[mIdx - 1] = mut
    } else if (mode === 6) {
      // Harmonic: pure resonant h-th harmonic bandpass filter tracking f_osc * h on `raw` (no dry bleed).
      // HW fit across d_mut_harmonic (Saw d=512, H8-H1 = +33.0 dB) & m_harm_sin_d0244/0512/0768 (Sine h=4/8/12):
      // kHarm=0.022, peak gain=22.0 (kHarm*G=0.484) matches both H8 peak (+27 dB) and H1 skirt (-38 dB/bp) to ~1 dB.
      const h = Math.max(1, Math.round(1 + depth * 14 * (0.5 + 0.5 * ratio)))
      const fHarm = clamp(Math.abs(dt) * this.sr * h, 40, this.sr * 0.43)
      const kHarm = 0.022
      svfRun(raw, fHarm, kHarm, this.sr, v.mutHarmSt, (mIdx - 1) * 2)
      mut = _svfOut.bp * (kHarm * 22.0)
      v.mutPrev[mIdx - 1] = mut
    } else {
      // PhazDiff: 0.945 match brings H2..H8 cancellation envelope close to HW -34 dB notch depth
      const shift = clamp(depth, 0.01, 0.99)
      const shifted = this.sampleOscCached(oc, dt, phase + shift, 1, scan, wIdxOverride)
      mut = (raw - shifted * 0.945) * 0.98
      v.mutPrev[mIdx - 1] = mut
    }
    if (!Number.isFinite(mut)) mut = raw
    mut = clamp(mut, -4, 4)
    const res = raw * (1 - wet) + mut * wet
    if (!Number.isFinite(res)) {
      v.mutOut[mIdx - 1] = raw
      return raw
    }
    v.mutOut[mIdx - 1] = res
    return res
  }

  updateDelayWetTone(dlyWetTone) {
    const wt = clamp(dlyWetTone, 0, 1)
    const key = Math.round(wt * 4096)
    if (key === this.dlyWtKey) return
    const first = this.dlyWtKey < 0
    this.dlyWtKey = key
    const raw = wt * 1024
    const sr = this.sr
    let mode = 0
    let b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0
    if (Math.abs(raw - 512) >= 0.5) {
      let fc
      if (raw < 512) {
        mode = 1
        if (raw <= 256) fc = 282.4 * Math.pow(4606.7 / 282.4, raw / 256)
        else {
          const fcMax = Math.min(23040, sr * 0.48)
          fc = 4606.7 * Math.pow(fcMax / 4606.7, (raw - 256) / 256)
        }
      } else {
        mode = 2
        if (raw <= 768) fc = 10 * Math.pow(840.1 / 10, (raw - 512) / 256)
        else fc = 840.1 * Math.pow(1742.1 / 840.1, (raw - 768) / 256)
      }
      const w0 = TWO_PI * clamp(fc, 10, sr * 0.48) / sr
      const cosW = Math.cos(w0)
      const alpha = Math.sin(w0) * Math.SQRT1_2
      const invA0 = 1 / (1 + alpha)
      if (mode === 1) {
        const c = (1 - cosW) * invA0
        b0 = c * 0.5; b1 = c; b2 = b0
      } else {
        const c = (1 + cosW) * invA0
        b0 = c * 0.5; b1 = -c; b2 = b0
      }
      a1 = -2 * cosW * invA0
      a2 = (1 - alpha) * invA0
    }
    if (mode !== this.dlyWtMode && !first) {
      this.dlyWtPrevMode = this.dlyWtMode
      this.dlyWtPrevB0 = this.dlyWtB0; this.dlyWtPrevB1 = this.dlyWtB1; this.dlyWtPrevB2 = this.dlyWtB2
      this.dlyWtPrevA1 = this.dlyWtA1; this.dlyWtPrevA2 = this.dlyWtA2
      this.dlyWtPrevZ1L = this.dlyWtZ1L; this.dlyWtPrevZ2L = this.dlyWtZ2L
      this.dlyWtPrevZ1R = this.dlyWtZ1R; this.dlyWtPrevZ2R = this.dlyWtZ2R
      this.dlyWtZ1L = 0; this.dlyWtZ2L = 0; this.dlyWtZ1R = 0; this.dlyWtZ2R = 0
      this.dlyWtFadeLeft = this.dlyWtFadeTotal
    } else if (mode !== this.dlyWtMode) {
      this.dlyWtPrevMode = mode
      this.dlyWtZ1L = 0; this.dlyWtZ2L = 0; this.dlyWtZ1R = 0; this.dlyWtZ2R = 0
      this.dlyWtFadeLeft = 0
    }
    this.dlyWtMode = mode
    this.dlyWtB0 = b0; this.dlyWtB1 = b1; this.dlyWtB2 = b2; this.dlyWtA1 = a1; this.dlyWtA2 = a2
  }

  updateDelayFeedTone(dlyFeedTone) {
    // HW-calibrated feedback tone (Batch 6N n_rev_fb_ft0/1024 + Batch 8H h8_basic_ft0/1024 & h8_rev_fb_ft512):
    //   ft=0    -> bypass (0.00 dB)
    //   ft=512  -> 2-pole Butterworth LP @ 4375 Hz (RMSE 0.31 dB)
    //   ft=1024 -> 2-pole Butterworth LP @ 1650 Hz (Basic Mono 0.27 dB, Reverse 0.40 dB)
    const ft = clamp(dlyFeedTone, 0, 1)
    const key = Math.round(ft * 4096)
    if (key === this.dlyFbKey) return
    this.dlyFbKey = key
    if (ft < 0.005) {
      this.dlyFbBypass = true
      this.dlyFbB0 = 1; this.dlyFbB1 = 0; this.dlyFbB2 = 0; this.dlyFbA1 = 0; this.dlyFbA2 = 0
      return
    }
    this.dlyFbBypass = false
    const sr = this.sr
    const fc = clamp(1650 * Math.pow(4375 / 1650, (1 - ft) * 2), 1650, sr * 0.44)
    const w0 = (TWO_PI * fc) / sr
    const cosW = Math.cos(w0)
    const alpha = Math.sin(w0) * Math.SQRT1_2
    const invA0 = 1 / (1 + alpha)
    const c = (1 - cosW) * invA0
    this.dlyFbB0 = c * 0.5
    this.dlyFbB1 = c
    this.dlyFbB2 = c * 0.5
    this.dlyFbA1 = -2 * cosW * invA0
    this.dlyFbA2 = (1 - alpha) * invA0
  }

  delaySample(inL, inR) {
    const cfg = this.dlyCfg
    const sr = this.sr
    const w = this.dlyW
    const len = this.dlyL.length
    const tgt = clamp(cfg.delaySamples, 2, len - 4)
    if (this.dlySmL < 0) { this.dlySmL = tgt; this.dlySmR = tgt }
    else {
      this.dlySmL += (tgt - this.dlySmL) * cfg.smCoeff
      this.dlySmR += (tgt - this.dlySmR) * cfg.smCoeff
    }
    const dTime = clamp(this.dlySmL, 2, len - 4)
    /* eslint-disable no-unused-vars */
    const dTimeR = clamp(this.dlySmR, 2, len - 4)
    if (this.dlyTypeLast !== cfg.type) {
      this.dlyTypeLast = cfg.type
      this.dlyRevCntL = 0
      this.dlyRevCntR = 0
      this.dlyRevWinL = 0
      this.dlyRevWinR = 0
      this.dlyRevStepL = 0
      this.dlyRevFadeL = 0
      this.dlyRevFwd = -1
      this.dlyFbZ1L = 0; this.dlyFbZ2L = 0
      this.dlyFbZ1R = 0; this.dlyFbZ2R = 0
    }
    let wetL = 0
    let wetR = 0
    if (cfg.type === 0) {
      // Basic Mono (unified HW-calibrated BW2LP feedtone from Batch 8H h8_basic_ft0/1024)
      const mono = (inL + inR) * 0.5
      const rd = readFrac(this.dlyL, w, dTime)
      let fbL = rd
      if (!this.dlyFbBypass) {
        fbL = this.dlyFbB0 * rd + this.dlyFbZ1L
        this.dlyFbZ1L = this.dlyFbB1 * rd - this.dlyFbA1 * fbL + this.dlyFbZ2L
        this.dlyFbZ2L = this.dlyFbB2 * rd - this.dlyFbA2 * fbL
      }
      const wr = clamp(mono + fbL * cfg.fb, -4, 4)
      this.dlyL[w] = wr
      this.dlyR[w] = wr
      wetL = rd
      wetR = rd
    } else if (cfg.type === 1) {
      // Basic Stereo (unified HW-calibrated BW2LP feedtone)
      const rL = readFrac(this.dlyL, w, dTime)
      const rR = readFrac(this.dlyR, w, dTimeR)
      let fbL = rL
      let fbR = rR
      if (!this.dlyFbBypass) {
        fbL = this.dlyFbB0 * rL + this.dlyFbZ1L
        this.dlyFbZ1L = this.dlyFbB1 * rL - this.dlyFbA1 * fbL + this.dlyFbZ2L
        this.dlyFbZ2L = this.dlyFbB2 * rL - this.dlyFbA2 * fbL
        fbR = this.dlyFbB0 * rR + this.dlyFbZ1R
        this.dlyFbZ1R = this.dlyFbB1 * rR - this.dlyFbA1 * fbR + this.dlyFbZ2R
        this.dlyFbZ2R = this.dlyFbB2 * rR - this.dlyFbA2 * fbR
      }
      this.dlyL[w] = clamp(inL + fbL * cfg.fb, -4, 4)
      this.dlyR[w] = clamp(inR + fbR * cfg.fb, -4, 4)
      wetL = rL
      wetR = rR
    } else if (cfg.type === 2) {
      // Pan Delay (cross-feedback ping-pong, unified HW-calibrated BW2LP feedtone)
      const rL = readFrac(this.dlyL, w, dTime)
      const rR = readFrac(this.dlyR, w, dTime)
      let fbL = rL
      let fbR = rR
      if (!this.dlyFbBypass) {
        fbL = this.dlyFbB0 * rL + this.dlyFbZ1L
        this.dlyFbZ1L = this.dlyFbB1 * rL - this.dlyFbA1 * fbL + this.dlyFbZ2L
        this.dlyFbZ2L = this.dlyFbB2 * rL - this.dlyFbA2 * fbL
        fbR = this.dlyFbB0 * rR + this.dlyFbZ1R
        this.dlyFbZ1R = this.dlyFbB1 * rR - this.dlyFbA1 * fbR + this.dlyFbZ2R
        this.dlyFbZ2R = this.dlyFbB2 * rR - this.dlyFbA2 * fbR
      }
      this.dlyL[w] = clamp(inL + fbR * cfg.fb, -4, 4)
      this.dlyR[w] = clamp(inR + fbL * cfg.fb, -4, 4)
      wetL = rL
      wetR = rR
    } else if (cfg.type === 3) {
      // LRC Delay: three taps L / R (half) / C (three-quarter), unified HW-calibrated BW2LP feedtone
      const rL = readFrac(this.dlyL, w, dTime)
      const rR = readFrac(this.dlyR, w, clamp(dTime * 0.5, 2, len - 4))
      const dC = clamp(dTime * 0.75, 2, len - 4)
      const rC = readFrac(this.dlyL, w, dC) * 0.55 + readFrac(this.dlyR, w, dC) * 0.45
      let fbL = rL
      let fbR = rR
      if (!this.dlyFbBypass) {
        fbL = this.dlyFbB0 * rL + this.dlyFbZ1L
        this.dlyFbZ1L = this.dlyFbB1 * rL - this.dlyFbA1 * fbL + this.dlyFbZ2L
        this.dlyFbZ2L = this.dlyFbB2 * rL - this.dlyFbA2 * fbL
        fbR = this.dlyFbB0 * rR + this.dlyFbZ1R
        this.dlyFbZ1R = this.dlyFbB1 * rR - this.dlyFbA1 * fbR + this.dlyFbZ2R
        this.dlyFbZ2R = this.dlyFbB2 * rR - this.dlyFbA2 * fbR
      }
      this.dlyL[w] = clamp(inL + fbL * cfg.fb, -4, 4)
      this.dlyR[w] = clamp(inR + fbR * cfg.fb, -4, 4)
      wetL = rL * 0.75 + rC * 0.5
      wetR = rR * 0.8 + rC * 0.45
    } else {
      // Reverse Delay (DSP 8H/8I from Batch 6N + 8H + 8I HW measurements):
      // 1) Forward circular feedback line reads at live smoothed delay time dTime (matching
      //    HW i_rev_lfo_tri / i_rev_lfo_saw Doppler pitch-shifted feedback trails ~820/1254/128 Hz
      //    at feedback gain cfg.fb without *0.85, and HW-calibrated 2-pole BW LP feedtone).
      //    When DelayTime is static, dTime === win so all repeats stay strictly reversed with
      //    constant period D and exact -4.08 dB/repeat decay (6N).
      // 2) Reverse playback read head stays 1x latched (no continuous Doppler warp on the
      //    direct tap, matching HW i_rev_cc_step/i_rev_lfo_tri main tone 261.9 Hz) with
      //    4-pt Hermite + short raised-cosine edges (zero 16-22 kHz crackle).
      const winMax = Math.min(Math.round(3.0 * sr), Math.floor((len - 6) * 0.5))
      const tgtWin = clamp(Math.round(tgt), 64, winMax)
      const edgeMax = Math.round(sr * 0.012)
      if (this.dlyRevWinL <= 0 || this.dlyRevCntL <= 0) {
        this.dlyRevWinL = tgtWin
        this.dlyRevCntL = tgtWin
        this.dlyRevStepL = 0
        this.dlyRevFadeL = 0
        this.dlyRevPosL = (w - 2 + len) % len
      } else if (this.dlyRevFadeL <= 0 && this.dlyRevWinL > tgtWin * 1.5 && this.dlyRevStepL > Math.min(tgtWin, edgeMax) * 2 && this.dlyRevCntL > edgeMax) {
        // Trigger smooth fade-out without jumping read index (prevents oversized stale window silence).
        this.dlyRevFadeL = edgeMax
      }
      const win = this.dlyRevWinL
      const posSamp = this.dlyRevStepL
      // 1) Forward circular delay read for feedback (live dTime -> HW Doppler modulation trails).
      //    Slew-cap to ±4 samples/sample (max ~5x pitch shift = 1277 Hz on 262 Hz, matching HW
      //    i_rev_lfo_saw peak while eliminating 16-22 kHz aliasing on extreme LFO sweeps).
      const fwdTarget = clamp(dTime, 2, len - 3)
      if (this.dlyRevFwd < 0) this.dlyRevFwd = fwdTarget
      else {
        const diff = fwdTarget - this.dlyRevFwd
        if (diff > 4) this.dlyRevFwd += 4
        else if (diff < -4) this.dlyRevFwd -= 4
        else this.dlyRevFwd = fwdTarget
      }
      const fwdDelay = clamp(this.dlyRevFwd, 2, len - 3)
      const fwdL = readHermite(this.dlyL, w, fwdDelay)
      const fwdR = readHermite(this.dlyR, w, fwdDelay)
      let fbL = fwdL
      let fbR = fwdR
      if (!this.dlyFbBypass) {
        fbL = this.dlyFbB0 * fwdL + this.dlyFbZ1L
        this.dlyFbZ1L = this.dlyFbB1 * fwdL - this.dlyFbA1 * fbL + this.dlyFbZ2L
        this.dlyFbZ2L = this.dlyFbB2 * fwdL - this.dlyFbA2 * fbL
        fbR = this.dlyFbB0 * fwdR + this.dlyFbZ1R
        this.dlyFbZ1R = this.dlyFbB1 * fwdR - this.dlyFbA1 * fbR + this.dlyFbZ2R
        this.dlyFbZ2R = this.dlyFbB2 * fwdR - this.dlyFbA2 * fbR
      }
      this.dlyL[w] = clamp(inL + fbL * cfg.fb, -4, 4)
      this.dlyR[w] = clamp(inR + fbR * cfg.fb, -4, 4)
      // 2) Reverse playback read head (wet output only, never fed back)
      const rdIdx = (this.dlyRevPosL - posSamp + 2 * len) % len
      const dBack = clamp((((w - rdIdx) % len) + len) % len, 2, len - 3)
      const revL = readHermite(this.dlyL, w, dBack)
      const revR = readHermite(this.dlyR, w, dBack)
      // Short raised-cosine edge fade (~12 ms max, matches HW ~5-15 ms window boundary notch)
      const edge = Math.min(Math.round(win * 0.08), edgeMax)
      const rem = this.dlyRevCntL - 1
      let fade = 1
      if (posSamp < edge) fade = 0.5 - 0.5 * Math.cos(Math.PI * (posSamp / Math.max(1, edge)))
      else if (this.dlyRevFadeL > 0) fade = 0.5 - 0.5 * Math.cos(Math.PI * ((this.dlyRevFadeL - 1) / Math.max(1, edgeMax)))
      else if (rem < edge) fade = 0.5 - 0.5 * Math.cos(Math.PI * (rem / Math.max(1, edge)))
      wetL = revL * fade
      wetR = revR * fade
      this.dlyRevStepL = posSamp + 1
      if (this.dlyRevFadeL > 0) {
        this.dlyRevFadeL--
        this.dlyRevCntL = this.dlyRevFadeL <= 0 ? 0 : rem
      } else {
        this.dlyRevCntL = rem
      }
    }
    let wtOutL = wetL
    let wtOutR = wetR
    if (this.dlyWtMode !== 0) {
      const yL = this.dlyWtB0 * wetL + this.dlyWtZ1L
      this.dlyWtZ1L = this.dlyWtB1 * wetL - this.dlyWtA1 * yL + this.dlyWtZ2L
      this.dlyWtZ2L = this.dlyWtB2 * wetL - this.dlyWtA2 * yL
      const yR = this.dlyWtB0 * wetR + this.dlyWtZ1R
      this.dlyWtZ1R = this.dlyWtB1 * wetR - this.dlyWtA1 * yR + this.dlyWtZ2R
      this.dlyWtZ2R = this.dlyWtB2 * wetR - this.dlyWtA2 * yR
      wtOutL = yL
      wtOutR = yR
    }
    if (this.dlyWtFadeLeft > 0) {
      let prevL = wetL
      let prevR = wetR
      if (this.dlyWtPrevMode !== 0) {
        const pL = this.dlyWtPrevB0 * wetL + this.dlyWtPrevZ1L
        this.dlyWtPrevZ1L = this.dlyWtPrevB1 * wetL - this.dlyWtPrevA1 * pL + this.dlyWtPrevZ2L
        this.dlyWtPrevZ2L = this.dlyWtPrevB2 * wetL - this.dlyWtPrevA2 * pL
        const pR = this.dlyWtPrevB0 * wetR + this.dlyWtPrevZ1R
        this.dlyWtPrevZ1R = this.dlyWtPrevB1 * wetR - this.dlyWtPrevA1 * pR + this.dlyWtPrevZ2R
        this.dlyWtPrevZ2R = this.dlyWtPrevB2 * wetR - this.dlyWtPrevA2 * pR
        prevL = pL
        prevR = pR
      }
      const g = 1 - (this.dlyWtFadeLeft - 1) / this.dlyWtFadeTotal
      wtOutL = prevL + (wtOutL - prevL) * g
      wtOutR = prevR + (wtOutR - prevR) * g
      this.dlyWtFadeLeft--
    }
    this.dlyWetLpL = wtOutL
    this.dlyWetLpR = wtOutR
    const outL = inL * cfg.dryGain + wtOutL * cfg.wetGain
    const outR = inR * cfg.dryGain + wtOutR * cfg.wetGain
    this.fxOutL = Number.isFinite(outL) ? clamp(outL, -4, 4) : 0
    this.fxOutR = Number.isFinite(outR) ? clamp(outR, -4, 4) : 0
    this.dlyW = (w + 1) % len
  }

  prepareReverb(revType, timeRaw, hiRaw, loRaw, toneRaw, preRaw) {
    const kType = clamp(Math.round(revType), 0, 3)
    const kTime = Math.round(timeRaw * 10)
    const kHi = Math.round(hiRaw * 10)
    const kLo = Math.round(loRaw * 10)
    const kTone = Math.round(toneRaw * 10)
    const kPre = Math.round(preRaw * 10)
    if (
      this.revCfg &&
      kType === this.revKeyType &&
      kTime === this.revKeyTime &&
      kHi === this.revKeyHi &&
      kLo === this.revKeyLo &&
      kTone === this.revKeyTone &&
      kPre === this.revKeyPre
    ) return
    this.revKeyType = kType
    this.revKeyTime = kTime
    this.revKeyHi = kHi
    this.revKeyLo = kLo
    this.revKeyTone = kTone
    this.revKeyPre = kPre
    const sr = this.sr
    const typeIdx = kType
    const tc = REV_TYPE_CONFIGS[typeIdx]
    const r = clamp(timeRaw, 0, 1024)
    const freeze = r >= 1023.5
    const h = clamp(hiRaw / 1024, 0, 1)
    const l = clamp(loRaw / 1024, 0, 1)
    const rt60 = freeze ? Infinity : Math.min(90, revTimeLog(Math.min(r, 1023)) * tc.rt)
    const H = lerpAnchors(R_H, 4 * h) * tc.hiScale
    const L = 5.5 * l
    // Plate (type === 2) broadband reverblodamp (HW Batch 6H lo1000-lo0 fit err 0.24 dB/s):
    // fc_lo = 6000 Hz, broadband L_bb = 2.5*l, shelf L_sh = 5.5*l (Hall/Room/Cloud unchanged).
    const isPlate = typeIdx === 2
    const Lbb = isPlate ? 2.5 * l : L
    const Lsh = L
    const cfg = this.revCfgObj
    const delays = cfg.delays
    const gains = cfg.gains
    const hAmt = cfg.hAmt
    const lAmt = cfg.lAmt
    cfg.freeze = freeze
    cfg.rt60 = rt60
    cfg.preSamples = clamp((0.0005 + 0.2495 * clamp(preRaw / 1024, 0, 1)) * sr, 1, this.preDlyLen - 2)
    // Normalized bilinear 1-pole damping: high shelf @ 5.8 kHz (calibrated at 8 kHz);
    // low shelf @ 300 Hz for Hall/Room/Cloud, @ 6000 Hz broadband for Plate.
    const kh = Math.tan((Math.PI * 5800) / sr)
    const kl = Math.tan((Math.PI * (isPlate ? 6000 : 300)) / sr)
    const p8 = 1 / (1 + Math.pow(kh / Math.tan((Math.PI * 8000) / sr), 2))
    cfg.hStep = (2 * kh) / (1 + kh)
    cfg.lStep = (2 * kl) / (1 + kl)
    const plateScale = sr / 48000
    for (let i = 0; i < 8; i++) {
      const d = isPlate
        ? Math.round(clamp(PLATE_FDN_DELAYS[i] * plateScale, 16, this.fdnLen - 4))
        : Math.round(clamp(this.fdnBaseDelays[i] * tc.len, 16, this.fdnLen - 4))
      delays[i] = d
      const t = d / sr
      if (freeze && h === 0 && l === 0) {
        gains[i] = 1
        hAmt[i] = 0
        lAmt[i] = 0
      } else {
        gains[i] = freeze ? Math.pow(10, (-Lbb * t) / 20) : Math.pow(10, (-(60 / rt60 + Lbb) * t) / 20)
        hAmt[i] = (1 - Math.sqrt(Math.max(0, 1 - (1 - Math.pow(10, (-H * t) / 10)) / p8))) / (1 + kh)
        // Low-shelf damping acts on the TPT lowpass output lpLo (DC gain = 1, Nyquist = 0),
        // damping lows by (Lbb + Lsh) dB/s and highs by broadband Lbb dB/s.
        lAmt[i] = 1 - Math.pow(10, (-Lsh * t) / 20)
      }
    }
    const tone = clamp(toneRaw / 1024, 0, 1)
    const bt = (tone - 0.5) * 2 // -1 (LP dark) .. 0 (bypass) .. +1 (HP bright/thin)
    cfg.wetTone = 0.98
    cfg.useNormHp = false
    // Real HW reverbtone is a flat-passband 1-pole LP/HP isolator (no boost on either side):
    // tone=128 -> LP 2280 Hz, tone=264 -> LP 5400 Hz, tone=768 -> HP 283 Hz.
    if (bt < -0.005) {
      const lpFc = clamp(25920 * Math.exp(-3.24 * -bt), 300, sr * 0.45)
      cfg.toneLpC = 1 - Math.exp((-TWO_PI * lpFc) / sr)
      cfg.toneHpC = 0
    } else if (bt > 0.005) {
      if (typeIdx !== 2) {
        const fc = bt <= 0.5 ? 20 * Math.pow(11, 2 * bt) : 220 * Math.pow(6300 / 220, 2 * bt - 1)
        const k = Math.tan((Math.PI * Math.min(fc, 0.45 * sr)) / sr)
        cfg.hpNorm = 1 / (1 + k)
        cfg.hpStep = 2 * k * cfg.hpNorm
        cfg.useNormHp = true
        cfg.toneLpC = 1.0
        cfg.toneHpC = 0
      } else {
        const hpFc = clamp(20 * Math.pow(200, bt), 15, 6000)
        cfg.toneLpC = 1.0
        cfg.toneHpC = 1 - Math.exp((-TWO_PI * hpFc) / sr)
      }
    } else {
      cfg.toneLpC = 1.0
      cfg.toneHpC = 0
    }
    cfg.diff = clamp(0.42 + tc.diff * 0.3, 0.3, 0.75)
    cfg.modRate = tc.modRate
    cfg.modDepth = tc.modDepth
    cfg.typeIdx = typeIdx
    cfg.bloomSec = tc.bloomSec || 0
    cfg.inGain = 0.72
    cfg.outGain = tc.outGain
    this.revCfg = cfg
  }

  reverbSample(inL, inR) {
    const cfg = this.revCfg
    if (!cfg) { this.fxOutL = inL; this.fxOutR = inR; return }
    const sr = this.sr
    let pdL = readFrac(this.revPreDlyL, this.revPreW, cfg.preSamples)
    let pdR = readFrac(this.revPreDlyR, this.revPreW, cfg.preSamples)
    this.revPreDlyL[this.revPreW] = inL
    this.revPreDlyR[this.revPreW] = inR
    this.revPreW = (this.revPreW + 1) % this.preDlyLen
    let cloudS1L = 0
    let cloudS1R = 0
    let cloudS2L = 0
    let cloudS2R = 0
    if (cfg.typeIdx === 3) {
      const cw = this.revCloudW
      const cl = this.revCloudLen
      this.revCloudBufL[cw] = pdL
      this.revCloudBufR[cw] = pdR
      let i1 = cw - this.revCloudTap1
      if (i1 < 0) i1 += cl
      let i2 = cw - this.revCloudTap2
      if (i2 < 0) i2 += cl
      cloudS1L = this.revCloudBufL[i1]
      cloudS1R = this.revCloudBufR[i1]
      cloudS2L = this.revCloudBufL[i2]
      cloudS2R = this.revCloudBufR[i2]
      pdL = cloudS2L
      pdR = cloudS2R
      this.revCloudW = (cw + 1) % cl
    }
    let dl = pdL
    let dr = pdR
    for (let i = 0; i < 4; i++) {
      const apL = this.revDiffL[i]
      const apR = this.revDiffR[i]
      const g = cfg.diff
      const oL = apL.buf[apL.idx]
      const yL = -g * dl + oL
      apL.buf[apL.idx] = dl + g * yL
      apL.idx = (apL.idx + 1) % apL.buf.length
      dl = yL
      const oR = apR.buf[apR.idx]
      const yR = -g * dr + oR
      apR.buf[apR.idx] = dr + g * yR
      apR.idx = (apR.idx + 1) % apR.buf.length
      dr = yR
    }
    this.revModPhase += cfg.modRate / sr
    if (this.revModPhase >= 1) this.revModPhase -= Math.floor(this.revModPhase)
    const mod = Math.sin(TWO_PI * this.revModPhase) * cfg.modDepth
    const w = this.fdnW
    const fdnLen = this.fdnLen
    let outL = 0
    let outR = 0
    for (let i = 0; i < 8; i++) {
      const d = cfg.delays[i]
      // Feedback path uses fixed integer read (no fractional interpolation loss in loop).
      let ridx = w - d
      if (ridx < 0) ridx += fdnLen
      const x = this.fdnBufs[i][ridx]
      let e = x - this.fdnLp[i]
      this.fdnLp[i] += cfg.hStep * e
      let y = x - cfg.hAmt[i] * e
      e = y - this.fdnHp[i]
      const lpLo = this.fdnHp[i] + 0.5 * cfg.lStep * e
      this.fdnHp[i] += cfg.lStep * e
      const fb = (y - cfg.lAmt[i] * lpLo) * cfg.gains[i]
      this.fdnTmp[i] = fb
      // Modulated fractional tap only feeds output, never the feedback loop.
      const tap = cfg.modLines[i] ? readFrac(this.fdnBufs[i], w, d + mod) : x
      outL += tap * cfg.outWeightsL[i]
      outR += tap * cfg.outWeightsR[i]
    }
    // Fast Walsh-Hadamard 8x8 feedback matrix
    for (let h = 1; h < 8; h <<= 1) {
      for (let i = 0; i < 8; i += h << 1) {
        for (let j = 0; j < h; j++) {
          const a = this.fdnTmp[i + j]
          const b = this.fdnTmp[i + j + h]
          this.fdnTmp[i + j] = a + b
          this.fdnTmp[i + j + h] = a - b
        }
      }
    }
    const nrm = 0.35355339059327373
    for (let i = 0; i < 8; i++) {
      const inj = (i & 1 ? dr : dl) * cfg.inGain * ((i === 0 || i === 3 || i === 4 || i === 7) ? 1 : -1)
      let v = this.fdnTmp[i] * nrm + inj
      if (!Number.isFinite(v)) v = 0
      this.fdnBufs[i][w] = clamp(v, -8, 8)
    }
    this.fdnW = (w + 1) % this.fdnLen
    let wetL = clamp(outL * cfg.outGain, -4, 4)
    let wetR = clamp(outR * cfg.outGain, -4, 4)
    if (cfg.typeIdx === 3) {
      wetL = clamp(wetL + cloudS1L * CLOUD_STAGE1_GAIN + cloudS2L * CLOUD_STAGE2_GAIN, -4, 4)
      wetR = clamp(wetR + cloudS1R * CLOUD_STAGE1_GAIN + cloudS2R * CLOUD_STAGE2_GAIN, -4, 4)
    } else if (cfg.bloomSec > 0) {
      // Cloud reverb slow attack bloom (0.28s linear onset): triggered post-predelay,
      // pre-diffusion/FDN so the HW predelay=512 onset includes the full pre-delay.
      const envIn = Math.abs(inL) + Math.abs(inR)
      const bloomIn = cfg.typeIdx === 3 ? Math.abs(pdL) + Math.abs(pdR) : envIn
      if (bloomIn > 0.002) {
        if (this.revCloudTrig <= 0.001) this.revCloudBloom = 0
        this.revCloudTrig = 1
      } else {
        this.revCloudTrig *= 0.99992
      }
      if (this.revCloudTrig > 0.01) {
        this.revCloudBloom = Math.min(1, this.revCloudBloom + 1 / (cfg.bloomSec * sr))
      }
      const b = clamp(this.revCloudBloom, 0.08, 1)
      const gBloom = b * b
      wetL *= gBloom
      wetR *= gBloom
    }
    this.revToneLpL += (wetL - this.revToneLpL) * cfg.toneLpC
    this.revToneLpR += (wetR - this.revToneLpR) * cfg.toneLpC
    let tL = this.revToneLpL
    let tR = this.revToneLpR
    if (cfg.useNormHp) {
      const uL = tL - this.revToneHpZL
      this.revToneHpZL += cfg.hpStep * uL
      tL = cfg.hpNorm * uL
      const uR = tR - this.revToneHpZR
      this.revToneHpZR += cfg.hpStep * uR
      tR = cfg.hpNorm * uR
    } else if (cfg.toneHpC > 0) {
      this.revToneHpL += (tL - this.revToneHpL) * cfg.toneHpC
      this.revToneHpR += (tR - this.revToneHpR) * cfg.toneHpC
      tL -= this.revToneHpL
      tR -= this.revToneHpR
    }
    this.revOutLpL += (tL - this.revOutLpL) * cfg.wetTone
    this.revOutLpR += (tR - this.revOutLpR) * cfg.wetTone
    const finL = Number.isFinite(this.revOutLpL) ? this.revOutLpL : 0
    const finR = Number.isFinite(this.revOutLpR) ? this.revOutLpR : 0
    this.fxOutL = clamp(finL, -4, 4)
    this.fxOutR = clamp(finR, -4, 4)
  }

  prepareStereoFX(prefix, type, rawOut, normOut, mods = null) {
    const ranges = FX_PARAM_RANGES[type]
    if (!ranges) return false
    const keyTable = FX_PARAM_KEYS[prefix]
    const keys = keyTable ? keyTable[type] : null
    for (let i = 0; i < 5; i++) {
      const lo = ranges[i][0]
      const hi = ranges[i][1]
      const span = Math.max(1, hi - lo)
      const k = keys ? keys[i] : `${prefix}${type}param${i + 1}`
      const mod = (mods && i < 2) ? (mods[k] || 0) * span : 0
      const v = clamp(this.p(k, (lo + hi) * 0.5) + mod, lo, hi)
      rawOut[i] = v
      normOut[i] = (v - lo) / span
    }
    return true
  }

  processStereoFX(inL, inR, prefix, lfoStateKey, modBufL, modBufR, modWKey, compKey, holdKey, eqKey, wetOverride = -1, typeOverride = -1, rawArr = null, normArr = null) {
    const type = typeOverride >= 0 ? typeOverride : Math.round(this.p(`${prefix}type`, 0))
    const wet = wetOverride >= 0 ? wetOverride : clamp(this.p(`${prefix}wet`, 0) / 1024, 0, 1)
    if (type === 0 || wet < 0.002) { this.fxOutL = inL; this.fxOutR = inR; return }
    let rArr = rawArr
    let nArr = normArr
    if (!rArr || !nArr) {
      rArr = this.fxScratchRaw
      nArr = this.fxScratchNorm
      if (!this.prepareStereoFX(prefix, type, rArr, nArr)) { this.fxOutL = inL; this.fxOutR = inR; return }
    }
    const st = this.fxState[prefix]
    const sr = this.sr
    let oL = inL
    let oR = inR
    let postEqMixed = false
    const w = this[modWKey]
    const bufLen = modBufL.length

    if (type === 1) {
      // Chorus: stereo modulated delay with 4-point Hermite cubic interpolation (Batch 8F).
      // Batch 6L l_c082_chorus_sine: HW shows clean 16-22 kHz floor (zero imaging) and
      // classic dry+wet stereo anti-phase interference (corr=0.627, S/M=-6.4 dB vs b8e 0.987/-21.7 dB).
      // Batch 8B-W3: param3 Offset is LFO initial phase (+/-180 deg); param4 Feedback is bipolar (center 64).
      const rate = fxRateHz(nArr[0])
      st.chorusLfo = (st.chorusLfo + rate / sr) % 1
      const depthMs = 1.2 + nArr[1] * 6.5
      const baseMs = 8.5 + nArr[1] * 8.0
      const fb = clamp((rArr[3] - 64) / 63, -1, 1) * 0.95
      const stereo = rArr[4] >= 0.5
      const offCyc = nArr[2] - 0.5
      const phL = st.chorusLfo + offCyc
      const phR = phL + (stereo ? 0.5 : 0)
      const tapL = clamp(((baseMs + depthMs * (0.5 + 0.5 * Math.sin(TWO_PI * phL))) * sr) / 1000, 2, bufLen - 3)
      const tapR = clamp(((baseMs + depthMs * (0.5 + 0.5 * Math.sin(TWO_PI * phR))) * sr) / 1000, 2, bufLen - 3)
      const dL = readHermite(modBufL, w, tapL)
      const dR = readHermite(modBufR, w, tapR)
      modBufL[w] = clamp(inL + dL * fb, -3, 3)
      modBufR[w] = clamp(inR + dR * fb, -3, 3)
      this[modWKey] = (w + 1) % bufLen
      oL = (dL + inL) * 0.72
      oR = (dR + inR) * 0.72
    } else if (type === 2) {
      // Flanger: short fractional modulated delay with bipolar feedback
      // Batch 8B-W3: Offset is LFO phase (+/-180 deg); feedback bipolar (center 64) with
      // hardware-inverted comb sense (-u) so positive knob -> negative autocorr peak.
      const rate = fxRateHz(nArr[0])
      st.chorusLfo = (st.chorusLfo + rate / sr) % 1
      const depthMs = 0.4 + nArr[1] * 3.8
      const baseMs = 2.9 + nArr[1] * 2.4
      const fb = clamp((rArr[3] - 64) / 63, -1, 1) * 0.93
      const offCyc = nArr[2] - 0.5
      const phL = st.chorusLfo + offCyc
      const phR = st.chorusLfo + offCyc + (rArr[4] >= 0.5 ? 0.25 : 0)
      const tapL = clamp(((baseMs + depthMs * (0.5 + 0.5 * Math.sin(TWO_PI * phL))) * sr) / 1000, 1, bufLen - 3)
      const tapR = clamp(((baseMs + depthMs * (0.5 + 0.5 * Math.sin(TWO_PI * phR))) * sr) / 1000, 1, bufLen - 3)
      readFracDual(modBufL, w, tapL, st.apL)
      const dL = _fracDual.lin, fL = _fracDual.ap
      readFracDual(modBufR, w, tapR, st.apR)
      const dR = _fracDual.lin, fR = _fracDual.ap
      modBufL[w] = clamp(inL + fL * fb, -3, 3)
      modBufR[w] = clamp(inR + fR * fb, -3, 3)
      this[modWKey] = (w + 1) % bufLen
      oL = (dL * 0.85 + inL * 0.15) * 0.82
      oR = (dR * 0.85 + inR * 0.15) * 0.82
    } else if (type === 3) {
      // Rotary: low drum + high horn LFO Doppler delay / panning (DSP 8G).
      // Upgraded linear readFrac -> 4-point Hermite cubic and recalibrated against HW
      // m_c035_s5a_prefx (corr=0.921, W=-13.8 dB, mRng=2.4 dB) and m_c035_iso_rotary_sine
      // (corr=0.993, W=-24.6 dB, mRng=0.41 dB): quadrature L/R offset (0.25) and tighter
      // delay swing eliminate the ~1.8 ms / C4 half-period anti-phase cancellation.
      const lowRate = fxRateHz(nArr[0])
      const hiRate = fxRateHz(nArr[1]) * 1.5
      st.rotaryLowPhase = (st.rotaryLowPhase + lowRate / sr) % 1
      st.rotaryHiPhase = (st.rotaryHiPhase + hiRate / sr) % 1
      const lowMod = Math.sin(TWO_PI * st.rotaryLowPhase)
      const hiMod = Math.sin(TWO_PI * st.rotaryHiPhase)
      const lowDepth = nArr[2]
      const hiDepth = nArr[3]
      const mixHi = nArr[4]
      const lowMix = 1 - mixHi
      const dMsL = clamp(1.40 + lowMod * 0.80 * lowDepth * lowMix + hiMod * 0.50 * hiDepth * mixHi, 0.05, 7.5)
      const dMsR = clamp(1.40 + Math.sin(TWO_PI * (st.rotaryLowPhase + 0.25)) * 0.80 * lowDepth * lowMix +
        Math.sin(TWO_PI * (st.rotaryHiPhase + 0.25)) * 0.50 * hiDepth * mixHi, 0.05, 7.5)
      const dL = readHermite(modBufL, w, clamp((dMsL * sr) / 1000, 2, bufLen - 3))
      const dR = readHermite(modBufR, w, clamp((dMsR * sr) / 1000, 2, bufLen - 3))
      modBufL[w] = clamp(inL, -3, 3)
      modBufR[w] = clamp(inR, -3, 3)
      this[modWKey] = (w + 1) % bufLen
      const pan = clamp((lowMod * lowDepth * lowMix + hiMod * hiDepth * mixHi) * 1.0, -0.9, 0.9)
      const amp = 0.92 + 0.04 * Math.sin(TWO_PI * (st.rotaryLowPhase + 0.15))
      oL = dL * amp * (0.76 + 0.42 * (0.5 - pan * 0.5))
      oR = dR * amp * (0.76 + 0.42 * (0.5 + pan * 0.5))
    } else if (type === 4) {
      // Phaser: 6-stage first-order allpass chain with feedback
      const rate = fxRateHz(nArr[0])
      st.phaserLfo = (st.phaserLfo + rate / sr) % 1
      // Batch 8B-W3: 10-bit bipolar feedback (0..1024 centered at 512; zero at midpoint).
      // Hardware polarity is inverted relative to the Web allpass loop (negative knob -> positive
      // autocorr peak); the 6-stage allpass needs slightly stronger negative loop gain for symmetry.
      const fbU = clamp((rArr[1] - 512) / 512, -1, 1)
      const fb = fbU > 0 ? -fbU * 0.98 : -fbU * 0.95
      const depth = nArr[2]
      const phase = nArr[3]
      const offset = nArr[4]
      // DSP 8H (verified on Batch 6N A005 s5d_postfx): param4 (Phase 0..127) is the L/R
      // stereo LFO phase difference (p4=64 -> ~180 deg, sweeping LRcorr from +0.83 to -0.69
      // vs HW -0.657), not a common phase offset; param5 (Offset 0..360 deg) shifts both
      // channels' starting LFO phase around a centered midrange frequency (matches HW Cent).
      const baseHz = 900
      const lfoL = Math.sin(TWO_PI * (st.phaserLfo + offset))
      const lfoR = Math.sin(TWO_PI * (st.phaserLfo + offset + phase))
      const fL = clamp(baseHz * Math.pow(2, lfoL * (0.4 + depth * 2.2)), 70, Math.min(9000, sr * 0.35))
      const fR = clamp(baseHz * Math.pow(2, lfoR * (0.4 + depth * 2.2)), 70, Math.min(9000, sr * 0.35))
      const tL = Math.tan(Math.PI * fL / sr)
      const tR = Math.tan(Math.PI * fR / sr)
      const aL = clamp((tL - 1) / (tL + 1), -0.98, 0.98)
      const aR = clamp((tR - 1) / (tR + 1), -0.98, 0.98)
      let xL = clamp(inL + st.phaser.fbL * fb, -3, 3)
      let xR = clamp(inR + st.phaser.fbR * fb, -3, 3)
      for (let i = 0; i < 6; i++) {
        const yL = aL * xL + st.phaser.xL[i] - aL * st.phaser.yL[i]
        st.phaser.xL[i] = xL
        st.phaser.yL[i] = Number.isFinite(yL) ? yL : 0
        xL = st.phaser.yL[i]
        const yR = aR * xR + st.phaser.xR[i] - aR * st.phaser.yR[i]
        st.phaser.xR[i] = xR
        st.phaser.yR[i] = Number.isFinite(yR) ? yR : 0
        xR = st.phaser.yR[i]
      }
      // AC-couple the feedback path (~11 Hz highpass) so resonant feedback cannot amplify DC.
      const fbHpL = xL - st.phaser.dcL
      const fbHpR = xR - st.phaser.dcR
      st.phaser.dcL += 0.0015 * (xL - st.phaser.dcL)
      st.phaser.dcR += 0.0015 * (xR - st.phaser.dcR)
      st.phaser.fbL = clamp(fbHpL, -2, 2)
      st.phaser.fbR = clamp(fbHpR, -2, 2)
      oL = (xL * 0.55 + inL * 0.45) * 1.25
      oR = (xR * 0.55 + inR * 0.45) * 1.25
    } else if (type === 5) {
      // Lo-Fi (DSP 8H recalibrated against Batch 6N B122 s5a + d_fx_5_lofi + DISPLAY_TABLES[29..32]):
      //   - Cutoff D[29] passes 4500 Hz at raw=544 (n=0.531), NOT ~1300 Hz (2.1 oct too low).
      //   - S&H -> SVF order preserved so PWBass (type=1) rolls off 12-22 kHz cleanly while
      //     keeping the 4-12 kHz alias energy inside the band.
      //   - Output trim replaces bogus *0.20 (-14 dB) + 1 dB/step law with HW-matched
      //     -1.6 dB @ p4=67 (B122) and +4.7 dB @ p4=80 (d_fx_5_lofi).
      const cutN = clamp(nArr[0], 0, 1)
      const cutHz = cutN <= 0.531
        ? 160 * Math.pow(4500 / 160, cutN / 0.531)
        : 4500 * Math.pow(20000 / 4500, (cutN - 0.531) / 0.469)
      const Q = 1 + nArr[1] * 11
      const lofiType = Math.round(rArr[2])
      const outDb = rArr[3] - 64
      const gain = clamp(Math.pow(10, (outDb * 0.48 - 3.0) / 20), 0.12, 8)
      const sampRaw = clamp(Math.round(rArr[4]), 1, 16)
      const holdN = Math.max(1, Math.round((sr / 44100) * sampRaw))
      const lf = st.lofi
      lf.cnt++
      let sL = inL
      let sR = inR
      if (lf.cnt >= holdN) {
        lf.cnt = 0
        lf.holdL = inL
        lf.holdR = inR
      } else {
        sL = lf.holdL
        sR = lf.holdR
      }
      sL = tanhApprox(sL * 1.2) / 1.2
      sR = tanhApprox(sR * 1.2) / 1.2
      const k = clamp(1 / Math.max(0.5, Q), 0.08, 2)
      let fL = sL
      let fR = sR
      if (lofiType !== 0) {
        let f = cutHz
        if (lofiType === 2) f *= 1.1
        else if (lofiType === 3) f *= 0.6
        else if (lofiType === 5) f *= 0.45
        svfRun(sL, clamp(f, 40, sr * 0.43), k, sr, lf.fStL, 0)
        const lpL = _svfOut.lp, bpL = _svfOut.bp, hpL = _svfOut.hp
        svfRun(sR, clamp(f, 40, sr * 0.43), k, sr, lf.fStR, 0)
        const lpR = _svfOut.lp, bpR = _svfOut.bp, hpR = _svfOut.hp
        if (lofiType === 1) { fL = lpL; fR = lpR }
        else if (lofiType === 2) { fL = bpL * k * 0.9 + lpL * 0.25; fR = bpR * k * 0.9 + lpR * 0.25 }
        else if (lofiType === 3) { fL = bpL * k * 1.1; fR = bpR * k * 1.1 }
        else if (lofiType === 4) { fL = lpL * 0.55 + hpL * 0.12 + sL * 0.45; fR = lpR * 0.55 + hpR * 0.12 + sR * 0.45 }
        else {
          svfRun(lpL, clamp(f, 40, sr * 0.43), k, sr, lf.fStL, 0)
          fL = _svfOut.lp
          svfRun(lpR, clamp(f, 40, sr * 0.43), k, sr, lf.fStR, 0)
          fR = _svfOut.lp
        }
      }
      oL = fL * gain
      oR = fR * gain
    } else if (type === 6) {
      // Tremolo (Manual p.64, DSP 8I): sine / square LFO shape, stereo L/R Phase centered at
      // raw 180 (0 deg, range -180..+180 deg), and Pitch Mod (p5: 0..127) stereo vibrato delay.
      const rate = fxRateHz(nArr[0]) * 1.48
      st.tremLfo = (st.tremLfo + rate / sr) % 1
      const shape = Math.round(rArr[2])
      const phaseOff = (rArr[3] - 180) / 360
      const sL = Math.sin(TWO_PI * st.tremLfo)
      const sR = Math.sin(TWO_PI * (st.tremLfo + phaseOff))
      const wL = shape === 0 ? sL : sL >= 0 ? 1 : -1
      const wR = shape === 0 ? sR : sR >= 0 ? 1 : -1
      const depth = clamp(nArr[1], 0, 1)
      const gL = 1 - depth * (0.28 + 0.28 * wL)
      const gR = 1 - depth * (0.28 + 0.28 * wR)
      let xL = inL
      let xR = inR
      const pitchMod = clamp(rArr[4] / 127, 0, 1)
      if (pitchMod > 0.0005 && st.trem) {
        const tb = st.trem
        const bL = tb.bufL
        const bR = tb.bufR
        const w = tb.w
        bL[w] = inL
        bR[w] = inR
        const maxD = Math.min(0.003 * sr, 180)
        const dL = clamp(maxD * (1 + 0.85 * sL * pitchMod), 2, 1020)
        const dR = clamp(maxD * (1 + 0.85 * sR * pitchMod), 2, 1020)
        xL = readHermite(bL, w, dL)
        xR = readHermite(bR, w, dR)
        tb.w = (w + 1) & 1023
      }
      oL = xL * gL
      oR = xR * gR
    } else if (type === 7) {
      // 3-band EQ: phase-aligned Linkwitz-Riley 4th-order (LR4+) crossover (shared PreFX & PostFX).
      // Exact DISPLAY_TABLES[33..36]: Lo/Hi 612 -> 0 dB, Mid 360 -> 0 dB,
      // fLo = 32 + 2 * r4 (16->64 .. 500->1032 Hz), fHi = 512 + 16 * r5 (600->10112 .. 1000->16512 Hz).
      // Neutral (Lo=612, Hi=612, Mid=360) sums to exact 0.000 dB flat via 2nd-order allpass on Lo.
      const r1 = rArr[0], r2 = rArr[1], r3 = rArr[2], r4 = rArr[3], r5 = rArr[4]
      const eq = st.eq
      const eqChanged = eq.k1 !== r1 || eq.k2 !== r2 || eq.k3 !== r3 || eq.k4 !== r4 || eq.k5 !== r5
      if (eqChanged) {
        eq.k1 = r1; eq.k2 = r2; eq.k3 = r3; eq.k4 = r4; eq.k5 = r5
        const lowDb = -36 + (r1 / 1020) * 60
        const highDb = -36 + (r2 / 1020) * 60
        const midDb = -36 + (r3 / 600) * 60
        eq.gL = Math.pow(10, lowDb / 20)
        eq.gH = Math.pow(10, highDb / 20)
        eq.gM = Math.pow(10, midDb / 20)
        const fLo = clamp(32 + 2 * r4, 30, sr * 0.40)
        const fHi = clamp(Math.max(fLo * 1.15, 512 + 16 * r5), 200, sr * 0.44)
        eq.lpLoC = biquadBw2LP(fLo, sr)
        eq.hpLoC = biquadBw2HP(fLo, sr)
        eq.lpHiC = biquadBw2LP(fHi, sr)
        eq.hpHiC = biquadBw2HP(fHi, sr)
        eq.apHiC = biquadAp2(fHi, sr)
      }
      const loL = biquadRun(eq.apHiC, eq.apL, biquadRun(eq.lpLoC, eq.lo2L, biquadRun(eq.lpLoC, eq.lo1L, inL)))
      const mhL = biquadRun(eq.hpLoC, eq.hp2L, biquadRun(eq.hpLoC, eq.hp1L, inL))
      const mdL = biquadRun(eq.lpHiC, eq.ml2L, biquadRun(eq.lpHiC, eq.ml1L, mhL))
      const hiL = biquadRun(eq.hpHiC, eq.mh2L, biquadRun(eq.hpHiC, eq.mh1L, mhL))
      const loR = biquadRun(eq.apHiC, eq.apR, biquadRun(eq.lpLoC, eq.lo2R, biquadRun(eq.lpLoC, eq.lo1R, inR)))
      const mhR = biquadRun(eq.hpLoC, eq.hp2R, biquadRun(eq.hpLoC, eq.hp1R, inR))
      const mdR = biquadRun(eq.lpHiC, eq.ml2R, biquadRun(eq.lpHiC, eq.ml1R, mhR))
      const hiR = biquadRun(eq.hpHiC, eq.mh2R, biquadRun(eq.hpHiC, eq.mh1R, mhR))
      if (prefix === 'postfx' && wet < 1) {
        // DSP 8Q (verified on DR H128 white-noise sweep, neutral wet=0..1024 flat within ±0.5 dB):
        // hardware does NOT mix raw dry with the allpass-rotated LR4+ wet output (which comb-notches
        // ~-18.9 dB at fLo/fHi). Phase-align dry to the same LR4+ band sum
        // (lo+md+hi = AP2(fLo)*AP2(fHi)) and linearly crossfade it with the EQ output.
        // Equivalent to per-band effective gains eg = (1-wet) + wet*0.95*g, cached per wet/param
        // change (zero per-sample pow overhead). wet=0 is exact bypass via early return;
        // wet=1 takes the original LR4+ path below (exact old output).
        if (eqChanged || eq.wKey !== wet) {
          eq.wKey = wet
          const dry = 1 - wet
          const wetG = wet * 0.95
          eq.egL = dry + wetG * eq.gL
          eq.egM = dry + wetG * eq.gM
          eq.egH = dry + wetG * eq.gH
        }
        oL = loL * eq.egL + mdL * eq.egM + hiL * eq.egH
        oR = loR * eq.egL + mdR * eq.egM + hiR * eq.egH
        postEqMixed = true
      } else {
        oL = (loL * eq.gL + mdL * eq.gM + hiL * eq.gH) * 0.95
        oR = (loR * eq.gL + mdR * eq.gM + hiR * eq.gH) * 0.95
      }
    } else if (type === 8) {
      // Compressor: ratio / threshold dB / attack ms / release ms / output dB (HW makeup calibrated)
      const ratio = clamp(1 + ((rArr[0] - 51) / (1020 - 51)) * 19, 1, 20)
      const threshDb = clamp(-64 + (rArr[1] / 1024) * 64, -64, 0)
      const attackMs = clamp(rArr[2], 1, 400)
      const releaseMs = clamp(rArr[3], 5, 560)
      // DSP 8K (verified on HW A006 A-B=-0.06 dB steady / 0.00 dB tail, A005 s5a-s4=-0.77 dB,
      // d_fx_8_comp & j_fxwn_8_comp p5=256): factory neutral Output=128 (fxPresets.ts) is unity (0 dB),
      // and detector reference is -18 dB relative to Web internal bus.
      const outGain = clamp(rArr[4] / 128, 0, 4)
      const comp = st.comp
      const lvl = Math.max(Math.abs(inL), Math.abs(inR))
      const atkC = Math.exp(-1 / ((attackMs / 1000) * sr))
      const relC = Math.exp(-1 / ((releaseMs / 1000) * sr))
      if (comp.env < 1e-4 && lvl > 1e-4) comp.env = lvl
      else if (lvl > comp.env) {
        const c = lvl > comp.env * 1.4 ? Math.min(atkC, Math.exp(-1 / (0.0005 * sr))) : atkC
        comp.env = lvl + (comp.env - lvl) * c
      } else comp.env = lvl + (comp.env - lvl) * relC
      if (!Number.isFinite(comp.env)) comp.env = 0
      const envDb = 20 * Math.log10(Math.max(comp.env, 1e-6)) - 18
      let grDb = 0
      if (envDb > threshDb) grDb = -(1 - 1 / ratio) * (envDb - threshDb)
      const gain = Math.pow(10, grDb / 20) * outGain
      oL = inL * gain
      oR = inR * gain
    } else if (type === 9) {
      // Distortion: soft/hard curve blend, asym bias, bipolar tone (LP @ 0 / bypass @ 512 /
      // HP + 0.065 floor @ 1024), output level.
      // Batch 6H+6I HW-calibrated Distortion tone (Post-Clip linear 1-pole TPT):
      //   t=0 -> LP1 900 Hz; t=256 -> LP1 3460 Hz; t=512 -> bypass;
      //   t=768 -> HP1 316 Hz, a=0.0325; t=1024 -> HP1 10000 Hz, a=0.065 (-23.74 dB).
      // Batch 6K P1: high-drive curve calibration (no 2x OS; alias already within <=3 dB of HW).
      const dn = nArr[0]
      const drive = 1 + dn * 15 + Math.pow(dn, 4) * 42
      const tone = clamp(nArr[1], 0, 1)
      const asym = (rArr[2] - 64) / 64
      const curve = clamp(rArr[3] / 128, 0, 1)
      const outDb = clamp(-36 + (rArr[4] / 600) * 60, -36, 24)
      const td = clamp((dn - 0.25) / 0.75, 0, 1)
      const outGain = Math.pow(10, (outDb - 6.7 * Math.pow(td, 0.78)) / 20)
      const bias = asym * 0.28
      const dL = distortShape(inL, drive, bias, curve)
      const dR = distortShape(inR, drive, bias, curve)
      const ds = st.distort
      const tKey = Math.round(tone * 4096)
      if (tKey !== ds.lastKey) {
        ds.lastKey = tKey
        const bt = (tone - 0.5) * 2
        if (bt < -0.002) {
          const fc = Math.min(sr * 0.48, 900 * Math.pow(13300 / 900, 1 + bt))
          const k = Math.tan((Math.PI * fc) / sr)
          ds.lastG = k / (1 + k)
          ds.lastA = 1
          ds.lastMode = 1
        } else if (bt > 0.002) {
          const fc = Math.min(sr * 0.48, 10 * Math.pow(1000, bt))
          const k = Math.tan((Math.PI * fc) / sr)
          ds.lastG = k / (1 + k)
          ds.lastA = 0.065 * bt
          ds.lastMode = 2
        } else {
          ds.lastG = 0
          ds.lastA = 1
          ds.lastMode = 0
        }
      }
      let fL = dL
      let fR = dR
      if (ds.lastMode === 1) {
        const g = ds.lastG
        const vL = (dL - ds.toneL) * g
        fL = vL + ds.toneL
        ds.toneL = fL + vL
        const vR = (dR - ds.toneR) * g
        fR = vR + ds.toneR
        ds.toneR = fR + vR
      } else if (ds.lastMode === 2) {
        const g = ds.lastG
        const a = ds.lastA
        const vL = (dL - ds.hpL) * g
        const lpL = vL + ds.hpL
        ds.hpL = lpL + vL
        fL = a * lpL + (dL - lpL)
        const vR = (dR - ds.hpR) * g
        const lpR = vR + ds.hpR
        ds.hpR = lpR + vR
        fR = a * lpR + (dR - lpR)
      }
      oL = fL * outGain * 0.48
      oR = fR * outGain * 0.48
    }

    if (!Number.isFinite(oL)) oL = 0
    if (!Number.isFinite(oR)) oR = 0
    oL = clamp(oL, -4, 4)
    oR = clamp(oR, -4, 4)
    let outL, outR
    if (postEqMixed) {
      outL = oL
      outR = oR
    } else {
      // DSP 9M: Chorus (type === 1) shares Distortion's HW-calibrated dry taper and uses
      // quadratic wetEff = wet^2 (batch-9m-isol-hw chorus_wet325_nom7: S/M -28.1 vs HW -28.2 dB,
      // corr 0.9970 vs HW 0.9974; wet=1.0 stays bit-exact for Batch 6L l_c082_chorus_sine).
      const dry = type === 9 || type === 1
        ? Math.pow(Math.max(0, Math.cos(wet * Math.PI * 0.5)), 0.72)
        : (1 - wet)
      const wetEff = type === 9 ? Math.pow(wet, 2.148) : (type === 1 ? wet * wet : wet)
      outL = inL * dry + oL * wetEff
      outR = inR * dry + oR * wetEff
    }
    this.fxOutL = Number.isFinite(outL) ? clamp(outL, -4, 4) : 0
    this.fxOutR = Number.isFinite(outR) ? clamp(outR, -4, 4) : 0
  }

  process(inputs, outputs) {
    const out = outputs[0]
    if (!out || out.length === 0) return true
    const outL = out[0]
    const outR = out[1] || out[0]
    const block = outL.length
    const sr = this.sr

    if (this.paramDirty) this.rebuildParamCache()
    if (this.hasGlobalModMatrix) this.evalGlobalMods()
    const snap = this.snap
    const gm = this.globalMods

    const f1Type = snap.f1Type
    const f1VowelOrder = snap.f1VowelOrder
    const f1PreDrive = snap.f1PreDrive
    const f2Type = snap.f2Type
    const routing = snap.routing
    const useF2Serial = routing < 0.999
    // Batch 8F (verified on real HW B082 A/B): mixer*filterratio always splits each channel
    // between F1 (1-fr) and F2 (fr) even in Series mode (routing=0).
    // DSP 9K P0: in Parallel mode (routing=1) with all filterratio=0 (e.g. solo F1 / diag-12 A057),
    // stay on the parallel path instead of silently falling back to Series F1 -> F2.
    const useF2Par = routing >= 0.999 || snap.fr1 > 0.001 || snap.fr2 > 0.001 || snap.fr3 > 0.001 || snap.frN > 0.001 || snap.frR > 0.001

    const dlyWet = clamp(snap.dlyWetBase + (gm.delaywet || 0), 0, 1)
    const dlyType = snap.dlyType
    const dlyTimeSec = snap.dlyBpmSync
      ? clamp(beatsToSec(SYNC_DELAY_BEATS[clamp(Math.round(snap.dlyTimeOn + (gm.delaytimesyncon || 0) * (SYNC_DELAY_BEATS.length - 1)), 0, SYNC_DELAY_BEATS.length - 1)], snap.bpm), 0.015, 2.5)
      : clamp(delayTimeNormToSec(clamp(snap.dlyTimeOff + (gm.delaytimesyncoff || 0) * 1024, 0, 1024)), 0.001, 3.0)
    const dlyFb = clamp(snap.dlyFbBase + (gm.delayfeedback || 0), 0, 0.96)
    const dlyFeedTone = clamp(snap.dlyFeedToneBase + (gm.delayfeedtone || 0), 0, 1)
    const dlyWetTone = clamp(snap.dlyWetToneBase + (gm.delaywettone || 0), 0, 1)
    const dlyCfg = this.dlyCfgObj
    dlyCfg.wet = dlyWet
    // HW-calibrated Delay dry attenuation: wet=0->1.000, wet=0.322->0.908 (-0.84 dB vs HW -0.88 dB),
    // wet=0.500->0.779 (-2.17 dB vs HW -2.12 dB), wet=1.000->0.000.
    dlyCfg.dryGain = Math.pow(Math.max(0, Math.cos(dlyWet * Math.PI * 0.5)), 0.72)
    // Batch 6H+6I+6J HW-calibrated Delay wetGain (3-point RMSE 0.280 dB):
    //   wet=0.500 -> 0.217 vs HW 0.223 (-0.24 dB)
    //   wet=0.650 -> 0.381 vs HW 0.365 (+0.39 dB)
    //   wet=1.000 -> 0.961 vs HW 0.978 (-0.15 dB)
    dlyCfg.wetGain = 0.961 * Math.pow(dlyWet, 2.148)
    dlyCfg.type = dlyType
    dlyCfg.delaySamples = clamp(dlyTimeSec * sr, 2, this.dlyL.length - 4)
    dlyCfg.fb = dlyFb
    dlyCfg.fbLp = clamp(0.03 + dlyFeedTone * 0.94, 0.02, 0.98)
    dlyCfg.wetLp = clamp(0.03 + dlyWetTone * 0.94, 0.02, 0.98)
    dlyCfg.smCoeff = this.dlySmCoeff
    this.dlyCfg = dlyCfg
    this.updateDelayFeedTone(dlyFeedTone)
    this.updateDelayWetTone(dlyWetTone)

    const revWetRaw = clamp(snap.revWetBase + (gm.reverbwet || 0), 0, 1)
    const revWet = lerpAnchors(R_W, 4 * revWetRaw)
    const revDry = lerpAnchors(R_D, 4 * revWetRaw)
    if (revWetRaw > 0.002) {
      this.prepareReverb(
        snap.revType,
        clamp(snap.revTimeBase + (gm.reverbtime || 0) * 1024, 0, 1024),
        clamp(snap.revHiBase + (gm.reverbhidamp || 0) * 1024, 0, 1024),
        clamp(snap.revLoBase + (gm.reverblodamp || 0) * 1024, 0, 1024),
        clamp(snap.revToneBase + (gm.reverbtone || 0) * 1024, 0, 1024),
        snap.revPreBase,
      )
    }
    const preFxWet = clamp(snap.preFxWetBase + (gm.prefxwet || 0), 0, 1)
    const usePreFx = snap.preFxType !== 0 && preFxWet >= 0.002 && this.prepareStereoFX('prefx', snap.preFxType, this.preFxRaw, this.preFxNorm, gm)
    const postFxWet = clamp(snap.postFxWetBase + (gm.postfxwet || 0), 0, 1)
    const usePostFx = snap.postFxType !== 0 && postFxWet >= 0.002 && this.prepareStereoFX('postfx', snap.postFxType, this.postFxRaw, this.postFxNorm, gm)

    const smFreq = this.smCoeff.freq
    const smScan = this.smCoeff.scan
    const smFilter = this.smCoeff.filter
    const smFilterP = this.smCoeff.filterParam
    const smMix = this.smCoeff.mix
    const smPan = this.smCoeff.pan
    const smAmp = this.smCoeff.amp
    const hasMixerPan = snap.hasMixerPan
    const oscOut = this.oscOut
    const osc0 = snap.osc[0], osc1 = snap.osc[1], osc2 = snap.osc[2]
    const mut0 = snap.mut[0], mut1 = snap.mut[1], mut2 = snap.mut[2], mut3 = snap.mut[3]
    const noiseType = snap.noiseType
    const rSrc1 = snap.rSrc1
    const rSrc2 = snap.rSrc2
    const mixActiveR = snap.mixR > 0.001 || this.activeMods.length > 0 || this.activeMacros.length > 0
    const mixActiveN = snap.mixN > 0.001 || (mixActiveR && (rSrc1 === 3 || rSrc2 === 3)) || this.activeMods.length > 0 || this.activeMacros.length > 0
    const outTrim = this.masterGain * OUTPUT_TRIM
    const voices = this.voices
    const voiceLimit = this.voiceLimit

    const warmTarget = snap.warmMode === true
    if (warmTarget !== this.warmActive) {
      this.warmActive = warmTarget
      if (this.silentBlocks >= 2) {
        this.warmZ1L = 0; this.warmZ2L = 0; this.warmZ1R = 0; this.warmZ2R = 0
        this.warmMixCur = warmTarget ? 1 : 0
        this.warmFadeFrom = this.warmMixCur
        this.warmFadeTo = this.warmMixCur
        this.warmFadeLeft = 0
      } else {
        if (this.warmMixCur <= 0) {
          this.warmZ1L = 0; this.warmZ2L = 0; this.warmZ1R = 0; this.warmZ2R = 0
        }
        this.warmFadeFrom = this.warmMixCur
        this.warmFadeTo = warmTarget ? 1 : 0
        this.warmFadeLeft = this.warmFadeTotal
      }
    }

    let localPeak = 0
    let resetZeroRemainder = false

    for (let i = 0; i < block; i++) {
      if (this.ctrlCount <= 0) {
        this.updateControlRate(CTRL_BLOCK / sr)
        this.ctrlCount = CTRL_BLOCK
      }
      this.ctrlCount--
      if (resetZeroRemainder) {
        outL[i] = 0
        if (outR !== outL) outR[i] = 0
        continue
      }

      let busL = 0
      let busR = 0
      let activeCount = 0

      for (let vi = 0; vi < voiceLimit; vi++) {
        const v = voices[vi]
        if (!v.active || !v.ctrlReady) continue
        activeCount++
        let ampGain = v.ampGainCur
        if (v.ampGainRem > 0) {
          ampGain += v.ampGainStep
          v.ampGainRem--
          v.ampGainCur = ampGain
        }
        const sv = v.smValue
        const si = v.smInit

        // OSC 1
        let dt0 = v.ctrlOscDtT[0]
        if (!si[0]) { si[0] = 1; sv[0] = dt0 } else { dt0 = sv[0] + (dt0 - sv[0]) * smFreq; sv[0] = dt0 }
        let ph0 = v.oscPhase[0] + dt0
        if (ph0 >= 1) ph0 -= Math.floor(ph0)
        v.oscPhase[0] = ph0
        let scan0 = 0
        if (osc0.mode === 1) {
          const t = v.ctrlOscScanT[0]
          if (!si[3]) { si[3] = 1; sv[3] = t; scan0 = t } else { scan0 = sv[3] + (t - sv[3]) * smScan; sv[3] = scan0 }
        }
        const wIdx0 = v.ctrlOscWIdxT[0]
        const hi0 = osc0.bit === 0 && osc0.mode === 0 && (wIdx0 === 3 || wIdx0 === 4) &&
          v.ctrlMutWetT[0] < 0.002 && v.ctrlMutWetT[1] < 0.002 &&
          (!si[SM_MUT_WET] || sv[SM_MUT_WET] < 0.002) && (!si[SM_MUT_WET + 1] || sv[SM_MUT_WET + 1] < 0.002)
        let s0 = this.sampleOscCached(osc0, dt0, ph0, 1, scan0, wIdx0, hi0)
        // RingMod Osc1 tap is pre-Mutant, post-BitRedux (verified on HW batch-9e-probes-hw).
        let rawS0 = Number.isFinite(s0) ? s0 : 0
        if (osc0.bit > 0) rawS0 = applyBitReduction(rawS0, osc0.bit)
        if (!Number.isFinite(rawS0)) rawS0 = 0
        s0 = this.applyMutant(s0, ph0, dt0, 1, v, osc0, scan0, mut0, v.ctrlMutDepthT[0], v.ctrlMutWetT[0], wIdx0)
        s0 = this.applyMutant(s0, ph0, dt0, 2, v, osc0, scan0, mut1, v.ctrlMutDepthT[1], v.ctrlMutWetT[1], wIdx0, mut0)
        if (osc0.bit > 0) s0 = applyBitReduction(s0, osc0.bit)
        if (!Number.isFinite(s0)) s0 = 0
        v.lastOsc[0] = s0
        oscOut[0] = s0

        // OSC 2
        let dt1 = v.ctrlOscDtT[1]
        if (!si[1]) { si[1] = 1; sv[1] = dt1 } else { dt1 = sv[1] + (dt1 - sv[1]) * smFreq; sv[1] = dt1 }
        let ph1 = v.oscPhase[1] + dt1
        if (ph1 >= 1) ph1 -= Math.floor(ph1)
        v.oscPhase[1] = ph1
        let scan1 = 0
        if (osc1.mode === 1) {
          const t = v.ctrlOscScanT[1]
          if (!si[4]) { si[4] = 1; sv[4] = t; scan1 = t } else { scan1 = sv[4] + (t - sv[4]) * smScan; sv[4] = scan1 }
        }
        const wIdx1 = v.ctrlOscWIdxT[1]
        const hi1 = osc1.bit === 0 && osc1.mode === 0 && (wIdx1 === 3 || wIdx1 === 4) &&
          v.ctrlMutWetT[2] < 0.002 && v.ctrlMutWetT[3] < 0.002 &&
          (!si[SM_MUT_WET + 2] || sv[SM_MUT_WET + 2] < 0.002) && (!si[SM_MUT_WET + 3] || sv[SM_MUT_WET + 3] < 0.002)
        let s1 = this.sampleOscCached(osc1, dt1, ph1, 1, scan1, wIdx1, hi1)
        // RingMod Osc2 tap is pre-Mutant, post-BitRedux (verified on HW batch-9e-probes-hw).
        let rawS1 = Number.isFinite(s1) ? s1 : 0
        if (osc1.bit > 0) rawS1 = applyBitReduction(rawS1, osc1.bit)
        if (!Number.isFinite(rawS1)) rawS1 = 0
        s1 = this.applyMutant(s1, ph1, dt1, 3, v, osc1, scan1, mut2, v.ctrlMutDepthT[2], v.ctrlMutWetT[2], wIdx1)
        s1 = this.applyMutant(s1, ph1, dt1, 4, v, osc1, scan1, mut3, v.ctrlMutDepthT[3], v.ctrlMutWetT[3], wIdx1, mut2)
        if (osc1.bit > 0) s1 = applyBitReduction(s1, osc1.bit)
        if (!Number.isFinite(s1)) s1 = 0
        v.lastOsc[1] = s1
        oscOut[1] = s1

        // OSC 3
        let dt2 = v.ctrlOscDtT[2]
        if (!si[2]) { si[2] = 1; sv[2] = dt2 } else { dt2 = sv[2] + (dt2 - sv[2]) * smFreq; sv[2] = dt2 }
        let ph2 = v.oscPhase[2] + dt2
        if (ph2 >= 1) ph2 -= Math.floor(ph2)
        v.oscPhase[2] = ph2
        let scan2 = 0
        if (osc2.mode === 1) {
          const t = v.ctrlOscScanT[2]
          if (!si[5]) { si[5] = 1; sv[5] = t; scan2 = t } else { scan2 = sv[5] + (t - sv[5]) * smScan; sv[5] = scan2 }
        }
        const wIdx2 = v.ctrlOscWIdxT[2]
        const hi2 = osc2.bit === 0 && osc2.mode === 0 && (wIdx2 === 3 || wIdx2 === 4)
        let s2 = this.sampleOscCached(osc2, dt2, ph2, 1, scan2, wIdx2, hi2)
        if (osc2.bit > 0) s2 = applyBitReduction(s2, osc2.bit)
        if (!Number.isFinite(s2)) s2 = 0
        v.lastOsc[2] = s2
        oscOut[2] = s2

        const nSig = mixActiveN ? v.noise.sample(noiseType) : 0
        v.lastNoise = nSig
        let rSig = 0
        if (mixActiveR) {
          const rt = v.ctrlRingDepthT
          let rDepth = rt
          if (!si[SM_RING_DEPTH]) { si[SM_RING_DEPTH] = 1; sv[SM_RING_DEPTH] = rt }
          else { rDepth = sv[SM_RING_DEPTH] + (rt - sv[SM_RING_DEPTH]) * smMix; sv[SM_RING_DEPTH] = rDepth }
          // CHOICE_TABLES[33] / Manual p.41: 0..2=Osc1..3 (pre-Mutant, post-BitRedux), 3=Noise, 4..7=Mutant1..4, 8..9=ModIn1..2 (0 offline).
          const a = rSrc1 === 0 ? rawS0 : rSrc1 === 1 ? rawS1 : rSrc1 === 2 ? s2
            : rSrc1 === 3 ? nSig : (rSrc1 >= 4 && rSrc1 <= 7) ? v.mutOut[rSrc1 - 4] : 0
          const b = rSrc2 === 0 ? rawS0 : rSrc2 === 1 ? rawS1 : rSrc2 === 2 ? s2
            : rSrc2 === 3 ? nSig : (rSrc2 >= 4 && rSrc2 <= 7) ? v.mutOut[rSrc2 - 4] : 0
          const bleed = (1 - rDepth) * 0.28 * Math.min(1, rDepth * 8)
          rSig = a * (b * rDepth + bleed) * 1.71
        }
        v.lastRing = rSig

        const mx = v.ctrlMixT
        let v1 = mx[0]; if (!si[SM_MIX_V1]) { si[SM_MIX_V1] = 1; sv[SM_MIX_V1] = v1 } else { v1 = sv[SM_MIX_V1] + (v1 - sv[SM_MIX_V1]) * smMix; sv[SM_MIX_V1] = v1 }
        let v2 = mx[1]; if (!si[SM_MIX_V2]) { si[SM_MIX_V2] = 1; sv[SM_MIX_V2] = v2 } else { v2 = sv[SM_MIX_V2] + (v2 - sv[SM_MIX_V2]) * smMix; sv[SM_MIX_V2] = v2 }
        let v3 = mx[2]; if (!si[SM_MIX_V3]) { si[SM_MIX_V3] = 1; sv[SM_MIX_V3] = v3 } else { v3 = sv[SM_MIX_V3] + (v3 - sv[SM_MIX_V3]) * smMix; sv[SM_MIX_V3] = v3 }
        let vN = mx[3]; if (!si[SM_MIX_VN]) { si[SM_MIX_VN] = 1; sv[SM_MIX_VN] = vN } else { vN = sv[SM_MIX_VN] + (vN - sv[SM_MIX_VN]) * smMix; sv[SM_MIX_VN] = vN }
        let vR = mx[4]; if (!si[SM_MIX_VR]) { si[SM_MIX_VR] = 1; sv[SM_MIX_VR] = vR } else { vR = sv[SM_MIX_VR] + (vR - sv[SM_MIX_VR]) * smMix; sv[SM_MIX_VR] = vR }

        let f1Hz = v.ctrlF1HzT; if (!si[SM_F1_HZ]) { si[SM_F1_HZ] = 1; sv[SM_F1_HZ] = f1Hz } else { f1Hz = sv[SM_F1_HZ] + (f1Hz - sv[SM_F1_HZ]) * smFilter; sv[SM_F1_HZ] = f1Hz }
        let f1Res = v.ctrlF1ResT; if (!si[SM_F1_RES]) { si[SM_F1_RES] = 1; sv[SM_F1_RES] = f1Res } else { f1Res = sv[SM_F1_RES] + (f1Res - sv[SM_F1_RES]) * smFilterP; sv[SM_F1_RES] = f1Res }
        let f1Drv = v.ctrlF1DrvT; if (!si[SM_F1_DRV]) { si[SM_F1_DRV] = 1; sv[SM_F1_DRV] = f1Drv } else { f1Drv = sv[SM_F1_DRV] + (f1Drv - sv[SM_F1_DRV]) * smFilterP; sv[SM_F1_DRV] = f1Drv }
        const f1Spec = v.ctrlF1SpecT

        let f2Hz = v.ctrlF2HzT; if (!si[SM_F2_HZ]) { si[SM_F2_HZ] = 1; sv[SM_F2_HZ] = f2Hz } else { f2Hz = sv[SM_F2_HZ] + (f2Hz - sv[SM_F2_HZ]) * smFilter; sv[SM_F2_HZ] = f2Hz }
        let f2Res = v.ctrlF2ResT; if (!si[SM_F2_RES]) { si[SM_F2_RES] = 1; sv[SM_F2_RES] = f2Res } else { f2Res = sv[SM_F2_RES] + (f2Res - sv[SM_F2_RES]) * smFilterP; sv[SM_F2_RES] = f2Res }
        let f2Morph = v.ctrlF2MorphT; if (!si[SM_F2_MORPH]) { si[SM_F2_MORPH] = 1; sv[SM_F2_MORPH] = f2Morph } else { f2Morph = sv[SM_F2_MORPH] + (f2Morph - sv[SM_F2_MORPH]) * smFilterP; sv[SM_F2_MORPH] = f2Morph }

        let ampLvl = v.ctrlAmpLvlT
        if (!si[SM_AMP_LVL]) { si[SM_AMP_LVL] = 1; sv[SM_AMP_LVL] = ampLvl }
        else { ampLvl = sv[SM_AMP_LVL] + (ampLvl - sv[SM_AMP_LVL]) * smAmp; sv[SM_AMP_LVL] = ampLvl }

        if (!hasMixerPan) {
          const mix = (s0 * v1 + s1 * v2 + s2 * v3 + nSig * vN + rSig * vR) * 0.36
          let filtered
          if (!useF2Par) {
            const f1Out = v.f1L.processF1(mix, f1Type, f1Hz, f1Res, f1Drv, sr, f1PreDrive, f1Spec, v.ctrlF1CutN, f1VowelOrder)
            filtered = v.f2L.processF2(f1Out, f2Type, f2Hz, f2Res, f2Morph, sr)
          } else {
            // Hardware parallel mode routes each mixer channel by mixer*filterratio (0=F1, 1=F2)
            const mixF1 = (s0 * v1 * (1 - snap.fr1) + s1 * v2 * (1 - snap.fr2) + s2 * v3 * (1 - snap.fr3) + nSig * vN * (1 - snap.frN) + rSig * vR * (1 - snap.frR)) * 0.36
            const mixF2 = (s0 * v1 * snap.fr1 + s1 * v2 * snap.fr2 + s2 * v3 * snap.fr3 + nSig * vN * snap.frN + rSig * vR * snap.frR) * 0.36
            const f1Out = v.f1L.processF1(mixF1, f1Type, f1Hz, f1Res, f1Drv, sr, f1PreDrive, f1Spec, v.ctrlF1CutN, f1VowelOrder)
            const f2Par = (Math.abs(mixF2) > 1e-7 || Math.abs(v.f2R.ic1eq) > 1e-7 || Math.abs(v.f2R.ic2eq) > 1e-7)
              ? v.f2R.processF2(mixF2, f2Type, f2Hz, f2Res, f2Morph, sr)
              : 0
            if (!useF2Serial) {
              filtered = f1Out + f2Par
            } else {
              const f2Serial = v.f2L.processF2(f1Out, f2Type, f2Hz, f2Res, f2Morph, sr)
              filtered = f2Serial * (1 - routing) + f1Out * routing + f2Par
            }
          }
          const amp = filtered * ampGain * ampLvl
          busL += amp * v.ctrlGL
          busR += amp * v.ctrlGR
        } else {
          const pLT = v.ctrlMixPanLT
          const pRT = v.ctrlMixPanRT
          let pL0 = pLT[0]; if (!si[SM_MIX_PAN_L]) { si[SM_MIX_PAN_L] = 1; sv[SM_MIX_PAN_L] = pL0 } else { pL0 = sv[SM_MIX_PAN_L] + (pL0 - sv[SM_MIX_PAN_L]) * smPan; sv[SM_MIX_PAN_L] = pL0 }
          let pL1 = pLT[1]; if (!si[SM_MIX_PAN_L + 1]) { si[SM_MIX_PAN_L + 1] = 1; sv[SM_MIX_PAN_L + 1] = pL1 } else { pL1 = sv[SM_MIX_PAN_L + 1] + (pL1 - sv[SM_MIX_PAN_L + 1]) * smPan; sv[SM_MIX_PAN_L + 1] = pL1 }
          let pL2 = pLT[2]; if (!si[SM_MIX_PAN_L + 2]) { si[SM_MIX_PAN_L + 2] = 1; sv[SM_MIX_PAN_L + 2] = pL2 } else { pL2 = sv[SM_MIX_PAN_L + 2] + (pL2 - sv[SM_MIX_PAN_L + 2]) * smPan; sv[SM_MIX_PAN_L + 2] = pL2 }
          let pL3 = pLT[3]; if (!si[SM_MIX_PAN_L + 3]) { si[SM_MIX_PAN_L + 3] = 1; sv[SM_MIX_PAN_L + 3] = pL3 } else { pL3 = sv[SM_MIX_PAN_L + 3] + (pL3 - sv[SM_MIX_PAN_L + 3]) * smPan; sv[SM_MIX_PAN_L + 3] = pL3 }
          let pL4 = pLT[4]; if (!si[SM_MIX_PAN_L + 4]) { si[SM_MIX_PAN_L + 4] = 1; sv[SM_MIX_PAN_L + 4] = pL4 } else { pL4 = sv[SM_MIX_PAN_L + 4] + (pL4 - sv[SM_MIX_PAN_L + 4]) * smPan; sv[SM_MIX_PAN_L + 4] = pL4 }
          let pR0 = pRT[0]; if (!si[SM_MIX_PAN_R]) { si[SM_MIX_PAN_R] = 1; sv[SM_MIX_PAN_R] = pR0 } else { pR0 = sv[SM_MIX_PAN_R] + (pR0 - sv[SM_MIX_PAN_R]) * smPan; sv[SM_MIX_PAN_R] = pR0 }
          let pR1 = pRT[1]; if (!si[SM_MIX_PAN_R + 1]) { si[SM_MIX_PAN_R + 1] = 1; sv[SM_MIX_PAN_R + 1] = pR1 } else { pR1 = sv[SM_MIX_PAN_R + 1] + (pR1 - sv[SM_MIX_PAN_R + 1]) * smPan; sv[SM_MIX_PAN_R + 1] = pR1 }
          let pR2 = pRT[2]; if (!si[SM_MIX_PAN_R + 2]) { si[SM_MIX_PAN_R + 2] = 1; sv[SM_MIX_PAN_R + 2] = pR2 } else { pR2 = sv[SM_MIX_PAN_R + 2] + (pR2 - sv[SM_MIX_PAN_R + 2]) * smPan; sv[SM_MIX_PAN_R + 2] = pR2 }
          let pR3 = pRT[3]; if (!si[SM_MIX_PAN_R + 3]) { si[SM_MIX_PAN_R + 3] = 1; sv[SM_MIX_PAN_R + 3] = pR3 } else { pR3 = sv[SM_MIX_PAN_R + 3] + (pR3 - sv[SM_MIX_PAN_R + 3]) * smPan; sv[SM_MIX_PAN_R + 3] = pR3 }
          let pR4 = pRT[4]; if (!si[SM_MIX_PAN_R + 4]) { si[SM_MIX_PAN_R + 4] = 1; sv[SM_MIX_PAN_R + 4] = pR4 } else { pR4 = sv[SM_MIX_PAN_R + 4] + (pR4 - sv[SM_MIX_PAN_R + 4]) * smPan; sv[SM_MIX_PAN_R + 4] = pR4 }

          const s0L = s0 * v1 * pL0, s0R = s0 * v1 * pR0
          const s1L = s1 * v2 * pL1, s1R = s1 * v2 * pR1
          const s2L = s2 * v3 * pL2, s2R = s2 * v3 * pR2
          const nL = nSig * vN * pL3, nR = nSig * vN * pR3
          const rL = rSig * vR * pL4, rR = rSig * vR * pR4
          let filteredL, filteredR
          if (!useF2Par) {
            const mixL = (s0L + s1L + s2L + nL + rL) * 0.36
            const mixR = (s0R + s1R + s2R + nR + rR) * 0.36
            const f1OutL = v.f1L.processF1(mixL, f1Type, f1Hz, f1Res, f1Drv, sr, f1PreDrive, f1Spec, v.ctrlF1CutN, f1VowelOrder)
            filteredL = v.f2L.processF2(f1OutL, f2Type, f2Hz, f2Res, f2Morph, sr)
            const f1OutR = v.f1R.processF1(mixR, f1Type, f1Hz, f1Res, f1Drv, sr, f1PreDrive, f1Spec, v.ctrlF1CutN, f1VowelOrder)
            filteredR = v.f2SerialR.processF2(f1OutR, f2Type, f2Hz, f2Res, f2Morph, sr)
          } else {
            const mixF1L = (s0L * (1 - snap.fr1) + s1L * (1 - snap.fr2) + s2L * (1 - snap.fr3) + nL * (1 - snap.frN) + rL * (1 - snap.frR)) * 0.36
            const mixF2L = (s0L * snap.fr1 + s1L * snap.fr2 + s2L * snap.fr3 + nL * snap.frN + rL * snap.frR) * 0.36
            const mixF1R = (s0R * (1 - snap.fr1) + s1R * (1 - snap.fr2) + s2R * (1 - snap.fr3) + nR * (1 - snap.frN) + rR * (1 - snap.frR)) * 0.36
            const mixF2R = (s0R * snap.fr1 + s1R * snap.fr2 + s2R * snap.fr3 + nR * snap.frN + rR * snap.frR) * 0.36
            const f1OutL = v.f1L.processF1(mixF1L, f1Type, f1Hz, f1Res, f1Drv, sr, f1PreDrive, f1Spec, v.ctrlF1CutN, f1VowelOrder)
            const f2ParL = (Math.abs(mixF2L) > 1e-7 || Math.abs(v.f2R.ic1eq) > 1e-7 || Math.abs(v.f2R.ic2eq) > 1e-7)
              ? v.f2R.processF2(mixF2L, f2Type, f2Hz, f2Res, f2Morph, sr)
              : 0
            const f1OutR = v.f1R.processF1(mixF1R, f1Type, f1Hz, f1Res, f1Drv, sr, f1PreDrive, f1Spec, v.ctrlF1CutN, f1VowelOrder)
            const f2ParR = (Math.abs(mixF2R) > 1e-7 || Math.abs(v.f2ParR.ic1eq) > 1e-7 || Math.abs(v.f2ParR.ic2eq) > 1e-7)
              ? v.f2ParR.processF2(mixF2R, f2Type, f2Hz, f2Res, f2Morph, sr)
              : 0
            if (!useF2Serial) {
              filteredL = f1OutL + f2ParL
              filteredR = f1OutR + f2ParR
            } else {
              const f2SerL = v.f2L.processF2(f1OutL, f2Type, f2Hz, f2Res, f2Morph, sr)
              const f2SerR = v.f2SerialR.processF2(f1OutR, f2Type, f2Hz, f2Res, f2Morph, sr)
              filteredL = f2SerL * (1 - routing) + f1OutL * routing + f2ParL
              filteredR = f2SerR * (1 - routing) + f1OutR * routing + f2ParR
            }
          }
          const gain = ampGain * ampLvl
          busL += filteredL * gain * v.ctrlGL
          busR += filteredR * gain * v.ctrlGR
        }
      }

      const scale = activeCount > 0 ? 0.65 : 0
      let sL = busL * scale
      let sR = busR * scale

      if (this.warmActive || this.warmFadeLeft > 0) {
        const wL = this.warmB0 * sL + this.warmZ1L
        this.warmZ1L = this.warmB1 * sL - this.warmA1 * wL + this.warmZ2L
        this.warmZ2L = this.warmB2 * sL - this.warmA2 * wL
        const wR = this.warmB0 * sR + this.warmZ1R
        this.warmZ1R = this.warmB1 * sR - this.warmA1 * wR + this.warmZ2R
        this.warmZ2R = this.warmB2 * sR - this.warmA2 * wR
        if (this.warmFadeLeft > 0) {
          const g = 1 - (this.warmFadeLeft - 1) / this.warmFadeTotal
          const m = this.warmFadeFrom + (this.warmFadeTo - this.warmFadeFrom) * g
          this.warmMixCur = m
          sL = sL + (wL - sL) * m
          sR = sR + (wR - sR) * m
          this.warmFadeLeft--
          if (this.warmFadeLeft <= 0 && !this.warmActive) {
            this.warmZ1L = 0; this.warmZ2L = 0; this.warmZ1R = 0; this.warmZ2R = 0
            this.warmMixCur = 0
          }
        } else {
          sL = wL
          sR = wR
        }
      }

      if (usePreFx) {
        this.processStereoFX(sL, sR, 'prefx', 'preLfo', this.preModL, this.preModR, 'preModW', 'preCompEnv', 'preHold', 'preEq', preFxWet, snap.preFxType, this.preFxRaw, this.preFxNorm)
        sL = this.fxOutL
        sR = this.fxOutR
      }

      if (dlyWet > 0.002) {
        this.delaySample(sL, sR)
        sL = this.fxOutL
        sR = this.fxOutR
      }

      if (revWetRaw > 0.002) {
        this.reverbSample(sL, sR)
        sL = sL * revDry + this.fxOutL * revWet
        sR = sR * revDry + this.fxOutR * revWet
      }

      if (usePostFx) {
        this.processStereoFX(sL, sR, 'postfx', 'postLfo', this.postModL, this.postModR, 'postModW', 'postCompEnv', 'postHold', 'postEq', postFxWet, snap.postFxType, this.postFxRaw, this.postFxNorm)
        sL = this.fxOutL
        sR = this.fxOutR
      }

      // Stereo DC blocker (~11 Hz highpass)
      const dL = sL - this.dcXL + 0.9985 * this.dcYL
      this.dcXL = sL; this.dcYL = dL
      const dR = sR - this.dcXR + 0.9985 * this.dcYR
      this.dcXR = sR; this.dcYR = dR

      const oL = tanhApprox(dL * outTrim)
      const oR = tanhApprox(dR * outTrim)
      let yL = oL
      let yR = oR
      if (this.resetFadeLeft > 0) {
        const used = this.resetFadeTotal - this.resetFadeLeft + 1
        const g = 0.5 * (1 + Math.cos(Math.PI * Math.min(1, used / this.resetFadeTotal)))
        yL *= g
        yR *= g
        this.resetFadeLeft--
        if (this.resetFadeLeft <= 0) {
          this.completePendingReset()
          yL = 0
          yR = 0
          resetZeroRemainder = true
        }
      }
      outL[i] = yL
      if (outR !== outL) outR[i] = yR

      const abs = Math.max(Math.abs(yL), Math.abs(yR))
      if (abs > localPeak) localPeak = abs

      this.scopeBuf[this.scopeW] = (yL + yR) * 0.5
      this.scopeW = (this.scopeW + 1) % this.scopeBuf.length
    }

    this.lastBlockPeak = localPeak
    if (localPeak < 1e-5) this.silentBlocks++
    else this.silentBlocks = 0
    this.peak = Math.max(localPeak, this.peak * 0.85)
    this.scopeTimer += block
    if (this.scopeTimer >= Math.floor(sr / 28)) {
      this.scopeTimer = 0
      const frame = new Float32Array(256)
      let idx = (this.scopeW - 256 + this.scopeBuf.length) % this.scopeBuf.length
      for (let i = 0; i < 256; i++) {
        frame[i] = this.scopeBuf[idx]
        idx = (idx + 1) % this.scopeBuf.length
      }
      let activeVoices = 0
      for (let vi = 0; vi < voiceLimit; vi++) if (this.voices[vi].active) activeVoices++
      this.port.postMessage({ type: 'telemetry', frame, voices: activeVoices, peak: this.peak })
    }

    return true
  }
}

registerProcessor('hydrasynth-processor', HydrasynthProcessor)
