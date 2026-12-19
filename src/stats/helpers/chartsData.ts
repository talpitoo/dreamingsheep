import moment from "moment"
import { Dream, DreamTime, DreamType, Symbol } from "db"
import { CustomRange, Range, resolveChartWindow } from "src/stats/helpers/range"
import type { CalendarDay } from "src/stats/helpers/calendar"

// Aggregates a dreams array into the data shapes the stat charts consume.
// Used by the static Stats grid, the advanced (filtered) facet charts and the PDF export.
export function setChartsData(
  range: Range,
  dreams: (Dream & { symbols: Symbol[] })[],
  custom?: CustomRange | null
) {
  // find the earliest dream date (used for the "all" range)
  const earliestDate = dreams.reduce((earliest, dream) => {
    const dreamDate = moment(dream.dreamAt)
    return dreamDate.isBefore(earliest) ? dreamDate : earliest
  }, moment())

  // inclusive [start, end] day window to zero-fill (end = today for presets, or `to` for custom)
  const { start: windowStart, end: windowEnd } = resolveChartWindow(range, custom, earliestDate)

  const dreamCount = {}
  {
    const startMoment = windowStart.clone()
    while (startMoment <= windowEnd) {
      dreamCount[startMoment.format("YYYY-MM-DD")] = 0
      startMoment.add(1, "days")
    }
  }
  const timeChartBarColors = {
    NIGHT: "#581845",
    MORNING: "#ff5733",
    AFTERNOON: "#c70039",
    EVENING: "#900c3f",
  }
  const dailyMood = {}
  const timeCount = Object.values(DreamTime).reduce((arr, key) => ({ ...arr, [key]: 0 }), {})
  const typeCount = Object.values(DreamType).reduce((arr, key) => ({ ...arr, [key]: 0 }), {})
  const dailyRecall = {}
  // mapping for RecallTime enum
  const recallMapping = {
    BLURRY: -1,
    N_A: 0,
    CLEAR: 1,
  }
  const symbolCount = {}

  dreams.forEach((dream) => {
    const dreamKey = moment(dream.dreamAt).format("YYYY-MM-DD")
    if (dreamCount[dreamKey]) {
      dreamCount[dreamKey] += 1
    } else {
      dreamCount[dreamKey] = 1
    }
    if (dailyMood[dreamKey]) {
      // update total mood and dream count for the day
      dailyMood[dreamKey].totalMood += dream.mood
      dailyMood[dreamKey].dreamCount += 1
    } else {
      // initialize total mood and dream count for the day
      dailyMood[dreamKey] = {
        totalMood: dream.mood,
        dreamCount: 1,
      }
    }
    timeCount[dream.time] += 1
    typeCount[dream.type] += 1
    // blurry or clear, 1; N/A, 0: how many of the day's dreams say how they were recalled (the
    // calendar tells a day of blurry and clear dreams from one that says nothing: both average 0)
    const says = Math.abs(recallMapping[dream.recall])
    if (dailyRecall[dreamKey]) {
      // update total recall and dream count for the day
      dailyRecall[dreamKey].totalRecall += recallMapping[dream.recall]
      dailyRecall[dreamKey].dreamCount += 1
      dailyRecall[dreamKey].recalled += says
    } else {
      // initialize total recall and dream count for the day
      dailyRecall[dreamKey] = {
        totalRecall: recallMapping[dream.recall],
        dreamCount: 1,
        recalled: says,
      }
    }

    dream.symbols.forEach((symbol) => {
      if (symbolCount[symbol.id]) {
        symbolCount[symbol.id].count += 1
      } else {
        symbolCount[symbol.id] = {
          symbol: symbol.name,
          count: 1,
          // the symbol chart's "custom only" checkbox filters on this client-side
          builtIn: symbol.builtIn,
        }
      }
    })
  })

  // calculate the average mood and recall for each day
  const averageMood = Object.keys(dailyMood).map((key) => {
    const average = dailyMood[key].totalMood / dailyMood[key].dreamCount // Calculate the average mood
    return [moment(key).format("LL"), average]
  })

  const averageRecall = Object.keys(dailyRecall).map((key) => {
    const average = dailyRecall[key].totalRecall / dailyRecall[key].dreamCount // Calculate the average recall
    return [moment(key).format("LL"), average]
  })

  // fill in missing days with the middle value (3)
  {
    const startMoment = windowStart.clone()
    while (startMoment <= windowEnd) {
      const key = startMoment.format("YYYY-MM-DD")
      if (!dailyMood[key]) {
        averageMood.push([moment(key).format("LL"), 3]) // Add the middle value for missing days
      }
      if (!dailyRecall[key]) {
        averageRecall.push([moment(key).format("LL"), 0]) // Add the default recall value for missing days
      }

      startMoment.add(1, "days")
    }
  }

  // sort the array by date
  averageMood.sort((a, b) => moment(a[0]).valueOf() - moment(b[0]).valueOf())
  averageRecall.sort((a, b) => moment(a[0]).valueOf() - moment(b[0]).valueOf())

  // the same days once more, for the calendar view of the dreams, mood and recall charts: a day
  // without a dream has no mood and no recall there (an empty square), not the middle value.
  // Every day from the first to the last, also between the range's end and a dream dated after
  // it (the charts draw such a dream as one more point; a calendar with a day missing would
  // have its weekdays out of line)
  const calendar: CalendarDay[] = []
  const counted = Object.keys(dreamCount).sort()
  if (counted.length > 0) {
    const day = moment(counted[0])
    const last = moment(counted[counted.length - 1])
    while (day <= last) {
      const key = day.format("YYYY-MM-DD")
      calendar.push({
        date: key,
        count: dreamCount[key] ?? 0,
        mood: dailyMood[key] ? dailyMood[key].totalMood / dailyMood[key].dreamCount : null,
        recall: dailyRecall[key]
          ? dailyRecall[key].totalRecall / dailyRecall[key].dreamCount
          : null,
        recalled: dailyRecall[key]?.recalled ?? 0,
      })
      day.add(1, "days")
    }
  }

  return {
    calendar,
    dream: [
      ["date", "count"],
      ...Object.keys(dreamCount).map((key) => [moment(key).format("LL"), dreamCount[key]]),
    ],
    mood: [["date", "mood"], ...averageMood],
    time: [
      ["time", "count", { role: "style" }],
      ...Object.keys(timeCount).map((key) => [key, timeCount[key], timeChartBarColors[key]]),
    ],
    type: [["type", "count"], ...Object.keys(typeCount).map((key) => [key, typeCount[key]])],
    recall: [["date", "recall"], ...averageRecall],
    symbol: [...Object.keys(symbolCount).map((key) => symbolCount[key])],
  }
}
