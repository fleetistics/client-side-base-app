# Splash screen and bootstrap background

Rules for the **native splash** (Android / iOS) and the **JS "init background"** that replaces it while the app
starts, shows a loading indicator, or shows a startup error. Written from the BLT app
(`blt-client-side-app`) so another app (e.g. `client-side-base-app`) can build its own splash the same way.

The goal: one composition (gradient background, SVG artwork, title, tagline, footer) that is **centered and
proportioned correctly on any screen size**, looks the **same in the native splash and in the JS background**
(no visible jump when the native splash is hidden), and has a **reserved band** where a loading indicator or an
error message fits without moving the artwork.

## 1. Moving parts

| Layer | Android | iOS | JS |
|---|---|---|---|
| Window background before anything draws | `drawable/splash_gradient.xml` as `android:windowBackground` in `values/styles.xml` and `values-v31/styles.xml` | `SceneDelegate.swift` sets `window.backgroundColor` to the gradient's top color | - |
| Native splash (shown by `react-native-splash-view`) | `res/layout/launch_screen.xml` + `SplashHeroView.kt` | `LaunchScreen.storyboard` + `splashGradient` / `splashHero` image sets | - |
| Shown / hidden | `MainActivity.onCreate` -> `SplashView.showSplashView(this)` | `AppDelegate.showSplashScreen()` called from `SceneDelegate` (see §5) | `hideSplash()` in `bootstrap/splash-control.ts` |
| Background during bootstrap | - | - | `client-side.Impl/bootstrap/init-app-background.tsx` |
| Loading / error content | - | - | `init-waiter.tsx` (spinner + label), `init-error.tsx` (error, "Try again", "Report error") |

Texts and colors on Android live in resources: `values/strings.xml` (`splash_title`, `splash_tagline`,
`splash_powered_by`) and `values/colors.xml` (`splash_gradient_top`, `splash_gradient_bottom`, `splash_text`).
Android 12+ ignores a custom system splash gradient, so `values-v31/styles.xml` sets a **solid** splash color equal
to `splash_gradient_top` and a transparent icon; the gradient layout is then shown by `react-native-splash-view`.

## 2. Layout rules (apply to all three: Android XML, iOS storyboard, JS)

Never position by absolute pixels. Use the platform's own layout so any screen size works:

1. **Background**: vertical gradient full screen (top color -> bottom color). JS: `BlueGradientBackground`.
2. **Column paddings** (identical everywhere): left/right **24**, top **56**, bottom **72** (dp / pt / px in RN).
3. **Hero (SVG artwork)** takes **all remaining height** in the column and scales to fit (aspect-fit, centered):
   - Android: `SplashHeroView` with `layout_height=0dp` + `layout_weight=1`.
   - iOS: `UIImageView` with `scaleAspectFit`, pinned top 56 / leading 24 / trailing 24; the title is pinned below it.
   - JS: `<Svg style={{ flex: 1, width: '100%' }} preserveAspectRatio="xMidYMid meet">`.
4. **Reserved band** under the hero for the loading indicator / error: fixed height (**88** in BLT, constant
   `SLOT_HEIGHT` in JS; `Space` in `launch_screen.xml`; **104** constraint on iOS because it also includes the
   16 title margin). It exists on every screen, also in the native splash, so the artwork never shifts when a
   spinner or an error appears.
5. **Title** below the band (margin-top 16), centered, bold 34, white, **fixed font size, no system font scaling**,
   one line per row (RN: `allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}`).
6. **Tagline** below the title (margin-top 16), bold 12, white. Letter spacing: Android 0.3em, iOS none.
7. **Footer** ("Powered by ...") pinned **bottom-center**, 40 above the bottom edge, bold 12.
8. Title letter spacing differs: Android 0.04em (RN: 1.4 on Android, 0 on iOS). Keep it platform-conditional.

## 3. SVG artwork: one fixed design space

All artwork is drawn in a **single design space** and scaled by one uniform factor, so its parts keep their
relative size and position on every screen:

- BLT: `DESIGN_W = 884.5`, `DESIGN_H = 1136` (radar `884.5` square + badge overlapping its lower part),
  `BADGE_SIZE = 555.5`, `BADGE_X = 159.6` (centers the badge on the radar), `BADGE_Y = 579.5`.
- Android `SplashHeroView.onDraw`: `s = min(width / DESIGN_W, height / DESIGN_H)`, offset `(ox, oy)` centers the
  space; each SVG (androidsvg, `res/raw/*.svg`, library `com.caverock:androidsvg-aar` in `build.gradle`) gets a
  document size in design units, then is drawn at `translate(ox + x*s, oy + y*s)` + `scale(s)`.
- JS: the same numbers as the `viewBox` (`0 0 DESIGN_W DESIGN_H`) of one `react-native-svg` `<Svg>`.
- iOS: the same composition is **pre-rendered** to `splashHero.png` (@1x/@2x/@3x, 345x443 pt) in
  `Images.xcassets/splashHero.imageset` and shown aspect-fit. If the artwork changes, re-render the PNGs.
  The gradient is `splashGradient.png` (16x1024, stretched).

**The numbers must match across `SplashHeroView.kt`, `init-app-background.tsx` and the iOS PNG.** Each file has a
"must match" comment. Change them together.

## 4. JS init background (`init-app-background.tsx`)

- `InitBackgroundHost` - mounted **once at the app root**. Draws gradient + artwork + title + tagline + footer
  behind the whole app and hides the native splash when the background has laid out
  (`onLayout -> hideSplashWhenBackgroundReady`, which waits 150 ms because `react-native-svg` draws asynchronously;
  otherwise the splash fades onto an empty window).
- `InitAppBackground` - used by every startup step (`InitWaiter`, `InitError`, session check, login, PIN, settings
  provider, location initializer, error boundary). Under the host it is **persistent**: the artwork is not drawn
  again (`hideArt` -> opacity 0 copy only used to keep the layout identical); each step only fills the `slot` (the
  reserved band) or `children` (centered, on top). Re-mounting the SVG at each step used to flash an empty
  frame between the steps - do not remount it.
  Outside a host it draws the full background itself (e.g. the error boundary, which renders above everything).
- Props: `slot` = content for the reserved band (spinner + label), `children` = content centered over the screen
  (login form etc.).
- `App.tsx` also calls `hideSplashOnce` after **2.5 s** as a fallback so the splash can never hang.
  `splash-control.ts` makes hiding idempotent.

### Error message that fits the background (`init-error.tsx`)

An error must fit **inside the reserved band**, not grow the layout:

- A bordered red box (border `#ef4444`, fill `rgba(127,29,29,0.75)`) with a one-line title (13 bold, e.g. "Operation failed").
- The message is in a `ScrollView` with `maxHeight: 28` (fits ~2 lines of 11/14), selectable text, so long errors scroll
  inside the box instead of resizing it.
- Below: two underlined links in a row, "Try again" (`retryFunc`) and "Report error" (`onReportError`, opens
  `ReportIssuePage` with the error as `issueContext`; see `pages/system/ReportIssuePage.tsx`). Both are optional.
- `InitWaiter`: `ActivityIndicator` (large, white) + 12 bold label ("Loading...") in the same band.

## 5. iOS specifics

- `react-native-splash-view` needs a **foreground scene**, which is not ready in `scene(_:willConnectTo:)`.
  `SceneDelegate` sets `splashPending = true`, tries `showSplashIfNeeded()`, retries in `sceneWillEnterForeground` and
  `sceneDidBecomeActive`, and checks success by looking for a window at level `alert + 1`. After
  `sceneDidBecomeActive` it is never shown again (no splash on later foregrounds).
- The window background is set to the gradient's top color so a black window is never visible between the system
  launch screen, the splash overlay and the first JS frame.
- `AppDelegate.showSplashScreen()` calls the library through the ObjC runtime (`NSClassFromString("SplashView")`).

## 6. Library patch

`react-native-splash-view@0.0.21` is patched (`patches/react-native-splash-view+0.0.21.patch`, applied by the
package manager): `currentActivity` -> `getCurrentActivity()` in the new-arch module on Android. Keep the patch
when upgrading the library, or check that the issue is fixed upstream.

## 7. Porting to another app - checklist

1. Add `react-native-splash-view` (+ the patch), `react-native-svg`; Android: `com.caverock:androidsvg-aar:1.4`.
2. Android: copy `launch_screen.xml`, `SplashHeroView.kt` (change the package), `splash_gradient.xml`, colors,
   strings and both `styles.xml`; put the app's SVGs in `res/raw`; edit `MainActivity.onCreate`.
3. iOS: add `LaunchScreen.storyboard` content, `splashGradient` / `splashHero` image sets (render the hero PNGs from
   the same SVGs/composition), the `SceneDelegate` / `AppDelegate` splash code, set `UILaunchStoryboardName`.
4. JS: copy `init-app-background.tsx`, `init-waiter.tsx`, `init-error.tsx`, `splash-control.ts`,
   `components/ui/blue-gradient-background.tsx`; replace the artwork (`Radar`, `PoliceBadge`) and texts; wrap the
   app in `InitBackgroundHost` in `App.tsx`; keep the 2.5 s `hideSplashOnce` fallback.
5. Keep **all** of: paddings (24/56/72), reserved band height, title/tagline/footer sizes, design-space numbers
   in sync between Android, iOS and JS (§2, §3).
6. Test on a small phone, a tall phone, a tablet and with large system font size.

### Status in `client-side-base-app`

Not ported yet. The base app still uses its own plain `init-app-background.tsx` and a `hideSplash()` timeout in
`App.tsx`. Follow §7 when its splash and background are created; BLT-specific parts are the radar/badge artwork,
the "BLUE LOCATE TACTICAL" texts and the blue palette.
