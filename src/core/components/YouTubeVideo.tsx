import { useEffect, useRef, useState } from "react"
import Image, { StaticImageData } from "next/image"
import { ButtonBase, Typography } from "@mui/material"
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded"

const PLAYER = "https://www.youtube-nocookie.com/embed/"

/**
 * A video from YouTube that asks YouTube for nothing until its play button is pressed. The box
 * says what the video is; the press loads the privacy-enhanced player, which starts at once. The
 * Privacy Policy names no YouTube, so a page's own load must not reach it, and the press is the
 * visitor's choice, like following a link there. No thumbnail from YouTube either: a `poster` is
 * a frame of the video kept in public/assets, served by us, shown as the player will show the
 * video (whole, on black) under a veil that keeps the words readable. `options` are the player's
 * own (`controls=0`), never a share id (`si=`).
 */
export default function YouTubeVideo({
  id,
  title,
  poster,
  options,
}: {
  id: string
  title: string
  poster?: StaticImageData
  options?: string
}) {
  const [playing, setPlaying] = useState(false)
  const frame = useRef<HTMLIFrameElement>(null)

  // the button that had the focus is gone: the player takes it, so a keyboard can pause it
  useEffect(() => {
    if (playing) frame.current?.focus()
  }, [playing])

  return (
    <div className="ratio ratio-16x9" data-youtube-video={id}>
      {playing ? (
        <iframe
          ref={frame}
          src={`${PLAYER}${id}?autoplay=1${options ? `&${options}` : ""}`}
          title={`YouTube video player: ${title}`}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      ) : (
        <ButtonBase
          focusRipple
          onClick={() => setPlaying(true)}
          // behind a poster pure black, as the player's own sides: a frame's dark edges vanish into it
          className={`group absolute inset-0 flex flex-col items-center justify-center gap-1 px-4 text-center text-white sm:gap-2 ${
            poster ? "bg-black" : "bg-neutral-900"
          }`}
        >
          {poster && (
            <>
              <Image
                src={poster}
                alt=""
                fill
                sizes="(min-width: 900px) 66vw, 100vw"
                className="object-contain"
              />
              <span aria-hidden className="absolute inset-0 bg-black/60 sm:bg-black/50" />
            </>
          )}
          <span
            aria-hidden
            className="relative flex size-10 items-center justify-center rounded-full bg-mui-primary transition-transform group-hover:scale-110 sm:size-16"
          >
            <PlayArrowRoundedIcon className="text-3xl sm:text-5xl" />
          </span>
          <Typography
            component="span"
            className="relative text-sm font-bold leading-tight text-shadow-md sm:text-base"
          >
            {title}
          </Typography>
          <Typography
            component="span"
            className="relative text-xs text-neutral-300 text-shadow-md sm:text-sm"
          >
            from YouTube: it loads only when you press play
          </Typography>
        </ButtonBase>
      )}
    </div>
  )
}
