# Native notes: comp D in the app (T-082-i unit 2b)

For the mobile lane. The app ships on Expo and React Native (T-070); its primitives are T-041's contracts. The web rules
are DESIGN.md Material and Motion (comp D, decisions 116–130 in `../components/README.md`); the drawn reference is
`prototype.html` in this folder. This file says how D is built natively, what the app reads from the tokens, and what
only a device can measure.

Checked against vendor documentation on 2026-12-20: `expo-glass-effect`, `expo-haptics`, `expo-blur` and `expo-device`
(docs.expo.dev, the "latest" SDK pages), React Native's `Pressable` and `AccessibilityInfo` (reactnative.dev), and
Reanimated's `useReducedMotion`, `withTiming` and `withSpring` (docs.swmansion.com). Anything else is marked **from
memory, not checked**. Check the SDK version on the day (T-070).

## Glass: the same surfaces as the web

D's rule holds in the app: glass on what floats, solid with the lit seat in the reading flow, glass only at the lip of a
surface that can grow past 25% of the screen. The app blurs **only** these, decided by window width as on the web:

| surface | app | tier where it is live |
|---|---|---|
| the band (under 1024): the lens bar over the five, one plate | one glass view for the whole band. The lens bar and the destinations have no glass of their own: never a glass view inside another | full, lean |
| the masthead, from 1024 (a tablet held wide) | a sticky glass plate with the five and the lens bar docked as a well (sheen and top light, no blur); under 1024 the masthead is ground and scrolls away | full, lean |
| the sheet's lip (under 1024) and the dialog's lip (from 1024) | a glass view `component.sheet.lip-height` tall at the top (grabber, title, Close), graded to an opaque `raised-2` body; the body is a plain opaque view | full, lean |
| the toast | glass whole, `primitive.radius.toast` | full |
| the menu, anchored panel (from 600) | glass whole, `primitive.radius.sheet` | full |

Everything else (chips, buttons, Follow, tabs, fields, the switch, rows, the photograph and its credit) is solid and
never blurs, in every tier. The same caps and priority apply: live layers under 1024 at most 2 in full and 1 in lean,
from 1024 at most 3 and 1; live area at most 25% of the screen, no one surface over 15%; the modal lip, then band or
masthead, then menu, then toast. The loser is drawn in its static form from its first frame, and swaps are instant.

**The static form is ours and opaque**: `glass.solid`, a 1 px `glass.rim`, the top light `glass.top`, the sheen and
`drop`, drawn as a plain view. Never a platform "fallback" that is a translucent view without a blur: `expo-blur`'s
`blurMethod: 'none'` "renders a semi-transparent view" and `'dimezisBlurViewSdk31Plus'` falls back to it below SDK 31,
so neither is used as the static form.

### iOS

- **iOS 26: `GlassView` from `expo-glass-effect`** on the surfaces above. `GlassContainer` merges several glass views
  into one effect; the band does not need it (one plate is one view).
- Before rendering it, check `isGlassEffectAPIAvailable()` (some iOS 26 betas lack the API and crash) and
  `isLiquidGlassAvailable()`. Where either is false, the surface is `expo-blur`'s `BlurView` (from memory, not checked:
  whether its system material can meet `glass.fill` over `glass-tone` at all), or our static form.
- `colorScheme` is the app's own theme (`'light'` or `'dark'`), not `'auto'`. `isInteractive` stays off until a device
  shows what it does on a touch: our press is already the answer.
- Never an opacity under 1 on `GlassView` or its parents (Apple's rule, quoted in the Expo page); D's motion rule says the
  same for the web. To make a surface static, set `glassEffectStyle` to `'none'` with no animation, or swap in the static
  view.
- The system glass does not take our blur radius or tone map, so `'regular'` against `'clear'` beside `glass.fill`, and
  4.5:1 for every word on glass, are measured from pixels on a device.

### Android

- **`expo-blur`'s `BlurView`** with `blurMethod: 'dimezisBlurView'` and a `blurTarget` ref to one `BlurTargetView`
  wrapping the page content; several `BlurView`s inside its bounds share it (the Expo page: more efficient than one
  target each). The blur is efficient only through RenderNode, SDK 31 (Android 12) and later; below it `expo-blur` uses
  the much slower RenderScript. So below SDK 31 (`Device.platformApiLevel < 31`) the app opens **solid**: the only
  cheap path there is `'none'`, a translucent view, and the static form is always opaque.
- `intensity` is animatable with Reanimated; D never animates the blur, so it is set once. `blurReductionFactor`
  (default 4) is tuned on a device until the blur reads as `primitive.blur.glass` does on the web.
- `borderRadius` needs `overflow: 'hidden'` on the `BlurView` (the Expo page).
- The tone map has no `BlurView` prop: the fill is a view over the blur at `glass.fill`, and every word on it is
  measured from pixels (below).

## Tiers and the gate

The app keeps the web's three tiers, `full`, `lean`, `solid`, chosen at launch before the first screen draws and held
in app state. A value the reader's settings or the probe stored wins over the guess.

- **iOS: always `full`.** No hardware guess and no probe (the web's Apple guard; Low Power Mode halves the frame rate and
  would trip a probe). Only the reader's settings change it (below).
- **Android, by memory:** `Device.totalMemory` (`expo-device`, bytes, "the amount of RAM the device has", less what sits
  below the kernel) at or under 4 × 1024³ opens `lean`. A phone sold as 4 GB reports less than that, so it is caught. A
  `null` reading counts as 4 GB, as the web counts an Android with no `deviceMemory`.
- **Android, Data Saver on** opens `lean`, the equivalent of the web's Save-Data. The setting is
  `ConnectivityManager.getRestrictBackgroundStatus()` (from memory, not checked; it needs a small native module or a
  library that exposes it).
- **No cores**, for the web's reason: the class the gate exists for is 4 GB with 8 cores.
- **The frame probe, Android only.** During the first 1 s of the first real scroll, a median frame over 24 ms steps one
  tier down (full to lean, lean to solid), stored, never stepped up in the session. Reanimated's `useFrameCallback`
  gives frame timestamps (from memory, not checked). The 24 ms threshold is the web's and is re-measured on a device.
- **Reader settings above every tier, 0 layers:** Reduce Transparency (`AccessibilityInfo.isReduceTransparencyEnabled()`
  and the `reduceTransparencyChanged` event, iOS) makes every surface static; the Expo page warns that
  `isLiquidGlassAvailable()` can be true while the setting limits the glass, so the app checks both. An "increase
  contrast" setting has no React Native API that this check found; the more-contrast form waits for one (open).

## What the app reads from the tokens

- `@prism/tokens` (`packages/tokens/src/tokens.ts`, generated from `design/tokens.v3.json`): durations in ms
  (`primitive.duration.press`, `.squash`, `.fade`, `.fade-out`, `.seat`, `.hue`, `.magnify`, `.sheet`, `.sheet-out`,
  `.toast-in`, `.toast-out`, `.toast`, `.busy`, `.hold`, `.press-min`); easings as cubic-bezier arrays
  (`primitive.easing.out`, `.drawer`, `.seat`, `.magnify`) passed as `Easing.bezier(...tokens.primitive.easing.out)`.
- Strengths: `semantic.<theme>["flood-hover"]`, `["flood-press"]`, `["rim-lo"]` and `component.press.row-flood` are
  percentage strings. On the web they are `color-mix(in oklab, ink N%, transparent)`, which is `ink` at alpha N/100; React
  Native has no `color-mix`, so the app computes each colour once per theme. `component.press.main-hover` and
  `.main-pressed` mix ink into `ground` and are computed the same way. Scales: `component.press.scale`,
  `component.seat.entry-scale`, `.squash` and `component.press.knob-squash` (two numbers, `scaleX` and `scaleY`),
  `component.lens-key.pressed-pane-scale`, `component.sheet.anchor-from`; shifts `component.sheet.anchor-shift`,
  `component.toast.shift`, `component.sheet.shift`.
- Following's hovered rim is `component.seat.rim-hover` (100%), for a pointer on a tablet.
- **Two gaps in `tokens.ts`.** It carries no reduced-motion overrides, so the app applies decision 126 itself (below).
  And the seat's spring exists only in the description of `primitive.easing.seat` (stiffness 420, damping 36, mass 1);
  `tokens.ts` exports only its cubic-bezier fallback. Until the generator exports the spring, the seat uses
  `withSpring({ stiffness: 420, damping: 36, mass: 1 })` with those numbers copied, or `withTiming` over
  `primitive.duration.seat` on `primitive.easing.seat`.

## Each state in Reanimated

| state | technique | tokens |
|---|---|---|
| hover | `Pressable`'s `onHoverIn` and `onHoverOut` set a shared value that draws `flood-hover` (Following: the rim to `component.seat.rim-hover`). Pointer only, never from touch. Which platforms fire `onHoverIn` is not on the React Native page; the iPad pointer is from memory, not checked | `primitive.duration.fade` |
| pressed | **Painted on `onPressIn`, on the control itself.** A shared value runs to 1 with `withTiming` over `primitive.duration.squash` on `primitive.easing.out`; `onPressOut` runs it back over `primitive.duration.press`, but not before `primitive.duration.press-min` after `onPressIn`. `useAnimatedStyle` maps it to the scale and the `flood-press` tone (chips: tone only; rows: `component.press.row-flood`, instant). Never `unstable_pressDelay`: it delays `onPressIn` | `primitive.duration.squash`, `.press`, `.press-min`; `component.press.scale`; `flood-press` |
| focus | Hardware keyboards only. The ring is ours: a 2 px ink border with its ground halo on a wrapper view, never the platform's highlight; a focused field takes the ring and halo, never a 2 px ink edge. `onFocus`/`onBlur` on `Pressable` and `focusable` on Android are from memory, not checked | `primitive.stroke.ring`, `.ring-offset`, `.ring-halo` |
| selected · current · on | One seat per group: shared values for position and size from each item's `onLayout`, applied as `translateX` and `scaleX` (transform only). A touch choice runs the spring; a keyboard choice sets the values at once. The seat first lights from `component.seat.entry-scale` on `primitive.duration.magnify`; it is never faded. The rim is a conic gradient on the web; that `react-native-svg` has none and Skia has a sweep gradient is from memory, not checked. Every rim stop is an opaque colour, as on the web | `primitive.duration.seat`, `.magnify`, `.hue`; `component.seat.*`; `rim-lo` |
| busy | A shared value from 0 to `component.seat.busy-reach` over `primitive.duration.busy` on `primitive.easing.out`, once, drawn as the stroke of the seat's outline (an SVG path's dash offset through `useAnimatedProps`). The word changes in place. `accessibilityState` with `busy` and `disabled` (from memory, not checked); a second press is ignored; nothing loops | `primitive.duration.busy`; `component.seat.busy-reach` |
| done · changed | The value to 1 over `primitive.duration.fade`, a rest of `primitive.duration.fade` plus a third of `primitive.duration.hold`, then it goes; a changed word stays `primitive.duration.hold`. Said once (`AccessibilityInfo.announceForAccessibility`: from memory, not checked). A failure drains it, reverts the control and says so | `primitive.duration.fade`, `.hold` |
| toast | An `Animated.View`, `pointerEvents="none"`: opacity and `translateY` by `component.toast.shift`, in over `primitive.duration.toast-in`, out over `primitive.duration.toast-out`, on screen `primitive.duration.toast`, its clock held while the app is in the background. Fade the toast's own glass view, never a parent of it | `primitive.duration.toast-in`, `.toast-out`, `.toast` |
| sheet (under 1024) | `translateY` from its height to 0 over `primitive.duration.sheet` on `primitive.easing.drawer`, out over `primitive.duration.sheet-out` on `primitive.easing.out`, the scrim's opacity following the position; the lip stays live while it rises. A drag follows the finger and, released, carries its velocity into a spring. The pan gesture is `react-native-gesture-handler`'s (from memory, not checked). Expo Router's native sheet may replace this only if its body can be opaque with a glass lip (from memory, not checked) | `primitive.duration.sheet`, `.sheet-out`; `primitive.easing.drawer`; `scrim` |
| dialog (from 1024) | Fades, no slide: the lip and the body as two sibling views, never through a parent, in over `primitive.duration.fade`, out over `primitive.duration.fade-out` | `primitive.duration.fade`, `.fade-out` |
| menu, anchored panel | Opacity, scale from `component.sheet.anchor-from` and `component.sheet.anchor-shift`, origin at its trigger, in over `primitive.duration.fade`, out over `primitive.duration.fade-out`; opened by keyboard, at once | `component.sheet.anchor-from`, `.anchor-shift` |

**No ripple.** `Pressable` takes no `android_ripple`: the flood and the press tone are the answer, on both platforms.

## Haptics (`expo-haptics`)

On Android use `Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.*)`: the Expo page advises against the
`Vibrator`-based calls there, and it needs no `VIBRATE` permission. A haptic is never the only answer: on iOS the Taptic
Engine does nothing in Low Power Mode or when the reader has turned it off.

| state | iOS | Android |
|---|---|---|
| hover, focus | none | none |
| pressed, the main button | `Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)` on `onPressIn` | `AndroidHaptics.Virtual_Key` |
| pressed, anything else | none: a tick on every press is noise, and the press is already seen | none |
| selected by touch: a lens, a chip, a tab, a choice row | `Haptics.selectionAsync()`, once at the choice, not for each item the seat crosses | `AndroidHaptics.Segment_Tick` |
| a switch on or off | `Haptics.selectionAsync()` | `AndroidHaptics.Toggle_On` / `AndroidHaptics.Toggle_Off` |
| a destination | none: the new screen is the answer | none |
| busy | none | none |
| done, for the reader's own action (Follow, Save) | `Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)` | `AndroidHaptics.Confirm` |
| failure | `Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)` | `AndroidHaptics.Reject` |
| a sheet dragged past its dismiss point | `Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)` | `AndroidHaptics.Gesture_End` |
| a surface arriving or leaving by itself, a keyboard choice | none | none |

T-070's haptic on reaching the end block stays T-070's. Reduced motion does not silence haptics; the system's own settings do.

## Reduced motion

- Decision 126, applied from the tokens: every duration 0 except the reading times (`primitive.duration.hold`, `.toast`,
  `.press-min`); every scale 1 (press, seat squash and entry, knob squash, pane press, anchor-from); no translate (toast,
  sheet and anchor shifts 0). Surfaces and seats appear in place, so the app and the web give the same instant answer.
- Reanimated's `useReducedMotion()` returns the setting as it was when the app started and does not re-render; also
  subscribe to `AccessibilityInfo.addEventListener('reduceMotionChanged', …)`, with `isReduceMotionEnabled()` for the
  first read. On Android it is also true when "Transition animation scale" is off.
- `withTiming` and `withSpring` take `reduceMotion` (`ReduceMotion.System`, `.Always`, `.Never`); do not rely on it alone.

## SwiftUI and Compose, one line each

- **SwiftUI** (from memory, not checked): a `ButtonStyle` reading `configuration.isPressed` for the tone and the give,
  and `.glassEffect()` on the same surfaces only (band, wide masthead, lips, toast, menu), behind the same tiers.
- **Compose** (from memory, not checked): our own `Indication` (an `IndicationNodeFactory`) drawing the tone and the give
  in place of the ripple, and a `RenderEffect` blur on the same surfaces behind the same gate (API 31 and later).

## Re-measure on a device

Nobody has measured these. The web's numbers come from Chromium with touch emulation and a software-rendering proxy for
blur (`README.md`, Not measured).

- **S5, a real ₹8–10k Android phone**: `lean`'s median frame while scrolling under the band, at most 24 ms. If it fails,
  `totalMemory` at or under 4 GB opens `solid` and nothing else in D changes. Also the first changed pixel after
  touch-down under 100 ms, and frames while the seat travels, the busy ring runs and a sheet is dragged.
- **The frame probe's threshold**: whether 24 ms, measured through `useFrameCallback`, separates a phone that copes from
  one that does not; whether `full` on an 8 GB phone with a weak GPU trips it.
- **The blur's look**: `blurReductionFactor` against the web's 12 px; `GlassView` `'regular'` against `'clear'`; every
  word on every glass surface at 4.5:1 from pixels over black, white and rows; the drop's weakest rim arc at 3:1 or more.
- **Blur cost**: `GlassView` on the oldest iPhone that runs iOS 26; `BlurView` with two live layers (band and toast) on
  the cheap phone.
- **The seat's rim**: a conic rim (Skia) against two pre-painted layers.
- **Haptic feel**: `selectionAsync` against `Segment_Tick`, and `Confirm`, `Reject` on a cheap phone's motor.
- **Settings changed while the app runs**: reduced motion, reduced transparency, Data Saver, the theme.
- **Urdu**: the seat and the switch's knob mirrored right to left.
