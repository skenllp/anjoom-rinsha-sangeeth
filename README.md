# Sangeet Night · Anjoom Irshad & Rinsha Pulikkal

Standalone Sangeet invitation (HTML + CSS + vanilla JS, no build step).
Theme: Royal Moroccan Night — Deep Emerald #062D28 · Royal Teal #115B50 · Antique Gold #D4AF37 · Champagne Ivory #F5E6C8 · Midnight Green #071C20.

Deploy the folder as-is on Vercel (Framework preset: "Other", no build command, output = root).

## Event (only confirmed details are shown)
Sunday, 27 December 2026 · 5:30 PM onwards · PT Bungalow, Mankada
Directions: https://www.google.com/maps/search/?api=1&query=PT+Bungalow+Mankada

## Flow
1. Cover: the first frame of the opening film (closed doors) with the title, names, date and "Enter the Celebration".
2. Tap "Open Invitation": the song starts and the doors open (film, 6 s, muted so the song carries the sound). Skip Intro appears after a moment.
3. On the film's real `ended` event the open doors hold briefly, then crossfade into the garden hero (title PNG, names, date, scroll cue).
4. Invitation → Event details (Get Directions, Add to Calendar) → Closing (curtain, fairy lights, Back to Top).

The opening film is trimmed to 6 seconds (the doors are fully open by ~5 s); sound fades out at the cut.

Fallbacks: if the film can't play, the open-door frame is shown and the invitation continues. `prefers-reduced-motion` skips the film.

## Files
- `index.html`, `css/style.css`, `js/main.js`
- `assets/sangeet/` — all supplied artwork (renamed, transparent PNG edges cleaned, photos as WebP), the opening film (streams untouched, fast-start), `doors-closed.webp` / `doors-open.webp` (first / last film frames), `sangeet-night.ics`, icons.
- `assets/sangeet/sangeet-main-bg.webp` — emerald Moroccan arch background generated to match the palette (it wasn't among the supplied files). Replace it with your own artwork of the same name if you have one.
- `assets/fonts/` — self-hosted Cormorant Garamond, Great Vibes, Marcellus, Jost (SIL OFL licences included).
- `og.jpg` — 1200×630 WhatsApp / social preview.

## Before going live
Change `og:url`, `og:image` and `twitter:image` in `index.html` to absolute URLs on your domain (WhatsApp prefers absolute links).

## Music
`assets/audio/music.m4a` (Dandelions — Ruth B., supplied by the couple) starts with the tap on "Open Invitation" and loops softly. The opening film is muted so the song carries the sound from the very first moment. It pauses when the phone is locked or the tab is hidden; the gold-ringed disc at the bottom left plays / pauses it. To change the song, replace this file (or update the `src` of `#sgMusic` in index.html).
