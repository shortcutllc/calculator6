import '../../styles/gallery-strip.css';

/** One card: the photo (a clip's poster, when it has one), then the label
 *  card's kicker (`k`) and line (`v`). `wide` cards take 3:2 photos; `pos`
 *  is the photo's background-position. `video` is a muted clip that plays
 *  while the pointer is on the card, as on the website's reel. */
export interface GalleryPhoto { img: string; alt: string; k: string; v: string; wide?: boolean; pos?: string; video?: string }

/* ─────────────────────────────────────────────
   The gallery strip: the website homepage's "In the room" reel
   (getshortcut.co HomeReels.vue), first built for the sponsor deck
   (Will, 2026-11-20) and shared since 2026-12-07 with the broker partner
   pages, where Sequoia asked for the same scrolling gallery.

   A marquee on screen: the track holds the photos three times and slides
   one third, so the aria-hidden copies make the loop seamless on screens
   wider than one pass. `still` (the deck's PDF) renders one copy, which
   gallery-strip.css lays out as a grid, and no clips. `seconds` is how long
   one pass takes; a longer strip passes more slowly so it moves at the
   same speed.

   Clips load nothing until the first hover (the website's rule, which kept
   its homepage payload down): `data-src` becomes `src` then, the clip
   plays muted, and it pauses when the pointer leaves. Hovering also pauses
   the strip. Sits inside an `.sp` page.
   ───────────────────────────────────────────── */

function play(e: React.PointerEvent<HTMLElement>) {
  const v = e.currentTarget.querySelector('video');
  if (!v) return;
  if (!v.getAttribute('src') && v.dataset.src) v.src = v.dataset.src;
  v.play().catch(() => { /* blocked or interrupted: the poster stays */ });
}

function pause(e: React.PointerEvent<HTMLElement>) {
  e.currentTarget.querySelector('video')?.pause();
}

export default function GalleryStrip({ photos, still = false, seconds }: { photos: GalleryPhoto[]; still?: boolean; seconds?: number }) {
  return (
    <div className="sd-gal sw-in-rise">
      <div className="sd-gal-track" style={seconds ? { animationDuration: `${seconds}s` } : undefined}>
        {(still ? [0] : [0, 1, 2]).map((pass) => photos.map((g) => (
          <figure
            key={`${pass}${g.img}`}
            className={`sd-gal-ev${g.wide ? ' sd-gal-ev--wide' : ''}`}
            aria-hidden={pass ? true : undefined}
            onPointerEnter={g.video && !still ? play : undefined}
            onPointerLeave={g.video && !still ? pause : undefined}
          >
            <span className="sd-gal-ph" role="img" aria-label={pass ? undefined : g.alt} style={{ backgroundImage: `url('${g.img}')`, backgroundPosition: g.pos }} />
            {g.video && !still && (
              <video className="sd-gal-vid" data-src={g.video} poster={g.img} muted loop playsInline preload="none" />
            )}
            <figcaption className="sd-gal-lab">
              <span className="sd-gal-k">{g.k}</span>
              <span className="sd-gal-v">{g.v}</span>
            </figcaption>
          </figure>
        )))}
      </div>
    </div>
  );
}
