import SymbolName from "src/symbols/components/SymbolName"
import Link from "next/link"
import Image from "next/image"
import { useMutation } from "src/core/rpc-client"
import { useOnlineStatus } from "src/core/offline/onlineStatus"
import { Routes } from "src/routes"
import type { SymbolWithUsage } from "src/symbols/queries/getSymbolsWithUsage"
import classnames from "src/utils/classnames"
import { EXPANDED } from "src/core/cardLink"
import { useLinkedCard } from "src/core/hooks/useLinkedCard"
import { MoreLess } from "src/core/components/MoreLess"
import { Fragment, ReactNode, useEffect, useState } from "react"
import {
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  CardHeader,
  List,
  ListItem,
  Typography,
} from "@mui/material"
// import IconWithUsage from "../../core/components/IconWithUsage"
import { updateSymbol } from "src/symbols/client"
import { FORM_ERROR, SymbolForm } from "./SymbolForm"
import { UpdateSymbol } from "../validations"
import DeletionConfirmationDialog from "src/core/components/DeletionConfirmationDIalog"
import { LabeledIconButton } from "src/core/components/LabeledIconButton"
import { deleteSymbol } from "src/symbols/client"
import { DateTime } from "luxon"
import { loader } from "src/utils/loader"
import { deleteFile, uploadFile } from "src/core/components/FileUpload/hooks"
import { Config } from "src/config"
import HourglassTopIcon from "@mui/icons-material/HourglassTop"
import { SpeechBubbleButton } from "src/electricSheep/components/SpeechBubbleButton"
import { InterpretationBubble } from "src/electricSheep/components/InterpretationBubble"
import { ElectricSheep } from "src/electricSheep/components/ElectricSheep"
import { TipLine } from "src/electricSheep/components/TipSheep"
import {
  useSheepCardFold,
  type SheepCardProps,
} from "src/electricSheep/components/useSheepPlacement"

interface SymbolCardProps {
  symbol: SymbolWithUsage
  onAfterUpdate: () => void
  edit?: boolean
  onChangeEdit?: (symbolId: number | null) => void
  sheepCard: SheepCardProps // where the list's one sheep stands, and its conversation
}

// How often the symbol was dreamt, and on which dreams: under its form in edit mode, and on the
// expanded card, where it can be read without opening the form. `end` is what closes the list on
// the line of its last dream: the "less" of a symbol without a note
function SymbolDreams({
  symbol,
  className,
  end,
}: {
  symbol: SymbolWithUsage
  className?: string
  end?: ReactNode
}) {
  return (
    <Fragment>
      <Typography variant="body1" className={className}>
        {Number(symbol.occurrences)} {symbol.occurrences === 1 ? "occurrence" : "occurrences"}
      </Typography>
      <List>
        {symbol.dreams
          .map((dream) => (
            <ListItem key={dream.id} className="p-0 inline">
              <Link
                href={Routes.DreamsPage({
                  date: DateTime.fromJSDate(dream.dreamAt).toFormat("yyyy-MM-dd"),
                  id: dream.id,
                })}
              >
                {dream.title}
              </Link>
            </ListItem>
          ))
          .reduce((arr, el, index, collection) => {
            return [...arr, el, ...(index < collection.length - 1 ? [", "] : [])]
          }, [])}
        {end && (
          <>
            {" "}
            <ListItem className="p-0 inline">{end}</ListItem>
          </>
        )}
      </List>
    </Fragment>
  )
}

const SymbolCard = (props: SymbolCardProps) => {
  const { symbol, onAfterUpdate, edit, onChangeEdit, sheepCard } = props
  // A link to this card (`?id=`), its own "… more" or its speech bubble button: shown wide, never
  // opened for editing. So is the card the list's sheep stands on. A wide card shows its whole
  // note and its dreams until its own "less" folds them away again: the card stays wide and the
  // sheep stays where it is (useSheepCardFold).
  const link = useLinkedCard(symbol.id)
  const fold = useSheepCardFold(
    link,
    sheepCard.hasSheep,
    sheepCard.copilot.forget,
    sheepCard.offerAgain
  )
  const online = useOnlineStatus()
  const [isEdit, setEdit] = useState(false)
  const [updateSymbolMutation, { isLoading: isUpdateSymbolLoading }] = useMutation(updateSymbol)
  const [deleteSymbolMutation] = useMutation(deleteSymbol)
  const [deleteDialogVisibility, setDeleteDialogVisibility] = useState(false)
  const [pictureFile, setPictureFile] = useState<File | null | undefined>(null)
  // the speech bubble button, for those who opted in (offline the electric sheep is not there
  // at all): it brings the sheep to this symbol and sends nothing. A built-in symbol has it too:
  // the sheep can talk about it, only the interpretation is for the user's own symbols
  const { copilot } = sheepCard

  function changeEdit(e: boolean) {
    onChangeEdit?.(e ? symbol.id : null)
    setEdit(e)
  }

  // what a resting card cuts or leaves out, and an expanded one shows: the note beyond its one
  // line, and the dreams the symbol is on
  const hasMore = !!symbol.description || Number(symbol.occurrences) > 0
  const { wide } = fold
  const expanded = fold.shown && !isEdit
  // "less" where there is something to fold
  const less = expanded && hasMore
  // an uploaded picture (the user's own symbols only) as a small square on the card's left, resting
  // or expanded; edit mode shows it whole in the form, so the square goes away there. The card is
  // then a grid: from sm up the square stands beside the name and the row under it (the note and
  // the buttons resting, the whole note expanded), below sm beside the name only, so the buttons
  // keep the card's width
  const thumb = !!symbol.picture && !isEdit

  useEffect(() => {
    if (edit !== undefined) {
      setEdit(edit)
    }
  }, [edit])

  return (
    <Fragment>
      {/* the gap below the card is the wrapper's, so the reading sits between the card and it */}
      <div className="mb-3" ref={link.ref}>
        {/* the sheep is the card's sibling, not its child: MUI's Card clips its overflow */}
        <div className="relative" data-card-expanded={expanded ? "" : undefined}>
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
              (isEdit || wide) && EXPANDED,
              thumb && "grid grid-cols-[auto_minmax(0,1fr)]"
            )}
          >
            {thumb && (
              <Box className="col-start-1 row-start-1 sm:row-end-3 p-4 pr-0 pb-0 sm:pb-4">
                <Image
                  unoptimized
                  src={`${Config.S3Bucket}/${symbol.picture}`}
                  width={85}
                  height={85}
                  // the name next to it says what it is; the 🖼️ after the name marks it too
                  alt=""
                  className="block size-14 sm:size-[85px] object-cover"
                />
              </Box>
            )}
            <CardHeader
              disableTypography={true}
              avatar={
                symbol.icon ? (
                  <span className={classnames(symbol.icon, "text-2xl")} />
                ) : (
                  <span className="lucidicon lucidicon-tag text-2xl"></span>
                )
              }
              action={
                <Typography variant="body1" className="text-gray-400 text-[1.875rem] mr-2">
                  {Number(symbol.occurrences)}
                </Typography>
              }
              title={<SymbolName symbol={symbol} />}
              // beside a picture it keeps its own height at the top of the row: stretched to the
              // picture's (below sm, where the picture is beside the name only), MUI's flex would
              // center the name on it
              className={classnames("text-2xl pb-0", thumb && "col-start-2 row-start-1 self-start")}
            />
            {isEdit && (
              <CardContent>
                <Box>
                  <SymbolForm
                    id={"update-symbol_" + symbol.id}
                    builtInSymbol={symbol.builtIn}
                    schema={UpdateSymbol}
                    initialValues={symbol}
                    onSubmit={async (values) => {
                      // Enter still submits with Update disabled; offline the mutation would only
                      // pause and fire on reconnect, behind the user's back
                      if (!online)
                        return { [FORM_ERROR]: "you're offline — reconnect to update this symbol" }
                      try {
                        await updateSymbolMutation(values)
                        onAfterUpdate()
                        changeEdit(false)
                      } catch (error: any) {
                        return {
                          [FORM_ERROR]: error.toString(),
                        }
                      }
                    }}
                    onAfterUpdate={onAfterUpdate}
                  />

                  <SymbolDreams symbol={symbol} className="mt-4" />
                </Box>
              </CardContent>
            )}
            {/* expanded, not edited: the whole note and the symbol's dreams, to read. "less" ends
                the text "… more" brought, never the row of the buttons (maintainer, 2026-12-10):
                after the note's last word, in the note's grey; without a note, after the last of
                the dreams, in the grey its "… more" had */}
            {/* The note and the dreams are two boxes: with a picture the note stands beside it
                (from sm up) and the dreams take the card's width under both. Without one they
                read as before: the note, 16px, the dreams */}
            {expanded && symbol.description && (
              <CardContent
                className={
                  thumb ? "col-span-2 sm:col-span-1 sm:col-start-2 sm:row-start-2" : "pb-0"
                }
              >
                <Typography variant="body1" className="pre-wrap text-gray-400">
                  {symbol.description}
                  {less && (
                    <>
                      {" "}
                      <MoreLess expanded onMore={fold.more} onLess={fold.less} />
                    </>
                  )}
                </Typography>
              </CardContent>
            )}
            {expanded && (
              // with a picture the gap above is the square's own padding, or the note's
              <CardContent className={classnames(thumb && "col-span-2 pt-0")}>
                <SymbolDreams
                  symbol={symbol}
                  end={
                    less &&
                    !symbol.description && (
                      <MoreLess expanded onMore={fold.more} onLess={fold.less} muted />
                    )
                  }
                />
              </CardContent>
            )}
            <CardActions
              className={classnames(
                "p-4 flex-column",
                isEdit ? "pt-0 block sm:flex" : "flex",
                // resting, the row of the note and the buttons is the one beside the picture
                // (from sm up); expanded it is under everything
                thumb &&
                  (expanded
                    ? "col-span-2"
                    : "col-span-2 sm:col-span-1 sm:col-start-2 sm:row-start-2")
              )}
            >
              {/* The note on one line, and "… more" as its end: in its grey, right after it (after
                  nothing, when there is no note: the symbol's dreams are the more). The note is
                  cut without an ellipsis of its own: "… more" brings one. The empty box after
                  them takes the rest of the row, so the buttons stay right. Expanded, this side
                  of the row is empty: the whole note is above, and "less" is its end there. */}
              <Box
                className={`min-w-0 text-gray-400 overflow-hidden whitespace-nowrap ${
                  isEdit ? "opacity-0" : ""
                }`}
              >
                {/* NOTE: icons disabled <IconWithUsage type="time" countInfo={symbol.timeInfo} />
                <IconWithUsage type="mood" countInfo={symbol.moodInfo} />
                <IconWithUsage type="recall" countInfo={symbol.recallInfo} />
                <IconWithUsage type="type" countInfo={symbol.typeInfo} /> */}
                {/* expanded, the note is shown whole above */}
                {!expanded && symbol.description}
              </Box>
              {!isEdit && hasMore && !expanded && (
                <MoreLess
                  expanded={false}
                  onMore={fold.more}
                  onLess={fold.less}
                  muted
                  className="shrink-0 ml-0"
                />
              )}
              <Box className="grow ml-0" />
              {/* offline, symbols are read-only — no edit/delete controls. An edit already open
                  stays, so a connection drop never discards what was typed: Cancel and a disabled
                  Update until reconnect */}
              {(online || isEdit) && (
                <Box className="flex flex-row ml-0">
                  {online && !symbol.builtIn && (
                    <LabeledIconButton
                      color="primary"
                      label="delete symbol"
                      className="mr-auto ml-0 md:ml-4"
                      onClick={() => setDeleteDialogVisibility(true)}
                    >
                      <span className="lucidicon-trash"></span>
                    </LabeledIconButton>
                  )}
                  {!isEdit && copilot.enabled && (
                    <SpeechBubbleButton className="ml-4" onClick={fold.call} />
                  )}
                  {!isEdit && (
                    <LabeledIconButton
                      color="primary"
                      label="edit symbol"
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
                  {isEdit && (
                    <Fragment>
                      <Button onClick={() => changeEdit(false)} disabled={isUpdateSymbolLoading}>
                        Cancel
                      </Button>
                      {!symbol.builtIn && (
                        <Button
                          color="primary"
                          variant="contained"
                          type="submit"
                          form={"update-symbol_" + symbol.id}
                          disabled={isUpdateSymbolLoading || !online}
                          className={`w-auto ml-4 transition-all ease-in-out duration-300 ${
                            isUpdateSymbolLoading ? "max-w-[113px]" : "max-w-[89px]"
                          }`}
                          endIcon={
                            isUpdateSymbolLoading && <HourglassTopIcon className="opacity-50" />
                          }
                        >
                          Update
                        </Button>
                      )}
                    </Fragment>
                  )}
                </Box>
              )}
            </CardActions>
          </Card>
        </div>
        {/* under the card: from md up under the standing sheep, below md with it hanging over */}
        {sheepCard.hasSheep && (
          <InterpretationBubble
            gap={12}
            onSheepClick={sheepCard.onSheepClick}
            tip={sheepCard.tip && <TipLine tip={sheepCard.tip} tour />}
            offer={
              sheepCard.called
                ? { about: { kind: "symbol", id: symbol.id }, builtIn: symbol.builtIn }
                : null
            }
            copilot={copilot}
          />
        )}
      </div>
      <DeletionConfirmationDialog
        open={deleteDialogVisibility}
        title="Delete symbol?"
        message={
          <>
            Are you sure you want to delete <strong>{symbol.name}</strong>? It will remove the
            symbol from its related dreams too.
          </>
        }
        onCancel={() => setDeleteDialogVisibility(false)}
        onDelete={async () => {
          await deleteSymbolMutation({ id: symbol.id })
          if (!!symbol.picture) {
            await deleteFile(symbol.picture)
          }
          onAfterUpdate()
          setDeleteDialogVisibility(false)
        }}
      />
    </Fragment>
  )
}

export default SymbolCard
