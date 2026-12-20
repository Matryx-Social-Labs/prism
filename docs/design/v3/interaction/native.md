# Native notes: the controls family in the app (T-082-i unit 2a)

For the mobile lane: the app ships on Expo and React Native (T-070), and its primitives are T-041's contracts. The web
rules are DESIGN.md Material and Motion; the reference frames are `prototype.html` in this folder. This file says how
each state is built natively, what the app reads from the tokens, and what nobody has measured yet.

Checked against vendor documentation on 2026-12-20: `expo-glass-effect`, `expo-haptics` and `expo-blur`
(docs.expo.dev, the "latest" SDK pages), React Native's `Pressable` and `AccessibilityInfo` (reactnative.dev), and
Reanimated's `useReducedMotion`, `withTiming` and `withSpring` (docs.swmansion.com). Anything else is marked **from
memory, not checked**. Check the SDK version on the day (T-070).

## What the app reads from the tokens

- `@prism/tokens` (`packages/tokens/src/tokens.ts`, generated from `design/tokens.v3.json`): durations are numbers in
  ms (`tokens.primitive.duration.press`, `.squash`, `.fade`, `.seat`, `.hue`, `.magnify`, `.sheet`, `.toast-in`,
  `.toast-out`, `.busy`, `.hold`); easings are cubic-bezier arrays (`tokens.primitive.easing.out`, `.drawer`, `.seat`,
  `.magnify`), passed as `Easing.bezier(...tokens.primitive.easing.out)`.
- Strengths: `semantic.<theme>["flood-hover"]` and `["flood-press"]` are percentage strings ("11%", "18%" in dark).
  On the web they are `color-mix(in oklab, ink N%, transparent)`, which is `ink` at alpha N/100; React Native has no
  `color-mix`, so the app computes that colour once per theme. `component.press.scale`, `component.seat.squash`,
  `.entry-scale`, `.busy-reach`, `.busy-rim-opacity`, `.control-rim-width` and `semantic.<theme>["rim-lo"]` are read
  the same way.
- **Two gaps in `tokens.ts`.** It carries no reduced-motion overrides, so the app applies DESIGN.md's rule itself:
  every duration is 0 under reduced motion except `primitive.duration.hold`, `component.press.scale` becomes 1, and
  `component.sheet.shift` and `component.toast.shift` become 0. And the seat's spring exists only in the description of
  `primitive.easing.seat` (stiffness 420, damping 36, mass 1); `tokens.ts` exports only its cubic-bezier fallback. Until
  the generator exports the spring, the seat uses `withSpring({ stiffness: 420, damping: 36, mass: 1 })` with those
  numbers copied, or `withTiming` over `primitive.duration.seat` (380) on `primitive.easing.seat`.

## Each state in Expo and React Native

| state | technique | tokens |
|---|---|---|
| hover | `Pressable`'s `onHoverIn` and `onHoverOut` set a shared value that draws the `flood-hover` tone. Pointer only (an iPad with a trackpad or mouse, a mouse on Android); never from touch. The React Native page does not say which platforms fire `onHoverIn`; that it fires for the iPad pointer is from memory, not checked | `primitive.duration.fade` |
| pressed | `Pressable` with no `android_ripple`: the press is our tone and give, not an ink ripple (craft.md §2). `onPressIn` runs a Reanimated shared value to 1 with `withTiming` over `primitive.duration.squash` on `primitive.easing.out`; `onPressOut` runs it back over `primitive.duration.press`, but not before 100 ms after `onPressIn`, so a quick tap still shows a pressed frame. `useAnimatedStyle` maps it to `transform: [{ scale }]` (1 to `component.press.scale`) and to the background tone (`flood-press`). Wide rows take the tone alone. Never `unstable_pressDelay`: it delays `onPressIn`, and the answer must come within 100 ms | `primitive.duration.squash`, `.press`; `component.press.scale`; `flood-press` |
| focus | For hardware keyboards (an iPad keyboard, Android with a keyboard or D-pad). The ring is drawn by us: a 2 px ink border with its ground halo on a wrapper view, shown on focus and hidden on blur, never the platform's own highlight. That `Pressable` takes `onFocus`/`onBlur` and that `focusable` makes a view reachable on Android is from memory, not checked; how far iOS keyboard focus reaches React Native views is not checked either | `primitive.stroke.ring`, `.ring-offset`, `.ring-halo` |
| selected · current · on | One seat per group: a single Reanimated shared value for its position and one for its size, read from each item's `onLayout`, applied as `translateX` and `scaleX` (transform and opacity only, as on the web). A touch choice runs the spring above; a keyboard choice sets the values at once. The seat lights from `component.seat.entry-scale` and opacity 0. The body, shade, contact line and specular can be drawn with `react-native-svg` (T-070 draws line-form states with it); the rim is a conic gradient on the web, and that `react-native-svg` has no conic gradient while Skia has a sweep gradient is from memory, not checked. T-070 chooses Skia or the cheaper form DESIGN.md Open item 1 names (two pre-painted rim layers crossfaded by opacity) after a measurement | `primitive.duration.seat`, `.fade`, `.hue`; `component.seat.*`; `rim-lo` |
| busy | A shared value `p` from 0 to `component.seat.busy-reach` over `primitive.duration.busy` on `primitive.easing.out`, once, drawn as the stroke of the seat's outline (an animated SVG path's dash offset through `useAnimatedProps`); the rim dims to `component.seat.busy-rim-opacity`. The word changes in place with no change of width. The control says busy and disabled to assistive technology (`accessibilityState` with `busy` and `disabled`: from memory, not checked) and ignores a second press. Nothing loops | `primitive.duration.busy`; `component.seat.busy-reach`, `.busy-rim-opacity` |
| done · changed | `p` to 1 over `primitive.duration.fade`, a rest of `primitive.duration.fade` plus a third of `primitive.duration.hold`, then the fill goes. A changed word stays `primitive.duration.hold`. The result is said once (`AccessibilityInfo.announceForAccessibility`: from memory, not checked). A failure drains the fill, reverts the control and says "That did not save. Try again." | `primitive.duration.fade`, `.hold` |
| toast | An `Animated.View` with `pointerEvents="none"`: opacity and `translateY` by `component.toast.shift`, in over `primitive.duration.toast-in`, out over `primitive.duration.toast-out`, on `primitive.easing.out`. One at a time, replaced in place, its clock held while the app is in the background. On Android a polite live region (`accessibilityLiveRegion="polite"`: from memory, not checked) | `primitive.duration.toast-in`, `.toast-out`; `component.toast.shift` |
| sheet | Rises from the foot: `translateY` from the sheet's height to 0 over `primitive.duration.sheet` on `primitive.easing.drawer`, the scrim's opacity following the position. A drag moves it with the finger and, released, carries its velocity into a spring; past the dismiss point or on a fast downward fling it leaves, otherwise it returns. The pan gesture is `react-native-gesture-handler`'s (from memory, not checked). While a sheet is open the band is solid. Expo Router's native sheet presentation may replace this if it meets the sheet spec (from memory, not checked) | `primitive.duration.sheet`; `primitive.easing.drawer`; `component.sheet.shift`; `scrim` |

## Glass: the band only

- **iOS 26: `GlassView` from `expo-glass-effect`, on the band and nowhere else** (the lens bar, and on a phone the five
  with it, in one `GlassView`: one surface). `GlassContainer` merges several glass views into one effect; the band does
  not need it, and two glass views would be two surfaces.
- Before rendering it, check `isGlassEffectAPIAvailable()` (some iOS 26 betas lack the API and crash) and
  `isLiquidGlassAvailable()`. Where either is false, render the solid band ourselves (`glass.solid`, `glass.rim`,
  `glass.top`, `drop`), not `GlassView`'s plain-view fallback.
- Set `colorScheme` to the app's own theme (`'light'` or `'dark'`), not `'auto'`, because the app has its own theme
  setting. Leave `isInteractive` off until a device shows what the system's interactive glass does on a touch: our
  press is already the answer, and two would compete.
- Never set an opacity under 1 on `GlassView` or its parents (Apple's rule, quoted in the Expo page). To turn the
  glass off, set `glassEffectStyle` to `'none'` (it takes `{ style, animate, animationDuration }`).
- The system glass does not take our blur radius or tone map, so whether `'regular'` or `'clear'` matches `glass.fill`
  over `glass-tone`, and whether every name on the band holds 4.5:1 over black, white and a photograph, is measured
  from pixels on a device (below).
- **Reduced transparency** turns the band solid: `AccessibilityInfo.isReduceTransparencyEnabled()` and the
  `reduceTransparencyChanged` event (iOS). The Expo page warns that `isLiquidGlassAvailable()` can be true while the
  setting limits the glass, so the app checks both. An "increase contrast" setting has no React Native API that this
  check found; the more-contrast form (`ground` fill, `ink` rim, the seat's rim ink all round) waits for one (open).
- **Android: the band is solid.** That is the design there, not a fallback (DESIGN.md Material). A backdrop blur on
  Android would be `expo-blur`'s `BlurView` with a `BlurTargetView` and `blurMethod`: efficient only through RenderNode
  on SDK 31 and later, and through the much slower RenderScript below; `'dimezisBlurViewSdk31Plus'` blurs only on SDK 31
  and later. Its cost on a ₹8–10k phone is unmeasured. If the founder's answer to the glass question ever asks for glass
  on Android, it is that method behind the same weak-device gate as the web (low memory and few cores together, or
  Data Saver); which device signals Expo exposes for it (for example `expo-device`'s total memory) is from memory, not
  checked.

## Haptics (`expo-haptics`)

On Android use `Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.*)`: the Expo page advises against the
`Vibrator`-based calls there, and this one needs no `VIBRATE` permission. A haptic is never the only answer: on iOS the
Taptic Engine does nothing in Low Power Mode or when the reader has turned it off.

| state | iOS | Android |
|---|---|---|
| hover, focus, pressed | none: a tick on every press is noise, and the press is already seen | none |
| selected by touch: a lens, a chip, a choice row | `Haptics.selectionAsync()`, once at the choice, not for each segment the seat crosses | `AndroidHaptics.Segment_Tick` |
| a destination | none: the new screen is the answer | none |
| a switch on or off | `Haptics.selectionAsync()` | `AndroidHaptics.Toggle_On` / `AndroidHaptics.Toggle_Off` |
| busy | none | none |
| done, for the reader's own action (Follow, Save) | `Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)` | `AndroidHaptics.Confirm` |
| failure | `Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)` | `AndroidHaptics.Reject` |
| a sheet dragged past its dismiss point | `Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)` | `AndroidHaptics.Gesture_End` |
| a sheet or toast arriving or leaving by itself, a keyboard choice | none | none |

T-070's haptic on reaching the end block stays T-070's. Reduced motion does not silence haptics; the system's own
haptic settings do.

## Reduced motion

- Reanimated's `useReducedMotion()` returns the setting as it was when the app started and does not re-render when it
  changes; subscribe to `AccessibilityInfo.addEventListener('reduceMotionChanged', …)` as well, with
  `AccessibilityInfo.isReduceMotionEnabled()` for the first read. On Android it is also true when the developer option
  "Transition animation scale" is off.
- `withTiming` and `withSpring` take `reduceMotion` (`ReduceMotion.System`, the default for springs, `.Always`,
  `.Never`). Do not rely on it alone: apply DESIGN.md's rule from the tokens (every duration 0, no scale on press,
  no slide for a sheet or a toast, the seat placed at once), so the app and the web give the same instant answer.

## SwiftUI and Compose, one line each

- **SwiftUI** (from memory, not checked): a `ButtonStyle` reading `configuration.isPressed` for the tone and the give;
  `.glassEffect()` on the band only (iOS 26); `.sensoryFeedback(…, trigger:)` with `.selection`, `.success` and
  `.error` for the haptics table.
- **Compose** (from memory, not checked): our own `Indication` (an `IndicationNodeFactory`) drawing the tone and the
  give in place of the ripple, through `LocalIndication` or `clickable(indication = …)`; the band solid; the haptics
  table through `View.performHapticFeedback` constants.

## Re-measure on a device

Nobody has measured these yet. The web's numbers come from Chromium with touch emulation and a software-rendering proxy
for blur (`README.md`, Not measured).

- **A real ₹8–10k Android phone** (craft.md §4's class): the first changed pixel after touch-down under 100 ms; frame
  times while the seat travels, the busy fill runs and a sheet is dragged; whether the solid band reads as designed.
- **An iPhone on iOS 26**: `GlassView` `'regular'` against `'clear'` beside `glass.fill` over `glass-tone`; every name on
  the band at 4.5:1 from pixels over black, white and a photograph; the drop's weakest rim arc at 3:1 or more; what
  `isInteractive` adds to a touch.
- **Blur cost**: `GlassView` on the oldest iPhone that runs iOS 26; `expo-blur` on Android only if glass is ever asked
  for there.
- **The seat's rim**: the cost of drawing a conic rim (Skia) against two pre-painted layers.
- **Haptic feel**: `selectionAsync` against `Segment_Tick`, and `Confirm` and `Reject` on a cheap phone's vibration
  motor. The Expo page notes that a device that cannot make a soft enough vibration may make none for
  `Segment_Frequent_Tick`; whether the same happens for `Segment_Tick` is unchecked.
- **Settings changed while the app runs**: reduced motion, reduced transparency and the theme.
- **Urdu**: the seat and the switch's knob mirrored right to left.
