import SymbolName from "src/symbols/components/SymbolName"
import Link from "next/link"
import Image from "next/image"
import { useRouter } from "next/router"
import { useMutation } from "src/core/rpc-client"
import { useOnlineStatus } from "src/core/offline/onlineStatus"
import { Routes } from "src/routes"
import type { SymbolWithUsage } from "src/symbols/queries/getSymbolsWithUsage"
import classnames from "src/utils/classnames"
import { Fragment, useEffect, useRef, useState } from "react"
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

const SymbolCard = (props: SymbolCardProps) => {
  const router = useRouter()
  const symbolRef = useRef<null | HTMLDivElement>(null)
  const { symbol, onAfterUpdate, edit, onChangeEdit, sheepOn, sheepCard } = props
  const online = useOnlineStatus()
  const [isEdit, setEdit] = useState(false)
  const [updateSymbolMutation, { isLoading: isUpdateSymbolLoading }] = useMutation(updateSymbol)
  const [deleteSymbolMutation] = useMutation(deleteSymbol)
  const [deleteDialogVisibility, setDeleteDialogVisibility] = useState(false)
  const [pictureFile, setPictureFile] = useState<File | null | undefined>(null)
  // set while ?id= is what opened this card, so that clearing ?id= can close it again — and only
  // it, never a card the user opened by hand
  const openedByDeepLink = useRef(false)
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

  useEffect(() => {
    const id = Number(router.query.id) || undefined
    if (id && id === symbol.id) {
      openedByDeepLink.current = true
      changeEdit(true)
      symbolRef?.current?.scrollIntoView({ behavior: "smooth" })
    } else if (openedByDeepLink.current) {
      // the deep link is gone (the sheep, or the "custom only" filter, reset the section). On any
      // other page the card would unmount and take its state with it, but a symbol that sits on
      // page 1 stays mounted — and this effect only ever opened a card, so it stayed open with
      // nothing left in the URL to explain why
      openedByDeepLink.current = false
      changeEdit(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol.id, router.query.id])

  useEffect(() => {
    if (edit !== undefined) {
      setEdit(edit)
    }
  }, [edit])

  return (
    <Fragment>
      {/* the gap below the card is the wrapper's, so the reading sits between the card and it */}
      <div className="mb-3">
        {/* the sheep is the card's sibling, not its child: MUI's Card clips its overflow */}
        <div className="relative">
          {sheepCard.hasSheep && !isEdit && (
            <ElectricSheep className="w-1/4" onClick={onSheepClick} />
          )}
          <Card
            ref={symbolRef}
            className={`transition-margin translate-x-0 translate-y-0 transform-gpu ${
              !isEdit ? "bg-mui-secondary-light" : "-mx-4"
            }`}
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

                  <Typography variant="body1" className="mt-4">
                    {Number(symbol.occurrences)}{" "}
                    {symbol.occurrences === 1 ? "occurrence" : "occurrences"}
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
                </Box>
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
                {symbol.description}
              </Box>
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
