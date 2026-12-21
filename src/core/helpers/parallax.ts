// The counting behind the landing page's floating pictures (SwiperFloaters): how far the
// carousel went, how far a group of pictures is from its turn, and one frame of the way there.

// How many slides a carousel that goes round moved, from one slide to another: the short way,
// so its last slide to its first is one forward and not all of them back
export const slidesGone = (from: number, to: number, slides: number) => {
  if (!(slides > 0)) return 0
  const forward = (((to - from) % slides) + slides) % slides
  return forward > slides / 2 ? forward - slides : forward
}

// How far a group is from being the one at rest, in steps of the carousel: 0 when it is its
// turn, below 0 while it is still to come (from the right), above once it has left (to the
// left). The groups go round as well: never more than half of them away
export const stepsAway = (position: number, group: number, groups: number) => {
  if (!(groups > 0)) return 0
  const past = (((position - group) % groups) + groups) % groups
  return past >= groups / 2 ? past - groups : past
}

export type Glide = { at: number; speed: number }

// Where something on its way to `to` is `seconds` later, and how fast: a spring that never
// swings past (critically damped), so it leaves quickly and comes to rest slowly, and a new
// `to` halfway takes it from where it is, at the speed it has. `pull` is how eager it is (per
// second): about 4.7 / pull seconds until 1% of the way is left
export const glide = ({ at, speed }: Glide, to: number, seconds: number, pull: number): Glide => {
  const left = at - to
  const rest = speed + pull * left
  const fade = Math.exp(-pull * seconds)
  return {
    at: to + (left + rest * seconds) * fade,
    speed: (speed - pull * rest * seconds) * fade,
  }
}
