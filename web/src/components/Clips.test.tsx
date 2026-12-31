import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClipOut } from "@/lib/api";
import { ReaderAudioProvider } from "./ReaderAudio";
import { ReaderAudio } from "@/lib/readerAudio";
import { Clips, HeardOn, clipShift } from "@/components/Clips";

vi.mock("next/navigation", () => ({ usePathname: () => location.pathname }));

const show = { slug: "et", name: "The Morning Brief", publisher: "The Economic Times", art_url: null, site_url: null };
const clip = (over: Partial<ClipOut> = {}): ClipOut => ({
  show,
  episode_title: "Ep",
  episode_url: "https://et.example/ep",
  audio_url: "https://cdn.example/ep.mp3",
  audio_duration_s: 900,
  published_at: new Date().toISOString(),
  start_s: 120,
  end_s: 180,
  text: "the rupee fell sharply on Monday",
  words: [["the", 120, 120.2], ["rupee", 120.2, 120.6], ["fell", 120.6, 121], ["sharply", 121, 121.5], ["on", 121.5, 121.7], ["Monday", 121.7, 122]],
  score: 0.9,
  ...over,
});

// jsdom has no media pipeline: play()/pause() are stubbed and the element's
// duration/currentTime are set by hand, then the events are fired.
const elements: HTMLAudioElement[] = [];
beforeEach(() => {
  elements.length = 0;
  vi.stubGlobal("Audio", function () {
    const el = document.createElement("audio");
    elements.push(el);
    return el;
  });
  Object.defineProperty(HTMLMediaElement.prototype, "play", { configurable: true, value: vi.fn().mockResolvedValue(undefined) });
  Object.defineProperty(HTMLMediaElement.prototype, "pause", { configurable: true, value: vi.fn() });
  Object.defineProperty(HTMLMediaElement.prototype, "load", { configurable: true, value: vi.fn() });
  Object.defineProperty(HTMLMediaElement.prototype, "duration", { configurable: true, writable: true, value: 900 });
});
afterEach(() => vi.useRealTimers());

const audioEl = () => elements.at(-1)!;
function record(clips: ClipOut[], id = "e1") {
  return <ReaderAudioProvider><Clips eventId={id} clips={clips} /></ReaderAudioProvider>;
}

describe("the clip shift", () => {
  it("is the difference in duration once it is more than noise", () => {
    expect(clipShift(900, 900)).toBe(0);
    expect(clipShift(900.8, 900)).toBe(0);
    expect(clipShift(931, 900)).toBe(31); // a 31 s pre-roll the host stitched in for this reader
    expect(clipShift(NaN, 900)).toBe(0);
    expect(clipShift(900, null)).toBe(0);
  });
});

describe("Clips — one player, the publisher's file", () => {
  it("plays from the clip's start, not from the top of the episode", async () => {
    render(record([clip()]));
    await userEvent.click(screen.getByRole("button", { name: /Play the clip/ }));
    const el = audioEl();
    expect(el.src).toBe("https://cdn.example/ep.mp3");
    act(() => { fireEvent.loadedMetadata(el); });
    expect(el.currentTime).toBe(120);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
  });

  it("adds the ad shift when the loaded file is longer than the one we transcribed", async () => {
    render(record([clip()]));
    await userEvent.click(screen.getByRole("button", { name: /Play the clip/ }));
    const el = audioEl();
    Object.defineProperty(el, "duration", { configurable: true, value: 930 });
    act(() => { fireEvent.loadedMetadata(el); });
    expect(el.currentTime).toBe(150);
  });

  it("advances to the next clip at the end of this one, and stops after the last", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const second = clip({ audio_url: "https://cdn.example/other.mp3", start_s: 40, end_s: 70, episode_title: "Other" });
    render(record([clip(), second]));
    await userEvent.click(screen.getAllByRole("button", { name: /Play the clip/ })[0]);
    const el = audioEl();
    act(() => { fireEvent.loadedMetadata(el); fireEvent.play(el); });
    el.currentTime = 181; // past end_s
    act(() => { fireEvent.timeUpdate(el); });
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(500); });
    expect(audioEl().src).toBe(second.audio_url);
    const last = audioEl();
    fireEvent.loadedMetadata(last);
    last.currentTime = 70;
    fireEvent.timeUpdate(last);
    await act(async () => { await vi.advanceTimersByTimeAsync(500); });
    expect(elements).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Play" })).toBeVisible();
  });

  it("keeps listening past the clip when the reader asks", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(record([clip(), clip({ start_s: 300, end_s: 330 })]));
    await userEvent.click(screen.getAllByRole("button", { name: /Play the clip/ })[0]);
    const el = audioEl();
    act(() => { fireEvent.loadedMetadata(el); fireEvent.play(el); });
    await userEvent.click(screen.getAllByRole("button", { name: "Keep listening" })[0]);
    (HTMLMediaElement.prototype.pause as ReturnType<typeof vi.fn>).mockClear();
    el.currentTime = 181;
    act(() => { fireEvent.timeUpdate(el); });
    expect(HTMLMediaElement.prototype.pause).not.toHaveBeenCalled();
    expect(el.currentTime).toBe(181);
  });

  it("inks the words as they are spoken", async () => {
    render(record([clip()]));
    await userEvent.click(screen.getByRole("button", { name: /Play the clip/ }));
    const el = audioEl();
    act(() => { fireEvent.loadedMetadata(el); fireEvent.play(el); });
    el.currentTime = 120.7;
    act(() => { fireEvent.timeUpdate(el); });
    expect(screen.getByText("fell").className).toBe("clip-word-said");
    expect(screen.getByText("Monday").className).toBe("clip-word");
  });

  it("names the show, the publisher and the whole episode — on the card and again on the transcript window", () => {
    render(record([clip()]));
    expect(screen.getAllByText("The Morning Brief").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/The Economic Times/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Full episode/ })).toHaveAttribute("href", "https://et.example/ep");
    expect(screen.getByText(/Transcript 2:00–3:00/)).toBeInTheDocument();
  });

  it("renders nothing at all with no clips", () => {
    const { container } = render(record([]));
    expect(container).toBeEmptyDOMElement();
  });
});

describe("HeardOn", () => {
  it("counts the shows and is absent when there are none", () => {
    const { rerender } = render(<HeardOn shows={["et", "hindu"]} />);
    expect(screen.getByText("Heard on 2 shows")).toBeInTheDocument();
    rerender(<HeardOn shows={[]} />);
    expect(screen.queryByText(/Heard on/)).toBeNull();
  });
});

describe("Clips — the now-playing bar", () => {
  it("preserves the active playhead across records, interruption and return until closed", async () => {
    const { rerender } = render(record([clip()]));
    expect(elements).toHaveLength(0);
    await userEvent.click(screen.getByRole("button", { name: /Play the clip/ }));
    const audio = audioEl();
    fireEvent.loadedMetadata(audio);
    audio.currentTime = 130;
    fireEvent.timeUpdate(audio);
    rerender(record([clip()], "e2"));
    expect(screen.getByRole("link", { name: /Return to/ })).toHaveAttribute("href", "/story/e1#heard");
    expect(screen.getByRole("button", { name: /Play the clip/ })).toBeVisible();
    fireEvent.pause(audio);
    await userEvent.click(screen.getByRole("button", { name: "Play" }));
    rerender(record([clip()]));
    expect(screen.getByRole("button", { name: /Pause the clip/ })).toBeVisible();
    expect(audio.currentTime).toBe(130);
    expect(elements).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Close player" }));
    expect(screen.queryByRole("region", { name: "Now playing" })).toBeNull();
    expect(audio.hasAttribute("src")).toBe(false);
  });
});

describe("shared transport", () => {
  const first = clip();
  const other = clip({ start_s: 300, end_s: 330 });
  const queue = [first, other];

  it("starts inside the gesture, guards the pre-roll and ignores retired callbacks and play failures", async () => {
    const audio = new ReaderAudio();
    let reject!: () => void;
    vi.mocked(HTMLMediaElement.prototype.play).mockImplementationOnce(() => new Promise((_, fail) => { reject = fail; }));
    audio.select("e1", queue, first);
    const old = audioEl();
    expect(old.muted).toBe(true);
    const metadata = old.onloadedmetadata!;
    const ended = old.onended!;
    audio.select("e1", queue, other);
    const next = audioEl();
    expect(old.hasAttribute("src")).toBe(false);
    metadata.call(old, new Event("loadedmetadata"));
    ended.call(old, new Event("ended"));
    reject();
    await Promise.resolve();
    expect(audio.playback()).toMatchObject({ index: 1, playing: true });
    fireEvent.loadedMetadata(next);
    expect(next.currentTime).toBe(300);
    expect(next.muted).toBe(false);
    audio.close();
    expect(audio.playback()).toBeNull();
  });

  it("keeps a paused initial seek silent and honors an early request to finish the episode", () => {
    const audio = new ReaderAudio();
    audio.select("e1", queue, first);
    const el = audioEl();
    audio.keepListening();
    audio.pause();
    Object.defineProperty(el, "duration", { value: 870 });
    fireEvent.loadedMetadata(el);
    expect(el.currentTime).toBe(90);
    expect(el.muted).toBe(true);
    expect(audio.playback()).toMatchObject({ playing: false, freeRun: true, end: 900 });
    audio.resume();
    expect(el.muted).toBe(false);
    audio.seek(955);
    expect(el.currentTime).toBe(870);
    expect(audio.playback()?.playing).toBe(false);
    audio.close();
  });

  it("releases the session and its headset handlers on sign-out, including stale actions", async () => {
    const handlers = new Map<string, (() => void) | null>();
    const mediaSession = {
      metadata: null,
      setActionHandler(action: string, fn: (() => void) | null) { handlers.set(action, fn); },
    };
    Object.defineProperty(navigator, "mediaSession", { configurable: true, value: mediaSession });
    localStorage.setItem("prism.session.v1", JSON.stringify({ userId: "1", email: "a@example.test" }));
    try {
      render(record(queue));
      await userEvent.click(screen.getAllByRole("button", { name: /Play the clip/ })[0]);
      const firstAction = handlers.get("nexttrack")!;
      act(firstAction);
      expect(elements).toHaveLength(2);
      act(firstAction);
      expect(screen.getByRole("button", { name: "Pause" })).toBeVisible();
      const next = handlers.get("nexttrack")!;
      localStorage.removeItem("prism.session.v1");
      fireEvent(window, new Event("prism-session"));
      act(next);
      expect(elements).toHaveLength(2);
      expect(audioEl().hasAttribute("src")).toBe(false);
      expect(handlers.get("play")).toBeNull();
      expect(screen.queryByRole("region", { name: "Now playing" })).toBeNull();
    } finally {
      Reflect.deleteProperty(navigator, "mediaSession");
      localStorage.clear();
    }
  });

  it("resumes each clip in original seconds, clamps pending and active seeks and keeps reorder independent", () => {
    const audio = new ReaderAudio();
    audio.select("e1", queue, first);
    audio.seek(145);
    Object.defineProperty(audioEl(), "duration", { value: 930 });
    fireEvent.loadedMetadata(audioEl());
    expect(audioEl().currentTime).toBe(175);
    audio.move(0, 1);
    expect(audio.playback()).toMatchObject({ index: 1, queue: [other, first] });
    audio.select("e1", queue, other);
    fireEvent.loadedMetadata(audioEl());
    audio.seek(0);
    expect(audioEl().currentTime).toBe(300);
    audio.select("e1", queue, first);
    fireEvent.loadedMetadata(audioEl());
    expect(audioEl().currentTime).toBe(145);
    audio.pause();
    audio.seek(999);
    expect(audioEl().currentTime).toBe(180);
    expect(audio.playback()?.playing).toBe(false);
    audio.close();
  });

  it("does not advance after stopping a pending handoff or reaching the original episode end in keep-listening mode", () => {
    vi.useFakeTimers();
    const audio = new ReaderAudio();
    audio.select("e1", queue, first);
    fireEvent.loadedMetadata(audioEl());
    audioEl().currentTime = 180;
    fireEvent.timeUpdate(audioEl());
    audio.close();
    vi.advanceTimersByTime(500);
    expect(elements).toHaveLength(1);
    audio.select("e1", queue, first);
    fireEvent.loadedMetadata(audioEl());
    audio.keepListening();
    fireEvent.ended(audioEl());
    vi.advanceTimersByTime(500);
    expect(elements).toHaveLength(2);
    expect(audio.playback()).toMatchObject({ playing: false, time: 900 });
    audio.close();
  });

  it("releases blocked or unsupported media and offers a deliberate retry", async () => {
    vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValueOnce(new Error());
    render(record(queue));
    await userEvent.click(screen.getAllByRole("button", { name: /Play the clip/ })[0]);
    expect(await screen.findByRole("alert")).toHaveTextContent(/unavailable/i);
    expect(audioEl().hasAttribute("src")).toBe(false);
    await userEvent.click(screen.getByRole("button", { name: "Retry playback" }));
    expect(elements).toHaveLength(2);
    fireEvent.error(audioEl());
    expect(screen.getByRole("alert")).toBeVisible();
    vi.stubGlobal("Audio", undefined);
    await userEvent.click(screen.getByRole("button", { name: "Retry playback" }));
    expect(screen.getByRole("alert")).toBeVisible();
  });

  it("invalidates speech on publisher takeover and pauses the publisher before speech", () => {
    const utterances: SpeechSynthesisUtterance[] = [];
    vi.stubGlobal("SpeechSynthesisUtterance", class {});
    const audio = new ReaderAudio();
    const cancel = vi.fn();
    vi.stubGlobal("speechSynthesis", { cancel, speak(u: SpeechSynthesisUtterance) {
      expect(audio.playback()?.playing).toBe(false);
      utterances.push(u);
    } });
    audio.select("e1", queue, first);
    audio.read({ owner: Symbol(), blocks: ["one", "two"], active: 0, status: "playing", rate: 1 });
    audio.readingSpeed(1.5);
    expect(utterances[1].rate).toBe(1.5);
    audio.resume();
    expect(cancel).toHaveBeenCalledTimes(2);
    for (const u of utterances) u.onend!.call(u, {} as SpeechSynthesisEvent);
    expect(audio.narration()).toBeNull();
    expect(audio.playback()?.playing).toBe(true);
    audio.close();
  });
});
