// Lightweight Web Audio API synthesizer for tactile game feedback (zero external assets)

class SoundEngine {
  private ctx: AudioContext | null = null
  public enabled = true

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (AudioCtx) {
        this.ctx = new AudioCtx()
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {})
    }
    return this.ctx
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0
  ) {
    const ctx = this.getContext()
    if (!ctx) return

    const now = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = type
    osc.frequency.setValueAtTime(freq, now)

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

    osc.connect(gain)
    gain.connect(ctx.destination)

    osc.start(now)
    osc.stop(now + duration + 0.02)
  }

  playMove(player: 'X' | 'O') {
    if (player === 'X') {
      this.playTone(523.25, 0.09, 'triangle', 0.09)
      this.playTone(659.25, 0.08, 'sine', 0.05, 0.025)
    } else {
      this.playTone(440.0, 0.1, 'sine', 0.09)
      this.playTone(554.37, 0.08, 'triangle', 0.04, 0.025)
    }
  }

  playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5]
    notes.forEach((n, idx) => {
      this.playTone(n, 0.22, 'triangle', 0.09, idx * 0.065)
    })
  }

  playDraw() {
    this.playTone(349.23, 0.14, 'sine', 0.07, 0)
    this.playTone(329.63, 0.2, 'sine', 0.06, 0.1)
  }

  playClick() {
    this.playTone(720, 0.04, 'sine', 0.04)
  }
}

export const sound = new SoundEngine()
