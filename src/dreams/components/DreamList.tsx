import SymbolName from "src/symbols/components/SymbolName"
import Link from "next/link"
import { useMutation } from "src/core/rpc-client"
import { useOnlineStatus } from "src/core/offline/onlineStatus"
import { useRouter } from "next/router"
import { Routes } from "src/routes"
import {
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  CardHeader,
  Grid,
  Pagination,
  Paper,
  Typography,
} from "@mui/material"
import classnames from "src/utils/classnames"
import { EXPANDED } from "src/core/cardLink"
import { useLinkedCard } from "src/core/hooks/useLinkedCard"
import { MoreLess } from "src/core/components/MoreLess"
import { Dream, DreamTime, DreamType, RecallTime, Symbol } from "db"
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react"
import { DreamForm, FORM_ERROR } from "./DreamForm"
import { updateDream } from "src/dreams/client"
import { deleteDream } from "src/dreams/client"
import LoadingSpiral from "src/core/components/LoadingSpiral"
import { LabeledIconButton } from "src/core/components/LabeledIconButton"
import {
  getClassnameByTime,
  getClassnameByMood,
  getClassnameByRecall,
  getClassnameByType,
} from "src/core/helpers/icons"
import DeletionConfirmationDialog from "src/core/components/DeletionConfirmationDIalog"
import { DateTime } from "luxon"
import HourglassTopIcon from "@mui/icons-material/HourglassTop"
import {
  useSheepCardFold,
  useSheepPlacement,
  type SheepCardProps,
} from "src/electricSheep/components/useSheepPlacement"
import { TipLine, TipSheep } from "src/electricSheep/components/TipSheep"
import { SpeechBubbleButton } from "src/electricSheep/components/SpeechBubbleButton"
import { InterpretationBubble } from "src/electricSheep/components/InterpretationBubble"
import { ElectricSheep } from "src/electricSheep/components/ElectricSheep"

export interface DreamItemFooterProps {
  time?: DreamTime
  mood?: number
  recall?: RecallTime
  type?: DreamType
  symbols?: Symbol[]
}

export const DreamItemFooter = ({
  time,
  mood,
  recall,
  type,
  symbols = [],
}: DreamItemFooterProps) => {
  return (
    <Fragment>
      {time && (
        <span className={classnames(getClassnameByTime(time), "text-gray-400 text-xl ml-2 mr-3")} />
      )}
      {mood && (
        <span className={classnames(getClassnameByMood(mood), "text-gray-400 text-xl mr-3")} />
      )}
      {recall && (
        <span className={classnames(getClassnameByRecall(recall), "text-gray-400 text-xl mr-3")} />
      )}
      {type && (
        <span className={classnames(getClassnameByType(type), "text-gray-400 text-xl mr-3")} />
      )}
      {symbols.length > 0 && <span className="lucidicon-tags text-gray-400 text-xl mr-3"></span>}

      {symbols.map((symbol, index) => (
        <Fragment key={symbol.id}>
          <Box className="inline-block">
            <Link href={Routes.SymbolsPage({ id: symbol.id })}>
              <SymbolName symbol={symbol} />
            </Link>
            {index < symbols.length - 1 ? <Fragment>,&nbsp;</Fragment> : ""}
          </Box>
        </Fragment>
      ))}
    </Fragment>
  )
}

interface DreamItemProps {
  dream: Dream & {
    symbols: Symbol[]
  }
  onAfterUpdate: () => void
  edit?: boolean
  onChangeEdit?: (dreamId: number | null) => void
  sheepCard: SheepCardProps // where the list's one sheep stands, and its conversation
}

// what "… more" needs after a last word before it has been measured: about its own width
const MORE_ROOM = 56

// Where a cut text's last line that shows ends, from the text's left edge: the right end of the
// last word on it, or 0 when that line is an empty one (a blank line in the dream: the cut's
// ellipsis stands at its start). null when nothing can be measured. The lines the cut hides are
// still laid out, below the box: they are not counted.
function lastLineEnd(text: HTMLElement): number | null {
  const box = text.getBoundingClientRect()
  const lineHeight = parseFloat(getComputedStyle(text).lineHeight)
  if (!(lineHeight > 0)) return null
  const range = document.createRange()
  range.selectNodeContents(text)
  let right: number | null = null
  for (const line of Array.from(range.getClientRects())) {
    // only what is drawn on the last line that shows
    if (line.width === 0 || line.bottom > box.bottom + 1) continue
    if (line.bottom <= box.bottom - lineHeight / 2) continue
    if (line.right > (right ?? -Infinity)) right = line.right
  }
  return right === null ? 0 : Math.max(0, right - box.left)
}

const DreamItem = ({ dream, onAfterUpdate, edit, onChangeEdit, sheepCard }: DreamItemProps) => {
  const router = useRouter()
  // A link to this card (`?id=`), its own "… more" or its speech bubble button: shown wide, never
  // opened for editing. So is the card the list's sheep stands on. A wide card shows its whole
  // text until its own "less" folds it again: the text only, the card stays wide and the sheep
  // stays where it is (useSheepCardFold).
  const link = useLinkedCard(dream.id)
  const fold = useSheepCardFold(
    link,
    sheepCard.hasSheep,
    sheepCard.copilot.forget,
    sheepCard.offerAgain
  )
  const { wide, shown: expanded } = fold
  const isDreamPage = Routes.DreamsPage().pathname === router.pathname
  const [formValues, setFormValues] = useState<any>(dream)
  const online = useOnlineStatus()
  const [isEdit, setEdit] = useState(false)
  const [updateDreamMutation, { isLoading: isUpdateDreamLoading }] = useMutation(updateDream)
  const [deleteDreamMutation] = useMutation(deleteDream)
  const [deleteDialogVisibility, setDeleteDialogVisibility] = useState(false)
  // the speech bubble button, for those who opted in (offline the electric sheep is not there
  // at all): it brings the sheep to this dream and sends nothing
  const { copilot } = sheepCard

  function changeEdit(e: boolean) {
    setFormValues(dream)
    onChangeEdit?.(e ? dream.id : null)
    setEdit(e)
  }

  // Off the dreams page a description is cut to three lines: "more" only where it really is,
  // and where the text ends. A third line that stops midway (a line break in the dream) has
  // "… more" right after its last word; only a full one has it at the right edge. `moreAt` is
  // that last word's end, from the text's left edge; null for the right edge. Measured again
  // when the card's width changes: the lines break elsewhere.
  const descriptionRef = useRef<HTMLElement | null>(null)
  const moreRef = useRef<HTMLButtonElement | null>(null)
  const [isCut, setCut] = useState(false)
  // the whole text is more than the three lines a folded card shows: there is something to fold
  const [isLong, setLong] = useState(false)
  const [moreAt, setMoreAt] = useState<number | null>(null)
  useEffect(() => {
    const text = descriptionRef.current
    if (!text) return
    const measure = () => {
      const cut = text.scrollHeight > text.clientHeight + 1
      setCut(cut)
      const lineHeight = parseFloat(getComputedStyle(text).lineHeight)
      setLong(lineHeight > 0 && text.scrollHeight > 3 * lineHeight + 1)
      const end = cut ? lastLineEnd(text) : null
      // Room for "… more" itself after the word: without it, the right edge as before. Its
      // words only: at the right edge it carries a padding to fade in over, which it would not
      // have after the word (counted in, a card that grew wider would keep it at the edge).
      const more = moreRef.current
      const room = more
        ? more.offsetWidth - (parseFloat(getComputedStyle(more).paddingLeft) || 0)
        : MORE_ROOM
      setMoreAt(end !== null && end + room <= text.clientWidth ? end : null)
    }
    measure()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(measure)
    observer.observe(text)
    return () => observer.disconnect()
  }, [dream.description, expanded, isEdit])

  useEffect(() => {
    if (edit !== undefined) {
      setEdit(edit)
    }
  }, [edit])

  return (
    <Fragment key={dream.id}>
      <Grid item ref={link.ref} xs={12}>
        {/* the sheep is the card's sibling, not its child: MUI's Card clips its overflow */}
        <div className="relative" data-card-expanded={expanded && !isEdit ? "" : undefined}>
          {sheepCard.hasSheep && (
            // its card is expanded, or being edited: either reaches 16px into the margin the
            // sheep stands in. It stays through an edit: the card does not move, nor does it
            <ElectricSheep className="w-1/4 md:mr-4" onClick={sheepCard.onSheepClick} />
          )}
          <Card
            // expanded it is as wide as in edit mode and stays grey: white is edit mode's
            className={classnames(
              "transition-margin translate-x-0 translate-y-0 transform-gpu",
              !isEdit && "bg-mui-secondary-light",
              (isEdit || wide) && EXPANDED
            )}
          >
            {!isEdit && true && (
              <>
                <CardHeader
                  title={
                    isDreamPage ? (
                      <div className="text-2xl">
                        {dream.favorite && (
                          <span className="lucidicon lucidicon-star-full text-xl leading-none align-baseline mr-2 text-gray-400"></span>
                        )}
                        {dream.title}
                      </div>
                    ) : (
                      <Link
                        href={Routes.DreamsPage({
                          date: DateTime.fromJSDate(dream.dreamAt).toFormat("yyyy-MM-dd"),
                          id: dream.id,
                        })}
                      >
                        {dream.favorite && (
                          <span className="lucidicon lucidicon-star-full text-xl leading-none align-baseline mr-2 text-gray-400"></span>
                        )}
                        {dream.title}
                      </Link>
                    )
                  }
                  className="pb-0"
                  component="h2"
                />
                <CardHeader
                  subheader={isDreamPage ? null : dream.dreamAt.toDateString()}
                  className="py-0"
                />
              </>
            )}
            {!isEdit && false && <CardHeader title={dream.title} className="pb-0" component="h2" />}
            {!isEdit && (
              <CardContent className="relative">
                <Typography
                  ref={descriptionRef}
                  variant="body1"
                  className={classnames("pre-wrap", !isDreamPage && !expanded && "line-clamp")}
                >
                  {dream.description}
                  {/* "less" ends the text it folds, on its last line. Under the sheep only where
                      there is text to fold (the card stays wide there); without a sheep it
                      takes the card's name out of the address, as before */}
                  {!isDreamPage && expanded && (sheepCard.hasSheep ? isLong : link.linked) && (
                    <>
                      {" "}
                      <MoreLess expanded onMore={fold.more} onLess={fold.less} />
                    </>
                  )}
                </Typography>
                {/* "… more" takes the place of the cut's own ellipsis, at the end of the third
                    line: laid over it, fading in from the card's grey */}
                {!isDreamPage && !expanded && isCut && (
                  <MoreLess
                    ref={moreRef}
                    expanded={false}
                    onMore={fold.more}
                    onLess={fold.less}
                    // after the last word it covers the cut's ellipsis with its own; at the
                    // right edge it fades in over the end of a full line. Both as a background
                    // image: the button's own transparent background colour would win over
                    // another colour utility
                    className={classnames(
                      "absolute bottom-4 leading-6",
                      moreAt === null
                        ? "right-4 pl-8 [background-image:linear-gradient(to_right,transparent,var(--color-mui-secondary-light)_1.5rem)]"
                        : "[background-image:linear-gradient(var(--color-mui-secondary-light),var(--color-mui-secondary-light))]"
                    )}
                    // the text starts at the card's own 16px padding
                    style={moreAt === null ? undefined : { left: moreAt + 16 }}
                  />
                )}
              </CardContent>
            )}
            {isEdit && (
              <CardContent>
                <DreamForm
                  id={"update-dream_" + dream.id}
                  initialValues={dream}
                  onSubmit={async (values) => {
                    // Enter still submits with Update disabled; offline the mutation would only
                    // pause and fire on reconnect, behind the user's back
                    if (!online)
                      return { [FORM_ERROR]: "you're offline — reconnect to update this dream" }
                    try {
                      await updateDreamMutation({
                        id: dream.id,
                        ...values,
                      })
                      onAfterUpdate()
                      changeEdit(false)
                    } catch (error: any) {
                      return {
                        [FORM_ERROR]: error.toString(),
                      }
                    }
                  }}
                  onValuesChange={(values) => setFormValues(values)}
                />
              </CardContent>
            )}
            <CardActions className="p-4 flex-column block sm:flex">
              <Box className="flex-row flex-wrap grow overflow-hidden mb-4 sm:mb-0">
                {!isEdit ? (
                  <DreamItemFooter
                    time={dream.time}
                    mood={dream.mood}
                    recall={dream.recall}
                    type={dream.type}
                    symbols={dream.symbols}
                  />
                ) : (
                  <DreamItemFooter
                    time={formValues?.time}
                    mood={formValues?.mood}
                    recall={formValues?.recall}
                    type={formValues?.type}
                    symbols={formValues?.symbols}
                  />
                )}
              </Box>
              {/* offline, dreams can only be added — no edit/delete controls. An edit already open
                stays, so a connection drop never discards what was typed: Cancel and a disabled
                Update until reconnect */}
              {(online || isEdit) && (
                <Box className="flex flex-row ml-0">
                  {online && (
                    <LabeledIconButton
                      color="primary"
                      label="delete dream"
                      className="mr-auto ml-0 md:ml-4"
                      onClick={() => setDeleteDialogVisibility(true)}
                    >
                      <span className="lucidicon-trash"></span>
                    </LabeledIconButton>
                  )}
                  {isEdit && (
                    <Fragment>
                      <Button onClick={() => changeEdit(false)} disabled={isUpdateDreamLoading}>
                        Cancel
                      </Button>
                      <Button
                        color="primary"
                        variant="contained"
                        type="submit"
                        form={"update-dream_" + dream.id}
                        disabled={isUpdateDreamLoading || !online}
                        className={`w-auto ml-4 transition-all ease-in-out duration-300 ${
                          isUpdateDreamLoading ? "max-w-[113px]" : "max-w-[89px]"
                        }`}
                        endIcon={
                          isUpdateDreamLoading && <HourglassTopIcon className="opacity-50" />
                        }
                      >
                        Update
                      </Button>
                    </Fragment>
                  )}
                  {!isEdit && copilot.enabled && (
                    <SpeechBubbleButton className="ml-4" onClick={fold.call} />
                  )}
                  {!isEdit && (
                    <LabeledIconButton
                      color="primary"
                      label="edit dream"
                      // the sheep comes over to the card that is opened (useSheepCardFold)
                      onClick={() => {
                        fold.edit()
                        changeEdit(true)
                      }}
                      className="ml-4"
                    >
                      <span className="lucidicon-pencil"></span>
                    </LabeledIconButton>
                  )}
                </Box>
              )}
            </CardActions>
          </Card>
        </div>
        {/* under the card: from md up under the standing sheep, below md with it hanging over */}
        {sheepCard.hasSheep && (
          <InterpretationBubble
            gap={16}
            onSheepClick={sheepCard.onSheepClick}
            tip={sheepCard.tip && <TipLine tip={sheepCard.tip} tour />}
            offer={sheepCard.called ? { about: { kind: "dream", id: dream.id } } : null}
            copilot={copilot}
          />
        )}
      </Grid>
      <DeletionConfirmationDialog
        open={deleteDialogVisibility}
        title="Delete dream?"
        message={
          <>
            Are you sure you want to delete <strong>{dream.title}</strong>?
          </>
        }
        onCancel={() => setDeleteDialogVisibility(false)}
        onDelete={async () => {
          await deleteDreamMutation({ id: dream.id })
          onAfterUpdate()
          setDeleteDialogVisibility(false)
        }}
      />
    </Fragment>
  )
}

export interface DreamListProps {
  isLoading: boolean
  dreams: (Dream & {
    symbols: Symbol[]
  })[]
  count: number
  refetchList: () => void
  page?: number
  itemPerPage?: number
  onPageChange?: (_, page: number) => void
  noDreamMessage: string
  // The sheep of an empty list stands on the "no dreams" card, with a tip. A line of its own
  // shows first (the dreams page's welcome on an empty journal); `firstKey` names it, so it shows
  // again when it changes. null: no sheep yet (the dreams page, while a welcome may still come)
  emptySheep?: { first?: ReactNode; firstKey?: string } | null
}

export const DreamList = ({
  isLoading,
  dreams,
  count,
  refetchList,
  page,
  itemPerPage,
  onPageChange,
  noDreamMessage,
  emptySheep,
}: DreamListProps) => {
  const [editDreamId, setEditDreamId] = useState<number | null>(null)
  // one sheep per list, with a tip or the conversation; offline none at all
  const sheepCardProps = useSheepPlacement({ cards: dreams.map((d) => d.id), kind: "dream" })
  return (
    <Fragment>
      {isLoading && (
        <Box className="h-full">
          <LoadingSpiral />
        </Box>
      )}
      {count === 0 && !isLoading && (
        <Fragment>
          <Paper className="bg-mui-secondary-light">
            <Box className="p-4">
              <Typography variant="body1" gutterBottom className="mb-0">
                {noDreamMessage}
              </Typography>
            </Box>
          </Paper>
          {/* an empty page has its sheep too, on the card that says so (16px under it) */}
          {emptySheep !== null && (
            <TipSheep className="mt-4" first={emptySheep?.first} firstKey={emptySheep?.firstKey} />
          )}
        </Fragment>
      )}
      {count > 0 && !isLoading && (
        <Fragment>
          {/* no mt-* here: the sx used to say `mt: 2`, but rowSpacing generates a more specific
              rule in the same layer and the -16px it sets always won. Translating a dead sx into a
              utility would revive it and push the whole list down (issue #1). */}
          <Grid container spacing={{ xs: 4 }} rowSpacing={{ xs: 2 }} className="mb-4">
            {dreams.map((dream) => (
              <DreamItem
                key={dream.id}
                dream={dream}
                onAfterUpdate={refetchList}
                edit={editDreamId === dream.id}
                onChangeEdit={(dreamId) => setEditDreamId(dreamId)}
                sheepCard={sheepCardProps(dream.id)}
              />
            ))}
          </Grid>
          {page !== undefined && itemPerPage !== undefined && onPageChange !== undefined && (
            <Paper className="inline-block">
              <Pagination
                count={Math.ceil(count / itemPerPage)}
                page={page}
                color="primary"
                onChange={onPageChange}
                shape="rounded"
              />
            </Paper>
          )}
        </Fragment>
      )}
    </Fragment>
  )
}

export default DreamList
