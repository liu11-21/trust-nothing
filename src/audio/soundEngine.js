// V3 Procedural Web Audio Engine: Lookahead Scheduler (ctx.currentTime), Dynamic Reactivity (time_warp/gravity/reverse/tension), Voice Limiter & Comedic SFX
const NOTE_FREQ = {
  C3: 130.81, Cs3: 138.59, D3: 146.83, Eb3: 155.56, E3: 164.81, F3: 174.61, Fs3: 185.0, G3: 196.0, Ab3: 207.65, A3: 220.0, Bb3: 233.08, B3: 246.94,
  C4: 261.63, Cs4: 277.18, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.0, Ab4: 415.3, A4: 440.0, Bb4: 466.16, B4: 493.88,
  C5: 523.25, Cs5: 554.37, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, Ab5: 830.61, A5: 880.0, Bb5: 932.33, B5: 987.77,
  C6: 1046.5
};

const CHAPTER_THEMES = {
  1: {
    bpm: 134, wave: 'square', harmWave: 'triangle', bassWave: 'triangle',
    melody: [
      'C5','E5','G5','E5','A5','G5','E5','C5','D5','F5','A5','F5','G5',null,'E5',null,
      'E5','G5','C6','B5','A5','G5','F5','E5','D5','E5','F5','G5','E5',null,'C5',null
    ],
    harmony: [
      'E4',null,'C5',null,'F4',null,'C5',null,'F4',null,'D5',null,'E4',null,'G4',null,
      'G4',null,'E5',null,'F4',null,'C5',null,'G4',null,'B4',null,'C5',null,'G4',null
    ],
    bass: [
      'C3','C3','G3','G3','A3','A3','E3','E3','F3','F3','D3','D3','G3','G3','C3','G3',
      'C3','G3','A3','E3','F3','C3','G3','D3','F3','D3','G3','G3','C3','G3','C3',null
    ]
  },
  2: {
    bpm: 114, wave: 'triangle', harmWave: 'sine', bassWave: 'sine',
    melody: [
      'A4','C5','E5','Eb5','D5','C5','B4',null,'A4','E5','F5','E5','D5','B4','C5',null,
      'E5','G5','Fs5','E5','D5','C5','B4','A4','B4','C5','D5','E5','C5',null,'A4',null
    ],
    harmony: [
      'E4',null,'A4',null,'F4',null,'E4',null,'C4',null,'A4',null,'Ab4',null,'E4',null,
      'G4',null,'B4',null,'F4',null,'E4',null,'D4',null,'Ab4',null,'A4',null,'E4',null
    ],
    bass: [
      'A3',null,'E3',null,'D3',null,'E3',null,'A3',null,'F3',null,'E3',null,'A3',null,
      'C3',null,'G3',null,'D3',null,'A3',null,'E3',null,'E3',null,'A3',null,'E3',null
    ]
  },
  3: {
    bpm: 130, wave: 'sawtooth', harmWave: 'square', bassWave: 'triangle',
    melody: [
      'D5','F5','A5','F5','Cs5','E5','A5','E5','D5','G5','Bb5','G5','A5','G5','F5','E5',
      'F5','A5','C6','A5','G5','Bb5','A5','G5','F5','E5','D5','Cs5','D5',null,'A4',null
    ],
    harmony: [
      'A4',null,'D5',null,'A4',null,'Cs5',null,'Bb4',null,'D5',null,'Cs5',null,'A4',null,
      'C5',null,'F5',null,'D5',null,'Bb4',null,'A4',null,'G4',null,'F4',null,'E4',null
    ],
    bass: [
      'D3','A3','D3','A3','A3','E3','A3','E3','G3','D3','G3','D3','A3','A3','D3',null,
      'F3','C3','F3','C3','G3','D3','G3','D3','A3','E3','A3','A3','D3','A3','D3',null
    ]
  },
  4: {
    bpm: 148, wave: 'square', harmWave: 'triangle', bassWave: 'sawtooth',
    melody: [
      'E5','G5','B5','E5','Fs5','A5','B5',null,'G5','Fs5','E5','D5','C5','D5','E5',null,
      'B5','A5','G5','Fs5','E5','G5','B5','A5','G5','E5','D5','Fs5','E5',null,'B4',null
    ],
    harmony: [
      'B4',null,'E5',null,'D5',null,'Fs5',null,'E5',null,'G4',null,'A4',null,'B4',null,
      'G5',null,'Fs5',null,'E5',null,'D5',null,'C5',null,'B4',null,'G4',null,'E4',null
    ],
    bass: [
      'E3','E3','B3','E3','D3','D3','A3','D3','C3','C3','G3','C3','B3','B3','E3','B3',
      'E3','B3','D3','A3','C3','G3','B3','Fs3','C3','G3','D3','A3','E3','B3','E3',null
    ]
  },
  5: {
    bpm: 154, wave: 'sawtooth', harmWave: 'square', bassWave: 'triangle',
    melody: [
      'C5','Eb5','Fs5','G5','Bb5','Fs5','Eb5','C5','Cs5','E5','G5','Bb5','A5','Eb5','D5',null,
      'G5','Fs5','Eb5','C5','Bb5','A5','Fs5','Eb5','D5','F5','Ab5','B5','C6',null,'Fs5',null
    ],
    harmony: [
      'Fs4',null,'C5',null,'Eb4',null,'A4',null,'G4',null,'Cs5',null,'Ab4',null,'G4',null,
      'Eb4',null,'A4',null,'Fs4',null,'C5',null,'F4',null,'B4',null,'Eb5',null,'C5',null
    ],
    bass: [
      'C3','Fs3','C3','G3','Eb3','A3','Eb3','Bb3','Cs3','G3','C3','Fs3','D3','Ab3','G3',null,
      'C3','G3','Eb3','A3','Fs3','C3','G3','D3','Ab3','Eb3','B3','F3','C3','Fs3','C3',null
    ]
  },
  6: {
    bpm: 164, wave: 'square', harmWave: 'sawtooth', bassWave: 'sawtooth',
    melody: [
      'A5','E5','F5','E5','D5','E5','C5','B4','A4','C5','E5','A5','Ab5','E5','B5','A5',
      'C6','B5','A5','G5','F5','E5','D5','C5','B4','D5','F5','Ab5','A5',null,'E5',null
    ],
    harmony: [
      'E5',null,'C5',null,'A4',null,'Ab4',null,'E4',null,'A4',null,'B4',null,'E5',null,
      'A5',null,'E5',null,'D5',null,'A4',null,'Ab4',null,'E4',null,'C5',null,'A4',null
    ],
    bass: [
      'A3','A3','F3','F3','D3','D3','E3','E3','A3','A3','C3','C3','E3','E3','A3','E3',
      'F3','F3','C3','C3','D3','D3','A3','A3','E3','E3','Ab3','E3','A3','E3','A3',null
    ]
  }
};

const DUB_CLIPS = new Map(DUB_PAIRS.flatMap(([zh,en],i)=>[[zh,'v'+i],[en,'en'+i]]));
const TRAP_AUDIO = ['spike','switch','crumble','laser','boo','gravity','relay'];
class SoundEngine {
  constructor(settings) {
    this.buffers=new Map();
    this.voiceCache=[];
    this.voiceId=0;
    this.variants={};
    this.sceneId=0;
    this.settings = settings;
    this.ctx = null;
    this.masterGain = null;
    this.limiter = null;
    this.sfxBus = null;
    this.voiceBus = null;
    this.ambienceBus = null;
    this.musicBus = null;
    this.musicFilter = null;
    this.bgmTimer = null;
    this.nextNoteTime = 0;
    this.currentChapter = 0;
    this.stepIdx = 0;
    this.unlocked = false;
    this.tensionMode = false;
    this.cutoutUntil = 0;
    this.lastSfxTime = {};
    this.dynState = { timeScale: 1.0, gravityDir: 1, reversed: false };
  }

  unlock() {
    if (typeof window === 'undefined') return;
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 1.0;
        if (typeof this.ctx.createDynamicsCompressor === 'function') {
          this.limiter = this.ctx.createDynamicsCompressor();
          this.limiter.threshold.value = -6;
          this.limiter.knee.value = 12;
          this.limiter.ratio.value = 8;
          this.limiter.attack.value = 0.003;
          this.limiter.release.value = 0.12;
          this.masterGain.connect(this.limiter);
          this.limiter.connect(this.ctx.destination);
        } else {
          this.masterGain.connect(this.ctx.destination);
        }
        this.sfxBus = this.ctx.createGain();
        this.voiceBus = this.ctx.createGain();
        this.ambienceBus = this.ctx.createGain();
        this.sfxBus.connect(this.masterGain);
        this.voiceBus.connect(this.masterGain);
        this.ambienceBus.connect(this.masterGain);
        this.musicFilter = this.ctx.createBiquadFilter();
        this.musicFilter.type = 'lowpass';
        this.musicFilter.frequency.value = 18000;
        this.musicBus = this.ctx.createGain();
        this.musicBus.gain.value = 1.0;
        this.musicBus.connect(this.musicFilter);
        this.musicFilter.connect(this.masterGain);
        this.mix();
      }
      if (this.ctx.state === 'suspended'||this.ctx.state==='interrupted') {
        this.ctx.resume().catch(() => {});
      }
      this.unlocked = true;
      if(this.currentChapter&&!this.bed&&!this.bedRequested)this._ambience();
    } catch {
      this.ctx = null;
    }
  }

  suspend() {
    this.stopVoice();
    try {
      if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
    } catch { /* ignore */ }
  }

  resume() {
    try {
      if (this.ctx && ['suspended','interrupted'].includes(this.ctx.state) && this.unlocked) {
        this.ctx.resume().catch(() => {});
        this.nextNoteTime = this.ctx.currentTime + 0.05;
      }
    } catch { /* ignore */ }
  }

  setTension(active) {
    this.tensionMode = !!active;
  }

  // Real-time music reactivity driven by physics zone state
  setDynamicState(state = {}) {
    const same=this.dynState.timeScale===(state.timeScale??1)&&this.dynState.gravityDir===(state.gravityDir??1)&&this.dynState.reversed===!!state.reversed;
    if(same&&this.filterReady)return;
    this.dynState.timeScale = state.timeScale ?? 1.0;
    this.dynState.gravityDir = state.gravityDir ?? 1;
    this.dynState.reversed = !!state.reversed;
    if (!this.ctx || !this.musicFilter) return;
    this.filterReady=true;
    try {
      const now = this.ctx.currentTime;
      const targetFreq =
        this.dynState.timeScale < 0.8 ? 1100
          : this.dynState.gravityDir < 0 ? 3200
            : this.dynState.reversed ? 2400
              : 18000;
      const targetType = this.dynState.gravityDir < 0 ? 'bandpass' : 'lowpass';
      if (this.musicFilter.type !== targetType) this.musicFilter.type = targetType;
      this.musicFilter.frequency.setTargetAtTime(targetFreq, now, 0.08);
      this.musicFilter.Q.setTargetAtTime(this.dynState.gravityDir < 0 ? 1.8 : 0.7, now, 0.08);
    } catch { /* ignore */ }
  }

  cutMusicBrief(ms = 1400) {
    this.cutoutUntil = Date.now() + ms;
  }

  _buffer(id) {
    if (!this.ctx) return Promise.resolve(null);
    const hasInline = typeof AUDIO_BANK !== 'undefined' && !!AUDIO_BANK[id];
    const canFetch = typeof fetch === 'function' && (typeof location === 'undefined' || location.protocol !== 'file:');
    if (!hasInline && !canFetch) return Promise.resolve(null);
    // Keep at most eight decoded voice lines in memory.
    if (/^(v|en)\d+$/.test(id)) {
      this.voiceCache = this.voiceCache.filter(k => k !== id);
      this.voiceCache.push(id);
      if (this.voiceCache.length > 8) this.buffers.delete(this.voiceCache.shift());
    }
    if (!this.buffers.has(id)) {
      const base = typeof AUDIO_BASE === 'string' ? AUDIO_BASE : './src/audio/bank/';
      let timeout;
      const load = (hasInline
        ? Promise.resolve(Uint8Array.from(atob(AUDIO_BANK[id]), c => c.charCodeAt(0)).buffer)
        : fetch(base + id + '.mp3').then(res => {
            if (!res.ok) throw new Error('HTTP ' + res.status);
            return res.arrayBuffer();
          })
      ).then(ab => new Promise((resolve, reject) => {
        this.ctx.decodeAudioData(ab, resolve, reject);
      }));
      // A stalled fetch or decoder must not leave the narrator busy forever.
      const decoded=Promise.race([load,new Promise((_,reject)=>{
        timeout=setTimeout(()=>reject(new Error('Audio load timed out')),6500);
      })]).finally(()=>clearTimeout(timeout)).catch(() => {
        if(this.buffers.get(id)===decoded)this.buffers.delete(id);
        return null;
      });
      this.buffers.set(id, decoded);
    }
    return this.buffers.get(id);
  }

  async preloadVoices(lang, onProgress) {
    const key = lang === 'en' ? 'en' : 'zh';
    const ids = (typeof AUDIO_VOICE_IDS !== 'undefined' && AUDIO_VOICE_IDS[key]) || [];
    const total = ids.length;
    if (!total || typeof fetch !== 'function' || (typeof location !== 'undefined' && location.protocol === 'file:')) {
      return { ok: 0, total };
    }
    const base = typeof AUDIO_BASE === 'string' ? AUDIO_BASE : './src/audio/bank/';
    let ok = 0;
    let done = 0;
    const batchSize = 8;
    for (let i = 0; i < total; i += batchSize) {
      const slice = ids.slice(i, i + batchSize);
      await Promise.all(slice.map(async id => {
        try {
          const res = await fetch(base + id + '.mp3');
          if (res.ok) {
            await res.arrayBuffer();
            ok++;
          }
        } catch { /* ignore individual clip error */ }
        done++;
      }));
      if (onProgress) onProgress(done, total);
    }
    return { ok, total };
  }

  _sample(buffer, volume, loop = false, rate = 1, dest = null) {
    const src = this.ctx.createBufferSource(), gain = this.ctx.createGain();
    src.buffer = buffer; src.loop = loop; src.playbackRate.value = rate;
    gain.gain.value = volume;
    src.connect(gain); gain.connect(dest || this.sfxBus || this.ctx.destination); src.start();
    return { src, gain };
  }

  mix() {
    if (!this.ctx) return;
    const duck = this.talking ? 0.38 : 1;
    const now = this.ctx.currentTime;
    const master = this.settings.muted ? 0 : Math.max(0, Math.min(1, this.settings.masterVol ?? 0.75));
    this.masterGain?.gain.setTargetAtTime(master, now, 0.025);
    this.musicBus?.gain.setTargetAtTime(this._subVol('music') * duck, now, 0.045);
    this.ambienceBus?.gain.setTargetAtTime(this._subVol('ambience') * duck * 0.34, now, 0.18);
    this.sfxBus?.gain.setTargetAtTime(this._subVol('sfx'), now, 0.025);
    this.voiceBus?.gain.setTargetAtTime(this._subVol('voice'), now, 0.025);
  }

  stopVoice(){
    this.voiceId++;
    this.loadingVoice=false;
    clearTimeout(this.voiceTimeout);
    try{this.voice?.src.stop();}catch{}
    this.voice=null;
    this.talking=false;
    this.mix();
  }

  laugh(){
    this.laughTake=(this.laughTake||0)%3+1;
    return this.speak('', 'laugh'+this.laughTake);
  }

  async speak(text,sting=null){
    this.stopVoice();
    const id=this.voiceId,s=this.settings;
    if((!text&&!sting)||!this.ctx||!s.narratorOn||!s.voiceOn||!this._vol('voice'))return false;
    this.resume();
    const end=()=>{if(id===this.voiceId)this.stopVoice();};
    try{
      const clip=sting||DUB_CLIPS.get(text);
      if(!clip)return false;
      this.loadingVoice=true;
      const buf=await this._buffer(clip);
      if(id===this.voiceId)this.loadingVoice=false;
      if(id!==this.voiceId||!this._vol('voice')||!buf)return false;
      this.voice=this._sample(buf,1,false,1,this.voiceBus||this.ctx.destination);
      this.voice.src.onended=end;
      this.talking=true;this.mix();
      this.voiceTimeout=setTimeout(end,(buf.duration+2)*1000);
      return true;
    }catch{end();return false;}
  }

  weatherMix(kind,strength){
    if(!this.ctx||!this.ambienceBus)return;
    const now=this.ctx.currentTime;
    if(this.frontKind!==kind){
      this.frontKind=kind;
      const token=this.frontToken={};
      if(this.frontTrack){
        this.frontTrack.gain.gain.setTargetAtTime(0,now,.07);
        this.frontTrack.src.stop(now+.38);this.frontTrack=null;
      }
      this.frontGain=0;
      if(!kind)return;
      // These four loops are bundled. Do not make a network request on entry.
      const clip=SKY_TYPES[kind][3];
      this._buffer(clip).then(buffer=>{
        if(!buffer||token!==this.frontToken)return;
        this.frontTrack=this._sample(buffer,0,true,kind==='dusk' ? .55 : kind==='frost' ? 1.33 : 1.04,this.ambienceBus);
        this.frontTrack.gain.gain.setTargetAtTime(this.frontGain,this.ctx.currentTime,.12);
      });
    }
    if(!kind)return;
    const gain=Math.round(strength*14)/14*(kind==='fog' ? .75 : 1.4);
    if(gain===this.frontGain)return;
    this.frontGain=gain;
    this.frontTrack?.gain.gain.setTargetAtTime(gain,now,.1);
  }

  async _ambience(){
    this.bedRequested=true;
    const token=++this.sceneId;
    const [clip,rate]=this.scene==='kiln'?['wind',.46]:
      this.scene==='endless'?['rain',.82]:this.scene==='longhaul'?['ridge',.78]:
      this.scene==='midway'?['drip',.86]:this.currentChapter===4?['ridge',1.1]:this.currentChapter===2?['drip',1]:
      [null,['wind',1.12],['rain',1],['wind',.64],['wind',1.48],['rain',.62],['wind',.39]][this.currentChapter]||['wind',1];
    const buffer=await this._buffer(clip);
    if(!buffer||token!==this.sceneId)return;
    this.bed=this._sample(buffer,1,true,rate,this.ambienceBus||this.ctx.destination);
    this.mix();
  }

  _subVol(type) {
    const sub = this.settings[type+'Vol'] ?? (type==='music' ? .55 : .85);
    return Math.max(0, Math.min(1, sub));
  }

  _vol(type) {
    if (this.settings.muted) return 0;
    const m = this.settings.masterVol ?? 0.75;
    const sub = this.settings[type+'Vol'] ?? (type==='music' ? .55 : .85);
    return Math.max(0, Math.min(1, m * sub));
  }

  _toneAt(when, freq, dur, wave = 'square', gainAmt = 0.12, slideTo = null, dest = null) {
    if (!this.ctx || this.ctx.state !== 'running' || gainAmt <= 0.001) return;
    try {
      const start = Math.max(this.ctx.currentTime, when);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, start);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(24, slideTo), start + dur);
      }
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(gainAmt, start + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, start + dur);
      osc.connect(g);
      g.connect(dest || this.sfxBus || this.ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.025);
      osc.onended = () => {
        try { osc.disconnect(); g.disconnect(); } catch {}
      };
    } catch { /* ignore audio errors */ }
  }

  _tone(freq, dur, wave = 'square', gainAmt = 0.12, slideTo = null, delay = 0) {
    if (!this.ctx) return;
    this._toneAt(this.ctx.currentTime + delay, freq, dur, wave, gainAmt, slideTo, this.sfxBus || this.ctx.destination);
  }

  _noiseAt(when, dur, gainAmt = 0.1, dest = null) {
    if (!this.ctx || this.ctx.state !== 'running' || gainAmt <= 0.001) return;
    try {
      const start = Math.max(this.ctx.currentTime, when);
      const bufSize = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gainAmt, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + dur);
      src.connect(g);
      g.connect(dest || this.sfxBus || this.ctx.destination);
      src.start(start);
      src.onended = () => {
        try { src.disconnect(); g.disconnect(); } catch {}
      };
    } catch { /* ignore */ }
  }

  _noise(dur, gainAmt = 0.1, delay = 0) {
    if (!this.ctx) return;
    this._noiseAt(this.ctx.currentTime + delay, dur, gainAmt, this.sfxBus || this.ctx.destination);
  }

  // Four-voice cartridge arrangement: two pulse voices, triangle bass and
  // a noise drum. Use the existing transport, music bus and chapter scores.
  _chipStep(theme,idx,sec,pitch,dest){
    const t=this.nextNoteTime,beat=this.stepIdx%16,bar=Math.floor(this.stepIdx/16)%4;
    const lead=NOTE_FREQ[theme.melody[idx]],answer=NOTE_FREQ[theme.harmony[idx]],bass=NOTE_FREQ[theme.bass[idx]];
    const inverted=this.dynState.gravityDir<0;
    const drumMask=this.scene==='skyway'?0x4921:this.scene==='kiln'?0x9191:this.scene==='endless'?0x4949:
      [0,0x1111,0x4121,0x5151,0x1911,0x4921,0x5955][this.currentChapter]||0x1111;
    if(lead&&(bar!==3||beat%2===0||this.tensionMode)){
      const f=lead*pitch*(inverted?1.122:1);
      this._toneAt(t,f,sec*(beat%4===0 ? .85:.63),'square',.052,null,dest);
    }
    if(answer&&bar!==3){
      this._toneAt(t+sec*.12,answer*pitch,sec*.48,'square',.026,null,dest);
      if(beat%4===2)this._toneAt(t+sec*.64,answer*pitch*1.5,sec*.26,'square',.019,null,dest);
    }
    if(bass){
      this._toneAt(t,bass*pitch*(beat%2 ? .5:1),sec*.92,'triangle',.115,null,dest);
    }
    if(drumMask&(1<<beat))this._toneAt(t,146,.095,'triangle',.105,45,dest);
    if(beat%4===2)this._noiseAt(t,.047,.038,dest);
    else if(this.tensionMode&&beat%2===1)this._noiseAt(t,.018,.025,dest);
  }

  // Web Audio lookahead scheduler: rock-solid timing with live tempo & zone pitch modulation
  startMusic(chapter,scene='story') {
    if (this.currentChapter === chapter && this.scene===scene && this.bgmTimer) return;
    this.stopMusic();
    this.scene=scene;
    this.currentChapter = chapter;
    if(this.ctx)this._ambience();
    const theme = CHAPTER_THEMES[chapter] || CHAPTER_THEMES[1];
    this.stepIdx = 0;
    this.nextNoteTime = this.ctx ? this.ctx.currentTime + 0.06 : 0;

    const scheduleAhead = 0.12;
    this.bgmTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      if (this.nextNoteTime < this.ctx.currentTime - 0.1) {
        this.nextNoteTime = this.ctx.currentTime + 0.02;
      }
      while (this.nextNoteTime < this.ctx.currentTime + scheduleAhead) {
        const ts = Math.max(0.55, Math.min(1.35, this.dynState.timeScale || 1.0));
        const tempoMult = (this.tensionMode ? 1.18 : 1.0) * ts;
        const stepSec = (60 / (theme.bpm * tempoMult)) / 2;

        if (Date.now() >= this.cutoutUntil) {
          if (this._vol('music') > 0.001) {
            const len = theme.melody.length;
            const rawIdx = this.stepIdx % len;
            const idx = this.dynState.reversed ? (len - 1 - rawIdx) : rawIdx;
            const pitchMult =
              (this.tensionMode ? 1.06 : 1.0) *
              (this.dynState.timeScale < 0.85 ? 0.88 : this.dynState.timeScale > 1.08 ? 1.04 : 1.0);

            const dest = this.musicBus || this.ctx.destination;
            if(this.settings.arcadeStyle){
              this._chipStep(theme,idx,stepSec,pitchMult,dest);
            }else{
              // Two bars of counter-rhythm, with a different pulse for each room.
              const beat=this.stepIdx%16;
              // Let the fourth bar breathe. Echo the bass in the distance and
              // leave the centre of the mix clear for the trap telegraphs.
              const bar=Math.floor(this.stepIdx/16)%4;
              const note=NOTE_FREQ[theme.bass[idx]];
              if(note && (beat===0||beat===8)&&!this.tensionMode){
                const bed=this.ambienceBus||dest;
                this._toneAt(this.nextNoteTime,note*.5,stepSec*7,'sine',.23,null,bed);
                this._toneAt(this.nextNoteTime+stepSec,note*1.5,stepSec*4,'triangle',.085,null,bed);
              }
              if(this.scene==='longhaul'&&beat%4===3)
                this._toneAt(this.nextNoteTime,beat===15?587:392,.17,'sine',.045,294,dest);
              const pattern=this.scene==='kiln'?0x9191:this.scene==='endless'?0x4a49:
                [0,0x1111,0x4121,0x5555,0x1911,0x4921,0x5955][chapter];
              if(pattern & (1<<beat)){
                this._toneAt(this.nextNoteTime,132,.14,'sine',0.105,49,dest);
                if(chapter===3||this.scene==='kiln')this._toneAt(this.nextNoteTime,980,.043,'triangle',0.048,570,dest);
              }
              if(this.stepIdx%32===28 && NOTE_FREQ[theme.bass[idx]]){
                this._toneAt(this.nextNoteTime,NOTE_FREQ[theme.bass[idx]]*1.5,stepSec*3,'sine',0.05,null,dest);
              }
              const mNote = theme.melody[idx];
              const hNote = theme.harmony[idx];
              const bNote = theme.bass[idx];

              if (mNote && NOTE_FREQ[mNote] && (bar!==3||beat%2===0||this.tensionMode)) {
                const mFreq = NOTE_FREQ[mNote] * pitchMult * (this.dynState.gravityDir < 0 ? 1.122 : 1.0);
                this._toneAt(this.nextNoteTime, mFreq, stepSec * 0.86, theme.wave, 0.075, null, dest);
              }
              if (hNote && NOTE_FREQ[hNote]) {
                const hFreq = NOTE_FREQ[hNote] * pitchMult;
                this._toneAt(this.nextNoteTime, hFreq, stepSec * 0.96, theme.harmWave, 0.045, null, dest);
              }
              if (bNote && NOTE_FREQ[bNote]) {
                const bFreq = NOTE_FREQ[bNote] * pitchMult;
                this._toneAt(this.nextNoteTime, bFreq, stepSec * 0.98, theme.bassWave, 0.09, null, dest);
              }
              if (rawIdx % 4 === 2) this._noiseAt(this.nextNoteTime, 0.03, 0.035, dest);
              else if (this.tensionMode && rawIdx % 2 === 1) this._noiseAt(this.nextNoteTime, 0.02, 0.028, dest);
            }
          }
        }
        this.nextNoteTime += stepSec;
        this.stepIdx++;
      }
    }, 28);
  }

  stopMusic() {
    this.weatherMix(null,0);
    this.sceneId++;
    this.bedRequested=false;
    this.bed?.src.stop();this.bed=null;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    this.currentChapter = 0;
    this.tensionMode = false;
    this.setDynamicState({ timeScale: 1.0, gravityDir: 1, reversed: false });
  }

  play(sfxName) {
    if (!this.ctx || this.ctx.state !== 'running' || this._vol('sfx') <= 0.001) return;
    const v = 1;
    const nowMs = Date.now();
    const minGap = sfxName === 'step' ? 90 : 45;
    if (nowMs - (this.lastSfxTime[sfxName] || 0) < minGap) return;
    this.lastSfxTime[sfxName] = nowMs;
    if(this.settings.arcadeStyle){
      // Short stepped pitches leave the voice and danger cues intelligible.
      const seq={jump:[262,330,440],double_jump:[392,523,784],death:[392,311,247,165,98],
        ui:[523,784],spring:[247,330,494,659,988],coin:[880,1318]}[sfxName];
      if(seq){
        const gap=sfxName==='death' ? .045:sfxName==='ui' ? .023:.032;
        seq.forEach((f,i)=>this._tone(f,gap*1.36,'square',sfxName==='ui' ? .046:.076,null,i*gap));
        return;
      }
    }
    if(this.settings.arcadeStyle&&(sfxName==='secret'||sfxName==='clear'||sfxName==='fake_clear')){
      // Replace the normal cue, don't stack it. Keep the decoy's opening
      // identical to the real finish so the audio never gives it away.
      const save=sfxName==='secret';
      const notes=save?[659,988,1319]:[523,784,659,988,1046,1568];
      const beat=save ? .063 : .073;
      notes.forEach((f,i)=>{
        const last=i===notes.length-1;
        this._tone(f,last ? .15 : .066,'square',.078,null,i*beat);
        if(i%2===0)this._tone(f/2,beat*1.8,'triangle',.092,null,i*beat);
      });
      if(sfxName==='fake_clear'){
        this.cutMusicBrief(1600);
        this._tone(740,.28,'sawtooth',.18,190,.78);
        this._noise(.12,.16,.78);
      }
      return;
    }
    if(TRAP_AUDIO.includes(sfxName)){
      const n=this.variants[sfxName]=this.variants[sfxName]===1?2:1;
      const scene=this.sceneId;
      this._buffer(sfxName+n).then(buf=>{
        if(buf&&scene===this.sceneId&&Date.now()-nowMs<180)
          this._sample(buf,sfxName==='boo' ? .25 : .48,false,1,this.sfxBus||this.ctx.destination);
      });
    }

    switch (sfxName) {
      case 'jump':
        this._tone(265, 0.11, 'square', v * 0.14, 570);
        break;
      case 'double_jump':
        this._tone(390, 0.08, 'triangle', v * 0.16, 760);
        this._tone(550, 0.11, 'square', v * 0.11, 940, 0.035);
        break;
      case 'land':
        this._tone(115, 0.055, 'triangle', v * 0.13, 62);
        break;
      case 'step':
        this._tone(155 + Math.random() * 35, 0.028, 'triangle', v * 0.045);
        break;
      case 'boo':
        this._noise(.055,v*.07);
        this._tone(145,.16,'triangle',v*.15,665);
        this._tone(480,.2,'sine',v*.11,110,.075);
        break;
      case 'spike':
        this._tone(540, 0.075, 'sawtooth', v * 0.14, 175);
        break;
      case 'crumble':
        this._noise(0.13, v * 0.14);
        this._tone(135, 0.11, 'square', v * 0.11, 68);
        break;
      case 'spring':
        this._tone(210, 0.2, 'sine', v * 0.18, 900);
        break;
      case 'laser':
        this._tone(860, 0.16, 'sawtooth', v * 0.14, 210);
        break;
      case 'coin':
        this._tone(987, 0.065, 'square', v * 0.12);
        this._tone(1318, 0.13, 'square', v * 0.12, null, 0.065);
        break;
      case 'angry':
        this._tone(185, 0.16, 'sawtooth', v * 0.18, 92);
        break;
      case 'relay':
        this._tone(330,.09,'triangle',v*.17,660);
        break;
      case 'switch':
        this._tone(440, 0.055, 'square', v * 0.13, 680);
        break;
      case 'gravity':
        this._tone(290, 0.2, 'sine', v * 0.16, 740);
        break;
      case 'glitch':
        this._noise(0.07, v * 0.12);
        this._tone(720, 0.05, 'sawtooth', v * 0.12, 185);
        break;
      case 'countdown':
        this._tone(880, 0.05, 'square', v * 0.11);
        break;
      case 'narrator':
        this._tone(340 + Math.random() * 90, 0.04, 'triangle', v * 0.06, 420);
        break;
      case 'death': {
        const r = Math.floor(Math.random() * 4);
        if (r === 0) {
          this._tone(700, 0.22, 'sine', v * 0.2, 130);
          this._noise(0.09, v * 0.13, 0.05);
        } else if (r === 1) {
          this._tone(311, 0.11, 'sawtooth', v * 0.16, 293);
          this._tone(277, 0.19, 'sawtooth', v * 0.16, 180, 0.11);
        } else if (r === 2) {
          this._noise(0.16, v * 0.2);
          this._tone(235, 0.16, 'square', v * 0.16, 55);
        } else {
          this._tone(420, 0.08, 'triangle', v * 0.17, 150);
          this._tone(160, 0.16, 'sawtooth', v * 0.16, 70, 0.08);
        }
        break;
      }
      case 'fake_clear':
        this.cutMusicBrief(1600);
        this._tone(523, 0.085, 'square', v * 0.14);
        this._tone(659, 0.085, 'square', v * 0.14, null, 0.085);
        this._tone(784, 0.085, 'square', v * 0.14, null, 0.17);
        this._tone(1046, 0.22, 'square', v * 0.15, null, 0.255);
        // Delayed glitch record-scratch reveal!
        this._tone(740, 0.28, 'sawtooth', v * 0.18, 190, 0.78);
        this._noise(0.12, v * 0.16, 0.78);
        break;
      case 'clear':
        this._tone(523, 0.085, 'square', v * 0.14);
        this._tone(659, 0.085, 'square', v * 0.14, null, 0.085);
        this._tone(784, 0.085, 'square', v * 0.14, null, 0.17);
        this._tone(1046, 0.26, 'square', v * 0.16, null, 0.255);
        break;
      case 'secret':
        this._tone(587, 0.08, 'triangle', v * 0.16);
        this._tone(880, 0.08, 'triangle', v * 0.16, null, 0.08);
        this._tone(1174, 0.2, 'triangle', v * 0.16, null, 0.16);
        break;
      case 'ui':
        this._tone(620, 0.038, 'triangle', v * 0.11, 830);
        break;
    }
  }
}
