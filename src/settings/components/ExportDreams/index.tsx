import Image from "next/image"
import { useQuery } from "src/core/rpc-client"
import { Button } from "@mui/material"
import HourglassTopIcon from "@mui/icons-material/HourglassTop"

import { Fragment, useEffect, useMemo, useRef, useState } from "react"
import { getDreams } from "src/dreams/client"
import { getSymbolsWithUsage } from "src/symbols/client"
import { StatGoogleChart, StatType } from "src/stats/components/StatGoogleChart"
import { setChartsData } from "src/stats/helpers/chartsData"
import { StatSymbolChart } from "src/stats/components/StatSymbolChart"
import LoadingSpiral from "src/core/components/LoadingSpiral"
import { useCurrentUser } from "src/core/hooks/useCurrentUser"
import {
  cssChartLong,
  cssChartShort,
  cssChartTitle,
  cssCopyright,
  cssDescription,
  cssDreamContainer,
  cssDreamSubtitle,
  cssDreamTitle,
  cssH1Title,
  cssLabel,
  cssLogo,
  cssPage,
  cssSansSerif,
  cssStatsContainer,
  cssTable,
  cssTagline,
  dreamingsheepLogoBase64,
  dreamingsheepTitleBase64,
  hiddenTitle,
  titleDreamsBase64,
  titleStatsBase64,
  titleSymbolsBase64,
} from "./helper"
import { getAntiCSRFToken } from "src/auth/client"
import { Config } from "src/config"
import { copyrightLine, useCopyrightYear } from "src/core/copyright"

// The PDF is the markup of the journal's pages, printed by the server as it is sent: the charts
// are drawn here, in the browser, as wide as what holds them. So the pages are drawn at one
// width whatever the window (the width of the dialog that showed them, in a wide desktop window,
// until 2026-12-24: the server shrinks the pages onto A4 as it did then), off the screen, and
// only while a PDF is being made
const PAGES = "w-[1152px]"
// the charts Google draws, each of which says when it is drawn (the symbols chart, d3's, is
// drawn as it mounts)
const CHARTS: StatType[] = ["dream", "mood", "time", "type", "recall"]
// how long they get (a slow connection has to fetch Google's script first): after that the
// journal is sent as it is, since a journal without its charts is still a journal
const CHARTS_WAIT_MS = 20_000
// how long the server gets to answer with the PDF (a few seconds for a long journal): a request
// that never ends would leave the link waiting for good, and there is no Cancel
const PDF_WAIT_MS = 120_000
const SORRY = "Sorry, the PDF could not be generated. Please try again."

// One making of the PDF, from the click to the download: the charts that are drawn, and whether
// the pages were sent. Its own object, filled in as things happen (nothing is rendered from what
// is in it), so a chart that reports late reports to the making it was drawn for
type Making = { drawn: Set<StatType>; sent: boolean }

export const ExportDreams = () => {
  const year = useCopyrightYear()
  const [{ dreams }, { isLoading }] = useQuery(
    getDreams,
    {
      orderBy: { dreamAt: "asc" },
    },
    { refetchOnWindowFocus: false }
  )
  const [{ symbols }] = useQuery(getSymbolsWithUsage, {}, { refetchOnWindowFocus: false })
  const [making, setMaking] = useState<Making | null>(null)
  const pages = useRef<HTMLDivElement>(null)
  const chartsData = useMemo(() => setChartsData("all", dreams), [dreams])
  const user = useCurrentUser()

  async function download(html: string) {
    const csrf = getAntiCSRFToken()
    // the deadline covers the answer and the reading of it: past it the request is given up,
    // which throws like a connection that went (`send` says sorry and frees the link)
    const answer = new AbortController()
    const tooLong = window.setTimeout(() => answer.abort(), PDF_WAIT_MS)
    let data: ArrayBuffer
    try {
      const res = await fetch("/api/settings/html-to-image", {
        method: "POST",
        headers: {
          "anti-csrf": csrf,
        },
        body: JSON.stringify({ html }),
        signal: answer.signal,
      })
      if (!res.ok) {
        // e.g. a 413 when the journal outgrows the API body limit — don't save the
        // error message as a broken "PDF"
        console.error("PDF generation failed:", res.status, await res.text())
        window.alert(SORRY)
        return
      }
      data = await res.arrayBuffer()
    } finally {
      window.clearTimeout(tooLong)
    }
    const blob = new Blob([data], { type: "application/pdf" })
    const link = document.createElement("a")
    link.href = window.URL.createObjectURL(blob)
    link.download = "dreamjournal.pdf"
    link.click()
  }

  // the pages as they are drawn now, once for a making
  async function send(of: Making) {
    if (of.sent) return
    of.sent = true
    try {
      if (pages.current) await download(pages.current.innerHTML)
    } catch (error) {
      // the request never got an answer (the connection went, or the deadline passed)
      console.error("PDF generation failed:", error instanceof Error ? error.name : "error")
      window.alert(SORRY)
    } finally {
      setMaking(null)
    }
  }

  // what a chart is told to call when Google has drawn it: with the last one the pages go
  const drawn = (of: Making, chart: StatType) => () => {
    of.drawn.add(chart)
    if (CHARTS.every((each) => of.drawn.has(each))) void send(of)
  }

  useEffect(() => {
    if (!making) return
    // a journal without dreams has no charts to wait for
    if (dreams.length === 0) {
      void send(making)
      return
    }
    const giveUp = window.setTimeout(() => void send(making), CHARTS_WAIT_MS)
    return () => window.clearTimeout(giveUp)
    // only a new making starts the wait: `send` reads the pages as they are when it is called
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [making])

  // the link while a PDF is being made: it waits, like a Settings card's Update
  const link = {
    disabled: making !== null,
    endIcon: making !== null && <HourglassTopIcon className="opacity-50" />,
    onClick: () => setMaking({ drawn: new Set(), sent: false }),
  }

  if (isLoading) return <LoadingSpiral />

  return (
    <Fragment>
      Download <Button {...link}>dreamjournal.pdf</Button> with all your dreams, symbols and stats.
      {making && (
        // no height and nothing shown: a long journal must not make the page longer meanwhile
        <div aria-hidden className="fixed top-0 left-[-10000px] h-0 overflow-hidden">
          <div id="pdf" ref={pages} className={PAGES}>
            {dreams.length > 0 ? (
              <Fragment>
                <div style={cssPage}>
                  <div style={cssLogo}>
                    <Image
                      src={dreamingsheepLogoBase64}
                      alt="dreamingsheep"
                      width={75}
                      height={75}
                    />
                    <Image
                      src={dreamingsheepTitleBase64}
                      alt="dreamingsheep"
                      width="150"
                      height="36"
                    />
                  </div>
                  <h1 style={cssH1Title}>{user && user.username}&apos;s dream journal</h1>
                  {/* <div className="lucidicon lucidicon-friends"></div> */}
                  <h2 style={hiddenTitle}>
                    <Image src={titleDreamsBase64} alt="Dreams" width="127" height="70" />
                    Dreams
                  </h2>
                  {dreams.map((dream) => {
                    return (
                      <div key={dream.id} style={cssDreamContainer}>
                        <h3 style={cssDreamTitle}>{dream.title}</h3>
                        <div style={cssDreamSubtitle}>{dream.dreamAt.toDateString()}</div>
                        <p style={cssDescription}>{dream.description}</p>
                        <div>
                          <span style={cssLabel}>time:</span> {dream.time}
                        </div>
                        <div>
                          <span style={cssLabel}>mood:</span> {dream.mood}
                        </div>
                        <div>
                          <span style={cssLabel}>recall:</span> {dream.recall}
                        </div>
                        <div>
                          <span style={cssLabel}>type:</span> {dream.type}
                        </div>
                        {dream.favorite && (
                          <div>
                            <span style={cssLabel}>favorite:</span> true
                          </div>
                        )}
                        <div>
                          {dream.symbols.length > 0 && (
                            <Fragment>
                              <span style={cssLabel}>symbols:</span>{" "}
                              {dream.symbols.map((symbol, index) => (
                                <span key={symbol.id}>
                                  {symbol.name}
                                  {index < dream.symbols.length - 1 ? (
                                    <Fragment>,&nbsp;</Fragment>
                                  ) : (
                                    ""
                                  )}
                                </span>
                              ))}
                            </Fragment>
                          )}
                        </div>
                      </div>
                    )
                  })}
                  <div style={cssTagline}>Long time no sleep?™</div>
                </div>

                <div style={cssPage}>
                  <h2 style={hiddenTitle}>
                    <Image src={titleSymbolsBase64} alt="Symbols" width="193" height="70" />
                    Symbols
                  </h2>
                  {symbols.length > 0 ? (
                    <Fragment>
                      <table cellPadding="5" style={cssTable}>
                        <thead>
                          <tr>
                            <th align="left" style={cssSansSerif}>
                              name
                            </th>
                            <th align="right" style={cssSansSerif}>
                              occurrence
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {symbols.map((symbol) => {
                            return (
                              <tr key={symbol.id}>
                                <td>{symbol.name}</td>
                                <td align="right">{Number(symbol.occurrences)}</td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </Fragment>
                  ) : (
                    <Fragment>N/A</Fragment>
                  )}
                </div>

                <div style={cssTagline}></div>

                <div style={cssPage}>
                  <h2 style={hiddenTitle}>
                    <Image src={titleStatsBase64} alt="Stats" width="98" height="70" />
                    Stats
                  </h2>
                  <div style={cssStatsContainer}>
                    {/* <div style={{ ...marginBottom, breakBefore: "always" }}></div> */}
                    <div style={cssChartLong}>
                      <h3 style={cssChartTitle}>dreams</h3>
                      <StatGoogleChart
                        data={chartsData.dream}
                        type="dream"
                        isPdf
                        onDrawn={drawn(making, "dream")}
                      />
                    </div>
                    <div style={cssChartShort}>
                      <h3 style={cssChartTitle}>mood</h3>
                      <StatGoogleChart
                        data={chartsData.mood}
                        type="mood"
                        isPdf
                        onDrawn={drawn(making, "mood")}
                      />
                    </div>
                  </div>
                  <div style={cssStatsContainer}>
                    <div style={cssChartShort}>
                      <h3 style={cssChartTitle}>time</h3>
                      <StatGoogleChart
                        data={chartsData.time}
                        type="time"
                        isPdf
                        onDrawn={drawn(making, "time")}
                      />
                    </div>
                    <div style={cssChartLong}>
                      <h3 style={cssChartTitle}>type</h3>
                      <StatGoogleChart
                        data={chartsData.type}
                        type="type"
                        isPdf
                        onDrawn={drawn(making, "type")}
                      />
                    </div>
                  </div>
                  <div style={cssStatsContainer}>
                    <div style={cssChartLong}>
                      <h3 style={cssChartTitle}>symbols</h3>
                      <StatSymbolChart data={chartsData.symbol} isPdf />
                    </div>
                    <div style={cssChartShort}>
                      <h3 style={cssChartTitle}>recall</h3>
                      <StatGoogleChart
                        data={chartsData.recall}
                        type="recall"
                        isPdf
                        onDrawn={drawn(making, "recall")}
                      />
                    </div>
                  </div>
                  <div style={cssCopyright}>{copyrightLine(year)}</div>
                </div>
              </Fragment>
            ) : (
              <p>No dreams yet.</p>
            )}
          </div>
        </div>
      )}
    </Fragment>
  )
}

export default ExportDreams
