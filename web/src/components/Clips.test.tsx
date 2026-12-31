import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClipOut } from "@/lib/api";
import { clipTranscript } from "./clipTranscript";
import { jumpTo } from "./story/StoryNav";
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

  it("names the show, the publisher and the whole episode — on the card with the original timestamps", () => {
    render(record([clip()]));
    expect(screen.getAllByText("The Morning Brief").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/The Economic Times/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Full episode/ })).toHaveAttribute("href", "https://et.example/ep");
    expect(screen.getByText(/2:00–3:00/)).toHaveTextContent("Transcript 2:00–3:00");
  });

  it("renders nothing at all with no clips", () => {
    const { container } = render(record([]));
    expect(container).toBeEmptyDOMElement();
  });
});

describe("individual podcast transcripts", () => {
  const first = clip();
  const second = clip({ audio_url: first.audio_url + "?2", episode_title: "2" });
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    HTMLDialogElement.prototype.close = function () { this.open = false; };
  });
  afterEach(() => {
    Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
    Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  });

  it("aligns case differences and repeated cues without changing the supplied text", () => {
    const [one, two, three, four] = first.words!;
    const capital = one[0].toUpperCase();
    const text = `${capital} ${two[0]}. ${three[0].toUpperCase()} ${one[0]} ${four[0]}.`;
    const words: ClipOut["words"] = [one, two, three, [one[0], 121, 121.2], [four[0], 122, 122.2]];
    const result = clipTranscript(clip({ text, words }));
    expect(result.markers).toEqual([three[1]]);
    expect(result.cues.map(c => c.start)).toEqual(words.map(w => w[1]));
    expect(result.cues[0].word).toBe(capital);
    expect(result.cues.map(c => c.before + c.word).join("") + result.tail).toBe(text);
  });

  it("uses a timed neighbour to locate the second sentence and skips ambiguous repeats", () => {
    const [one, two, three] = first.words!;
    const text = `${one[0]} ${two[0]}। ${one[0]} ${three[0]}.`;
    const repeated: [string, number, number] = [one[0], 120.3, 120.5];
    const result = clipTranscript(clip({ text, words: [repeated, three] }));
    expect(result.cues[0].before).toBe(`${one[0]} ${two[0]}। `);
    expect(result.markers).toEqual([120.3]);
    const joined = text.replace("। ", "।");
    expect(clipTranscript(clip({ text: joined, words: [repeated, three] })).markers).toEqual([120.3]);
    expect(clipTranscript(clip({ text, words: [repeated] }))).toMatchObject({ cues: [], markers: [], tail: text });
    expect(clipTranscript(clip({ text: one[0], words: [one, repeated] })).cues).toEqual([]);
    const twice = [text, text].join(" ");
    expect(clipTranscript(clip({ text: twice, words: [repeated, three] })).cues).toEqual([]);
  });

  it("preserves both supplied credits but only one queue position for duplicate media bounds", async () => {
    const alternate = { ...first, episode_title: second.episode_title };
    const { rerender } = render(record([first, alternate, second]));
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(3);
    await userEvent.click(within(items[1]).getByText("rupee"));
    fireEvent.loadedMetadata(audioEl());
    expect(items[1]).toHaveAttribute("data-active", "true");
    expect(screen.getByRole("region", { name: "Now playing" })).toHaveTextContent(first.show.name);
    rerender(record([second, { ...first }, { ...alternate }]));
    expect(screen.getAllByRole("listitem")[2]).toHaveAttribute("data-active", "true");
    await userEvent.click(screen.getByRole("button", { name: "Playback queue" }));
    const queue = within(screen.getByRole("dialog"));
    expect(queue.getAllByRole("listitem")).toHaveLength(2);
    expect(queue.getAllByRole("listitem")[0]).toHaveTextContent(alternate.episode_title);
    await userEvent.click(queue.getByRole("button", { name: "Close" }));
    // Removing the selected credit must not relabel the other card as playing.
    rerender(record([first, second]));
    expect(screen.queryByRole("button", { name: /Pause the clip/ })).toBeNull();
    await userEvent.click(within(screen.getAllByRole("listitem")[0]).getByText("fell"));
    expect(screen.getByRole("link", { name: `Return to ${first.show.name} · ${first.episode_title}` })).toBeVisible();
    expect(elements).toHaveLength(1);
  });

  it("switches the active credit in both directions while playing and paused without reloading", async () => {
    const alternate = {
      ...first, show: { ...show, name: show.publisher }, episode_url: second.audio_url, episode_title: second.episode_title,
    };
    render(record([first, alternate, second]));
    const cards = screen.getAllByRole("listitem");
    const expectActive = (index: number, credit: ClipOut) => {
      const card = within(cards[index]);
      expect(card.getByRole("button", { name: /Pause the clip/ })).toBeVisible();
      expect(card.getByRole("link")).toHaveAttribute("href", credit.episode_url);
      expect(cards[index].querySelector('[aria-current="time"]')).not.toBeNull();
      expect(cards[1 - index].querySelector('[aria-current="time"]')).toBeNull();
      expect(screen.getByRole("link", { name: `Return to ${credit.show.name} · ${credit.episode_title}` })).toBeVisible();
      expect(elements).toHaveLength(1);
    };
    await userEvent.click(within(cards[0]).getByText("rupee"));
    const media = audioEl();
    fireEvent.loadedMetadata(media);
    await userEvent.click(within(cards[1]).getByText("fell"));
    expect(media.currentTime).toBe(120.6);
    expectActive(1, alternate);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole("button", { name: "Pause" }));
    await userEvent.click(within(cards[0]).getByText("sharply"));
    expect(media.currentTime).toBe(121);
    expectActive(0, first);
    await userEvent.click(within(cards[1]).getByRole("button", { name: /Play the clip/ }));
    expect(media.currentTime).toBe(121);
    expectActive(1, alternate);
    await userEvent.click(within(cards[2]).getByRole("button", { name: /Play the clip/ }));
    expect(cards[0].querySelector('[aria-current="time"]')).toBeNull();
    expect(cards[1].querySelector('[aria-current="time"]')).toHaveTextContent("sharply");
  });

  it("retains the selected credit on reordered replay after playing another interval", () => {
    const alternate = { ...first, episode_title: second.episode_title };
    const next = clip({ start_s: 200, end_s: 260 });
    const audio = new ReaderAudio();
    audio.select("e1", [first, alternate, next], alternate, 121);
    audio.move(0, 1);
    audio.select("e1", [alternate, first, next], next);
    expect(audio.playback()).toMatchObject({ index: 0, queue: [next, alternate] });
    audio.next();
    expect(audio.playback()).toMatchObject({ index: 1, queue: [next, alternate], time: 121 });
    audio.select("e2", [first, next], first);
    expect(audio.playback()).toMatchObject({ event: "e2", index: 0, queue: [first, next], time: 120 });
    audio.close();
  });

  it("uses the artwork fallback when the image failed before hydration", () => {
    const complete = vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
    try {
      render(record([clip({ show: { ...show, art_url: first.episode_url } })]));
      expect(screen.queryByRole("presentation")).toBeNull();
      expect(screen.getByText(show.name)).toBeVisible();
    } finally {
      complete.mockRestore();
    }
  });

  it("seeks directly to the tapped occurrence in either view, reusing the shifted media clock", async () => {
    const words = first.words!;
    const repeat = clip({ text: "the rupee fell the", words: [...words.slice(0, 3), ["the", 121, 121.2]] });
    render(record([repeat]));
    await userEvent.click(screen.getAllByText("the")[1]);
    const media = audioEl();
    Object.defineProperty(media, "duration", { value: 930 });
    fireEvent.loadedMetadata(media);
    expect(media.currentTime).toBe(151);
    media.currentTime = 151.4;
    fireEvent.timeUpdate(media);
    expect(document.querySelector('[aria-current="time"]')).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /Transcript · Ep/ }));
    const sheet = within(screen.getByRole("dialog"));
    expect(sheet.getByText(/2:00–3:00/)).toBeVisible();
    await userEvent.click(sheet.getByText("rupee"));
    expect(media.currentTime).toBeCloseTo(150.2);
    expect(elements).toHaveLength(1);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
    await userEvent.click(sheet.getByRole("button", { name: "Close" }));
  });

  it("never plays a drag, cancelled contact, selection or silent cue", async () => {
    render(record([first, clip({ audio_url: "" })]));
    const [word, silent] = screen.getAllByText("rupee");
    await userEvent.click(silent);
    fireEvent.pointerDown(word, { clientX: 1, clientY: 1 });
    fireEvent.pointerMove(word, { clientX: 1, clientY: 21, buttons: 1 });
    fireEvent.click(word, { clientX: 1, clientY: 1 });
    fireEvent.pointerDown(word);
    fireEvent.pointerCancel(word);
    fireEvent.click(word);
    const selection = window.getSelection()!;
    selection.selectAllChildren(word);
    try {
      fireEvent.pointerDown(word);
      fireEvent.click(word);
      expect(elements).toHaveLength(0);
    } finally {
      selection.removeAllRanges();
    }
    await userEvent.click(word);
    expect(elements).toHaveLength(1);
  });

  it("leaves visible lines still and follows only across the transcript edge, respecting manual hold", async () => {
    render(record([first]));
    const box = screen.getByRole("region");
    Object.defineProperty(box, "clientHeight", { value: 120 });
    Object.defineProperty(box, "scrollHeight", { value: 460 });
    const bounds = vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const top = this.matches("[data-said]") ? (this.textContent === "Monday" ? 144 : 72) - box.scrollTop : 0;
      return new DOMRect(0, top, 230, 20);
    });
    const motion = vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true } as MediaQueryList);
    try {
      await userEvent.click(screen.getByRole("button", { name: /Play the clip/ }));
      const media = audioEl();
      fireEvent.loadedMetadata(media);
      expect(box.scrollTop).toBe(0);
      fireEvent.wheel(box, { deltaY: 24 });
      media.currentTime = 121.75;
      fireEvent.timeUpdate(media);
      expect(box.scrollTop).toBe(0);
      await userEvent.click(screen.getByRole("button", { name: "Follow audio" }));
      expect(box.scrollTop).toBe(114);
      expect(media.currentTime).toBe(121.75);
    } finally {
      motion.mockRestore();
      bounds.mockRestore();
    }
  });

  it("positions the paused word after the dialog opens and exposes errors and retry inside it", async () => {
    render(record([first]));
    await userEvent.click(screen.getByRole("button", { name: /Play the clip/ }));
    const media = audioEl();
    fireEvent.loadedMetadata(media);
    media.currentTime = 121.3;
    fireEvent.timeUpdate(media);
    fireEvent.pause(media);
    const height = vi.spyOn(Element.prototype, "scrollHeight", "get").mockReturnValue(800);
    const bounds = vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const top = this.matches('[aria-current="time"]') && this.closest("dialog[open]") ? 400 : 0;
      return new DOMRect(0, top, 240, 24);
    });
    try {
      await userEvent.click(screen.getByRole("button", { name: /^Transcript ·/ }));
      const sheet = within(screen.getByRole("dialog"));
      expect(sheet.getByRole("region").scrollTop).toBe(370);
      await userEvent.click(sheet.getByRole("button", { name: /Play the clip/ }));
      fireEvent.error(media);
      expect(sheet.getByRole("alert")).toHaveTextContent(/Audio unavailable/);
      const retry = sheet.getByRole("button", { name: /Retry/ });
      expect(retry).toHaveTextContent("Retry");
      expect(sheet.getByRole("region")).toHaveTextContent(first.text);
      await userEvent.click(retry);
      fireEvent.loadedMetadata(audioEl());
      expect(audioEl().currentTime).toBe(121.3);
      expect(sheet.queryByRole("alert")).toBeNull();
    } finally {
      height.mockRestore();
      bounds.mockRestore();
      await userEvent.click(screen.getByRole("button", { name: "Close" }));
    }
  });

  it("keeps the clock, active queue and transcript separate from browsing or previewing another card", async () => {
    render(record([first, second]));
    const [one, two] = screen.getAllByRole("listitem");
    expect(screen.getAllByRole("region", { name: /^Transcript/ })).toHaveLength(2);
    await userEvent.click(within(one).getByRole("button", { name: /Play the clip/ }));
    const media = audioEl();
    fireEvent.loadedMetadata(media);
    media.currentTime = 130;
    fireEvent.timeUpdate(media);
    const slider = within(two).getByRole("slider");
    fireEvent.change(slider, { target: { value: "142" } });
    await userEvent.click(within(two).getByRole("button", { name: /^Transcript ·/ }));
    expect(within(screen.getByRole("dialog")).getByRole("region")).toHaveTextContent(second.text);
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByRole("region", { name: "Now playing" })).not.toHaveTextContent(first.text);
    expect(elements).toHaveLength(1);
    expect(media.currentTime).toBe(130);
    expect(HTMLMediaElement.prototype.pause).not.toHaveBeenCalled();
    await userEvent.click(within(two).getByRole("button", { name: /Play the clip/ }));
    fireEvent.loadedMetadata(audioEl());
    expect(audioEl().currentTime).toBe(142);
    expect(within(one).getByRole("slider")).toHaveValue("130");
    await userEvent.click(within(one).getByRole("button", { name: /Play the clip/ }));
    fireEvent.loadedMetadata(audioEl());
    expect(audioEl().currentTime).toBe(130);
    expect(slider).toHaveValue("142");
  });

  it("scopes rail keys to the cards and never transfers a preview to another event", async () => {
    const { rerender } = render(record([first, second]));
    const buttons = screen.getAllByRole("button", { name: /Play the clip/ });
    buttons[0].focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(buttons[1]).toHaveFocus();
    await userEvent.keyboard("{Home}");
    expect(buttons[0]).toHaveFocus();
    const slider = screen.getAllByRole("slider")[0];
    slider.focus();
    fireEvent.change(slider, { target: { value: "132" } });
    await userEvent.keyboard("{ArrowRight}");
    expect(slider).toHaveFocus();
    rerender(record([first, second], "e2"));
    expect(screen.getAllByRole("slider")[0]).toHaveValue("120");
    expect(elements).toHaveLength(0);
  });

  it("uses explicit word selection, one keyboard stop and original timestamps across ad drift", async () => {
    render(record([first]));
    const toggle = screen.getByRole("button", { name: "Seek by word" });
    await userEvent.click(toggle);
    expect(screen.getByRole("button", { name: /^Play from the / })).toHaveFocus();
    expect(screen.getByRole("button", { name: "Play from rupee at 2:00.2" })).toHaveAttribute("tabindex", "-1");
    await userEvent.keyboard("{End}{ArrowLeft}{Escape}");
    expect(toggle).toHaveFocus();
    expect(elements).toHaveLength(0);
    await userEvent.keyboard("{Enter}{ArrowRight}{ArrowRight}{Enter}");
    const media = audioEl();
    Object.defineProperty(media, "duration", { value: 930 });
    fireEvent.loadedMetadata(media);
    expect(media.currentTime).toBeCloseTo(150.6);
    expect(screen.getByText("fell")).toHaveAttribute("aria-current", "time");
    expect(toggle).toHaveFocus();
    fireEvent.wheel(screen.getByRole("region", { name: /^Transcript/ }), { deltaY: 1 });
    const follow = screen.getByRole("button", { name: "Follow audio" });
    expect(follow).toHaveTextContent("Follow audio");
    await userEvent.click(follow);
    expect(screen.getByRole("button", { name: "Stop following audio" })).toHaveTextContent("Stop following audio");
    await userEvent.click(toggle);
    media.currentTime = 151.3;
    fireEvent.timeUpdate(media);
    expect(screen.getByRole("button", { name: /^Play from fell / })).toHaveFocus();
  });

  it("places sentence stops only at matching cues, retaining punctuation, untimed text and clip bounds", async () => {
    const text = first.text.replace(" sharply", "। sharply");
    const words = first.words!;
    render(record([clip({ text, words: [
      [words[0][0], 119, 120], words[1], words[3], [words[4][0], 122, 121], [words[5][0], 180, 181],
    ] })]));
    expect(screen.getByRole("region")).toHaveTextContent(text);
    const slider = screen.getByRole("slider");
    expect(slider.parentElement?.querySelectorAll("i")).toHaveLength(1);
    fireEvent.keyDown(slider, { key: "ArrowRight", shiftKey: true });
    expect(slider).toHaveValue("121");
    expect(elements).toHaveLength(0);
    await userEvent.click(screen.getByRole("button", { name: /Play the clip/ }));
    fireEvent.loadedMetadata(audioEl());
    expect(audioEl().currentTime).toBe(121);
    fireEvent.keyDown(slider, { key: "ArrowLeft", shiftKey: true });
    expect(audioEl().currentTime).toBe(120);
    await userEvent.click(screen.getByRole("button", { name: "Seek by word" }));
    expect(screen.getAllByRole("button", { name: /^Play from/ })).toHaveLength(2);
  });

  it("keeps plain text, artwork fallback and episode links outside the playable queue", async () => {
    const silent = clip({ audio_url: "", show: { ...show, art_url: first.episode_url } });
    render(record([silent, clip({ words: [] })]));
    const [one, two] = screen.getAllByRole("listitem");
    fireEvent.error(within(one).getByRole("presentation"));
    expect(one.querySelector("img")).toBeNull();
    expect(within(one).getByRole("link")).toHaveAttribute("href", silent.episode_url);
    expect(within(one).queryByRole("slider")).toBeNull();
    for (const card of [one, two]) {
      expect(within(card).getByRole("region")).toHaveTextContent(first.text);
      expect(within(card).queryByRole("button", { name: "Seek by word" })).toBeNull();
    }
    await userEvent.click(screen.getByRole("button", { name: /Play the clip/ }));
    await userEvent.click(screen.getByRole("button", { name: "Playback queue" }));
    expect(within(screen.getByRole("dialog")).getAllByRole("listitem")).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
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
  it("lets a section jump own its focus scroll but still clears the dock on keyboard focus and resize", () => {
    vi.useFakeTimers();
    const scroll = vi.spyOn(window, "scrollBy").mockImplementation(() => {});
    render(
      <main>
        {record([clip()])}
        <section id="said"><h2>Quotes</h2></section>
        <button>Next section</button>
      </main>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Play the clip/ }));
    const dock = screen.getByRole("region", { name: "Now playing" });
    const heading = screen.getByRole("heading", { name: "Quotes" });
    const next = screen.getByRole("button", { name: "Next section" });
    const section = document.getElementById("said")!;
    section.scrollIntoView = vi.fn();
    vi.spyOn(dock, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 600, 320, 64));
    for (const el of [heading, next]) {
      vi.spyOn(el, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 580, 120, 44));
    }

    jumpTo("said", true);
    vi.advanceTimersToNextFrame();
    expect(heading).toHaveFocus();
    expect(section.scrollIntoView).toHaveBeenCalledWith({ block: "start", behavior: "smooth" });
    expect(scroll).not.toHaveBeenCalled();

    // A later viewport change must still protect the very same heading.
    fireEvent(window, new Event("resize"));
    vi.advanceTimersToNextFrame();
    vi.advanceTimersToNextFrame();
    expect(scroll).toHaveBeenCalledWith(0, 36);
    scroll.mockClear();

    next.focus();
    section.dispatchEvent(new CustomEvent("prism-section-jump", { bubbles: true }));
    vi.advanceTimersToNextFrame();
    expect(scroll).toHaveBeenCalledWith(0, 36);
  });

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
