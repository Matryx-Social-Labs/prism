import type { ClipOut } from "./api";

export const PODCAST_CLIPS = process.env.NEXT_PUBLIC_PODCAST_CLIPS !== "0";

// Hosts can stitch a different pre-roll into each request. All public times
// (including transcript seeks and saved positions) use the original clock.
export function clipShift(loaded: number, original: number | null | undefined) {
  if (!original || original <= 0 || !Number.isFinite(original) || !Number.isFinite(loaded) || loaded <= 0) return 0;
  const shift = loaded - original;
  return Math.abs(shift) >= 1.5 ? shift : 0;
}

export function clock(seconds: number) {
  const t = Math.max(0, Math.round(seconds));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}

export function clipKey(event: string, clip: ClipOut) {
  return JSON.stringify([event, clip.audio_url, clip.start_s, clip.end_s]);
}

// Attribution can differ even for an identical recording and interval.
export function clipCreditKey(source: string, clip: ClipOut) {
  const { slug, name, publisher } = clip.show;
  return JSON.stringify([source, slug, name, publisher, clip.episode_url, clip.episode_title]);
}

type Playback = {
  event: string;
  queue: ClipOut[];
  index: number;
  time: number;
  end: number;
  rate: number;
  playing: boolean;
  freeRun: boolean;
  error?: string;
};

export type Reading = {
  owner: symbol;
  blocks: string[];
  active: number;
  rate: number;
  status: "playing" | "paused" | "failed";
};

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** One per mounted reader layout. No media, storage or browser work on construction. */
export class ReaderAudio {
  private listeners = new Set<() => void>();
  private positions = new Map<string, { time: number; credit: string }>();
  private player: Playback | null = null;
  private reading: Reading | null = null;
  private utterance?: SpeechSynthesisUtterance;
  private media?: HTMLAudioElement;
  private attempt = 0;
  private shift?: number;
  private timer?: number;
  private volume = 1;
  private advancing = false;

  subscribe = (notify: () => void) => {
    this.listeners.add(notify);
    return () => { this.listeners.delete(notify); };
  };
  playback = () => this.player;
  narration = () => this.reading;
  private notify() { this.listeners.forEach(fn => fn()); }
  private update(patch: Partial<Playback>) {
    if (!this.player) return;
    this.player = { ...this.player, ...patch };
    this.notify();
  }

  position(event: string, clip: ClipOut) {
    const key = clipKey(event, clip);
    const p = this.player;
    if (p && clipKey(p.event, p.queue[p.index]) === key) return p.time;
    return this.positions.get(key)?.time ?? clip.start_s;
  }

  // Resume by recording, but only show its bookmark on the credited card.
  savedPosition(source: string, credit: string) {
    const saved = this.positions.get(source);
    return saved?.credit === credit ? saved.time : undefined;
  }

  // Preserve the reader's order on return, even if the server changes rank.
  // Browsing another event never replaces the queue. Only a play action can.
  select(event: string, clips: ClipOut[], clip: ClipOut, at?: number) {
    if (!PODCAST_CLIPS) return;
    const p = this.player;
    const key = clipKey(event, clip);
    // Keep the queue order and each chosen credit, but only resolve them
    // against the currently supplied rows. A deliberate selection wins.
    const prior = p?.event === event ? p.queue : [];
    const preferred = new Map(prior.map(item => [clipKey(event, item), item]));
    const previous = [...preferred.keys()];
    preferred.set(key, clip);
    const byKey = new Map<string, ClipOut>();
    for (const item of clips) {
      const source = clipKey(event, item);
      const choice = preferred.get(source);
      if (!byKey.has(source) || (choice && clipCreditKey(source, item) === clipCreditKey(source, choice))) {
        byKey.set(source, item);
      }
    }
    const selected = byKey.get(key);
    if (!selected) return;
    const same = previous.length === byKey.size && previous.every(source => byKey.has(source));
    const queue = same ? previous.map(source => byKey.get(source)!) : [...byKey.values()];
    const index = queue.indexOf(selected);
    if (p && previous[p.index] === key && !p.error) {
      if (!same || prior.some((item, i) => item !== queue[i])) this.update({ queue, index });
      if (at !== undefined) this.seek(at);
      if (!p.playing) this.resume();
      return;
    }
    this.start(event, queue, index, at);
  }

  private start(event: string, queue: ClipOut[], index: number, at?: number) {
    this.stopReading();
    this.release();
    const clip = queue[index];
    const time = at ?? this.position(event, clip);
    const rate = this.player?.rate ?? 1;
    this.player = {
      event, queue, index, rate, playing: false, freeRun: false, end: clip.end_s,
      time: time >= clip.end_s ? clip.start_s : Math.max(clip.start_s, time),
    };
    try {
      if (!clip.audio_url || !(clip.end_s > clip.start_s && clip.start_s >= 0)) throw Error();
      // A retired source cannot dispatch metadata, ended or error events
      // into a later selection, even when both use the same publisher URL.
      const el = new Audio();
      this.media = el;
      el.preload = "none";
      el.volume = this.volume;
      el.muted = true;
      el.onerror = () => { if (el === this.media) this.fail(); };
      el.onloadedmetadata = () => {
        if (el !== this.media || this.shift !== undefined || !this.player) return;
        this.shift = clipShift(el.duration, clip.audio_duration_s);
        const episodeEnd = el.duration - this.shift;
        const end = this.player.freeRun ? episodeEnd : Math.min(clip.end_s, episodeEnd);
        if (!Number.isFinite(end)) return this.fail();
        if (end <= Math.max(clip.start_s, -this.shift)) return this.fail();
        this.update({ end });
        this.seek(this.player.time);
      };
      el.onplay = () => {
        // A late native play event must not restart a paused publisher
        // underneath speech or during the handoff to the next clip.
        if (el === this.media && (!this.player?.playing || this.advancing)) el.pause();
      };
      el.onseeked = () => {
        if (el !== this.media || el.seeking || this.shift === undefined) return;
        this.tick();
        if (this.player?.playing && this.media === el) el.muted = false;
      };
      el.ontimeupdate = el.onplaying = () => { if (el === this.media) this.tick(); };
      el.onpause = () => {
        if (el === this.media && el.paused && !el.ended && this.player?.playing && !this.advancing) this.pause();
      };
      el.onended = () => { if (el === this.media && this.shift !== undefined) this.finish(); };
      el.src = clip.audio_url;
      this.play();
    } catch { this.fail(); }
  }

  private play() {
    const el = this.media;
    if (!el || !this.player) return;
    const attempt = ++this.attempt;
    this.update({ playing: true });
    try {
      el.playbackRate = this.player.rate;
      // Consume the gesture synchronously. Keep the beginning of the file
      // silent until metadata and the initial offset seek have completed.
      if (this.shift !== undefined && !el.seeking) el.muted = false;
      void el.play().catch(() => { if (attempt === this.attempt) this.fail(); });
    } catch { this.fail(); }
  }

  private fail() {
    this.release();
    this.update({ playing: false, error: "Audio unavailable. Try again or read the transcript." });
  }

  private clearTimer() {
    window.clearTimeout(this.timer);
    this.timer = undefined;
    this.advancing = false;
  }

  private tick() {
    const el = this.media, p = this.player;
    if (!el || !p?.playing || el.seeking || this.shift === undefined || this.advancing) return;
    const time = el.currentTime - this.shift;
    if (time >= p.end) return this.finish();
    this.update({ time: Math.max(p.queue[p.index].start_s, time) });
    // timeupdate can be several hundred ms apart. Recheck the media clock
    // at the boundary too, without treating buffering as elapsed audio.
    this.clearTimer();
    if (p.end - time < 2) {
      this.timer = window.setTimeout(() => this.tick(), Math.max(30, (p.end - time) * 1000 / p.rate));
    }
  }

  private finish() {
    const p = this.player;
    if (!p?.playing || this.advancing) return;
    this.clearTimer();
    this.attempt++;
    this.advancing = true;
    this.media?.pause();
    const more = !p.freeRun && p.index + 1 < p.queue.length;
    this.update({ time: p.end, playing: more });
    if (more) this.timer = window.setTimeout(this.next, 400);
    else this.advancing = false;
  }

  next = () => {
    const p = this.player;
    if (p && p.index + 1 < p.queue.length) this.start(p.event, p.queue, p.index + 1);
    else this.pause();
  };

  pause = () => {
    this.clearTimer();
    this.attempt++;
    this.update({ playing: false });
    if (this.media) {
      this.media.muted = true;
      this.media.pause();
    }
  };

  resume = () => {
    const p = this.player;
    if (!p || p.playing) return;
    this.stopReading();
    if (p.error || p.time >= p.end) return this.start(p.event, p.queue, p.index, p.error ? p.time : p.queue[p.index].start_s);
    this.play();
  };

  seek(seconds: number) {
    const el = this.media, p = this.player;
    if (!p || !el || !Number.isFinite(seconds)) return;
    const resume = this.advancing;
    this.clearTimer();
    const time = clamp(seconds, Math.max(p.queue[p.index].start_s, -(this.shift ?? 0)), p.end);
    this.update({ time });
    if (this.shift === undefined) return;
    try {
      el.currentTime = time + this.shift;
      if (!el.seeking) {
        this.tick();
        if (this.player?.playing && this.media === el) el.muted = false;
      }
      if (resume && time < p.end) this.play();
    } catch { this.fail(); }
  }

  keepListening = () => {
    const el = this.media;
    if (!el) return;
    if (this.shift === undefined) return this.update({ freeRun: true });
    if (!Number.isFinite(el.duration)) return this.fail();
    const resume = this.advancing;
    this.clearTimer();
    this.update({ freeRun: true, end: el.duration - this.shift });
    if (resume) this.play();
  };

  speed(rate: number) {
    if (!this.media) return;
    try {
      this.media.playbackRate = rate;
      this.update({ rate });
      this.tick();
    } catch { this.fail(); }
  }

  move(from: number, to: number) {
    const p = this.player;
    if (!p?.queue[from] || !p.queue[to]) return;
    const queue = [...p.queue];
    queue.splice(to, 0, ...queue.splice(from, 1));
    this.update({ queue, index: queue.indexOf(p.queue[p.index]) });
  }

  private release() {
    this.clearTimer();
    this.attempt++;
    const el = this.media, p = this.player;
    this.media = undefined;
    this.shift = undefined;
    if (!el || !p) return;
    const clip = p.queue[p.index];
    const source = clipKey(p.event, clip);
    this.positions.set(source, { time: Math.min(clip.end_s, p.time), credit: clipCreditKey(source, clip) });
    this.volume = el.volume;
    el.onplay = el.onloadedmetadata = el.onseeked = el.onplaying = el.ontimeupdate = el.onpause = el.onended = el.onerror = null;
    el.pause();
    el.removeAttribute("src");
    el.load();
  }

  close = () => {
    this.release();
    this.player = null;
    this.notify();
  };

  reset = () => {
    this.stopReading();
    this.close();
    this.positions.clear();
    this.volume = 1;
  };

  private cancelSpeech() {
    if (!this.utterance) return;
    this.utterance = undefined;
    window.speechSynthesis.cancel();
  }

  stopReading = (owner?: symbol) => {
    if (!this.reading || (owner && this.reading.owner !== owner)) return;
    this.reading = null;
    this.cancelSpeech();
    this.notify();
  };

  read(reading: Reading) {
    if (this.player?.playing) this.pause();
    this.cancelSpeech();
    this.reading = { ...reading, status: "playing" };
    this.notify();
    const failed = () => {
      this.utterance = undefined;
      this.reading = { ...reading, status: "failed" };
      this.notify();
    };
    try {
      const u = new SpeechSynthesisUtterance(reading.blocks[reading.active]);
      this.utterance = u;
      u.rate = reading.rate;
      u.lang = document.documentElement.lang || "en-IN";
      u.onerror = () => { if (u === this.utterance) failed(); };
      u.onpause = () => { if (u === this.utterance) this.toggleReading(); };
      u.onend = () => {
        if (u !== this.utterance) return;
        this.utterance = undefined;
        const active = reading.active + 1;
        if (active < reading.blocks.length) this.read({ ...reading, active });
        else this.stopReading();
      };
      window.speechSynthesis.speak(u);
    } catch { failed(); }
  }

  // Restart only the current sentence on resume. Native pause can leave the
  // browser-wide speech queue suspended across record and identity changes.
  toggleReading = () => {
    if (!this.reading) return;
    if (this.reading.status !== "playing") return this.read(this.reading);
    this.cancelSpeech();
    this.reading = { ...this.reading, status: "paused" };
    this.notify();
  };

  readingSpeed(rate: number) {
    if (!this.reading) return;
    this.reading = { ...this.reading, rate };
    if (this.reading.status === "playing") this.read(this.reading);
    else this.notify();
  }
}
