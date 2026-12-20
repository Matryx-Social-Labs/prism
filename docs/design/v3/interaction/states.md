# Interaction states, inventory (T-082-i, unit 1)

Design System v3, direction D. The founder ruled (D-33) that every interactive control answers six states with a
designed, visible, moving frame: hover (fine pointer), pressed, focus, selected or current, busy, done or changed;
a sheet, dialog, toast or menu also has arrive and leave. This file inventories what exists today, per element,
from the specs in [`../components/`](../components/) (the README and the 31 specs). Unit 2 fills every **M** and
every **W** cell with a frame. It states no new design.

**Cell codes.** **D** drawn: a frame exists in D's pages (`docs/design/v3/directions/d/`), named. **W** written only:
the spec describes it in words, or says "in CSS" with no frame; the quote is at most 12 words. **M** missing: no
frame and no description, or a spec line that says "does not apply" / "not drawn" / "phase 4a" where a reader would
not accept that reason (D-33 overrides it). **J** justified: a reader would accept the one-line reason. A number is
the line in the spec named in the second column (`:74` is that file's line 74; `form:91` another file). Where a
spec's "drawn" is the only evidence, the frame was not re-opened in a browser for this inventory.

**Rulings carried by the specs that unit 2 must reopen:** no hover for navigation (navigation.md:73), none on the
main button (button.md:74), none on the quiet control (button.md:62), none on the text field and select
(form-inputs.md:91), a press with no tone drawn on the corrected link (state-marker.md:87), the busy bar
(lens-switch.md:128), the anchored panel's instant arrival (sheet.md:186). Each is marked M above.

**Not interactive, no row:** count-and-meta (the count is `role="img"`, count-and-meta.md:69), quote (quote.md:78),
photograph (photograph.md:70), skeleton (skeleton.md:64), text-styles (text roles, text-styles.md:76), empty-and-error
(its only control is Try again, an outlined button above).

| element | spec | hover | pressed | focus | selected / current | busy | done / changed | arrive / leave |
|---|---|---|---|---|---|---|---|---|
| Main button (Next, End, Ask) | button.md | M: spec gives the main button none (:74) | D: sheet Pressed (:75) | D: sheet Focus (:76) | J: a main action is never a choice | D: sheet Busy (:78) | M: no frame of a finished action | — |
| Outlined button (Share today, Try again, Cancel) | button.md | W: "in CSS; not drawn on the sheet" (:74) | D: sheet Pressed (:75) | D: sheet Focus (:76) | D: toggle on, components-2c.html C (:79) | D: sheet Busy (:78) | M: no frame of a finished action | — |
| Quiet control with icon (Back, Menu opener) | button.md, navigation.md | M: "No hover flood" (button:62) | W: "in CSS; not drawn" (nav:74) | D: ring drawn (nav:75) | M: Menu open state not specified | J: acts at once, opens or navigates | J: a navigation or an opening has no result of its own | — |
| Share (quiet control with icon, top bar) | share-card.md | D: frozen is-hover (:82) | D: (:83) | D: (:84) | D: Link copied, share=copied (:87) | J: the copy is instant (:86) | D: Link copied / failure share=fail (:87, :89) | — |
| Quiet text control (Clear, .linkish) | button.md, search.md | W: "Clear turns ink, gated to" a fine pointer (search:73) | W: "the text control's press" (search:74) | W: ring rule (button:118) | J: an action, never a choice | M: no busy form | M: field empties, nothing shown or said | — |
| Follow / Following | follow-control.md, button.md | W: outlined hover flood, in CSS (:79) | W: "in CSS" (:80) | D: (:81) | D: Following, both panel forms (:84) | D: Following… (:83); not-loaded form M | D: word Following plus toast (:84; toast:72) | — |
| Follow panel (modal sheet; anchored from 600) | follow-control.md, dialog.md | J: the surface takes none; controls inside do (dialog:68) | J: as hover (dialog:69) | D: ring on the switch (dialog:67, :70) | D: the switch On (dialog:73) | W: Unfollowing…, panel closes (dialog:72) | W: toast "Unfollowed." (dialog:72) | W: slide under 1024, fade from (sheet:183-184) |
| Anchored panel (Follow, from 600) | follow-control.md, dialog.md | J: as the modal form (dialog:68) | J: as the modal form (dialog:69) | D: focus on the switch (dialog:67) | D: the switch On (dialog:73) | W: Unfollowing… (dialog:72) | W: toast "Unfollowed." (dialog:72) | M: "appears and goes at once" (sheet:186) |
| Chip (subject, kind) | chip.md | W: "in CSS; not drawn" (:63) | W: scale in CSS; flood is a fix (:64) | D: ring and halo (:65) | D: chosen 2 px (:68) | J: filters rows already loaded (:67) | W: "announces its result count in a polite status" (README:103); no visual | — |
| "{n} more" chip | chip.md, sheet.md | W: as a chip (:63) | W: as a chip (:64) | D: as a chip (:65) | J: never chosen (:44) | J: opens a sheet at once | W: sheet closes, focus returns (:54) | — |
| Destination, phone (five, masthead row 2) | navigation.md | M: "D gives navigation no hover" (:73) | W: "in CSS; not drawn" (:74) | D: ring (:75) | D: 2 px edge, weight (:78) | J: the next page loads itself (:77) | J: a link that navigates | — |
| Destination, desktop (masthead, from 1024) | navigation.md | M: a pointer exists here; (:73) gives none | W: "in CSS; not drawn" (:74) | D: ring (:75) | D: 2 px edge, weight (:78) | J: as phone (:77) | J: a link that navigates | — |
| Rail item (record, story) | navigation.md | M: not stated | W: as a destination (:74) | D: (:75) | D: current item on the story's rail (:78) | J: navigates | J: navigates | — |
| Skip link | navigation.md | M: not stated | M: not stated | W: ring measured, "fails: it sits on the wordmark" (:127) | J: never current | J: jumps at once | J: jumps focus to main | — |
| Lens segment (bar) | lens-switch.md | D: Hover, ui-sheet.js:115 (spec :124) | D: Pressed, ui-sheet.js:115 (:125) | D: Focus, ui-sheet.js:115 (:126) | D: Chosen, the drop (:129) | M: "the bar looks unchanged" (:128) | W: "count in the hue with" lens reading (:144) | — |
| Lens bar, compact form (full-width control) | lens-switch.md | M: no state row | M: no state row | M: no state row | W: chosen shape and name (README:63-65) | M | M | W: its sheet, sheet duration (:247) |
| Sheet (Menu, Who reported it, Lens, chip rest) | sheet.md | J: the surface takes none (:86) | J: as hover (:87) | W: ring on the focused control (:88) | J: the surface is not a choice | D task action; M loading body (:90, :238) | W: closes, focus returns (:95-97) | W: "slides in from the foot, leaves the same way" (:183); scrim W (:185) |
| Sheet Close (quiet control with icon) | sheet.md, button.md | M: no hover (button:62) | W: "Close takes the button's press" (:87) | W: ring and halo (:88) | J: an action | J: closes at once | J: closing is the result | — |
| Sheet choice row (Menu, lens, chip rows) | sheet.md, form-inputs.md | W: tone in CSS (form:91) | D: 6% ink (form:92) | D: ring on the row (form:93) | D: lens rows (sheet:91); M chip sheet "not drawn" | J: nothing loads | W: "choosing in the choice sheet" closes it (:95) | — |
| Task sheet, centred dialog (from 1024) | dialog.md, sheet.md | J: the surface takes none (:68) | J: (:69) | D: title and controls (:70) | J: its rows mark their own | D: Turning on… (:72) | D: Alerts are on. (notification:91) | W: rises with slide under 1024; fades from 1024 (sheet:183-184) |
| Toast | toast.md | J: no control, pointer-events none (:73) | J: (:74) | J: never takes focus (:75) | J: (:78) | J: reports a finished action (:77) | D: the toast itself, "Following" (:72) | W: "fades in and moves" up; leaves faster (:141-142) |
| Text field | form-inputs.md | M: "does not apply" (:91); a pointer gets no answer | J: a press focuses it (:93) | D: edge to ink, ring (:93) | J: a field has no selected state (:96) | D: Saving… in status (:95) | M: only the error is drawn (:98) | — |
| Select (native, small field) | form-inputs.md | M: "does not apply" (:91) | M: "does not apply" (:92) | D: (:93) | D: shows chosen option (:96) | D: Time row in you.html (:95) | W: sentence takes the new time (settings:114) | — |
| Switch | form-inputs.md | W: tone in CSS (:91) | D: 6% ink, knob moves (:92) | D: (:93) | D: On, ink track (:96) | D: Saving… on the board only (settings:114) | W: the knob moves on the press duration (:92) | — |
| Gated switch (button with aria-haspopup) | form-inputs.md, settings-row.md | W: as a switch (README decision 55) | W | D: (form:94) | D: stored value drawn (form:94) | J: opens a dialog at once | W: opens the explanation, does not move | — |
| Choice row (single, multiple) | form-inputs.md | W: tone in CSS (:91) | D: 6% ink (:92) | D: ring on the row (:93) | D: edge, check, a run as one (:96) | W: group aria-busy (:95) | M: no confirmation shown | — |
| Search field | search.md | M: only Clear is specified (:73) | J: a press focuses it | D: ring, edge to ink (:75) | J: not applicable (:78) | D: results skeleton, state=loading (:77) | M: no frame of a finished search | — |
| Search result row | search.md, story-row.md | W: "the headline underlines, gated" (:73) | W: "in CSS" (:74) | D: story result link (:75) | D: from 1280 flood and edge (:78) | D: three skeleton rows (:77) | J: navigates | — |
| Story row (Today, chart, End recap) | story-row.md | W: "the headline underlines" (:74) | W: "in CSS at ink 6%, no token" (:75) | D: ring on the row (:76) | D: search pane only (:79) | J: list is the skeleton (:78) | W: Read mark on an opened row (:83) | — |
| Lead headline link | lead-item.md | W: "the headline underlines" (:78) | M: "not drawn" (:79) | D: ring round the block (:80) | J: never a choice (:83) | J: arrives with the edition (:82) | J: navigates | — |
| Edition row and foot buttons | edition-item.md | W: "in CSS" (:72) | W: "in CSS" (:73) | D: (:74) | J: where the reader is is said by Read (:77) | W: skeleton drawn; Follow busy M (:76) | W: after a step, focus on the article (:74) | — |
| Coverage count (opens Who reported it) | coverage-indicator.md | W: "the underlined unit turns ink" (:65) | W: "in CSS, no token" (:66) | D: (:67) | J: nothing chosen (:70) | J: comes with its happening (:69) | M: sheet opens; count unchanged | — |
| Report row (Who reported it) | report-list-item.md | D: .is-hover (:71) | D: .is-pressed (:72) | D: (:73) | J: opened, never chosen (:76) | J: arrives with the record (:75) | J: opens the publisher | — |
| Timeline item; Older developments button | timeline.md | W: "in CSS; not drawn" (:73) | W: "in CSS; not drawn" (:74) | D: on the link (:75) | J: never chosen (:78) | W: busy on itself, not drawn (:77) | M: appended items not shown | — |
| Corrected link in the state line | state-marker.md | W: underline to currentColor (:86) | M: "D draws no press tone" (:87) | W: ring in CSS (:88) | J: nothing chosen (:91) | J: arrives with its block (:90) | J: navigates | — |
| Link (headline, prose, footer) | link.md | W: underline turns currentColor (:78) | W: "in CSS, partly" (:79) | D: (:80) | D: aria-current (:83) | J: navigates (:82) | J: navigates | — |
| Settings row, onward | settings-row.md | D: frozen .is-hover (:110) | D: (:111) | D: (:112) | J: not a state of a row (:115) | J: navigates | J: navigates | — |
| Settings Change / Sign out | settings-row.md | D: underline set (:110) | D: (:111) | D: (:112) | J: not a state (:115) | W: Change opens a sheet; Sign out M | M: signed-out result not drawn | — |
| Language row (step, sheet) | language-picker.md | W: "in CSS" (:80) | D: (:81) | D: (:82) | D: edge, check (:85) | M: Saving… "not yet drawn" (:84) | M: saved result not drawn | — |
| Explanation kinds and actions (Turn on, Send by email) | notification-explanation.md | W: "in CSS" (:83) | D: (:84) | D: (:85) | D: kind edge and check (:88) | D: Turning on…, sheet=busy (:87) | D: Alerts are on., offer=done (:91) | — |
| Plan row and action | plan-card-and-paywall.md | D: frozen on the board (:109) | D: (:110) | D: (:111) | D: chosen row (:114) | W: Opening… (:113) | D: paid, pay=paid (:118) | — |
| Audio play, transport, Listen | audio-player.md | D: frozen on the board (:90) | D: (:91) | D: (:92) | D: playing, Pause (:95) | D: Loading…, clip=buffer (:94) | D: ended, clip=ended (:98) | — |
| Icon button | icon-button.md | J: no icon-only control exists (:60-68) | J: same | J: same | J: same | J: same | J: same | — |
| Tabs / segmented control | tabs.md | J: none exists; chips, nav and the lens bar carry it (:57-66) | J: same | J: same | J: same (README:9) | J: same | J: same | — |

## Count, per state

Elements: 44. Arrive / leave counts only the 6 elements that have it (a dash is not counted).

| state | drawn | written only | missing | justified | total |
|---|---|---|---|---|---|
| hover | 7 | 19 | 11 | 7 | 44 |
| pressed | 14 | 16 | 5 | 9 | 44 |
| focus | 35 | 5 | 1 | 3 | 44 |
| selected | 22 | 1 | 1 | 20 | 44 |
| busy | 12 | 7 | 4 | 21 | 44 |
| done | 7 | 12 | 11 | 14 | 44 |
| arrive | 0 | 5 | 1 | 0 | 6 |

A row whose cell holds two codes ("D task action; M loading body") is counted by its first letter.
