// All pitches, noise and envelopes are generated locally on the Web Audio clock.
const rnd = (a,b) => a + Math.random() * (b - a)
const clamp = x => Math.max(0, Math.min(1, x))
const ease = (param, value, at, tau = .06) => param.setTargetAtTime(value, at, tau)

export class SeaAudio {
  constructor() {
    this.muted = this.paused = false
    this.ctx = null
  }

  unlock() {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext
    if (!Context) return
    try {
      if (!this.ctx || this.ctx.state === 'closed') {
        this.ctx = new Context({latencyHint:'interactive'})
        this._init()
      }
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
    } catch {
      // In a restricted webview a missing audio device must not block play.
      this.ctx?.close().catch(() => {})
      this.ctx = null
    }
  }

  _init() {
    const c = this.ctx, t = c.currentTime
    const hp = c.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 46
    const limiter = c.createDynamicsCompressor()
    limiter.threshold.value = -13
    limiter.knee.value = 9
    limiter.ratio.value = 5
    limiter.attack.value = .003
    limiter.release.value = .17
    this.master = c.createGain()
    this.master.gain.value = 0
    hp.connect(limiter).connect(this.master).connect(c.destination)
    this.sea = c.createGain()
    this.fx = c.createGain()
    this.subFilter=c.createBiquadFilter()
    this.subFilter.type='lowpass'
    this.subFilter.frequency.value=18500
    this.sea.connect(this.subFilter)
    this.subFilter.connect(hp)
    this.fx.connect(hp)
    this._mix(true)

    this.noise = c.createBuffer(1, Math.round(5.4*c.sampleRate), c.sampleRate)
    const data = this.noise.getChannelData(0)
    for (let i=0; i<data.length; ++i) data[i] = Math.random()*2 - 1

    // Offset, independently filtered copies of one buffer keep the sea wide.
    this.beds = [
      this._bed(this.sea, -.18, 'lowpass', 180, -.4),
      this._bed(this.sea, -.72, 'bandpass', 420, .68),
      this._bed(this.sea,  .78, 'bandpass', 650, .63),
      this._bed(this.sea, -.37, 'bandpass', 1600, .81),
      this._bed(this.sea,  .32, 'bandpass', 300, .88),
      this._bed(this.fx,   .38, 'bandpass', 860, 2.7),
      this._bed(this.fx,   .24, 'bandpass', 500, 18)
    ]
    this.nextTick = this.nextMix = this.nextStrain = t
    this.nextWake = t
    this.nextLap = t + rnd(1,2.6)
    this.nextGull = t + rnd(10,21)
    this.tick = 0
  }

  _mix(first = false) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    ease(this.master.gain, this.muted ? 0 : .84, t, first ? .18 : .022)
    ease(this.sea.gain, this.paused ? .27 : 1, t, .14)
    ease(this.fx.gain, this.paused ? 0 : 1, t, .028)
    if (this.paused || this.muted) {
      for (const bed of (this.beds || []).slice(5)) ease(bed.gain, 0, t, .01)
    }
  }

  mute(value) { this.muted = !!value; this._mix() }
  pause(value) { this.paused = !!value; this._mix() }

  underwater(value) {
    if (!this.subFilter || this.submerged===value) return
    this.submerged=value
    ease(this.subFilter.frequency, value?270:18500, this.ctx.currentTime, .053)
  }

  _pan(bus, position) {
    if (!this.ctx.createStereoPanner) return bus
    const node = this.ctx.createStereoPanner()
    node.pan.value = position
    node.connect(bus)
    return node
  }

  _noise(type, frequency, q) {
    const c = this.ctx, src = c.createBufferSource(), filter = c.createBiquadFilter()
    src.buffer = this.noise
    src.loop = true
    filter.type = type
    filter.frequency.value = frequency
    filter.Q.value = q
    src.connect(filter)
    return {src, filter}
  }

  _bed(bus, pan, type, hz, q) {
    const {src, filter} = this._noise(type, hz, q)
    const amp = this.ctx.createGain()
    amp.gain.value = 0
    filter.connect(amp).connect(this._pan(bus, pan))
    src.playbackRate.value = rnd(.94,1)
    src.start(0, rnd(0,5.3))
    return {gain:amp.gain, hz:filter.frequency}
  }

  _envelope(bus, t, length, peak, attack, pan) {
    const amp = this.ctx.createGain()
    amp.gain.setValueAtTime(0, t)
    amp.gain.linearRampToValueAtTime(peak, t + attack)
    amp.gain.exponentialRampToValueAtTime(peak * .001, t + length)
    amp.connect(this._pan(bus, pan))
    return amp
  }

  _wash(t, length, from, to, peak, attack, pan, q = .85, bus = this.fx) {
    const {src, filter} = this._noise('bandpass', from, q)
    filter.frequency.setValueAtTime(from, t)
    filter.frequency.exponentialRampToValueAtTime(to, t + length)
    filter.connect(this._envelope(bus, t, length, peak, attack, pan))
    src.start(t, rnd(0,5.3))
    src.stop(t + length)
  }

  _tone(t, length, from, to, peak, pan = 0, attack = .002, bus = this.fx) {
    const osc = this.ctx.createOscillator()
    osc.frequency.setValueAtTime(from, t)
    osc.frequency.exponentialRampToValueAtTime(to, t + length)
    osc.connect(this._envelope(bus, t, length, peak, attack, pan))
    osc.start(t)
    osc.stop(t + length)
  }

  _drops(t, n, pan, amount, bus = this.fx) {
    for (let i=0; i<n; ++i) {
      const f = rnd(185,1070), tap = t + rnd(.01, .39)
      this._tone(tap, rnd(.048,.124), f, f*rnd(1.55,2.25),
        amount*170/f, pan+rnd(-.12,.12), .004, bus)
    }
  }

  _splash(t, amount, pan) {
    this._wash(t, .44, 375, 108, .75*amount, .02, pan, .65)
    this._tone(t, .21, 178, 67, .096*amount, pan, .012)
    this._wash(t+.014, .65, 2340, 650, .27*amount, .032, pan)
    this._wash(t+.088, .83, 4200, 1740, .075*amount, .081, pan-.08)
    this._drops(t+.068, 11, pan, .04*amount)
  }

  contact(type, dist = 4, strength = 1, pan = 0) {
    if (!this.ctx || this.muted || this.paused || !(strength > 0)) return
    const now = this.ctx.currentTime
    // A continuous wake can arrive once per render frame. Break it into eddies.
    if (type === 'wake') {
      if (now < this.nextWake) return
      this.nextWake = now + rnd(.13,.23)
    }
    const meters = Math.min(120, Math.max(0, dist))
    const t = now + meters / 343
    const near = 1 / Math.sqrt(1 + .105*Math.max(0, meters-4))
    const power = Math.min(1.5, strength)
    const level = .73 * near * power**.77
    const pitch = rnd(.94,1.06) / (.8 + .2*power)
    const center = Math.max(-.84, Math.min(.84, pan))
    const side = (Math.random()<.5 ? -1 : 1) * near
    // Route the spray and bubbles through the same submersion filter as the sea.
    const wash = (delay, duration, from, to, gain, attack, offset=0) =>
      this._wash(t+delay, duration, from*pitch, to*pitch, level*gain,
        attack, center+offset*side, rnd(.61,.91), this.sea)
    switch (type) {
      case 'rise':
        wash(0, .45, 145, 780, .59, .078)
        wash(.046, .41, 980, 3200*near, .24, .072, .105)
        wash(.123, .52, 3500*near, 890, .15*near, .017, -.105)
        this._drops(t+.135, 8, center, .034*level*near, this.sea)
        break
      case 'entry':
        // Initial slap, collapsing cavity, then the returning crown of spray.
        wash(0, .16, 3100*near, 640, .31, .006)
        wash(.008, .61, 325, 96, .95, .022)
        this._tone(t+.016, .24, 146*pitch, 63*pitch, .082*level, center, .013, this.sea)
        wash(.049, .75, 1270, 350, .38, .045, .10)
        wash(.11, .91, 4200*near, 1180, .15*near, .093, -.12)
        this._drops(t+.152, 12, center, .048*level, this.sea)
        this._drops(t+.43, 6, center, .023*level*near, this.sea)
        break
      case 'release':
        wash(0, .67, 525, 123, .68, .038)
        wash(.036, .72, 2470*near, 680, .23, .058, -.07)
        this._drops(t+.069, 9, center, .042*level, this.sea)
        // Two diminishing tail strokes as the fish moves away.
        wash(.26, .61, 840, 225, .36, .051, .06)
        wash(.56, .7, 665, 182, .21, .072, .13)
        this._drops(t+.36, 5, center, .023*level, this.sea)
        break
      case 'wake':
        wash(0, .4, rnd(320,580), 185, .32, .044, .08)
        wash(.038, .46, rnd(1350,2350)*near, 720, .092, .051, -.085)
        if (Math.random()<.55) this._drops(t+.027, 3, center, .016*level, this.sea)
        break
    }
  }

  _gull(t) {
    const pan = rnd(-.8,.8), base = rnd(750,990)
    for (let i=0, n=Math.random()>.4 ? 2 : 1; i<n; ++i) {
      const start = t + .56*i, f = base*(1-.08*i), length = rnd(.33,.5)
      for (const harmonic of [1,2,3]) {
        const osc = this.ctx.createOscillator(), hz = f*harmonic
        osc.frequency.setValueAtTime(.77*hz, start)
        osc.frequency.exponentialRampToValueAtTime(hz, start+.071)
        osc.frequency.exponentialRampToValueAtTime(.96*hz, start+.13)
        osc.frequency.exponentialRampToValueAtTime(.63*hz, start+length)
        osc.connect(this._envelope(this.sea, start, length, .008/harmonic**1.8, .075, pan))
        osc.start(start)
        osc.stop(start+length)
      }
    }
  }

  update({time, wind = 3, reeling = false, tension = 0}) {
    if (!this.ctx || this.ctx.state !== 'running' || this.paused || this.muted) return
    const t = this.ctx.currentTime, s = time ?? t, load = clamp(tension)
    // Short look-ahead keeps the ratchet regular across render frames.
    if (reeling) {
      this.nextTick = Math.max(t, this.nextTick)
      while (this.nextTick < t+.064) {
        const at = this.nextTick, accent = ++this.tick % 6 === 0 ? 1 : .61
        this._wash(at, .026, rnd(3600,4600), 1350, .14*accent, .0008, .38, 1.7)
        this._tone(at+.001, .029, rnd(970,1140), 480, .027*accent, .36)
        this.nextTick += (.036 + .021*load)*rnd(.955,1.046)
      }
    }
    if (t < this.nextMix) return
    this.nextMix = t + .038
    const set = (index, hz, level, tau) => {
      const band = this.beds[index]
      ease(band.gain, level, t, tau)
      ease(band.hz, hz, t, tau)
    }
    // Incommensurate swell periods move a breaking wave from port to starboard.
    const a = .5 + .31*Math.sin(1.05*s) + .19*Math.sin(.42*s + .4)
    const b = .5 + .28*Math.sin(1.05*s - 1.28) + .22*Math.sin(1.63*s)
    const gust = clamp(wind/8) * (.69 + .17*Math.sin(.71*s) + .14*Math.sin(.34*s))
    set(0, 206 + 78*a, .30 + .12*b, .22)
    set(1, 380 + 250*a, .036 + .115*a*a, .12)
    set(2, 490 + 300*b, .03 + .095*b*b, .15)
    set(3, 1350 + 1300*a, .006 + .037*a*a*a, .21)
    set(4, 240 + 435*gust, .135*gust, .37)
    set(5, 960 - 310*load, reeling ? .136 : 0, .027)
    const strain = clamp((load-.45)*1.82)
    set(6, 420 + 570*strain + 17*Math.sin(s*24), strain*.34, .048)
    if (load > .72 && t >= this.nextStrain) {
      this._wash(t, .21, 560 + load*100, 390, .37*strain, .023, .27, 7)
      this._wash(t, .13, 1900, 970, .075*strain, .017, .29, 3)
      this.nextStrain = t + rnd(.31,.68)
    }
    if (t >= this.nextLap) {
      const pan = rnd(-.82,.82)
      this._wash(t, 1.14, 380, 128, .21, .13, pan, .8, this.sea)
      this._wash(t+.06, .96, 1450, 430, .064, .103, pan, .61, this.sea)
      this._drops(t+.14, 5, pan, .016, this.sea)
      this.nextLap = t + rnd(2.5,6.8)
    }
    if (t >= this.nextGull) {
      this._gull(t)
      this.nextGull = t + rnd(27,58)
    }
  }

  play(name) {
    if (!this.ctx || this.muted) return
    const t = this.ctx.currentTime
    switch (name) {
      case 'readyGesture':
        this._wash(t,.21,600,1980,.056,.054,-.08)
        this._tone(t,.17,587.33,589,.035,-.07,.009)
        this._tone(t+.076,.31,880,880,.028,.08,.011)
        break
      case 'cast':
        this._wash(t, .33, 390, 1620, .36, .084, .42)
        this._wash(t+.063, .61, 1480, 260, .29, .093, -.13)
        this._wash(t+.12, .78, 3620, 1360, .082, .045, .05, 4)
        break
      case 'splash': this._splash(t,.73,.03); break
      case 'nibble':
        this._tone(t,.106,341,570,.063,.02,.006)
        this._wash(t,.15,1600,620,.114,.003,0)
        this._drops(t,3,0,.021)
        break
      case 'bite':
        this._splash(t,.62,0)
        for (const d of [0,.126]) {
          this._tone(t+d,.49,1280,1250,.066,.23)
          this._tone(t+d,.29,2894,2830,.025,.21)
        }
        break
      case 'hook':
        this._wash(t,.25,410,2230,.42,.042,.2)
        this._wash(t+.053,.095,3540,670,.27,.001,.36)
        this._tone(t+.053,.18,275,124,.092,.33)
        break
      case 'escape':
        this._wash(t,.78,1430,204,.22,.046,-.18)
        this._drops(t,6,-.19,.041)
        this._tone(t,.48,381,136,.044,.08,.021)
        break
      case 'snap':
        this._wash(t,.156,5150,540,.39,.001,.27)
        this._tone(t,.27,1240,176,.067,.14)
        this._tone(t,.185,390,98,.111,.16)
        break
      case 'catch':
        this._splash(t,.8,-.22)
        for (const [i,hz] of [392,587.33,783.99,987.77].entries()) {
          const at = t+.14+i*.092
          this._tone(at,1.16,hz,hz,.067-i*.006,-.27+.18*i,.007)
          this._tone(at,.42,hz*2.01,hz*2,.017,-.27+.18*i,.006)
        }
        break
      case 'click':
        this._wash(t,.048,1760,760,.105,.001,.12)
        this._tone(t,.067,636,472,.055)
        break
      case 'release':
        this._splash(t,.94,-.19)
        this._wash(t+.29,.65,650,180,.27,.046,.17)
        this._drops(t+.36,6,.21,.028)
        break
    }
  }
}
