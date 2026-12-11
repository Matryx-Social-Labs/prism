# 01 · Today's edition and its end block

Built by T-051 from the document T-038 writes.

## Purpose

A reader opens Today, reads the day's five to seven most-reported happenings in about three minutes, reaches
"You're up to date", and can stop. The edition is the same for every reader of a language; it is finite, it
says how long it is before the reader starts, and it says when it is over.

## Where it appears

`/feed` (the tab "Today"), above everything else on the page. The chart Prism has today (most reported, by
state, by subject) stays on the same page, one step below the end block, under its own heading. `/` still
sends a returning reader to `/feed`. The explanation of spec 03 is opened from the end block.

## Content, in order

1. **Navigation** for the size class (spec 05).
2. **Breaking strip — a reserved slot.** If T-021 ships a breaking strip (D-10 is open), it sits here, above
   the edition head, and is outside the edition's count. This spec gives it no design; until T-021, the slot
   is empty and takes no space.
3. **Edition head.**
   - `Today · {Tue 24 Nov}` — the page heading; the edition head prints its own date.
   - One provenance line: `{n} stories · about {m} min · updated {HH:MM}`. `{m}` is the reading time the
     edition document carries; when the document has none, the middle fact is left out, not estimated in the
     browser. `updated` is the document's version time, in the reader's zone.
   - Beside that line, once the reader has read at least one item: reading progress, `{k} of {n} read`. It is
     always available as text.
4. **The items, 1 to n**, an ordered list. Each item shows its position, 1 to n. Each item, top to bottom:
   *Amended 2026-12-11 (D-24, T-082 phase 2b): the lead stands first, outside the list, then an ordered list of
   items 2 to n (`ol start="2"`, named `Today's edition, stories 2 to {n}`). The position is printed on the lead
   (`1 of {n}`) and in the sequence (`{k} of {n}`), not on the rows. The noun the list counts its items by is
   T-046's.*
   1. **The headline.** It wraps; it is never truncated. It is the link to the record, and the whole item is
      its target. Items the reader has read are marked as read (in words or a mark with a text equivalent,
      never by colour alone).
   2. **Whose headline it is** — one of the five states in "Headline states" below.
   3. **The count, as a sentence**: `Reported by {k} outlets in {l} languages`, then ` · ` and the time of the
      latest report. One language prints `in 1 language`.
      *Amended 2026-12-11 (D-24, T-082 phase 2b): see Decided here #1.*
   4. **One exact quote**, when the document carries one — only direct speech in the language it was printed
      in; never reported speech and never an outlet's translation: the words inside quotation marks, in the
      language they were printed in; then one provenance line — speaker · role · the language's own name when
      it is not the interface language · outlet · time. No quote in the document: nothing is shown.
      *Superseded for the lead on a phone, 2026-12-10 (D-24): see Decided here #2.*
      *Amended 2026-12-11 (D-24, T-082 phase 2b): rows 2 to n carry no quote. An item's quote is printed on the
      lead (subject to Decided here #2) and on that item's step in the sequence, nowhere else on Today.*
   5. **The story it belongs to**, when it belongs to one: `Part of` · the story's name as a link ·
      `{d} developments`, and the Follow control (spec 02). No story: nothing is shown.
5. **The end block:**
   1. `You're up to date`.
   2. `{n} of {n} · updated {HH:MM}`, and, when the reader went from the first item to the end block in one
      sitting of under 15 minutes, ` · {m} min` (measured, whole minutes, "under 1 min" below one). A longer
      or interrupted sitting prints no time.
   3. **Your stories** — the per-reader slot (one request; everything above it came from the document).
      Up to three followed stories, moved ones first: the story's name, then `{k} new since you read`, or
      `Nothing new since {day HH:MM}`. Then the link `Following →`. A reader who follows nothing sees one
      line: `Follow a story and its changes appear here.` For a reader who has not agreed to Prism remembering what they
      read (spec 02), each line is the story's name and `latest {time}`. This slot is not one of the `n` items and does not
      move the count. While its request is in flight it is a loading state with no text; if the request fails
      the slot is left out and nothing is said — the edition is complete without it.
   4. The main action: `Tell me when tomorrow's edition is ready` (opens the explanation in spec 03). Once the
      daily notification or the daily email is on, the action is replaced by the line `You'll be told at
      {HH:MM}.` (the reader's own daily time) and the link `Change`, which opens `/you` · Notifications.
   5. `Share today's edition` — a second action. It is the ShareButton the app has: the system share sheet
      where there is one, otherwise it copies the link to `/feed` and says so in a brief confirmation
      message.
6. **`Everything reported today`** — a heading, then the chart as it is today. Its loading, empty and error
   states are its own and unchanged.

### Headline states (D-18)

| State | When | The headline | The line under it |
|---|---|---|---|
| Prism's | two or more independent reports, and Prism's headline has passed its check (T-018) | Prism's | `Prism's headline, from {k} reports` |
| An outlet's own | Prism's headline is not shown, and the lead outlet's own is in the interface language | the lead outlet's, as printed | `{Outlet}'s headline` |
| An outlet's, in the reader's language | Prism's headline is not shown, the lead outlet's is not in the interface language, and another outlet wrote one in it | that outlet's, as printed | `{Outlet}'s headline` (in the interface language) |
| Translated | no outlet wrote it in the interface language | a translation of the lead outlet's | `Translated from {Language} · {Outlet}'s headline · See the original` — `See the original` swaps the original in, in place; the line then reads `{Outlet}'s headline in {Language} · See the translation` |
| Another language, as printed | no outlet wrote it in the interface language and translation is not live | the lead outlet's, as printed, in its own language, with its `lang` | `{Outlet}'s headline in {Language}` |

Which state an item is in, first match wins: Prism's headline, when it exists and has passed its check; else
the lead outlet's own, when it is in the interface language; else another outlet's in the interface language;
else Translated, once translation is live; else the lead outlet's as printed, in its own language. Until T-018
is live the edition shows only the second and third states and that last fallback.

## States

| State | What the reader is given |
|---|---|
| Loading | The head with a loading state with no text for the provenance line, and five items' worth of loading state with no text. It is announced as loading to assistive technology. *Amended 2026-12-11 (D-24, T-082 phase 2b): three rows' worth, not five (a quiet day has three items, and the skeleton is never a screenful). The region carries `aria-busy="true"`, its blocks are hidden from assistive technology, and "Loading" is said once by the area's one status element, never by a status nested inside another.* |
| Ready | As above. |
| Empty — today's edition has no items (nothing qualified) | The head, then `No edition today.` then everything reported today, directly below. Yesterday's edition is not shown in its place. |
| A quiet day (fewer than five qualified) | The edition prints what there is: `3 stories`, three items, `3 of 3`. Never padded. |
| Not ready yet, and yesterday's exists | A message (not an error): `Today's edition is not ready yet.` / `It is written at {HH:MM}. Yesterday's is below.` Then yesterday's edition under the head `Yesterday · {Mon 23 Nov}`. Its end block says `You're up to date with yesterday` and the action `Tell me when today's edition is ready`; it has no Share, and reaching it is not a finish (T-058 counts only the current day's edition). |
| Not ready yet, and there is no yesterday's | A message (not an error): `Today's edition is not ready yet.` / `It is written at {HH:MM}.` then everything reported today. |
| Error — could not load | An error message: `Today's edition could not load.` with `Try again`. The chart below loads on its own request and still shows. |
| Partly read (returning the same day) | Read items stay marked; `{k} of {n} read` is restored from this device's read marks (T-035). |
| Finished earlier today | Under the head: `You finished today's edition at {HH:MM}.` and the link `Jump to everything reported today`. The items stay, all marked as read. |
| Changed since the reader read it | Checked when the page loads, never while it is open. A reader with no read marks today gets the newest version and no message. Otherwise `{k}` counts items the reader has not seen; when it is zero (only the order changed) the newest version is applied silently on the next load; when it is one or more, `{k} new since you read · Show`. On `Show`: n is the new edition's count; items the reader had read stay marked; new items are unread; an item no longer in the edition goes; 'finished' no longer holds if any item is unread. |
| Offline (the app; the web has no offline copy yet) | A message (not an error): `You are offline.` / `This is the edition saved at {HH:MM}.` Then the saved edition. On the web, offline is "Could not load". |
| Signed out | Identical. Read marks and follows are kept on the device (T-035). |
| At the free limit (follow limit) | The Follow control on an item opens the limit panel (spec 02). The edition itself is never metered. |
| Follow state not loaded yet | Each Follow control shows `Follow` and is busy (`aria-busy`); the edition itself is fully usable. |
| Follow state failed to load | Each control shows `Follow`; nothing is said; the `Your stories` slot is left out. |
| A muted subject | Its items are not in the list; `n` is the number shown. No gap, no notice. |

## Copy

Every string is given where it appears above. The rest:

| Where | String |
|---|---|
| Tab and top-bar link | `Today` |
| Share text | `Today on Prism: {n} stories. {lead headline} — {k} outlets, {l} languages.` then the link |
| Name of the list for assistive technology | `Today's edition, {n} stories` |
| Text for assistive technology on a read item | `Read` |

`Record`, `lens` and `coverage` do not appear on this surface (T-046's vocabulary).

## Rules

1. The edition is finite: five to seven items, the same for every reader of a language. A quiet day prints
   what there is and is never padded.
2. The reading time is the document's; the time taken is measured. Either is left out rather than guessed.
3. An item is **read** when its last line has scrolled above the middle of the viewport, or it was opened.
   The edition is **finished** when half of the end block has been on screen for one second (the event T-058
   counts).
4. The time taken to reach the end block is printed only for one sitting of under 15 minutes, in whole
   minutes ("under 1 min" below one); otherwise none.
5. Which headline state an item is in follows the precedence above, first match wins.
6. A quote is direct speech, in the language it was printed in; never reported speech, never an outlet's
   translation. No quote, or no story: nothing is shown in its place.
7. The followed-stories slot is in the end block and outside the count, so "6 of 6" means the same six for
   everyone. It is one request; if it fails, nothing is said.
8. A changed edition is pulled in by the reader (board A3); items never move under the reader's hand.
9. Yesterday's edition stands in before today's is written, labelled as yesterday's; reaching its end is not
   a finish.
10. The breaking strip, when it exists, is above the edition head and outside the count.
11. A muted subject's items are left out; `n` is the number shown; no gap, no notice.
12. Which items a reader has read never leaves the device. The opened and finished events (T-058) carry no
    list of items, and a reader or device id only with the reader's agreement (D-12). (What a reader has read
    of a followed story is kept only with their agreement: spec 02.)
13. The edition itself is never metered; the Follow control on an item opens the limit panel at the free
    limit.
14. Once the daily notification or the daily email is on, the end block says when the reader will be told,
    and offers `Change`, instead of offering to turn it on.
15. Sharing uses the system share sheet where there is one; otherwise it copies the link to `/feed` and says
    so in a brief confirmation message.
16. The chart below keeps its own loading, empty and error states.
17. A lens, once chosen, stays chosen for the day's visit. It marks the items it reads (`{Lens} reading` on an
    item, renamed on 2026-12-11 so that "read" keeps one meaning on a row; `{Lens} reads {k} of {n}` for the edition, printed as counts). It never reorders, filters or hides
    an item: the edition's order is identical with or without a lens. (D-24, 2026-12-10.)

## Accessibility behaviour

- The items are an ordered list with an explicit list role (so the list is announced where the marker is
  hidden); each is an `<article>` whose h2 is the headline link. The position is conveyed by the list.
  *Amended 2026-12-11 (D-24, T-082 phase 2b): see Content item 4. The lead is an `article` before the list; rows
  2 to n are `li` items of `ol start="2"`, each with its headline as an `h2` link.*
- `See the original` is a `<button aria-pressed>`; the headline it swaps in carries its `lang` (and `dir`).
- When the reader presses `Show`, focus moves to the first new item's headline.
- `{k} of {n} read` is plain text, not a live region: it must not announce while the reader scrolls.
- The end block is a `<section>` labelled by its heading. Reaching it moves no focus.
- Follow, the story link and the headline are separate tab stops in reading order.
- A quote in another script carries its `lang`.
- A read item is also marked as read for assistive technology (`Read`).
- Loading states are announced as loading.

## Needs from the API

| Needs | From |
|---|---|
| Per item: headline and whose it is, outlet and language counts, latest report time, one quote with speaker / role / outlet / time / language, the story's name, slug and development count | T-038's document |
| N, the number of outlets Prism reads (the whole a count is a share of: `{k} of the {N} outlets Prism reads`) | T-038's document |
| Reading time, version time, the hour the edition is written | T-038's document (each optional; the line that prints it is omitted without it) |
| Read marks, the followed-stories line | T-035 |
| The Follow control and the limit panel | spec 02, T-050 |
| The explanation | spec 03, T-053 |
| Prism's headline passing a check; translation | T-018; T-054 and T-066 |
| A document for every day, with 0 to 7 items; 'not written yet' distinguishable from 'written, with no items'; the hour it is written available when there is no document | T-038 (its selection rule says 5–7; a quiet day gives fewer) |

## Decided here

1. **The order within an item is: headline, whose headline it is, the count as the sentence `Reported by {k}
   outlets in {l} languages`, one exact quote, the story it belongs to — and reading progress is always shown
   as `{k} of {n} read`.** It is the order a first-time reader needs no key for, and it is the order the
   existing list of the day's reports already uses (the chart's own rows), so the edition and the chart below
   it read alike. Three arrangements were drawn: one opened each item with a count line above the headline,
   one with the headline first and the count as a plain sentence, one with an index of the n headlines before
   the items. The headline-first order read best: what happened, then who reported it in words. An index
   above the items made a phone reader meet every headline twice and pushed the first quote a screen down.
   **Superseded for rows, 2026-12-11 (D-24):** a row of the edition and of the chart shows its count first, with
   "outlets" under it; its reading order stays headline, whose headline, facts, count (the DOM is in that order
   and the grid draws the count in the leading column). **The count's words, amended 2026-12-11 (D-24):** where a
   figure leads (the lead item, a row), the count is the share `{k} of the {N} outlets Prism reads`, with the
   languages on their own line; where no figure leads (a timeline entry), it is the sentence `Reported by {k}
   outlets in {l} languages`. Both are DESIGN.md §Numbers' two forms; N comes from T-038's document (Needs from
   the API); the final strings in every language are T-046's.
2. **No photographs in the edition.** The chart below keeps its thumbnails. The edition is read to be
   finished, its document has a 150KB ceiling, and the reference phone is a low-end Android. This departs from
   the 2026-09-20 decision (a thumbnail on every story row) for this one list; if the lead should carry its
   credited photograph, that is one optional field in T-038's document and one line here.
   **Superseded for the lead, 2026-12-10 (D-24):** the lead item may carry its credited photograph (the cover of
   direction D, `docs/design/v3/pages/today.md`). On a phone, when the lead has a photograph, the cover drops the
   lead's quote so the second story stays on the first screen; the quote remains one tap away in the sequence,
   and shows on desktop. The other items still carry no photograph.
3. **The reading time is the document's, the time taken is measured**, and either is left out rather than
   guessed.
4. **The followed-stories slot is in the end block and outside the count**, so "6 of 6" means the same six
   for everyone.
5. **A changed edition is pulled in by the reader** (board A3); items never move under the thumb.
6. **Yesterday's edition stands in before today's is written**, labelled as yesterday's.

## References

`~/prism-program/design-refs/edition.md`; design audit §7.2 "Front page (Today)" (`board.md` rows A1, A3, A4,
B1, B3, J1, J2).
