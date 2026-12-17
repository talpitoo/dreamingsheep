import { useEffect, useRef, useState } from "react"
import { ButtonBase, Typography } from "@mui/material"
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded"

const PLAYER = "https://www.youtube-nocookie.com/embed/"

/**
 * A video from YouTube that asks YouTube for nothing until its play button is pressed. The box
 * says what the video is; the press loads the privacy-enhanced player, which starts at once. The
 * Privacy Policy names no YouTube, so a page's own load must not reach it, and the press is the
 * visitor's choice, like following a link there. No thumbnail either: that would come from
 * YouTube too. `options` are the player's own (`controls=0`), never a share id (`si=`).
 */
export default function YouTubeVideo({
  id,
  title,
  options,
}: {
  id: string
  title: string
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
          className="group absolute inset-0 flex flex-col items-center justify-center gap-1 bg-neutral-900 px-4 text-center text-white sm:gap-2"
        >
          <span
            aria-hidden
            className="flex size-10 items-center justify-center rounded-full bg-mui-primary transition-transform group-hover:scale-110 sm:size-16"
          >
            <PlayArrowRoundedIcon className="text-3xl sm:text-5xl" />
          </span>
          <Typography component="span" className="text-sm font-bold leading-tight sm:text-base">
            {title}
          </Typography>
          <Typography component="span" className="text-xs text-neutral-300 sm:text-sm">
            from YouTube: it loads only when you press play
          </Typography>
        </ButtonBase>
      )}
    </div>
  )
}
