import { describe, expect, it } from "vitest";
import { entityHref, entityKind, markBlocks, markEntities } from "./entities";

const E = (name: string, entity_type = "government") => ({ name, entity_type, role: "affected" });

describe("markEntities — the record's named entities, marked for reading", () => {
  it("marks the first mention only, whole words, longest name first", () => {
    const segs = markEntities("India and the Indian Navy; India again. Indiana is not India.", [E("India"), E("Indian Navy", "organization")]);
    const marked = segs.filter((s) => s.entity).map((s) => s.text);
    // "Indian Navy" wins over "India" inside it; "India" is marked once; "Indiana" is untouched
    expect(marked).toEqual(["India", "Indian Navy"]);
    expect(segs.map((s) => s.text).join("")).toBe("India and the Indian Navy; India again. Indiana is not India.");
  });

  it("passes over a name inside a longer word and marks the whole word after it", () => {
    // Without the whole-word rule the first five letters of "Indiana" are marked and the search stops there.
    const segs = markEntities("Indiana and India", [E("India")]);
    expect(segs.map((s) => [s.text, Boolean(s.entity)])).toEqual([["Indiana and ", false], ["India", true]]);
  });

  it("passes over a name inside a longer word in Devanagari and Kannada, where the next sign is a mark", () => {
    // A vowel sign or a virama is a mark, not a letter: भारत was linked from inside भारती एयरटेल, its sign left outside the link.
    const hi = markEntities("भारती एयरटेल ने कहा कि भारत में सेवा शुरू होगी", [E("भारत")]);
    expect(hi.map((s) => [s.text, Boolean(s.entity)])).toEqual([["भारती एयरटेल ने कहा कि ", false], ["भारत", true], [" में सेवा शुरू होगी", false]]);
    const kn = markEntities("ಭಾರತೀಯ ರಿಸರ್ವ್ ಬ್ಯಾಂಕ್ ಮತ್ತು ಭಾರತ ಸರ್ಕಾರ", [E("ಭಾರತ")]);
    expect(kn.map((s) => [s.text, Boolean(s.entity)])).toEqual([["ಭಾರತೀಯ ರಿಸರ್ವ್ ಬ್ಯಾಂಕ್ ಮತ್ತು ", false], ["ಭಾರತ", true], [" ಸರ್ಕಾರ", false]]);
    // A mark before the name is the same case: महाभारत is not भारत.
    expect(markEntities("महाभारत का पाठ", [E("भारत")])).toEqual([{ text: "महाभारत का पाठ" }]);
    // Kannada joins a loan word's halves with a non-joiner: ರಾಜ್ is not marked inside ರಾಜ್\u200Cಕುಮಾರ್.
    expect(markEntities("ರಾಜ್\u200Cಕುಮಾರ್ ಅವರ ಚಿತ್ರ", [E("ರಾಜ್", "person")])).toEqual([{ text: "ರಾಜ್\u200Cಕುಮಾರ್ ಅವರ ಚಿತ್ರ" }]);
  });

  it("gives a mention spelled as another entity's name to that entity: INDIA the bloc is not India", () => {
    const both = [E("INDIA", "organization"), E("India")];
    const kinds = (text: string) => markEntities(text, both).filter((s) => s.entity).map((s) => [s.text, s.entity!.entity_type]);
    expect(kinds("India votes in May; the INDIA bloc named its candidates.")).toEqual([["India", "government"], ["INDIA", "organization"]]);
    expect(kinds("The INDIA bloc met; India watched.")).toEqual([["INDIA", "organization"], ["India", "government"]]);
    // With no mention of its own, the bloc takes none of the country's.
    expect(kinds("India votes in May; India waits.")).toEqual([["India", "government"]]);
    // A lower-case mention is nobody's spelling: it goes to the entity whose own spelling is not in the text.
    expect(kinds("india is here. The INDIA bloc met.")).toEqual([["india", "government"], ["INDIA", "organization"]]);
  });

  it("marks the mention in the name's own spelling before an earlier one in another case", () => {
    // The record names the bloc and not the country: "India" is not its mention when "INDIA" is in the text.
    const segs = markEntities("India votes in May; the INDIA bloc named its candidates.", [E("INDIA", "organization")]);
    expect(segs.filter((s) => s.entity).map((s) => s.text)).toEqual(["INDIA"]);
  });

  it("is case-sensitive for short names so US never marks us", () => {
    expect(markEntities("tell us what the US said", [E("US")]).filter((s) => s.entity).map((s) => s.text)).toEqual(["US"]);
    expect(markEntities("modi said", [E("Modi", "person")]).filter((s) => s.entity)).toHaveLength(1); // long names match case-insensitively
    // With no mention in its own spelling, the first in any case, not a later one.
    expect(markEntities("modi said; MODI replied", [E("Modi", "person")]).filter((s) => s.entity).map((s) => s.text)).toEqual(["modi"]);
  });

  it("marks once per passage across blocks, and is pure — the same input marks the same words twice", () => {
    const blocks = ["India acted.", "India replied; China watched."];
    const first = markBlocks(blocks, [E("India"), E("China")]);
    expect(first[0].filter((s) => s.entity).map((s) => s.text)).toEqual(["India"]);
    expect(first[1].filter((s) => s.entity).map((s) => s.text)).toEqual(["China"]);
    // React's strict mode renders twice; a mark that vanishes on the second
    // render is a hydration mismatch (seen live on 2026-09-18).
    expect(markBlocks(blocks, [E("India"), E("China")])).toEqual(first);
  });

  it("returns the text untouched when nothing matches or there are no entities", () => {
    expect(markEntities("nothing here", [])).toEqual([{ text: "nothing here" }]);
    expect(markEntities("nothing here", [E("Kerala")])).toEqual([{ text: "nothing here" }]);
  });

  it("names the kind in the reader's words", () => {
    expect(entityKind(E("India", "government|subject"))).toBe("Government");
    expect(entityKind(E("X", "political_party"))).toBe("Political party");
    expect(entityKind(E("X", ""))).toBe("Named");
  });
});

// /entity/karnataka and /state/karnataka competed for "Karnataka news": a
// state's own name links straight to its hub, every other actor to its page.
describe("entityHref", () => {
  it("sends a state's own name to its hub and anyone else to their page", () => {
    expect(entityHref("karnataka")).toBe("/state/karnataka");
    expect(entityHref("jammu-and-kashmir")).toBe("/state/jammu-and-kashmir");
    expect(entityHref("dk-shivakumar")).toBe("/entity/dk-shivakumar");
    expect(entityHref("new-delhi")).toBe("/entity/new-delhi");
  });
});
