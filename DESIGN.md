# DESIGN.md — mili.dev

**Thesis:** A quiet reading site by someone who fell in love with code watching Casey Reas —
one deterministic generative system ("Process") supplies all of the site's life, and
everything else is typography.

Decided 2026-07-27 via the full /mili:ui process (recon → frame → three directions → expert
panel → proof at `/design-proof`). This file is the design authority for the site.
`STYLEGUIDE.md` and the design sections of `GOAL.md` predate the March 2026 redesign and are
superseded by this document.

## Voice & POV

- **Writing-first.** The reader is a peer — a founder/PM/AI person who arrived from a link
  to one essay. The homepage's job is to get a second essay opened.
- **The signature is spent in exactly one place:** the Process system — flow-field drawings
  seeded by real things (essay slugs, the date, commit history). Everything around it stays
  still and quiet so the one living thing reads as identity, not decoration.
- **Credibility is timestamps, not claims — and never a scoreboard.** The dated archive
  itself is the proof of foresight; the yearly prediction essays sit in the list like
  everything else. A self-scored "record" section was built, reviewed, and rejected
  (2026-07-27): it read as ego-forward and demands annual upkeep that will inevitably
  lapse. Do not reintroduce it.
- **Willing to be bad at:** being a résumé (no case studies, no logo rows, bio stays five
  bullets — when a new job arrived 2026-09-12 the room came from folding Google/Yahoo into
  the "Previously" line, not from a sixth bullet) and trend coverage (no bento, no craft-demo playground — that genre belongs to
  design engineers selling interaction craft; this site's proof is dated writing).
  *Amended 2026-08-03:* `/projects` now carries work shipped at Canva, Clubhouse, Pinterest,
  Aesthetic and URX, which is the closest this site comes to that line. It stays on the
  right side of it because it lists **artifacts, not roles**. A résumé says "Head of X at Y,
  2019–2022"; the page says "In-room chat, 2022", describes the thing rather than the
  person, and names the role only as provenance underneath. Still banned there: case
  studies, logo rows, metrics, job durations, and any row whose role cannot be sourced.
  See §The projects page.

## Typography

Two families with a strict division of labor. The opinion lives in the role split, not in
chasing a novel face.

- **Human words — Source Serif 4** (400, 600, 400-italic; SIL OFL; self-hosted woff2 in
  `public/fonts/source-serif/`). Essay titles, body text, the h1.
  *Reason:* a writing site needs a reading voice, and the site had none; SS4 is free,
  excellent at text sizes, and deliberately nobody's signature.
- **Machine output — Berkeley Mono** (licensed, self-hosted). Nav, dates, seeds, counts,
  eyebrows, code, captions.
  *Reason:* mono is the machine speaking — the split maps onto the site's actual subject,
  AI-human collaboration. Berkeley Mono is demoted from display face to instrument labels;
  as a display face it is the 2026 design-engineer uniform.
- **Deleted: Geist** (and its render-blocking jsdelivr stylesheet). No CDN fonts, no Inter.
- Scale: `html` 62.5%; body 1.7rem/1.65; h1 `clamp(3rem, 2.2rem + 1.6vw, 4.2rem)` at 600;
  essay titles one notch smaller — `clamp(2.8rem, 2.1rem + 1.4vw, 3.8rem)`/1.15 — because
  essay titles run long and share the fold with the opening paragraph; eyebrows 1.2rem
  mono uppercase `0.12em`; dates 1.2rem mono everywhere; captions 1.15rem mono.

## Colour

Tokens are named by intent. There is no `primary`.

| token | light | dark | role |
| --- | --- | --- | --- |
| `paper` | `#ffffff` | `#0a0a0a` | ground |
| `ink` | `#333333` | `#c8c8c8` | body text |
| `ink-strong` | `#111111` | `#e8e8e8` | headings, titles |
| `muted` | `#666666` | `#8a8a8a` | dates, captions, nav |
| `hairline` | `#e6e6e6` | `#222222` | borders, separators |
| `sig` | `#1a7f37` | `#53d339` | the signature colour |
| `glyph` | `rgba(26,26,26,0.85)` | `#53d339` | stroke of every drawing (plotter ink / phosphor) |
| `glyph-thin` | `rgba(26,26,26,0.85)` | `#53d339` | substrate stroke in thin soil |
| `glyph-rich` | `rgba(20,74,44,0.85)` | `#53d339` | substrate stroke in rich soil |
| `code-bg` | `#f5f5f5` | `#1a1a1a` | code blocks; code renders monochrome in `ink` |

*Reason for `sig`:* derived from the commit chart's green but transposed off GitHub's
swatch (`#39d353` → `#53d339`), out of the mint band and toward actual P1 CRT phosphor.
The two themes are two physical materials for the same algorithm: **dark = phosphor**
(green glow on black), **light = plotter ink** (near-black hairlines on paper, moss-green
accents) — the Casey Reas print citation. `muted` values replace the old `#999`/`#777`,
which failed WCAG AA on every date on the site.

*Reason for the `glyph-thin` → `glyph-rich` ramp* (2026-07-29, via /grill-me): light mode's
substrate was grey scratches on white while dark's was a green organism — the asymmetry, not
the absence of colour, was the complaint. The substrate now draws thin soil in `glyph-thin`
and rich soil in `glyph-rich`, so **light gains a second pen of green-black ink** where the
nutrient field is dense. It is one hue per theme varying in tone, so the "no second accent
colour" rule stands untouched.

**Dark's two tokens are deliberately equal, and that duplication is the decision.** Three
contact sheets established that `#53d339` has no free variation: brighter is neon and drowns
the sig dot; dimmer spends the presence that makes dark work; desaturating at matched
luminance (`#8cb978`, measured at 0.412 relative luminance against phosphor's 0.489 — the
"equal brightness" premise was simply wrong) turns the whole organism to sage, because most
soil is thin. So the ramp collapses to one colour in dark, and dark renders byte-identical
to its pre-2026-07-29 self. The themes were never symmetric in colour anyway: dark has
carried hue since day one, and light is where the substrate had none. Same law, different
headroom — not an exception.

**Light is the default theme** (owner decision 2026-07-27): visitors without an explicit
OS dark-mode preference get plotter ink on white. An explicit OS dark preference is
respected, and the toggle's saved choice always wins over both.

**Rule:** chrome stays achromatic. Colour exists only in the drawings, `::selection`, and
`:focus-visible`. Links are underline-distinguished, never coloured.

**`color-scheme` is declared** (light on `:root`, dark under `[data-theme="dark"]` and
the no-JS dark media block). Without it Chrome's auto-dark force-darkens the light
theme — inverting the CSS but not canvas bitmaps, which leaves plotter ink invisible
on a forced-dark ground. Do not remove.

## Space & density

- Container `575px`, `2rem` side padding — kept from the current site (~68ch at 1.7rem
  serif). Single breakpoint at 767px.
- Spacious list rhythm: 0.55rem vertical padding per row (0.8rem under 767px, where rows
  wrap to two lines and become the touch target); sections separated by 4rem.
- *Reason:* the register is a quiet page with one living element; compression would fight it.

## Motion

- **Budget: settle-to-rest, with scroll as the only other energy source.** On arrival
  the substrate grows the first viewport once (~7s), then the loop is cancelled — not
  slowed, cancelled. Below the fold, growth advances only while the reader scrolls
  (the reveal target leads the eye by most of a viewport), and every region settles.
  Idle CPU is zero once caught up. Essay pages are still. Existing view transitions
  may remain.
- **The drawing is precomputed geometry, paced by time and scroll** — the same seed
  produces the identical finished organism on a 60Hz laptop, a 120Hz phone, and under
  reduced-motion. Pacing only reveals the image; it never changes it.
- Theme toggles, resizes, and mid-session reduced-motion changes re-render the drawn
  state *synchronously* — the arrival animation plays once per load, never again.
- `prefers-reduced-motion`: the fully grown organism, rendered synchronously.
  No-JS: pure typography — the substrate is the living layer and gets no taxidermied
  stand-in (v4 decision; the drawing depends on measured layout no build step can know).
- Lifecycle: pause when the document hides, resume when it returns; tear down on
  `astro:before-swap`. (The `/commits` page currently leaks listeners on every
  navigation — fix, and don't reintroduce.)
- **The one standing exception: the living logo.** John's animated mili wordmark blinks
  on every page — it is the site's oldest handmade artifact and is exempt from the
  no-infinite-loops rule by owner decision. It must still respect
  `prefers-reduced-motion` (implementation item in the logo-animations package).
- *Reason:* panel numbers — an infinite loop costs 8–15% sustained phone CPU; settling
  costs ~2s of CPU once.

## The Process system (the signature)

Two primitives off one seeded PRNG, many render targets. `hash(seed) → PRNG` then either
**value-noise flow field → streamlines** (the page-scale substrate) or **differential
growth → a folding line** (everything per-essay). The split is deliberate: the substrate
is weather, the essay marks are a specimen. Corrected 2026-07-29 — this heading claimed a
single flow-field algorithm, which stopped being true when the fingerprint shipped as
differential growth on 2026-07-28.

1. **Homepage substrate** — the whole page as petri dish (v4, 2026-07-28, via
   /grill-me; v3's bounded left→right band was judged a legacy of the commit axis and
   repealed — the terrarium died, the organism got the page). A curtain of roots
   descends from the top edge of the document behind the content; **text is stone** —
   growth measures the DOM rects of every text block and flows around them, hugging
   margins and gutters, threading section gaps, never crossing a word. Taproot
   hierarchy: a few thick primaries ramify into hairline rootlets. Fed by commit
   density with **no time axis** — daily counts (inline at build, ~1.7KB base36) are
   scattered through the soil as a seed-placed nutrient field; roots ramify and
   thicken where the mass landed. The data feeds the form silently (owner call
   2026-07-28: the caption makes no data claim). Arrival grows the first viewport
   once; the reader's scroll grows the rest (owner call: curtain origins across the
   whole top edge, not a single seed point — immersion over origin-story). Thin soil
   on mobile — but **"the gutters are the lanes" is repealed** (2026-07-30). Measured, that
   doctrine meant two 11px lanes down a 4432px document, 5.6% of the width navigable,
   because `main .writing-section` is a single 3346px stone that swallows every channel
   between rows. Three seeds in eight rendered essentially nothing on a phone and one
   rendered **zero segments** — a blank page — at 360, 390 and 430px alike. Below 767px
   the stones are therefore **individual lines of text**: the channels that opens contain
   no words, so it reads "text is stone" more literally than the section rects ever did,
   and the roots thread the ragged right edge of every title. Chosen from a measured
   five-way bake-off (per-row, minimal, bold-and-sparse and a canvas-bleed family were
   built and rejected; bleed lost outright once the metric stopped counting off-screen
   ink). Two supporting mechanisms: **origins are placed into measured free lanes**
   (`freeLanes`) rather than guessed at — the blank page was origin *placement* failing,
   not roots dying, since five origins retried a random x twelve times against 22px of
   lane and then gave up on a blocked one — and thin-soil contact stops being lethal,
   because on a phone the lanes are the only ground there is. Ramification is damped to
   0.45 so the masonry reads as line rather than thicket. Worst-seed coverage went 0 →
   6,088px and the blank seed 114 → 13,910. **Everything is scoped to ≤767px and desktop
   renders byte-identically** (117,519px worst seed, unchanged), because desktop's gutters
   are ~350px and it never had the problem. Per-line granularity takes the stone count
   from 11 to ~200, so `blocked()` reads a depth-bucketed index rather than the whole list.
   **The nutrient field also drives tone**
   (2026-07-29): each root's tone lags the field beneath it (`TONE_LAG`), so hue drifts
   across ~100px into coherent regions rather than mottling per segment, and `TONE_GAMMA`
   (>1) holds ordinary soil at the ink floor so only genuinely rich patches reach
   `glyph-rich`. **Hue lives in the fine structure:** hairline rootlets take the full
   ramp, tier-0 primaries only 35% of it. Without that gain a bold taproot crossing a
   rich patch becomes one unmistakably green line — colour in a single stroke, which is
   the bar this had to clear ("visible in the mass, invisible per stroke", owner call).
   It is also the honest biology: fine roots absorb, primaries are structural. Light
   mode's alpha floor is `0.22` against dark's `0.14`, because phosphor glows at low
   alpha and plotter ink on white just disappears; the ceiling is unchanged, so
   width-as-depth survives. The `sig` dot at the deepest tip remains the most saturated
   point on the page — roots draw at 0.14–0.74 alpha against the dot's 1.0, so its
   primacy needs no clamp, and the tier gain keeps the deepest primary in near-black
   ink for it to read against. **A new random seed every load** (owner decision:
   the drawing should feel different each visit); the provenance line at the bottom
   of the soil shows the full 8-hex seed — nothing else — and `?seed=<hex>` replays
   any organism: determinism preserved per seed, surprise preserved per visit.
   Growth is iteration-based, so the finished organism is identical at any refresh
   rate.
2. **Per-essay index mark** — a *detail* of that essay's own fingerprint: the most folded
   28-node stretch of the same mature growth line, cropped square and magnified into a
   ~20×20 inline SVG (`detailPath`). One organism per essay, shown at two magnifications —
   the mark in the list, the whole line after the last paragraph (2026-07-29, via
   /grill-me). A fixed-length run keeps density constant down the index however long the
   essay runs; the run is chosen by total turning angle so the mark has character. One
   uniform stroke — no ghosts, no sig dot, no weight ramp: at 20px the ghosts are invisible
   and a green dot per row would turn the index into a column of dots. Kinship is carried
   by geometry, not ornament. **Capturing the line young was tried first and rejected on
   the contact sheet**: the simulation's frame is ~4:1 wide, so every early state
   normalises to a flat dash — dead at 24, 40, 60, 85 and 120 nodes alike. Maturity is
   where the folding lives, so magnify rather than rewind. Seeded by the slug and shaped by
   the text: same text, same mark; editing the essay regrows it, exactly as the fingerprint
   already behaved. The retired `glyphPath` flow-field streamline predates this.
3. **Essay pressmark + fingerprint** — the pressmark opens, the fingerprint closes
   (2026-07-28, via /grill-me; the 28px end-mark glyph retired in its favor). The essay's
   index mark appears small (20px) beside the date in the byline — the same detail the
   list shows, so the page opens on the fragment and closes on the whole; after the last
   line sits the
   **fingerprint**: a differential-growth line grown at build time from the essay's own
   text (`growthFoldSvg` in `src/lib/process.js`) — one growth epoch per paragraph,
   insertion budget ∝ paragraph words, question sentences buckling the line, em-dashes
   striking kicks it absorbs; faint ghosts show three earlier growth states; the line
   simply stops where growth stopped. **The sig dot was removed 2026-08-03** — a reader
   reported the mark as "a signature," and she was reading it correctly: a hand-drawn
   line ending in a filled dot, sitting under the last paragraph, is the universal form
   of one. Position was reconsidered and kept (owner call): the line is grown from the
   *complete* essay, so anywhere mid-body it draws text the reader hasn't reached and
   becomes ornament. The caption stayed bare for the same reason the dot went — the
   failure was a **wrong** meaning, not a missing one, and only the dot was causing it.
   This also aligns the two magnifications, since the index mark dropped its dot on
   2026-07-29. It lives in the instrument container (hairline frame, mono
   caption) — the v3 frame reborn at essay scale — and the caption says one quiet number
   (`N words`), the gentlest decoder ring (owner call: craft over decodability; the
   mapping is feelable — more words, more folding — not labeled). Static, no JS, chosen
   from a five-system rendered contact sheet (streamline-family, core-sample,
   cadence-thread, silhouette-ghost were built and rejected). Essays still open with
   their first sentence — *nothing large before words*; the fingerprint is decoration
   AFTER words, the specimen of what was just read. Deterministic: same text, same
   drawing; editing the essay regrows it.
4. **The essay foot** — three onward essays after the fingerprint (2026-07-29, via
   /grill-me). Reaching the last line used to be a cul-de-sac: the fingerprint, then a
   footer strip of four links that all left the site. The homepage's stated job — get a
   second essay opened — actually falls here, so this is where it happens. Three `row`s
   (glyph + serif title + mono date, the same object every list on the site uses) under a
   `KEEP READING` eyebrow, closing with a left-aligned mono `All writing →` — the rows'
   own terminal option. It sits **after** the fingerprint so the essay still closes on its
   own specimen; the marks are kept because the fingerprint has just taught the reader what
   they are, and three siblings at 20px are the payoff of that lesson.
   **Picks are computed from the text** (`src/lib/kinship.js`) — TF-IDF over the corpus,
   cosine similarity, local scaling, top three. The same principle as the fingerprint: the
   essay's own words decide, so post 47 wires itself up and there is no `tags:` field to
   backfill (there never was one — 0 of 46 essays carried tags) and no relevance metadata
   to rot. *Local scaling is load-bearing:* raw cosine has a hubness problem, and the first
   contact sheet proved it — URX's YC story was recommended by 12 of 44 essays and four
   long, vocabulary-broad posts took a third of every slot on the site. Dividing each pair
   by both essays' own local density (their K-th best match) spread that back out and
   produced the mutual pairings raw cosine missed.
   **`related:` in frontmatter overrides the computation**, and is set on exactly two
   essays — the two the contact sheet showed computation losing: *The courage to remove*
   (181 words is too little vocabulary to compute from) and *Quantified me* (a 2012
   vocabulary that shares almost nothing with the archive). This is the escape hatch this
   file said to build only once a sheet turned up a dud worth overriding. An unknown slug
   in `related:` fails the build rather than silently dropping a link.
   Static, no JS, no cards. Unlisted essays get a foot of their own but are never anyone's
   neighbour. **A new essay wires itself up in both directions and needs no frontmatter** —
   it gets a foot, and it becomes a candidate for every other essay's foot, so adding a post
   re-picks the whole site. Verified by probe 2026-07-29.
   Gates: `scripts/check-essay-foot.mjs` runs as `postbuild`, so a missing, self-referential,
   dead, or draft onward link fails the build and cannot reach production — it is enforced,
   not advisory. `node scripts/kinship-sheet.mjs` (add `weakest` for the loosest twelve) is
   the contact sheet and stays manual by nature: it is human review, and it is what should be
   run after publishing a new essay, and especially after publishing a short one — under
   roughly 200 words there is too little vocabulary to compute from and the picks go noisy
   (the failure mode that earned both `related:` overrides).
   **A sticky or scroll-up-revealing desktop header remains rejected** (owner decision,
   restated 2026-07-29) — the fixed auto-hiding header is mobile-only by construction. The
   dead end was real; a bar over a page designed to be still was not the fix. The footer
   strip gained a single `Home` link instead, which is the global escape at any scroll
   depth on every page; `Writing` was tried there and cut, because a reader scrolling down
   from mid-essay meets `All writing →` before the footer and the homepage carries the
   whole archive anyway.
5. **OG cards** — 1200×630 build-time renders: dark paper, hairline frame, serif title,
   mono provenance, and the living-logo wordmark (extracted from `Logo.astro` at build).
   Owner decision 2026-07-27: the glyph trace was tried here and rejected — out of
   context it reads as an unexplained squiggle. Glyphs stay where they have context
   (index, pressmark); the logo carries identity off-site.
   **og:video** (2026-10-24): every card has a video twin. It is the same card with the
   living logo performing one 8-second loop: two eye actions, one of them always a blink,
   and the smile drifting to one mood and back. It starts and ends on the poster. Eight
   candidates were graded against a rubric. Animating the fingerprint, the substrate,
   the pressmark or the title failed on standing decisions (glyph trace out of context,
   nothing loops but the logo, no typing effects). The logo won because it is already
   the one sanctioned infinite loop, so a platform that loops the video stays inside the
   motion budget. Rules, each with its reason:
   - **Poster = first frame = last frame** (seam measured ≥ 40 dB PSNR at encode). A
     platform that swaps the og:image for the playing video shows no jump, and the loop
     has no hitch. A platform that never plays it loses nothing.
   - **The vocabulary is read, not copied.** Blink depth, transform origins, the eleven
     smile moods and the breath come from the `logo-animations` source at build, and the
     build fails if they can't be found. Only the cadence is compressed. Verified against
     Chromium rendering the real CSS: every pose matched the rest pose's anti-aliasing
     floor (~41.8 dB).
   - **Seeded by the page slug.** Same page, same performance. Two mili.dev links in one
     thread never blink in sync. The seed only chooses among the logo's own gestures; it
     encodes nothing about the essay, because the logo is identity, not a data display.
   - **`og:type` stays `website`.** Discord plays og:video only for `video.*` types, and
     there it draws a play button. That promises an essay is a video, which is a wrong
     meaning (the sig-dot lesson), so Discord keeps the still card. iMessage autoplays it
     muted and inline, with no promise made. No `twitter:player`: X would gain nothing
     and could drop the large card.
   - **H.264 High@4.0, yuv420p, BT.709, faststart, no audio track** (nothing to hear, and
     a mute toggle would promise sound). About 70 KB each. Byte-identical build to build:
     ffmpeg-static is pinned exactly and bit-exact flags are set. That determinism is
     what makes the content-addressed cache in `node_modules/.cache/og-video` safe.
   Gate: `scripts/check-og.mjs` runs as `postbuild`. Every page with a card must carry its
   own video's tags, and the MP4 must actually be what the tags claim. Human review:
   `node scripts/og-video-sheet.mjs`, after touching `scripts/og-motion.mjs` or updating
   `logo-animations`.

**Determinism is law.** Same seed → same drawing, on every build, in both themes.
**Quality gate:** `node scripts/check-phone-soil.mjs` after a build asserts the two
invariants the phone surface can silently break — every seed × width draws (16 × 6, worst
case not average, because the mean looked survivable throughout the blank-page bug) and no
ink lands inside a text-node rect (checked per pixel; element rects are exactly what the
roots are now allowed inside, and the check caught a real violation during the bake-off).
It is a manual gate, not `postbuild`: it needs a browser, and a Netlify deploy should not
depend on one. Every new glyph set renders to a contact sheet and gets human review
before ship. Algorithmic slop is still slop — the gate earns its keep: it is what caught
the flat-dash seedling on 2026-07-29, after the idea had already been agreed. There is
**no** `seedOverride` escape hatch; this file claimed one for months and no such
frontmatter was ever implemented. Owner call 2026-07-29: build it only if a contact sheet
actually turns up a dud worth overriding.

## The projects page

Rewritten 2026-08-03 (via /grill-me + /mili:ui). It had been a GitHub mirror — six repos
with language tags and star counts — and adding echo.surf, fonts.mili.dev and the shipped
company work exposed three things that were already wrong rather than creating them.

**Star counts are gone.** A star count is a scoreboard, which §Anti-patterns bans outright,
and it made `/projects` the only page on the site with no timestamps while the site's whole
credibility claim is *timestamps, not claims*. Every row now carries a date, as every other
list does. `scripts/update-stars.mjs` was deleted with them; do not reintroduce either.

**Two bands, split on authorship** — `On my own` and `With teams`. That is the one
distinction on this page that is load-bearing, and it is the one a flat list would hide.
A first cut split the personal work again into `Running` (live sites) and `Open source`
(repos) and it was merged back the same day on owner call: none of them are actively
maintained, so a band called Running claimed activity that isn't happening. Kind of artifact
is legible from the name anyway — a domain reads as a site, `goal-md` reads as a repo —
whereas who built it is not. Newest first inside each band.

**The type roles split exactly on the band boundary, and that is the point.** `On my own`
is domains and repo names, which are machine identifiers, so they set in Berkeley Mono at
1.6rem. `With teams` is product names, which are human words, so they set in Source Serif
at 1.7rem, matching the row titles on `/writing` and `/talks`. The §Typography doctrine
lands on the seam the bands already draw, so the split reinforces the structure instead of
fighting it. Do not "fix" the inconsistency.

**Every `With teams` row states its role, and this is a hard rule.** Six of seven entries
came back from adversarial verification flagged high overclaim risk — not for their wording,
which contains no first-person framing at all, but structurally: a bare "Canva AI" on a
personal projects page reads as authorship of something two co-founders announced from a
stadium stage. The fix is a mono line naming what John actually did (`canva · head of
generative ai product`, `pinterest · product manager, taste graph`, `urx · co-founder &
ceo`), sourced to public record — TechCrunch, Axios, podcast episode billing. It reads as a
caption, not a disclaimer, and the variation down the list is itself the honest story. **Do
not add a row whose role cannot be sourced.** The Canva title is written out in full and
never shortened to "head of ai product" (corrected 2026-08-14): someone else held that exact
title at Canva, so the short form attributes their job to John. When Figma ships something
attributable, its role line is `figma · senior director of product management` (joined
August 2026 to help lead AI research and new product bets, per his own announcement); no row
until there is an artifact. Pinterest Lens was cut on exactly this test (2026-08-03):
the Lens announcements name only the visual-search engineers, while the Taste Graph entry
beside it has John quoted by name in TechCrunch and MarTech.

**Dates in `With teams` are years, deliberately.** Nearly every one is an announcement date
with a staged rollout behind it — Canva AI shipped as "be among the first to try", Lens as a
US-only beta, the Clubhouse hallway's ML ranking was documented after the fact and never
dated, and URX's October 2013 TechCrunch piece is a funding story about campaigns already
running. A month would claim precision the public record does not support. Personal rows
keep month + year, which is `/talks`' existing mixed-precision idiom.

**No Process marks here.** A project's only text is a ~15-word description, and the
contact sheet already established that under roughly 200 words every mark normalises to a
flat dash. This page is typography. There is also no page subtitle: the band labels are the
honest frame, and a line like "things I made, and things I helped make" is the
punchy-founder register the `humanize` skill exists to catch.

## The 404 page

Added 2026-11-11. The site had no 404 and served Netlify's default. A dead link now lands
on the living logo as a lit 3D object drawn in characters (`src/pages/404.astro`,
`src/lib/ascii-logo.js`): the wordmark's own paths, read from `Logo.astro` at build,
extruded and rendered through three.js' `AsciiEffect`.

This is the nearest the site comes to the craft-demo playground that §Voice rules out. It
stays on the right side for three reasons, and loses its place if any of them stops being
true:

- **It is on the one page with no reading job.** Nothing links to it and no essay reader
  loads it. three.js (about 154 KB gzipped) is bundled from npm into a chunk only this
  route imports. **Do not move it to the header, the homepage, or an essay.**
- **It is the logo, not a new system.** The vocabulary is the living logo's own (blink,
  squint, glance, the eleven moods, the grin when held), so it falls under the logo's
  standing exception in §Motion rather than adding a second one.
- **It settles.** It turns in once (2.6s) and stops. Frames are drawn only while a gesture
  or a drag is in progress, and the loop is cancelled in between. Moods run at a slower
  cadence here (every 6–12s against the logo's 2–5s) so the page is asleep most of the
  time: measured at about a third of an always-on loop's frames. Dragging turns it and
  letting go returns it to rest. Hidden tabs draw nothing; `astro:before-swap` tears it
  down; reduced motion gets the rest pose, still.

Rules that follow from the rest of this file: the characters are machine output, so they
set in Berkeley Mono (the effect's hard-coded Courier is overridden and the cell width is
trued to the measured advance). They take `--glyph`, so dark is phosphor and light is
plotter ink. No scanlines, glow, vignette, charset or tint controls: the standalone demo in
`logo-animations/4-ascii.html` has those and this page must not grow them. It sits
unframed (owner call 2026-11-11: the hairline box borrowed from the `fingerprint` was tried
and removed), with the fingerprint's mono caption beneath, and the caption carries provenance the way
the seed line does: `404 ·` and the address that was asked for. Without JS or WebGL the
flat wordmark shows in the same frame.

## The art section

Added 2026-12-21 (via /grill-me). `/art` holds John's own work: pen-plotter pieces from the
bantam studio first, photography later. The first piece is *Maelstrom* (bantam 008), a maze
generator whose page draws new mazes in the browser.

**The art is exempt from this file; the page around it is not** (owner call 2026-12-21). A
piece keeps its own inks and paper in both themes: Maelstrom's walls stay black and its solution
stays red, on a white sheet even in dark mode, the way a print looks on a dark wall. The token
table, the one-accent rule, `glyph` theming and the 575px column stop at the edge of the work.
Everything around it (title, byline, caption, controls, text) follows §Typography, §Colour and
§Anti-patterns like any other page. The sheet's `#fff` is the only raw colour on these pages,
and it belongs to the piece. No Process marks here either: the work is the drawing, and a
pressmark or substrate beside it would be two drawings competing.

**One folder per piece, and what's in the folder decides what the page does**
(`src/content/art/<slug>/`, one template at `src/pages/art/[...slug].astro`):

- `index.md`: title, date, catalogue number, medium, cover and alt, caption, toggles. The body
  is the text.
- `art.svg`: a drawing, inlined as the work so toggles can reach its layers by id.
- `generator.js`: `generate(seed) → { seed, svg, caption }`. Having one earns the piece a
  Generate button and `?seed=` replay. It loads lazily, one chunk per piece, on the first press
  or `?seed=` link.
- Neither: the cover is the work (photography).

Photos go inline in the text as markdown images, which Astro resizes. **The repo is public:**
strip EXIF (GPS above all) before committing a photo, and never put one in `public/`.

**The page opens on the piece itself** — for Maelstrom, the sheet that was actually plotted —
and Generate makes new ones. The owner's call was a generic Generate button over a new piece on
every visit, because the pattern has to serve pieces other than this one. Toggles (`Hide
solution`) start on, as plotted, and a reader's choice carries over to generated pieces. The
caption and controls sit in a bar *above* the sheet, because below it they fell under the fold
on a laptop and nobody would know the page generates. A generated piece's caption is its
provenance, the way the substrate's seed line is: `seed N · facts · drawn in N ms`.

**Width.** The work runs up to 1000px, centred on the column; the words stay at 575px. Phones
keep the column and pinch to zoom, which works because the drawing is vector.

**Generators are pinned copies.** `maelstrom.js` is bantam's at `c66b6c0`, byte for byte.
Bantam is private, so Netlify can't fetch it the way it fetches `logo-animations`, and the CDN
ban rules out everything else. Pinning is also what keeps a shared `?seed=` link drawing the
same maze after bantam moves on, so update it by copying, deliberately, and never edit it here.
The minified chunk was checked against bantam's Node output for seed 64174, path for path. The
plotted sheet's own seed predates the browser port and draws a different maze in today's
generator, so the cover is the committed `art.svg`, not a regeneration, and its caption makes
no replay promise.

**The `/art` index is a picture per piece**, newest first: the cover at column width, then a
serif title and a mono provenance line. No grid, no cards. `node scripts/art-cover.mjs <slug>`
renders a piece's `art.svg` to the committed `cover.png`; a photo of the real sheet can replace
it.

**The share card is the art** (owner call): `og:image` is the cover cropped to 1200×630 by
`astro:assets`, with no og:video, because the living-logo loop belongs to the site's own cards.
`check-og` passes it because a card outside `/og/` carries no video.

**Why this isn't the craft-demo playground §Voice rules out:** the generator *is* the work rather
than a demo of interaction craft. It runs only when asked, draws once and stops, and loops
nothing.

Gate: the `art piece: toggles, Generate and ?seed= replay` Playwright test.

## Component vocabulary

`logo` (the living mili wordmark, `Logo.astro`) · `row` (glyph + serif title + mono date)
· `eyebrow` (mono section label) · `substrate` (the page-wide root layer + its mono
provenance line) · `fingerprint` (the essay's growth-fold in a hairline frame + mono
caption — the contained instrument) · `facts` (the bio bullets) · `keep reading` (the
essay foot: eyebrow + three `row`s + the mono `All writing →` line, `KeepReading.astro`)
· `footer strip` · `project row` (name + right-aligned date, description, then one mono
provenance line carrying the role and any second destination — `/projects` only, see §The
projects page). · `ascii logo` (the wordmark in characters, unframed, with a mono caption —
`/404` only, see §The 404 page). · `work` (an art piece's sheet with the mono caption bar and
text-button controls above it; the sheet's contents are exempt from this file — `/art` only, see
§The art section).
That's the whole kit; new surfaces compose these before inventing.

## Anti-patterns (the audit checks these)

- **No AI-generated imagery anywhere.** The ChatGPT hero PNGs are scheduled for deletion.
- No gradients, no cards, no bento grids, no border-radius above 2px, no drop shadows.
  The substrate's tone ramp is field-driven and therefore patchy — regions of warmth
  where commit mass landed. **A depth-driven version of the same idea would be a vertical
  gradient and is banned**; it was considered and rejected on exactly that ground
  (2026-07-29). If the tint ever reads as a top-to-bottom fade, it has drifted — revert.
- No second accent colour; no colour in chrome; no coloured links. The substrate ramp is
  one hue per theme varying in tone, which is why it does not breach this.
- No CDN-loaded assets of any kind (fonts, CSS, JS).
- No infinite animation loops (sole exception: the living logo, see §Motion); nothing
  else animates on essay pages The 404's ASCII logo is that same exception, not a second
  one — see §The 404 page.
- Links are identified by a visible underline in `muted` (≥3:1), darkening on hover —
  never by colour, and never by a hairline too faint to see.
- No terminal-typing effects, no Matrix-rain framing — the substrate is data-fed,
  seed-labelled (the provenance line at the bottom of the soil), and settles to rest
  precisely so it reads as a specimen, not a screensaver. The old defense was the
  border and caption; the new one is provenance plus stillness. If it ever loops
  idly or loses its seed line, it has become wallpaper — revert.
- No self-scoreboards, badges, or "called it" marks — nothing that grades John's own
  work on his own site, and nothing that requires annual editorial upkeep to stay true.
  **GitHub star counts are covered by this** and were removed from `/projects` on
  2026-08-03; they had sat there since before the redesign because nobody read them as a
  score. Third-party awards on a *product* are not self-scores and may appear as an ordinary
  link (Magic Studio's TIME listing), but never as a badge, and never with a number.
- Muted text never falls below WCAG AA (4.5:1).
- No `#39d353` outside the `/commits` chart — the site's green is `sig`.
