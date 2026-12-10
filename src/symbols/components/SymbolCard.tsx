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
import { Fragment, useEffect, useState } from "react"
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
import { forgetSymbolInterpretation, interpretSymbol } from "src/symbols/client"
import { useInterpretation } from "src/electricSheep/components/useInterpretation"
import { InterpretButton } from "src/electricSheep/components/InterpretButton"
import { InterpretationBubble } from "src/electricSheep/components/InterpretationBubble"
import { ElectricSheep } from "src/electricSheep/components/ElectricSheep"
import { Teaser } from "src/electricSheep/components/Teaser"
import type { SheepCardProps } from "src/electricSheep/components/useSheepPlacement"

interface SymbolCardProps {
  symbol: SymbolWithUsage
  onAfterUpdate: () => void
  edit?: boolean
  onChangeEdit?: (symbolId: number | null) => void
  sheepOn: boolean // the user's electric sheep flag
  sheepCard: SheepCardProps // where the list's one sheep stands, and what opened on load
}

// How often the symbol was dreamt, and on which dreams: under its form in edit mode, and on the
// expanded card, where it can be read without opening the form
function SymbolDreams({ symbol, className }: { symbol: SymbolWithUsage; className?: string }) {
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
      </List>
    </Fragment>
  )
}

const SymbolCard = (props: SymbolCardProps) => {
  const { symbol, onAfterUpdate, edit, onChangeEdit, sheepOn, sheepCard } = props
  // a link to this card (`?id=`), or its own "more…": shown expanded, never opened for editing
  const link = useLinkedCard(symbol.id)
  const online = useOnlineStatus()
  const [isEdit, setEdit] = useState(false)
  const [updateSymbolMutation, { isLoading: isUpdateSymbolLoading }] = useMutation(updateSymbol)
  const [deleteSymbolMutation] = useMutation(deleteSymbol)
  const [deleteDialogVisibility, setDeleteDialogVisibility] = useState(false)
  const [pictureFile, setPictureFile] = useState<File | null | undefined>(null)
  // only the user's own symbols are read; offline the electric sheep is not there at all, saved
  // readings included
  const sheep = useInterpretation({
    id: symbol.id,
    stored: symbol.interpretation,
    enabled: sheepOn && online && !symbol.builtIn && !isEdit,
    interpret: interpretSymbol,
    forget: forgetSymbolInterpretation,
    onChanged: onAfterUpdate,
    onCalled: sheepCard.onCalled,
    lastOpened: sheepCard.lastOpened,
    openOnLoad: sheepCard.openOnLoad,
  })
  // the sheep shows or hides what its card has (an interpretation, a shrug); with nothing of the
  // card's own, it folds the teaser out and back. Never a way to ask
  const onSheepClick =
    sheep.mode === "asking"
      ? undefined // it thinks: nothing to show or hide yet, and the ask cannot be taken back
      : sheep.mode === "toggle" || sheep.open
      ? sheep.onSheepClick
      : sheepCard.teaser !== null
      ? sheepCard.onToggleTeaser
      : undefined

  function changeEdit(e: boolean) {
    onChangeEdit?.(e ? symbol.id : null)
    setEdit(e)
  }

  // what a resting card cuts or leaves out, and an expanded one shows: the note beyond its one
  // line, and the dreams the symbol is on
  const hasMore = !!symbol.description || Number(symbol.occurrences) > 0
  const expanded = link.linked && !isEdit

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
          {sheepCard.hasSheep && !isEdit && (
            // an expanded card reaches 16px into the margin the sheep stands in
            <ElectricSheep
              className={classnames("w-1/4", link.linked && "md:mr-4")}
              onClick={onSheepClick}
            />
          )}
          <Card
            // expanded (linked) it is as wide as in edit mode and stays grey: white is edit mode's
            className={classnames(
              "transition-margin translate-x-0 translate-y-0 transform-gpu",
              !isEdit && "bg-mui-secondary-light",
              (isEdit || link.linked) && EXPANDED
            )}
          >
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
              className="text-2xl pb-0"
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
            {/* expanded, not edited: the whole note and the symbol's dreams, to read */}
            {expanded && (
              <CardContent>
                {symbol.description && (
                  <Typography variant="body1" className="pre-wrap text-gray-400">
                    {symbol.description}
                  </Typography>
                )}
                <SymbolDreams symbol={symbol} className={symbol.description ? "mt-4" : undefined} />
              </CardContent>
            )}
            <CardActions
              className={classnames("p-4 flex-column", isEdit ? "pt-0 block sm:flex" : "flex")}
            >
              <Box
                className={`flex-row flex-wrap grow text-gray-400 overflow-hidden truncate ${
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
              {!isEdit && hasMore && (
                <MoreLess
                  expanded={link.linked}
                  onMore={link.expand}
                  onLess={link.fold}
                  className="shrink-0 ml-2"
                />
              )}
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
                  {!isEdit && (
                    <InterpretButton
                      className="ml-4"
                      mode={sheep.mode}
                      open={sheep.open}
                      onClick={sheep.onButtonClick}
                    />
                  )}
                  {!isEdit && (
                    <LabeledIconButton
                      color="primary"
                      label="edit symbol"
                      onClick={() => changeEdit(true)}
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
        <InterpretationBubble
          kind="symbol"
          gap={12}
          onSheepClick={onSheepClick}
          teaser={
            sheepCard.teaser && !isEdit ? (
              // a built-in carries the teaser only on the pages of someone with no symbol of their own
              <Teaser kind={symbol.builtIn ? "builtInSymbol" : "symbol"} optedIn={sheepOn} />
            ) : null
          }
          open={sheep.open}
          waiting={sheep.waiting}
          reading={sheep.reading}
          partial={sheep.partial}
          silence={sheep.silence}
          onForget={sheep.onForget}
        />
      </div>
      <DeletionConfirmationDialog
        open={deleteDialogVisibility}
        title="Delete symbol?"
        message={
          <>
            Are you sure you want to delete <strong>{symbol.name}</strong>? It will remove the
            symbol from it&apos;s related dreams too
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
