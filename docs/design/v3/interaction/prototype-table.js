/* Prism v3 · D · the control × state → token table (T-082-i-2b). ONE data structure: it drives the table on the page,
   each block's "not drawn, and why" line, the pins under each heading, ELEMENTS (its keys, in states.md's order) and
   self-check (b). A cell names the tokens a state uses, or "J: <reason>" where a reader would accept that it has none.
   Loaded before prototype.js; declares one global, PROTO_TABLE. */
'use strict';
window.PROTO_TABLE = (() => {
  const COLS = ['hover', 'pressed', 'focus', 'selected', 'busy', 'done', 'arrive', 'leave', 'disabled', 'error'];
  /* the families' token sets */
  const HOV = '--flood-hover', UL = '--underline · --underline-offset (ink-3 → currentColor)';
  const PRS = '--flood-press · --press-scale · --t-squash · --t-press-min', TONE = '--flood-press (instant) · --t-press-min';
  const ROW = '--flood-row (instant) · --t-press-min', FOC = '--ring · --ring-offset · --ring-halo · --r-ring · --ink';
  const SEAT = '--seat-rim-c · --rim-lo · --seat-from · --t-seat · --ease-seat · --t-magnify';
  const BUSY = '--busy-reach · --t-busy · --t-fade', DONE = '--t-fade · --t-hold', PRINT = '--t-fade (prints)';
  const DIS = '--outline edge in --ink-3 · word --ink-2 · no fill, no press · reason line (aria-describedby)';
  const ERR = 'alert line: --ink words + info icon · --fs-2 · role="alert"';
  const FLD = '--outline edge to --ink-2', FFOC = '--ring · --ring-offset · --ring-halo · --r-field (the edge stays the hairline)';
  const SHEET_IN = '--t-sheet · --ease-drawer · --sheet-shift · --lip-h (<1024); --t-fade (≥1024)', SHEET_OUT = '--t-sheet-out (<1024); --t-fade-out (≥1024)';
  const POP_IN = '--t-fade · --anchor-from · --anchor-shift (≥600; instant by keyboard)', POP_OUT = '--t-fade-out (≥600)';
  /* the reasons, shared */
  const NS = 'J: in place'; // the page's legend, under the table's heading, says it once: not a surface, it neither arrives nor leaves
  const ONLYBTN = 'J: only a button is ever disabled (DESIGN.md Numbers)', NOREAD = 'J: no reading component is ever disabled (README 20)';
  const NAVB = 'J: a link that navigates has no busy: the next page shows its own loading', NAVD = 'J: a link that navigates has no done: the next page is the result';
  const SURF = 'J: the surface takes none; the controls inside take their own', NOFAIL = 'J: it acts on the device: nothing goes out to fail';
  const NOPICK = 'J: an action: it has no chosen state';
  const row = cells => Object.freeze(Object.fromEntries(COLS.map((c, i) => [c, cells[i]])));
  const T = {
    'main-button': [HOV + ' → --main-hover', '--main-press · --press-scale · --t-squash', FOC, NOPICK, BUSY + ' (ring in --ground)', DONE, NS, NS, DIS + ' (drawn on Turn on)', ERR],
    'outlined-button': [HOV, PRS, FOC, SEAT + ' (the outline becomes the lit rim)', BUSY, DONE + ' · ' + SEAT, NS, NS, 'J: Share is always available (share-card.md); an outlined verb is aria-disabled only while busy', ERR],
    'quiet-icon-control': [HOV, PRS, FOC, '--flood-press (held while its panel is open)', 'J: it acts at once: it opens or navigates', 'J: an opening has no result of its own: the panel is it', NS, NS, 'J: Menu and Back are never unavailable (navigation.md)', NOFAIL],
    'share-quiet': [HOV, PRS, FOC, 'J: a copy is done, not chosen (see done)', 'J: the copy is instant (share-card.md)', '--t-hold · "Link copied" in the status line', NS, NS, 'J: Share is always available (share-card.md)', ERR],
    'quiet-text-control': [UL, PRS, FOC, NOPICK, BUSY + ' (ring round its target)', DONE + ' · focus back in the field', NS, NS, 'J: Clear is left out when the field is empty, never disabled (search.md)', NOFAIL],
    follow: [HOV + '; Following: --rim-lo → --rim-hover', PRS, FOC, SEAT + ' (the outline becomes the lit rim)', BUSY + ' (Following…; before its state loads: Follow, busy, drawn under it)', DONE + ' · --t-toast', NS, NS, 'J: aria-disabled only while busy (README 20): see busy', ERR],
    'follow-panel': [SURF, SURF, FOC + ' (on the switch)', '--rule · --flood-hover · --t-seat (the switch On)', BUSY + ' (Unfollowing… on Follow; the panel closes)', '--t-toast-in · --t-toast ("Unfollowed.")', SHEET_IN + '; ' + POP_IN, SHEET_OUT + '; ' + POP_OUT, 'J: a panel is never disabled (dialog.md)', ERR + ' (under the switch)'],
    'anchored-panel': [SURF, SURF, FOC + ' (on the switch)', '--rule · --flood-hover · --t-seat (the switch On)', BUSY + ' (Unfollowing… on Follow; the panel closes)', '--t-toast-in · --t-toast ("Unfollowed.")', POP_IN, POP_OUT, 'J: a panel is never disabled (dialog.md)', ERR + ' (under the switch)'],
    chip: [HOV, '--flood-press (tone only, no scale; ink text, decision 117)', FOC, SEAT, 'J: it filters rows already loaded, at once (chip.md)', PRINT + ' · the count in a polite status', NS, NS, 'J: a chip exists only for a subject the list has (chip.md)', 'J: chips come with their list; a failed load draws neither (chip.md)'],
    'more-chip': [HOV, '--flood-press (tone only)', FOC, 'J: never chosen: it opens the rest (chip.md)', 'J: it opens a sheet at once', '--t-seat (the chosen row) · --t-fade-out · focus back on it', NS, NS, 'J: as a chip', 'J: as a chip'],
    'destination-phone': [HOV, TONE, FOC, SEAT + ' (ink, no hue)', BUSY + ' (while the next page loads)', DONE + ' · ' + PRINT, NS, NS, 'J: no destination is ever unavailable (navigation.md)', "J: navigation's failure is the page's (navigation.md)"],
    'destination-desktop': [HOV, TONE, FOC, SEAT + ' (ink, no hue)', BUSY + ' (while the next page loads)', DONE + ' · ' + PRINT, NS, NS, 'J: no destination is ever unavailable (navigation.md)', "J: navigation's failure is the page's (navigation.md)"],
    'rail-item': [HOV, TONE, FOC, SEAT, BUSY + ' (while its page loads, as a destination)', DONE, NS, NS, 'J: as a destination', "J: navigation's failure is the page's"],
    'skip-link': [UL, TONE, FOC + ' · halo on --raised-2', 'J: never current', 'J: it jumps at once', 'J: the jump is the result: focus lands on main', NS, NS, 'J: always there', 'J: an in-page jump cannot fail'],
    'lens-segment': [HOV + ' · --pane-hover-rise', '--flood-press · --pane-press; chosen: --seat-squash', FOC, SEAT + ' · --pane-mag · --pane-rise · --t-hue', BUSY + ' (in the drop)', DONE + ' · --t-scope', NS, NS, 'J: a lens is never unavailable here; locked is said in a word (lens-switch.md)', ERR],
    'lens-bar-compact': [HOV, PRS, FOC, '--pane (the chosen shape) · the name in --lo', BUSY, DONE + ' · --t-scope', SHEET_IN + ' (its sheet)', SHEET_OUT + ' (its sheet)', 'J: as the bar', ERR + ' (beside the bar)'],
    sheet: [SURF, SURF, FOC + ' (on Close)', 'J: the surface is not a choice', '.skel blocks on --raised-2 · "Loading" in its status, while the reports load', SHEET_OUT + ' · focus back on the opener', SHEET_IN, SHEET_OUT, 'J: a sheet with nothing to do is not offered (sheet.md)', ERR + ' in its body · Try again; nothing from the failed load (empty-and-error.md)'],
    'sheet-close': [HOV + ' (a disc)', PRS, FOC, NOPICK, 'J: it closes at once', 'J: closing is the result', NS, NS, 'J: a sheet can always close', 'J: closing cannot fail'],
    'sheet-choice-row': [HOV, '--flood-press (decision 127)', FOC, SEAT + ' · the check', 'J: nothing loads: the choice runs once the panel closes', '--t-seat · --t-fade-out (the panel closes) · ' + PRINT, NS, NS, 'J: a row is never disabled (form-inputs.md)', 'J: the choice runs after the panel closes; its own control says so'],
    'task-dialog': [SURF, SURF, FOC, 'J: its rows mark their own', BUSY + ' (Turning on…)', '--t-fade-out · "Alerts are on." in the status', SHEET_IN, SHEET_OUT, 'J: a sheet with nothing to do is not offered; inside, Turn on (explanation)', ERR + ' (above the actions)'],
    toast: ['J: no control: pointer-events none (toast.md)', 'J: as hover', 'J: it never takes focus (toast.md)', 'J: not a choice', 'J: it reports a finished action', '--surface-glass · --r-toast · --t-toast (the toast itself)', '--t-toast-in · --toast-shift', '--t-toast-out · --toast-shift', 'J: not a control', 'J: a failure is said in place, never in a toast (ruling C1)'],
    'text-field': [FLD, 'J: a press focuses it', FFOC, 'J: a field has no selected state (form-inputs.md)', '"Saving…" in its status · readonly', DONE + ' ("These will come to {address}.")', NS, NS, ONLYBTN, ERR + ' · aria-invalid; the edge stays the hairline'],
    select: [FLD, TONE, FFOC, 'the chosen option shown', '"Saving…" in its status line', PRINT + ' (the sentence takes the new time)', NS, NS, ONLYBTN, ERR + ' · the select returns'],
    switch: ['--outline track edge to --ink; on: --flood-press', '--knob-squash · --t-squash', FOC, '--flood-hover track · --rule edge · --t-seat (the knob)', BUSY + ' (the knob)', DONE, NS, NS, 'J: a blocked switch is the gated switch (form-inputs.md)', ERR + ' · the switch returns'],
    'gated-switch': ['--outline track edge to --ink', '--knob-squash · --t-squash', FOC, '--flood-hover track · --rule edge (the stored value)', 'J: it opens a dialog at once', SHEET_IN + ' (the blocked sheet opens; the knob does not move)', NS, NS, 'J: it IS the blocked switch: operable, it explains', 'J: opening a sheet cannot fail'],
    'choice-row': [HOV, '--flood-press', FOC, SEAT, BUSY + ' (group aria-busy)', DONE, NS, NS, 'J: a row is never disabled (form-inputs.md)', ERR + ' (above the rows; the choice returns)'],
    'search-field': [FLD, 'J: a press focuses it', FFOC, 'J: a field holds words; it is never chosen (search.md)', BUSY + ' (round the field) · .skel rows', DONE + ' · ' + PRINT + ' (the results)', NS, NS, 'J: the field is never disabled (search.md)', ERR + ' · Try again'],
    'search-result-row': [UL, ROW, FOC + ' (round the row)', '--flood-hover · --rule edge (from 1280)', '.skel rows on --raised-2 · "Loading"', NAVD, NS, NS, NOREAD, 'J: it fails with its search (search field)'],
    'story-row': [UL, ROW, FOC + ' (round the row)', '--flood-hover · --rule edge (search pane)', 'J: the list is the skeleton (story-row.md)', '"Read" mark · ' + PRINT, NS, NS, NOREAD, 'J: it fails with its list'],
    'lead-headline': [UL, ROW, FOC + ' (round the block)', 'J: a headline is opened, never chosen (lead-item.md)', 'J: it arrives with the edition', NAVD, NS, NS, NOREAD, 'J: it fails with its edition'],
    'edition-row': [UL + '; foot: ' + HOV, ROW + '; foot: ' + PRS, FOC, 'J: where the reader is is said by {k} of {n} and Read', '.skel rows · "Loading"', 'focus on the step\'s article · ' + PRINT, NS, NS, 'J: at k = 1 Previous becomes Today, never unavailable', "J: it fails with its edition (Today's edition could not load.)"],
    'coverage-count': ['the unit turns --ink on a ' + HOV + ' pill · ' + UL, TONE, FOC, 'J: nothing in it is chosen', 'J: it comes with its happening', SHEET_IN + ' (Who reported it opens)', NS, NS, NOREAD, 'J: it fails with its happening'],
    'report-row': [UL, ROW + ' (the whole row)', FOC + ' (round the row)', 'J: opened, never chosen', 'J: it arrives with the record', "J: it opens the publisher's page", NS, NS, NOREAD, 'J: it fails with its record'],
    'timeline-item': [UL + '; Older developments: ' + HOV, ROW + '; the button: ' + PRS, FOC, 'J: an item is never chosen', BUSY + ' (Older developments)', PRINT + ' (the older items) · focus on the first', NS, NS, 'J: Older developments, if ever unavailable, is left out', ERR + ' (beside the button)'],
    'corrected-link': [UL, TONE + ' (its line box)', FOC, 'J: nothing in it is chosen', 'J: it arrives with its block', 'J: it jumps to Corrections: the section is the result', NS, NS, NOREAD, 'J: an in-page link cannot fail'],
    link: [UL, TONE, FOC, SEAT + ' (aria-current in a list of links)', NAVB, NAVD, NS, NS, 'J: a link that cannot go anywhere is not drawn as one', "J: a failed navigation is the page's error"],
    'settings-row': [HOV + ' · the name underlined', ROW, FOC + ' (round the row)', 'J: not a state of a row (settings-row.md)', NAVB, NAVD, NS, NS, ONLYBTN, "J: it navigates; the next page's error is its own"],
    'settings-change': [UL, ROW + ' (on its own target)', FOC, 'J: not a state (settings-row.md)', BUSY + ' (Signing out…)', PRINT + ' (Sign in, main)', NS, NS, ONLYBTN, 'J: signing out ends the session on the device'],
    'language-row': [HOV, '--flood-press', FOC, SEAT + ' · the check (multiple)', BUSY + ' (Saving… on Save)', DONE + ' · the value reprints', NS, NS, 'J: no row and not Save: none ticked is valid (spec 04)', ERR + ' (above the actions; the ticks stay)'],
    'explanation-actions': [HOV, PRS, FOC, SEAT + ' · the check (a kind)', BUSY + ' (Turning on…)', '"Alerts are on." in the status · ' + PRINT, NS, NS, DIS + ' ("Choose at least one, or Not now.")', ERR + ' (above the actions; the kinds stay)'],
    'plan-row': [HOV, '--flood-press (row) · --press-scale (action)', FOC, SEAT + ' · the price at 600', BUSY + ' (Opening…; the rows wait)', '"You\'re on Plus." in the paid line · ' + PRINT, NS, NS, DIS + ' ("Opens soon")', ERR + ' (declined, above the action)'],
    'audio-player': [HOV, PRS, FOC, SEAT + ' (playing: Pause; the outline becomes the lit rim)', BUSY + ' (Loading…)', '"The last clip has ended." · ' + PRINT, NS, NS, 'J: Next clip is left out, never disabled (audio-player.md)', ERR + ' · Try again'],
    'icon-button': [HOV + ' (a disc)', PRS, FOC, NOPICK, 'J: the copy is instant', '--t-hold · "Link copied" in the status line', NS, NS, 'J: Share is always available', ERR + ' (in place, never a toast)'],
    tabs: [HOV, '--flood-press', FOC, SEAT + ' · weight 600', 'J: the panel is already loaded', PRINT + ' (the panel)', NS, NS, 'J: a tab is never unavailable', 'J: its panel comes with the page']
  };
  return Object.freeze({ COLS: Object.freeze(COLS), rows: Object.freeze(Object.fromEntries(Object.entries(T).map(([k, v]) => [k, row(v)]))) });
})();
