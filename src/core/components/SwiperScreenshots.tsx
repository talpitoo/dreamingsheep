import Image from "next/image"
import { Box, Button, IconButton, Typography } from "@mui/material"
import nexus5 from "public/assets/nexus5.png"
import nexus10 from "public/assets/nexus10.png"
import screenshotDreamsTablet01 from "public/assets/screenshot-dreams-tablet-01.png"
import screenshotDreamsTablet02 from "public/assets/screenshot-dreams-tablet-02.png"
import screenshotSymbolsTablet from "public/assets/screenshot-symbols-tablet.png"
import screenshotStatsTablet from "public/assets/screenshot-stats-tablet.png"
import screenshotSearchTablet from "public/assets/screenshot-search-tablet.png"
import screenshotSettingsTablet01 from "public/assets/screenshot-settings-tablet-01.png"
import screenshotElectricSheepTablet from "public/assets/screenshot-electric-sheep-tablet.png"
// import screenshotWelcomeTablet from "public/assets/screenshot-welcome-tablet.png"
import screenshotDreamsMobile01 from "public/assets/screenshot-dreams-mobile-01.png"
import screenshotDreamsMobile02 from "public/assets/screenshot-dreams-mobile-02.png"
import screenshotSymbolsMobile from "public/assets/screenshot-symbols-mobile.png"
import screenshotStatsMobile from "public/assets/screenshot-stats-mobile.png"
import screenshotSearchMobile from "public/assets/screenshot-search-mobile.png"
import screenshotSettingsMobile01 from "public/assets/screenshot-settings-mobile-01.png"
import screenshotElectricSheepMobile from "public/assets/screenshot-electric-sheep-mobile.png"
// import screenshotWelcomeMobile from "public/assets/screenshot-welcome-mobile.png"
// below 900px: the first pair in its devices among cards of the app, then one scene of each pair
// (scripts/ad-images.mjs; slide-devices-dreams.png, the devices alone, is kept in the folder,
// unused since 2026-12-22)
import slideDevicesScatter from "public/assets/landing/slide-devices-scatter.png"
import slideDreamsCalendar from "public/assets/landing/slide-dreams-calendar.png"
import slideDreamsEdit from "public/assets/landing/slide-dreams-edit.png"
import slideSymbolsList from "public/assets/landing/slide-symbols-list.png"
import slideStatsCustom from "public/assets/landing/slide-stats-custom.png"
import slideStatsCalendar from "public/assets/landing/slide-stats-calendar.png"
import slideStatsType from "public/assets/landing/slide-stats-type.png"
import slideStatsSleepSmooth from "public/assets/landing/slide-stats-sleep-smooth.png"
import slideSearchResults from "public/assets/landing/slide-search-results.png"
import slideSettingsSymbols from "public/assets/landing/slide-settings-symbols.png"
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft"
import ChevronRightIcon from "@mui/icons-material/ChevronRight"
import React, { useState } from "react"
import { Navigation, Controller } from "swiper"
import { Swiper, SwiperSlide } from "swiper/react"
import { demoLooks, DemoVia } from "src/core/analytics"
import { LabeledIconButton } from "src/core/components/LabeledIconButton"
import { DEVICES_LAYER, SLIDES_LAYER, SwiperFloaters } from "src/core/components/SwiperFloaters"
// "swiper/css" is imported from src/styles/index.css so it lands in a cascade layer (issue #1)
// import "swiper/css/navigation"

// Rendered by the landing page inside the login card (AuthenticationContainer's
// footerComponent slot). A plain anchor: the browser handles the #demo jump itself
// (html { scroll-behavior: smooth } animates it), so it works before hydration and
// with JS disabled — no coupling to the swiper. The ² is the literal U+00B2 glyph,
// superscript by its own shape, so the button's uppercase/font styles can't flatten
// it; it anchors footnote 2 (the Nexus note) to the label.
export const SwiperDemoButton = () => {
  // a press counts as a look at the demo, once per page view (`demoLooks`), modified clicks too
  const [look] = useState(demoLooks)
  return (
    <Button
      variant="outlined"
      fullWidth
      href="#demo"
      onClick={(event) => {
        look("button")
        // Without JS, or before hydration, the href does the work: the anchor jumps and the URL
        // keeps its #demo, which is the correct fallback. With JS we scroll to the collage
        // ourselves and never let the hash be written, so a URL copied from the address bar after
        // pressing demo is the plain landing page rather than one that scrolls a stranger straight
        // past the sign-up form.
        //
        // Scrolling instead of letting the anchor jump and then calling
        // `history.replaceState` is what makes this work in every browser: Firefox commits the
        // fragment AFTER a setTimeout(0) callback runs, so stripping the hash on a timer put it
        // straight back (Chrome's ordering happened to be the other way round). Nothing to strip
        // now, so nothing to race.
        //
        // Modified clicks are left to the browser — ctrl/cmd-click still opens #demo in a new tab.
        if (event.defaultPrevented || event.button !== 0) return
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return

        const demo = document.getElementById("demo")
        if (!demo) return

        event.preventDefault()
        // no `behavior` option on purpose: that honours `html { scroll-behavior: smooth }` from
        // index.css, and any reduced-motion guard the CSS may grow, instead of forcing smooth
        demo.scrollIntoView()
      }}
    >
      demo²
    </Button>
  )
}

// The scenes after the devices, in the order of the carousel's pairs, with four charts of Stats
// (slide-electric-sheep.png is kept in the folder, unused: maintainer, 2026-12-17; so is
// slide-stats-sleep.png, the sleep chart's bars, whose place its smooth line took: 2026-12-19)
const SCENES = [
  { src: slideDreamsCalendar, alt: "dreams calendar screenshot" },
  { src: slideDreamsEdit, alt: "dream form screenshot" },
  { src: slideSymbolsList, alt: "symbols screenshot" },
  { src: slideStatsCustom, alt: "stats screenshot: symbols" },
  { src: slideStatsCalendar, alt: "stats screenshot: dreams as a calendar" },
  { src: slideStatsType, alt: "stats screenshot: dream types" },
  { src: slideStatsSleepSmooth, alt: "stats screenshot: sleep" },
  { src: slideSearchResults, alt: "search screenshot" },
  { src: slideSettingsSymbols, alt: "settings screenshot" },
]

// CSS shows one of the two swipers (md: is 900px, src/styles/index.css). A hidden picture is not
// fetched (next/image is lazy), but Swiper fetches every picture of its slides as it starts
// (preloadImages), hidden or not: only the one on screen does, or a phone would download the
// devices' screenshots it never shows. Null on the server, which fetches nothing.
const mdUp = () =>
  typeof window === "undefined" ? null : window.matchMedia("(min-width: 900px)").matches

// Below 900px the devices are too small to read: one picture at a time instead, as wide as the
// page (480px at most), the devices with the first page first, then the scenes up close (SCENES).
// Below 600px since 2026-12-17, below 900px since 2026-12-22 (maintainer: "just mobile/desktop";
// the devices at 320 x 240 between 600 and 899px are gone).
// Buttons of its own, so the two swipers never drive each other (Navigation binds
// every element its selector finds).
const SwiperSlides = ({ looked }: Looked) => {
  const [swiper, setSwiper] = useState<any>(null)

  return (
    // the login card's column has its 32px under it below 600px only (AuthenticationContainer,
    // `mb-8 sm:mb-0`): from there the carousel keeps that gap, as the small devices did
    <Box className="md:hidden relative w-full max-w-[480px] mx-auto mb-8 sm:mt-8">
      <Swiper
        preloadImages={mdUp() === false}
        onSwiper={setSwiper}
        {...looked}
        modules={[Navigation]}
        navigation={{
          prevEl: ".swiper-button-prev-slides",
          nextEl: ".swiper-button-next-slides",
        }}
        loop={true}
        spaceBetween={16}
        className="aspect-[5/7]"
      >
        <SwiperSlide className="flex items-center">
          <Box className="relative w-full">
            <Image
              src={slideDevicesScatter}
              alt="dreams screenshot"
              className="block w-full h-auto"
            />
            {/* footnote 2's marker stays with the devices it describes (the demo button in the
              login card carries the other one): at their bottom-right corner, the devices
              being the middle 777px of the picture's 1512 (367.5px under them: 24.3%) */}
            <Typography variant="body1" className="absolute bottom-[24.3%] right-0">
              ²
            </Typography>
          </Box>
        </SwiperSlide>
        {SCENES.map(({ src, alt }) => (
          <SwiperSlide key={alt}>
            <Image src={src} alt={alt} className="w-full h-full object-contain" />
          </SwiperSlide>
        ))}
      </Swiper>
      {/* the pages' sheep floating along the carousel's top and bottom, a band as wide as the
        window, over the slides and under the buttons (z-20) */}
      <SwiperFloaters swiper={swiper} layer={SLIDES_LAYER} />
      <LabeledIconButton
        label="previous screenshot"
        color="primary"
        className="swiper-button-prev-slides absolute -left-2 top-1/2 -translate-y-1/2 z-20 bg-white/80 hover:bg-white shadow-md"
      >
        <ChevronLeftIcon />
      </LabeledIconButton>
      <LabeledIconButton
        label="next screenshot"
        color="primary"
        className="swiper-button-next-slides absolute -right-2 top-1/2 -translate-y-1/2 z-20 bg-white/80 hover:bg-white shadow-md"
      >
        <ChevronRightIcon />
      </LabeledIconButton>
    </Box>
  )
}

// From 900px up: the tablet and the phone, their swipers moving together
const SwiperDevices = ({ looked }: Looked) => {
  const [firstSwiper, setFirstSwiper] = useState<any>(null)
  const [secondSwiper, setSecondSwiper] = useState<any>(null)
  // NOTE https://github.com/nolimits4web/swiper/issues/5500, useState(null); useState<Swiper | null>(null);

  return (
    // lg breaks out of the 1152px Container content box (-mx-6 on both sides) so the
    // 1.5x-enlarged devices get their full 1200px
    <Box className="hidden md:block relative w-[800px] h-[600px] lg:w-[1200px] lg:h-[900px] mx-auto lg:-mx-6 mb-4">
      <Box className="w-[800px] h-[600px] lg:w-[1200px] lg:h-[900px]">
        <Image src={nexus10} alt="nexus 10" width={1200} height={900} className="w-full h-full" />
      </Box>
      <Box className="absolute top-[87px] left-[114px] lg:top-[130.5px] lg:left-[171px] w-[607px] h-[379px] lg:w-[910.5px] lg:h-[568.5px] overflow-hidden">
        <Swiper
          preloadImages={mdUp() === true}
          modules={[Navigation, Controller]}
          navigation={{
            prevEl: ".swiper-button-prev-custom",
            nextEl: ".swiper-button-next-custom",
          }}
          onSwiper={setFirstSwiper}
          {...looked}
          controller={{ control: secondSwiper }}
          loop={true}
          // onSlideChange={() => console.log("slide change")}
          // onSwiper={(swiper) => console.log(swiper)}
        >
          <SwiperSlide>
            <Image
              src={screenshotDreamsTablet01}
              alt="dreams screenshot"
              width={911}
              height={569}
              className="w-full h-full"
            />
          </SwiperSlide>
          <SwiperSlide>
            <Image
              src={screenshotDreamsTablet02}
              alt="dreams screenshot #2"
              width={911}
              height={569}
              className="w-full h-full"
            />
          </SwiperSlide>
          <SwiperSlide>
            <Image
              src={screenshotSymbolsTablet}
              alt="symbols screenshot"
              width={911}
              height={569}
              className="w-full h-full"
            />
          </SwiperSlide>
          <SwiperSlide>
            <Image
              src={screenshotStatsTablet}
              alt="stats screenshot"
              width={911}
              height={569}
              className="w-full h-full"
            />
          </SwiperSlide>
          <SwiperSlide>
            <Image
              src={screenshotSearchTablet}
              alt="search screenshot"
              width={911}
              height={569}
              className="w-full h-full"
            />
          </SwiperSlide>
          <SwiperSlide>
            <Image
              src={screenshotSettingsTablet01}
              alt="settings screenshot"
              width={911}
              height={569}
              className="w-full h-full"
            />
          </SwiperSlide>
          <SwiperSlide>
            <Image
              src={screenshotElectricSheepTablet}
              alt="electric sheep screenshot"
              width={911}
              height={569}
              className="w-full h-full"
            />
          </SwiperSlide>
          {/* <SwiperSlide>
            <Image
              src={screenshotWelcomeTablet}
              alt="welcome screenshot"
              width={911}
              height={569}
              className="w-full h-full"
            />
          </SwiperSlide> */}
        </Swiper>
      </Box>
      <Box className="absolute top-0 w-[800px] h-[600px] lg:w-[1200px] lg:h-[900px] pointer-events-none z-10">
        <Image src={nexus5} alt="nexus 5" width={1200} height={900} className="w-full h-full" />
      </Box>
      <Box className="absolute top-[216px] left-[27px] lg:top-[324px] lg:left-[40.5px] w-[178px] h-[316px] lg:w-[267px] lg:h-[474px] overflow-hidden z-10">
        <Swiper
          preloadImages={mdUp() === true}
          onSwiper={setSecondSwiper}
          {...looked}
          controller={{ control: firstSwiper }}
          modules={[Navigation, Controller]}
          // navigation={{
          //   prevEl: ".swiper-button-prev-custom-mobile",
          //   nextEl: ".swiper-button-next-custom-mobile",
          // }}
          loop={true}
          // direction="vertical"
          // cssMode={true}
          // onSlideChange={() => console.log("slide change")}
          // onSwiper={(swiper) => console.log(swiper)}
        >
          <SwiperSlide>
            <Image
              src={screenshotDreamsMobile01}
              alt="dreams screenshot"
              width={267}
              height={474}
              className="w-full h-full"
            />
          </SwiperSlide>
          <SwiperSlide>
            <Image
              src={screenshotDreamsMobile02}
              alt="dreams screenshot #2"
              width={267}
              height={474}
              className="w-full h-full"
            />
          </SwiperSlide>
          <SwiperSlide>
            <Image
              src={screenshotSymbolsMobile}
              alt="symbols screenshot"
              width={267}
              height={474}
              className="w-full h-full"
            />
          </SwiperSlide>
          <SwiperSlide>
            <Image
              src={screenshotStatsMobile}
              alt="stats screenshot"
              width={267}
              height={474}
              className="w-full h-full"
            />
          </SwiperSlide>
          <SwiperSlide>
            <Image
              src={screenshotSearchMobile}
              alt="search screenshot"
              width={267}
              height={474}
              className="w-full h-full"
            />
          </SwiperSlide>
          <SwiperSlide>
            <Image
              src={screenshotSettingsMobile01}
              alt="settings screenshot"
              width={267}
              height={474}
              className="w-full h-full"
            />
          </SwiperSlide>
          <SwiperSlide>
            <Image
              src={screenshotElectricSheepMobile}
              alt="electric sheep screenshot"
              width={267}
              height={474}
              className="w-full h-full"
            />
          </SwiperSlide>
          {/* <SwiperSlide>
            <Image
              src={screenshotWelcomeMobile}
              alt="welcome screenshot"
              width={267}
              height={474}
              className="w-full h-full"
            />
          </SwiperSlide> */}
        </Swiper>
      </Box>
      {/* from 900px up: cards and sheep floating over the devices, a band as wide as the window,
          over the phone (z-10) and under the buttons (z-20). They follow the tablet's swiper */}
      <SwiperFloaters swiper={firstSwiper} layer={DEVICES_LAYER} />
      {/* prev/next drive the tablet swiper (Navigation binds the two selector classes
          configured above); the phone follows via the Controller link */}
      <IconButton
        aria-label="previous screenshot"
        color="primary"
        className="swiper-button-prev-custom absolute -left-12 top-1/2 -translate-y-1/2 z-20 bg-white/80 hover:bg-white shadow-md"
      >
        <ChevronLeftIcon />
      </IconButton>
      <IconButton
        aria-label="next screenshot"
        color="primary"
        className="swiper-button-next-custom absolute -right-12 top-1/2 -translate-y-1/2 z-20 bg-white/80 hover:bg-white shadow-md"
      >
        <ChevronRightIcon />
      </IconButton>
      {/* footnote 2's marker stays with the devices it describes (the demo button in the
          login card carries the other one) */}
      <Box className="absolute bottom-0 right-0 z-10 m-5">
        <Typography variant="body1">²</Typography>
      </Box>
    </Box>
  )
}

// The carousel moved by hand counts as a look at the demo (`demoLooks`, once per page view): an
// arrow, or a drag that went sideways. Swiper says neither when it moves by itself (its loop at
// start, one device following the other). A drag counts once it has gone `SIDEWAYS_PX` across:
// Swiper decides whether a drag moves the slides or scrolls the page only after 5px of movement
// (its onTouchMove: diffX² + diffY² ≥ 25, touchAngle 45°), and says `sliderMove` only while it is
// not a scroll, but already on the first pixel, before that is decided (`sliderFirstMove` too).
// That many pixels across can only come after the decision, so a vertical swipe never counts.
const SIDEWAYS_PX = 5
type Looked = {
  looked: {
    onNavigationNext: () => void
    onNavigationPrev: () => void
    onSliderMove: (swiper: { touches: { startX: number; currentX: number } }) => void
  }
}
const lookedBy = (look: (via: DemoVia) => void): Looked["looked"] => ({
  onNavigationNext: () => look("slides"),
  onNavigationPrev: () => look("slides"),
  // `touches.diff` is set after `sliderMove` is said: the distance is counted here
  onSliderMove: ({ touches }) => {
    if (Math.abs(touches.currentX - touches.startX) >= SIDEWAYS_PX) look("slides")
  },
})

export const SwiperScreenshots = () => {
  const [looked] = useState(() => lookedBy(demoLooks()))
  return (
    // the demo button scrolls to whichever of the two shows
    <Box id="demo" className="w-full md:w-auto">
      <SwiperSlides looked={looked} />
      <SwiperDevices looked={looked} />
    </Box>
  )
}

export default SwiperScreenshots
