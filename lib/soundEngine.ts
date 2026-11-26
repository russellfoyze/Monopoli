export type SfxKind =
  | 'boom'
  | 'trombone'
  | 'airhorn'
  | 'drama'
  | 'siren'
  | 'cash'
  | 'chin'
  | 'laugh'
  | 'shock'
  | 'party'
  | 'faaaah';

export interface ViralItem {
  tag: string;
  bn: string;
  speak: string;
  sfx: SfxKind;
  audioKey?: string;
}

export const VIRAL_DIALOGUES: Record<string, ViralItem[]> = {
  start: [
    {
      tag: '🎲 খেলা শুরু',
      bn: 'বিসমিল্লাহ বলে নামলাম! আজকে দেখি কার পকেট সবার আগে খালি হয়!',
      speak: 'Bismillah bole namlam! Ajke dekhi kar pocket shobar age khali hoy!',
      sfx: 'party',
      audioKey: 'tuturu',
    },
    {
      tag: '🎲 ধনী হবার খেলা',
      bn: 'রেডি হও ভাইয়েরা! আজকে কিন্তু কোনো খাতির নাই, সোজা দৌড়ঝাঁপ!',
      speak: 'Ready hou bhaiera! Ajke kintu kono khatir nai!',
      sfx: 'airhorn',
      audioKey: 'khela',
    },
  ],
  buy: [
    {
      tag: '😎 আলাদা লেভেল',
      bn: 'মামা আলাদা লেভেলের ডিল! পকেটে টাকা থাকতে দেরি কিসের?',
      speak: 'Mama alada level-er deal! Jaygata kinei fellam!',
      sfx: 'cash',
      audioKey: 'alag_level',
    },
    {
      tag: '😈 চিন তাপাক',
      bn: 'চিন তাপাক ডাম ডাম! চুপিচুপি আরেকটা প্রাইম জমি দখল করলাম!',
      speak: 'Chin tapak dam dam! Arekta jomi dokhol korlam!',
      sfx: 'chin',
      audioKey: 'chin_tapak',
    },
    {
      tag: '🤝 পাকা ব্যবসায়ী',
      bn: 'খালি পড়ে থাকা জমি হাতছাড়া করা পাপ, দলিলটা নিয়েই নিলাম!',
      speak: 'Khali jomi hatchara korlam na, dolil niye nilam!',
      sfx: 'cash',
    },
  ],
  build: [
    {
      tag: '🏗️ জমজমাট প্রজেক্ট',
      bn: 'আলাদা লেভেলের বাড়ি তুললাম! এবার কেউ এই রাস্তায় পা দিলেই খবর আছে!',
      speak: 'Alada level-er bari tullam! Ebar bhara barbe!',
      sfx: 'chin',
      audioKey: 'alag_level',
    },
  ],
  mortgage: [
    {
      tag: '🏦 আপদকালীন ক্যাশ',
      bn: 'আপাতত জমিটা বন্ধক রেখে নগদ টাকা তুললাম, সময় হলে আবার ছাড়াবো!',
      speak: 'Jomita bondhok rekhe nogod taka tullam!',
      sfx: 'trombone',
      audioKey: 'garib',
    },
  ],
  rent: [
    {
      tag: '🤯 কী শুনলাম!',
      bn: 'এটা আমি কী শুনতেছি?! এক দানে এত টাকা ভাড়া দিলে খাবো কী ভাই?!',
      speak: 'Eta ami ki shuntechi? Ek dane eto bhara!',
      sfx: 'shock',
      audioKey: 'sun_raha',
    },
    {
      tag: '🤣 গরিব মেম',
      bn: 'আরে ভাই, গরিব মানুষ দেখে কি সব ভাড়া আমার ঘাড়েই চাপায় দিতে হয়?!',
      speak: 'Goriib manush dekhe shob bhara amakei dite hoy!',
      sfx: 'trombone',
      audioKey: 'garib',
    },
    {
      tag: '😭 কী হয়ে গেল',
      bn: 'হায়রে! এটা কী হয়ে গেল আমার সাথে?! ভুল রাস্তায় পা দিয়েই ফতুর!',
      speak: 'Hayre eta ki hoye gelo amar shathe!',
      sfx: 'faaaah',
      audioKey: 'kya_ho_gaya',
    },
  ],
  jail: [
    {
      tag: '😱 ফাঁআআআহ!',
      bn: 'ফাঁআআআহ! ভালোমতো ঘোরার আগেই সোজা জেলের ভাত জুটলো কপালে!',
      speak: 'Faaaah! Shoja jeler bhat jutlo kopale!',
      sfx: 'siren',
      audioKey: 'faaaah',
    },
    {
      tag: '🚨 ধরা খাইছি রে!',
      bn: 'ভাই এটা কী হয়ে গেল?! পুলিশ ডাইরেক্ট হাজতে চালান করে দিল!',
      speak: 'Bhai eta ki hoye gelo, shoja hajote chalan!',
      sfx: 'shock',
      audioKey: 'kya_ho_gaya',
    },
  ],
  doubles: [
    {
      tag: '😈 চিন তাপাক!',
      bn: 'চিন তাপাক ডাম ডাম! ডাবল ছক্কা পড়েছে, আজকে কপাল আলাদা লেভেলে!',
      speak: 'Chin tapak dam dam! Double chokka poreche!',
      sfx: 'chin',
      audioKey: 'chin_tapak',
    },
    {
      tag: '⚡ লাকি ডাবল',
      bn: 'আরে বাহ! আবার আমার দান — বাকি সবাই সাবধানে থেকো মামা!',
      speak: 'Arey bah, abar amar dan!',
      sfx: 'laugh',
      audioKey: 'alag_level',
    },
  ],
  tax: [
    {
      tag: '💸 ট্যাক্সের ছ্যাঁকা',
      bn: 'ইনকাম করার আগেই সরকারি খাতায় ট্যাক্স! গরিব মারার ফন্দি নাকি ভাই?!',
      speak: 'Income korar agei tax! Pocket to khali!',
      sfx: 'faaaah',
      audioKey: 'garib',
    },
  ],
  jackpot: [
    {
      tag: '💃 টু টুরু টু!',
      bn: 'টু টুরু টু টু! বিশ্রামাগারের পুরো ফান্ডটাই একটানে আমার পকেটে!',
      speak: 'Tu turu tu tu! Puro fund amar pocket-e!',
      sfx: 'party',
      audioKey: 'tuturu',
    },
  ],
  bankrupt: [
    {
      tag: '💀 ডিপ্রেশন মোড',
      bn: 'ডিপ্রেশন লেভেল ১০০%! সব হারিয়ে শূন্য হাতে বাড়ি ফিরে যাচ্ছি রে ভাই!',
      speak: 'Depression level eksho percent! Shob hariye fellam!',
      sfx: 'trombone',
      audioKey: 'depression',
    },
  ],
  garib: [
    {
      tag: '🤣 গরিব মেম',
      bn: 'আদত থেকেই গরিব নাকি?! দুই পা চলতেই পকেট একদম ফকির!',
      speak: 'Dui pa choltei pocket ekdom fokir!',
      sfx: 'trombone',
      audioKey: 'garib',
    },
  ],
  kya_ho_gaya: [
    {
      tag: '😭 কী হয়ে গেল!',
      bn: 'আরে ভাই এটা কী হয়ে গেল?! সাজানো সংসার এক দানে উড়ে গেল রে!',
      speak: 'Arey bhai eta ki hoye gelo!',
      sfx: 'shock',
      audioKey: 'kya_ho_gaya',
    },
  ],
  alag_level: [
    {
      tag: '😎 আলাদা লেভেল',
      bn: 'ও ভাই, এ তো একদম আলাদা লেভেলের খেলোয়াড়! চালটা শুধু দেখো!',
      speak: 'E toh ekdom alada level-er kheloyar!',
      sfx: 'boom',
      audioKey: 'alag_level',
    },
  ],
  sun_raha: [
    {
      tag: '🤯 কী শুনলাম!',
      bn: 'এটা আমি কী শুনতেছি ভাই?! এত ভাড়া কোনো মানুষ দেয় নাকি?!',
      speak: 'Eta ami ki shuntechi bhai!',
      sfx: 'shock',
      audioKey: 'sun_raha',
    },
  ],
  chin_tapak: [
    {
      tag: '😈 চিন তাপাক',
      bn: 'চিন তাপাক ডাম ডাম! আসল চালটা তো এখনো বাকি আছে বস!',
      speak: 'Chin tapak dam dam!',
      sfx: 'chin',
      audioKey: 'chin_tapak',
    },
  ],
  depression: [
    {
      tag: '💀 ডিপ্রেশন',
      bn: 'কপাল দেখে ডিপ্রেশন এসে গেল! পরের দানে কী যে আছে আল্লা জানে!',
      speak: 'Kopal dekhe depression eshe gelo!',
      sfx: 'trombone',
      audioKey: 'depression',
    },
  ],
  faaaah: [
    {
      tag: '😱 ফাঁআআআহ!',
      bn: 'ফাঁআআআহ! সব প্ল্যান চোখের পলকে চুরমার হয়ে গেল রে!',
      speak: 'Faaaah! Shob plan churmar!',
      sfx: 'faaaah',
      audioKey: 'faaaah',
    },
  ],
  tuturu: [
    {
      tag: '💃 টু টুরু টু!',
      bn: 'টু টুরু টু টু! আজকে আসল পার্টি জমবে, পকেটে ক্যাশ উপচে পড়ছে!',
      speak: 'Tu turu tu tu! Darun jomeche!',
      sfx: 'party',
      audioKey: 'tuturu',
    },
  ],
  laugh: [
    {
      tag: '😂 অট্টহাসি',
      bn: 'হাহাহা! ভাইয়ের অবস্থা দেখে তো হাসি আর থামাতেই পারছি না!',
      speak: 'Hahaha! Darun moja pailam!',
      sfx: 'laugh',
      audioKey: 'laugh',
    },
  ],
  // Legacy aliases for backwards compatibility across PeerJS sessions
  khela: [
    {
      tag: '💃 জমে ক্ষীর!',
      bn: 'আজকের খেলাটা দারুণ জমে গেছে ভাই!',
      speak: 'Ajker khelata darun jome geche bhai!',
      sfx: 'party',
      audioKey: 'tuturu',
    },
  ],
  maro: [
    {
      tag: '😭 এত ভাড়া!',
      bn: 'ও ভাই, এত ভাড়া দিলে তো ফকির হয়ে যাবো রে!',
      speak: 'O bhai, eto bhara dile toh fokir hoye jabo!',
      sfx: 'trombone',
      audioKey: 'garib',
    },
  ],
  taka: [
    {
      tag: '💸 নগদ কথা',
      bn: 'আগে নগদ টাকা ছাড়ো ভাই, তারপর অন্য হিসাব!',
      speak: 'Age nogod taka charo bhai!',
      sfx: 'boom',
      audioKey: 'sun_raha',
    },
  ],
  kemon: [
    {
      tag: '😈 কেমন দিলাম?',
      bn: 'কেমন চাল দিলাম বলো? একবারে আলাদা লেভেল!',
      speak: 'Kemon chal dilam bolo? Alada level!',
      sfx: 'chin',
      audioKey: 'chin_tapak',
    },
  ],
  airhorn: [
    {
      tag: '🎺 উৎসব মোড',
      bn: 'শাবাশ! ধনী হবার খেলা দারুণ জমে উঠেছে!',
      speak: 'Shabash! Khela jome utheche!',
      sfx: 'airhorn',
      audioKey: 'tuturu',
    },
  ],
};

export class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled: boolean = true;
  private memeCallback: ((tag: string, text: string) => void) | null = null;
  private activeAudio: HTMLAudioElement | null = null;
  private audioManifest: Record<string, string> = {};
  private manifestPromise: Promise<void> | null = null;

  constructor() {
    // Lazy initialized on first user interaction in browser
  }

  public setMemeCallback(cb: (tag: string, text: string) => void) {
    this.memeCallback = cb;
  }

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.stopMemeAudio();
    }
  }

  public stopMemeAudio() {
    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
        this.activeAudio.currentTime = 0;
      } catch {}
      this.activeAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
  }

  private ensureManifest(): Promise<void> {
    if (typeof window === 'undefined') return Promise.resolve();
    if (!this.manifestPromise) {
      this.manifestPromise = fetch('/audio/memes/manifest.json')
        .then((res) => (res.ok ? res.json() : {}))
        .then((data) => {
          if (data && typeof data === 'object') {
            this.audioManifest = data as Record<string, string>;
          }
        })
        .catch(() => {
          this.audioManifest = {};
        });
    }
    return this.manifestPromise;
  }

  private initCtx() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private scheduleNote(
    freq: number,
    startOffset: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainLevel: number = 0.14,
    endFreq?: number
  ) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(20, endFreq),
          now + startOffset + duration
        );
      }
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.linearRampToValueAtTime(gainLevel, now + startOffset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    } catch {}
  }

  public playDiceRoll() {
    if (!this.enabled || typeof window === 'undefined') return;
    this.initCtx();
    if (!this.ctx) return;

    for (let i = 0; i < 8; i++) {
      setTimeout(() => {
        if (!this.ctx) return;
        this.scheduleNote(170 + Math.random() * 250, 0, 0.06, 'triangle', 0.14);
      }, i * 65 + Math.random() * 25);
    }
  }

  public playCash() {
    if (!this.enabled || typeof window === 'undefined') return;
    this.initCtx();
    if (!this.ctx) return;
    [987.77, 1318.51, 1567.98].forEach((freq, idx) => {
      this.scheduleNote(freq, idx * 0.06, 0.25, 'sine', 0.15);
    });
  }

  public playHop() {
    if (!this.enabled || typeof window === 'undefined') return;
    this.initCtx();
    if (!this.ctx) return;
    this.scheduleNote(260, 0, 0.085, 'sine', 0.11, 520);
  }

  public playCarStart() {
    if (!this.enabled || typeof window === 'undefined') return;
    this.initCtx();
    if (!this.ctx) return;
    this.scheduleNote(82, 0, 0.12, 'sawtooth', 0.075, 165);
    this.scheduleNote(120, 0.08, 0.14, 'triangle', 0.08, 195);
  }

  public playCarDriveTick() {
    if (!this.enabled || typeof window === 'undefined') return;
    this.initCtx();
    if (!this.ctx) return;
    this.scheduleNote(115, 0, 0.055, 'triangle', 0.05, 145);
  }

  public playCarBrake() {
    if (!this.enabled || typeof window === 'undefined') return;
    this.initCtx();
    if (!this.ctx) return;
    this.scheduleNote(175, 0, 0.16, 'triangle', 0.08, 68);
    this.scheduleNote(520, 0.10, 0.08, 'sine', 0.06, 360);
  }

  public playCard() {
    if (!this.enabled || typeof window === 'undefined') return;
    this.initCtx();
    if (!this.ctx) return;
    this.scheduleNote(420, 0, 0.14, 'sawtooth', 0.07, 200);
  }

  public playGavel() {
    if (!this.enabled || typeof window === 'undefined') return;
    this.initCtx();
    if (!this.ctx) return;
    this.scheduleNote(140, 0, 0.18, 'square', 0.18, 60);
  }

  public playVineBoom() {
    if (!this.enabled || typeof window === 'undefined') return;
    this.initCtx();
    if (!this.ctx) return;
    this.scheduleNote(145, 0, 0.58, 'sine', 0.4, 32);
    this.scheduleNote(92, 0.02, 0.45, 'triangle', 0.2, 28);
  }

  public playSadTrombone() {
    if (!this.enabled || typeof window === 'undefined') return;
    this.initCtx();
    if (!this.ctx) return;
    const notes = [
      { f: 311.13, t: 0, d: 0.24 },
      { f: 293.66, t: 0.25, d: 0.24 },
      { f: 277.18, t: 0.5, d: 0.24 },
      { f: 261.63, t: 0.75, d: 0.65, slide: 215 },
    ];
    notes.forEach((n) => {
      this.scheduleNote(n.f, n.t, n.d, 'sawtooth', 0.1, n.slide);
    });
  }

  public playAirhorn() {
    if (!this.enabled || typeof window === 'undefined') return;
    this.initCtx();
    if (!this.ctx) return;
    [0, 0.14, 0.28].forEach((offset, idx) => {
      const dur = idx === 2 ? 0.45 : 0.11;
      [440, 554.37, 659.25].forEach((freq) => {
        this.scheduleNote(freq, offset, dur, 'sawtooth', 0.06);
      });
    });
  }

  public playDramaSting() {
    if (!this.enabled || typeof window === 'undefined') return;
    this.initCtx();
    if (!this.ctx) return;
    [523.25, 493.88, 440, 392, 523.25].forEach((f, i) => {
      this.scheduleNote(f, i * 0.08, 0.14, 'square', 0.1);
    });
  }

  public playShockSting() {
    if (!this.enabled || typeof window === 'undefined') return;
    this.initCtx();
    if (!this.ctx) return;
    // Dramatic serial triple-shock hit!
    [0, 0.16, 0.32].forEach((t, idx) => {
      const base = idx === 2 ? 587.33 : 493.88;
      this.scheduleNote(base, t, 0.15, 'sawtooth', 0.12);
      this.scheduleNote(base * 1.498, t, 0.15, 'square', 0.06);
    });
    this.scheduleNote(110, 0.34, 0.45, 'sine', 0.28, 36);
  }

  public playChinTapak() {
    if (!this.enabled || typeof window === 'undefined') return;
    this.initCtx();
    if (!this.ctx) return;
    // Bouncy 5-beat comic marimba pattern
    const seq = [
      { f: 523.25, t: 0, d: 0.11 },
      { f: 659.25, t: 0.12, d: 0.11 },
      { f: 783.99, t: 0.24, d: 0.13 },
      { f: 659.25, t: 0.4, d: 0.11 },
      { f: 1046.5, t: 0.54, d: 0.26 },
    ];
    seq.forEach((n) => {
      this.scheduleNote(n.f, n.t, n.d, 'triangle', 0.18);
    });
  }

  public playComedyLaugh() {
    if (!this.enabled || typeof window === 'undefined') return;
    this.initCtx();
    if (!this.ctx) return;
    [0, 0.13, 0.26, 0.39].forEach((t, i) => {
      this.scheduleNote(440 - i * 28, t, 0.1, 'triangle', 0.16, 560 - i * 32);
    });
  }

  public playPartyMelody() {
    if (!this.enabled || typeof window === 'undefined') return;
    this.initCtx();
    if (!this.ctx) return;
    const notes = [
      { f: 523.25, t: 0, d: 0.12 },
      { f: 659.25, t: 0.13, d: 0.12 },
      { f: 783.99, t: 0.26, d: 0.12 },
      { f: 1046.5, t: 0.39, d: 0.32 },
    ];
    notes.forEach((n) => {
      this.scheduleNote(n.f, n.t, n.d, 'triangle', 0.15);
      this.scheduleNote(n.f * 0.5, n.t, n.d, 'sine', 0.08);
    });
  }

  public playFaaaahSlide() {
    if (!this.enabled || typeof window === 'undefined') return;
    this.initCtx();
    if (!this.ctx) return;
    this.scheduleNote(680, 0, 0.58, 'sawtooth', 0.12, 135);
    this.scheduleNote(340, 0.06, 0.52, 'triangle', 0.14, 75);
  }

  public playSiren() {
    if (!this.enabled || typeof window === 'undefined') return;
    this.initCtx();
    if (!this.ctx) return;
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(600, now);
      osc.frequency.linearRampToValueAtTime(1150, now + 0.25);
      osc.frequency.linearRampToValueAtTime(600, now + 0.5);
      osc.frequency.linearRampToValueAtTime(1150, now + 0.75);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.002, now + 0.8);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.82);
    } catch {}
  }

  public playPoliceEscortSiren() {
    if (!this.enabled || typeof window === 'undefined') return;
    this.initCtx();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.linearRampToValueAtTime(1180, now + 0.24);
      osc.frequency.linearRampToValueAtTime(640, now + 0.48);
      osc.frequency.linearRampToValueAtTime(1180, now + 0.72);
      osc.frequency.linearRampToValueAtTime(640, now + 0.96);
      osc.frequency.linearRampToValueAtTime(1180, now + 1.2);
      osc.frequency.linearRampToValueAtTime(620, now + 1.46);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.setValueAtTime(0.11, now + 1.25);
      gain.gain.exponentialRampToValueAtTime(0.002, now + 1.54);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 1.56);
    } catch {}
  }

  private playSynthByKind(sfx: SfxKind) {
    if (sfx === 'boom') this.playVineBoom();
    else if (sfx === 'trombone') this.playSadTrombone();
    else if (sfx === 'airhorn') this.playAirhorn();
    else if (sfx === 'drama') this.playDramaSting();
    else if (sfx === 'siren') this.playSiren();
    else if (sfx === 'cash') this.playCash();
    else if (sfx === 'chin') this.playChinTapak();
    else if (sfx === 'laugh') this.playComedyLaugh();
    else if (sfx === 'shock') this.playShockSting();
    else if (sfx === 'party') this.playPartyMelody();
    else if (sfx === 'faaaah') this.playFaaaahSlide();
  }

  public playViral(category: string) {
    const list = VIRAL_DIALOGUES[category];
    if (!list || !list.length) return;
    const item = list[Math.floor(Math.random() * list.length)];

    if (this.memeCallback) {
      this.memeCallback(item.tag, `"${item.bn}"`);
    }

    if (!this.enabled) return;

    this.stopMemeAudio();
    this.ensureManifest().then(() => {
      if (!this.enabled) return;
      const clipFile = item.audioKey ? this.audioManifest[item.audioKey] : undefined;
      if (clipFile && typeof Audio !== 'undefined') {
        try {
          const url = clipFile.startsWith('/') ? clipFile : `/audio/memes/${clipFile}`;
          const audio = new Audio(url);
          audio.volume = 0.85;
          this.activeAudio = audio;
          audio.play().catch(() => {
            this.playSynthByKind(item.sfx);
          });
          return;
        } catch {}
      }

      this.playSynthByKind(item.sfx);

      if (item.bn && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          const voices = window.speechSynthesis.getVoices();
          const bnVoice =
            voices.find((v) => v.lang && v.lang.toLowerCase() === 'bn-bd') ||
            voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('bn'));
          if (bnVoice) {
            const utter = new SpeechSynthesisUtterance(item.bn);
            utter.voice = bnVoice;
            utter.lang = bnVoice.lang;
            utter.rate = 1.04;
            utter.pitch = 1.06;
            utter.volume = 0.9;
            window.speechSynthesis.speak(utter);
          }
        } catch {}
      }
    });
  }
}

export const soundEngine = new SoundEngine();
