import { describe, expect, it } from "vitest"
import { glide, slidesGone, stepsAway } from "./parallax"

describe("slidesGone", () => {
  it("counts a step forward and a step back", () => {
    expect(slidesGone(2, 3, 7)).toBe(1)
    expect(slidesGone(3, 2, 7)).toBe(-1)
    expect(slidesGone(4, 4, 7)).toBe(0)
  })

  it("goes round the short way: the last slide to the first is one forward", () => {
    expect(slidesGone(6, 0, 7)).toBe(1)
    expect(slidesGone(0, 6, 7)).toBe(-1)
    expect(slidesGone(5, 1, 7)).toBe(3)
    expect(slidesGone(1, 5, 7)).toBe(-3)
  })

  it("is nothing for a carousel without slides", () => {
    expect(slidesGone(0, 1, 0)).toBe(0)
    expect(slidesGone(0, 1, NaN)).toBe(0)
  })
})

describe("stepsAway", () => {
  it("is 0 for the group whose turn it is, however often the carousel went round", () => {
    expect(stepsAway(3, 3, 7)).toBe(0)
    expect(stepsAway(3 + 7 * 12, 3, 7)).toBe(0)
    expect(stepsAway(3 - 7 * 12, 3, 7)).toBe(0)
  })

  it("is below 0 for a group still to come and above for one that left", () => {
    expect(stepsAway(2, 3, 7)).toBe(-1)
    expect(stepsAway(4, 3, 7)).toBe(1)
    expect(stepsAway(2.25, 3, 7)).toBeCloseTo(-0.75)
  })

  it("goes round the short way: the last group is one step before the first", () => {
    expect(stepsAway(0, 6, 7)).toBe(1)
    expect(stepsAway(6, 0, 7)).toBe(-1)
  })

  it("is never more than half the groups away", () => {
    for (let position = -20; position <= 20; position += 0.25)
      for (let group = 0; group < 7; group++) {
        const away = stepsAway(position, group, 7)
        expect(away).toBeGreaterThanOrEqual(-3.5)
        expect(away).toBeLessThan(3.5)
      }
  })

  it("is nothing without groups", () => {
    expect(stepsAway(2, 0, 0)).toBe(0)
  })
})

describe("glide", () => {
  const PULL = 6
  const frames = (from: { at: number; speed: number }, to: number, count: number) => {
    const path = [from]
    for (let frame = 0; frame < count; frame++)
      path.push(glide(path[path.length - 1]!, to, 1 / 60, PULL))
    return path
  }

  it("arrives, and never swings past where it is going", () => {
    const path = frames({ at: 0, speed: 0 }, 1, 240)
    for (const { at } of path) expect(at).toBeLessThanOrEqual(1)
    expect(path[path.length - 1]!.at).toBeCloseTo(1, 5)
    expect(path[path.length - 1]!.speed).toBeCloseTo(0, 4)
  })

  it("only ever moves towards it from rest", () => {
    const path = frames({ at: 0, speed: 0 }, 1, 120)
    for (let frame = 1; frame < path.length; frame++)
      expect(path[frame]!.at).toBeGreaterThan(path[frame - 1]!.at)
  })

  it("takes the same way whatever the length of a frame", () => {
    const sixty = frames({ at: 0, speed: 0 }, 1, 60)[60]!
    const once = glide({ at: 0, speed: 0 }, 1, 1, PULL)
    expect(once.at).toBeCloseTo(sixty.at, 9)
    expect(once.speed).toBeCloseTo(sixty.speed, 9)
  })

  it("stays where it is once there", () => {
    expect(glide({ at: 4, speed: 0 }, 4, 0.016, PULL)).toEqual({ at: 4, speed: 0 })
  })
})
