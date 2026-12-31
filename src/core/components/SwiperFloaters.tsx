import Image from "next/image"
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import {
  BOB,
  DEFAULTS,
  FLOATERS,
  Floater,
  PHONE_FLOATERS,
  PHONE_WIDTH,
  PULL,
  WIDTH,
} from "src/core/components/floaters"
import { glide, slidesGone, stepsAway } from "src/core/helpers/parallax"

// The pictures that float over the landing page's devices (maintainer, 2026-12-21: "a secondary
// parallax swiper on top of the devices slider, same prev/next controlling it but moves faster"):
// cards of the app and the pages' sheep, small and far away or large, close and blurred, in a band
// as wide as the window and as tall as the carousel. The band cuts nothing (maintainer,
// 2026-12-30; its top and bottom faded out over 40px before): a picture that reaches past the
// carousel lies over what is above or below it until the next click takes it away, and the page
// (Layout's `overflow-x-hidden`) cuts what leaves the window sideways. They are in groups, one at
// rest around each pair of screenshots; the carousel's prev / next (or a swipe: whatever changes
// its slide) sends the group off and brings the next one in, each picture at its own speed, all
// of them faster than the screenshots.
// Which pictures, where, how large, how blurred, how fast: src/core/components/floaters.ts.
// A light version floats over the phone's carousel below 900px (maintainer, 2026-12-22): the
// pages' sheep only, along its top and bottom edges. So there are two: phone and desktop.
//
// Decoration and nothing else: made after the page has loaded and only in the windows of its
// layer (nothing of it is in the page a server sends, and elsewhere none of its pictures is
// fetched), hidden from screen readers, and a click or a swipe goes through it to the carousel.
//
// Lazy (maintainer, 2026-12-21: "the images would appear while scrolling/swiping as they
// download"): the pictures move from the start, and each is fetched only once the band is near
// the window and the picture is on screen, or its group is the one a click is on its way to; it
// fades in when it has arrived. A visitor who never clicks fetches the first group's only.

// One layer of floating pictures: its list, a picture's width at zoom 1 next to the carousel at
// the height the list was made for, that height, and the windows the layer is in
type Layer = { name: string; groups: Floater[][]; width: number; height: number; media: string }
// over the devices: 1200 x 900 from 1200px up, two thirds of that from 900px
export const DEVICES_LAYER: Layer = {
  name: "devices",
  groups: FLOATERS,
  width: WIDTH,
  height: 900,
  media: "(min-width: 900px)",
}
// over the phone's carousel of slides: 5:7 and as wide as the page, 480 x 672 at most
export const SLIDES_LAYER: Layer = {
  name: "slides",
  groups: PHONE_FLOATERS,
  width: PHONE_WIDTH,
  height: 672,
  media: "not all and (min-width: 900px)",
}
const STILL = "(prefers-reduced-motion: reduce)"
// how near the window the band is when its pictures start to come: half a window's height
const NEAR = "50% 0px"

// a layer's pictures in one row, each with its group, and the pictures of each group
const prepare = ({ groups }: Layer) => {
  const pictures = groups.flatMap((group, index) =>
    group.map((floater) => ({
      ...DEFAULTS,
      ...floater,
      group: index,
      ratio: floater.picture.height / floater.picture.width,
    }))
  )
  return {
    pictures,
    byGroup: groups.map((_, group) =>
      pictures.flatMap((picture, index) => (picture.group === group ? [index] : []))
    ),
    // a picture is never slower than this: at half the groups away, where it changes sides, it
    // has to be out of the window
    slowest: 2 / Math.max(1, groups.length),
  }
}

// no two pictures bob alike: each has its own pace and its own moment
const bobbing = (index: number, zoom: number) =>
  ({
    "--bob": `${BOB * (0.5 + 0.5 * zoom)}px`,
    animationDuration: `${5 + ((index * 37) % 40) / 10}s`,
    animationDelay: `${-((index * 53) % 90) / 10}s`,
  } as React.CSSProperties)

const Floating = ({ swiper, layer }: { swiper: any; layer: Layer }) => {
  const { pictures, byGroup, slowest } = useMemo(() => prepare(layer), [layer])
  const band = useRef<HTMLDivElement>(null)
  const frames = useRef<(HTMLDivElement | null)[]>([])
  // where the pictures are, in steps of the carousel, how fast they move and where they are
  // going: kept across a new swiper and a resize
  const motion = useRef({ at: 0, speed: 0, to: 0, frame: 0, then: 0 })
  // the pictures asked for so far, by index: once asked for, a picture stays
  const wanted = useRef(new Set<number>())
  const [asked, setAsked] = useState<ReadonlySet<number>>(() => new Set())

  useLayoutEffect(() => {
    const element = band.current
    if (!element) return
    const state = motion.current
    const groups = layer.groups.length
    let width = 0
    let height = 0
    let scale = 1
    // the band is near the window: until then nothing is fetched
    let near = typeof IntersectionObserver === "undefined"

    const ask = (indexes: number[]) => {
      if (!near) return
      const fresh = indexes.filter((index) => !wanted.current.has(index))
      if (!fresh.length) return
      fresh.forEach((index) => wanted.current.add(index))
      setAsked(new Set(wanted.current))
    }

    const place = () => {
      const onScreen: number[] = []
      pictures.forEach((picture, index) => {
        const frame = frames.current[index]
        if (!frame) return
        const w = layer.width * picture.zoom * scale
        const h = w * picture.ratio
        const away = stepsAway(state.at, picture.group, groups)
        const left =
          (picture.x / 100) * width - w / 2 - away * Math.max(picture.speed, slowest) * (width + w)
        const top = (picture.y / 100) * height - h / 2
        // a turned or blurred picture reaches a little past its box
        const reach = 0.25 * Math.max(w, h) + 3 * picture.blur
        const out = left > width + reach || left + w < -reach
        frame.style.visibility = out ? "hidden" : "visible"
        if (out) return
        frame.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`
        onScreen.push(index)
      })
      ask(onScreen)
    }
    const measure = () => {
      width = element.clientWidth
      height = element.clientHeight
      scale = height / layer.height
      element.style.setProperty("--floater-scale", String(scale))
      place()
    }

    const step = (now: number) => {
      const next = glide(state, state.to, Math.min(0.05, (now - state.then) / 1000), PULL)
      const there = Math.abs(next.at - state.to) < 0.0005 && Math.abs(next.speed) < 0.005
      state.then = now
      state.at = there ? state.to : next.at
      state.speed = there ? 0 : next.speed
      state.frame = there ? 0 : requestAnimationFrame(step)
      place()
    }
    const go = (by: number) => {
      if (!by) return
      state.to += by
      // the group the click is on its way to: all of it at once, not as it comes in
      ask(byGroup[((state.to % groups) + groups) % groups] ?? [])
      if (window.matchMedia(STILL).matches) {
        // no gliding for someone who asked for less motion: the next group is simply there
        state.at = state.to
        state.speed = 0
        place()
      } else if (!state.frame) {
        state.then = performance.now()
        state.frame = requestAnimationFrame(step)
      }
    }

    // The carousel goes round (loop): its slide's number only says where it is, so the way it
    // went is counted from one number to the next
    const live = swiper && !swiper.destroyed
    let slide: number = live ? swiper.realIndex : 0
    const moved = () => {
      const slides = swiper.slides.length - 2 * (swiper.loopedSlides ?? 0)
      const gone = slidesGone(slide, swiper.realIndex, slides)
      slide = swiper.realIndex
      go(gone)
    }
    if (live) {
      // the group of the pair that shows (a window that grew past 900px after a few clicks)
      state.at = state.to = slide
      state.speed = 0
      swiper.on("realIndexChange", moved)
    }
    measure()
    window.addEventListener("resize", measure)
    const looking = near
      ? undefined
      : new IntersectionObserver(
          (entries) => {
            if (!entries.some((entry) => entry.isIntersecting)) return
            near = true
            looking?.disconnect()
            place()
          },
          { rootMargin: NEAR }
        )
    looking?.observe(element)

    return () => {
      looking?.disconnect()
      window.removeEventListener("resize", measure)
      if (live && !swiper.destroyed) swiper.off("realIndexChange", moved)
      cancelAnimationFrame(state.frame)
      state.frame = 0
    }
  }, [swiper, layer, pictures, byGroup, slowest])

  return (
    <div
      ref={band}
      aria-hidden
      data-floaters={layer.name}
      className="pointer-events-none absolute inset-y-0 left-1/2 z-[15] w-screen -translate-x-1/2 [--floater-scale:1]"
    >
      {pictures.map(({ picture, zoom, blur, turn, group }, index) => (
        <div
          key={index}
          ref={(frame) => {
            frames.current[index] = frame
          }}
          data-floater={index}
          data-floater-group={group}
          className="invisible absolute left-0 top-0 will-change-transform"
          // counted from the list: a picture's own size, turn and blur
          style={{ width: `calc(var(--floater-scale) * ${layer.width * zoom}px)` }}
        >
          <div
            className={
              blur
                ? "animate-floating motion-reduce:animate-none"
                : "animate-floating motion-reduce:animate-none drop-shadow-[0_6px_10px_rgba(0,0,0,0.3)]"
            }
            style={{
              ...bobbing(index, zoom),
              rotate: `${turn}deg`,
              ...(blur ? { filter: `blur(calc(var(--floater-scale) * ${blur}px))` } : {}),
            }}
          >
            {asked.has(index) && (
              <Image
                src={picture}
                alt=""
                loading="eager"
                draggable={false}
                // a picture shows once it is there, and one that never arrives never shows
                onLoad={(event) => event.currentTarget.setAttribute("data-loaded", "")}
                className="block h-auto w-full opacity-0 transition-opacity duration-500 data-[loaded]:opacity-100"
              />
            )}
          </div>
        </div>
      ))}
    </div>
  )
}

// `swiper`: the carousel the pictures follow (over the devices the tablet's, the phone's moves
// with it); `layer`: DEVICES_LAYER or SLIDES_LAYER
export const SwiperFloaters = ({ swiper, layer }: { swiper: any; layer: Layer }) => {
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const query = window.matchMedia(layer.media)
    const read = () => setShown(query.matches)
    read()
    query.addEventListener("change", read)
    return () => query.removeEventListener("change", read)
  }, [layer])

  return shown ? <Floating swiper={swiper} layer={layer} /> : null
}

export default SwiperFloaters
