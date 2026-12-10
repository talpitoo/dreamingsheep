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
import { Fragment, useEffect, useRef, useState } from "react"
import { DreamForm, FORM_ERROR } from "./DreamForm"
import { updateDream } from "src/dreams/client"
import { deleteDream } from "src/dreams/client"
import { forgetDreamInterpretation, interpretDream } from "src/dreams/client"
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
import { useCurrentUser } from "src/core/hooks/useCurrentUser"
import { interpretationText } from "src/electricSheep/interpretation"
import {
  useSheepPlacement,
  type SheepCardProps,
} from "src/electricSheep/components/useSheepPlacement"
import { Teaser } from "src/electricSheep/components/Teaser"
import { useInterpretation } from "src/electricSheep/components/useInterpretation"
import { InterpretButton } from "src/electricSheep/components/InterpretButton"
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
  sheepOn: boolean // the user's electric sheep flag
  sheepCard: SheepCardProps // where the list's one sheep stands, and what opened on load
}

const DreamItem = ({
  dream,
  onAfterUpdate,
  edit,
  onChangeEdit,
  sheepOn,
  sheepCard,
}: DreamItemProps) => {
  const router = useRouter()
  // a link to this card (`?id=`), or its own "more…": shown expanded, never opened for editing
  const link = useLinkedCard(dream.id)
  const isDreamPage = Routes.DreamsPage().pathname === router.pathname
  const [formValues, setFormValues] = useState<any>(dream)
  const online = useOnlineStatus()
  const [isEdit, setEdit] = useState(false)
  const [updateDreamMutation, { isLoading: isUpdateDreamLoading }] = useMutation(updateDream)
  const [deleteDreamMutation] = useMutation(deleteDream)
  const [deleteDialogVisibility, setDeleteDialogVisibility] = useState(false)
  // offline the electric sheep is not there at all, saved readings included
  const sheep = useInterpretation({
    id: dream.id,
    stored: dream.interpretation,
    enabled: sheepOn && online && !isEdit,
    interpret: interpretDream,
    forget: forgetDreamInterpretation,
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
    setFormValues(dream)
    onChangeEdit?.(e ? dream.id : null)
    setEdit(e)
  }

  // off the dreams page a description is cut to three lines: "more…" only where it really is
  const descriptionRef = useRef<HTMLElement | null>(null)
  const [isCut, setCut] = useState(false)
  useEffect(() => {
    const text = descriptionRef.current
    if (text) setCut(text.scrollHeight > text.clientHeight + 1)
  }, [dream.description, link.linked, isEdit])

  useEffect(() => {
    if (edit !== undefined) {
      setEdit(edit)
    }
  }, [edit])

  return (
    <Fragment key={dream.id}>
      <Grid item ref={link.ref} xs={12}>
        {/* the sheep is the card's sibling, not its child: MUI's Card clips its overflow */}
        <div className="relative" data-card-expanded={link.linked && !isEdit ? "" : undefined}>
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
              <CardContent>
                <Typography
                  ref={descriptionRef}
                  variant="body1"
                  className={classnames("pre-wrap", !isDreamPage && !link.linked && "line-clamp")}
                >
                  {dream.description}
                </Typography>
                {!isDreamPage && (isCut || link.linked) && (
                  <MoreLess
                    expanded={link.linked}
                    onMore={link.expand}
                    onLess={link.fold}
                    className="mt-2"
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
                      label="edit dream"
                      onClick={() => changeEdit(true)}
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
        <InterpretationBubble
          kind="dream"
          gap={16}
          onSheepClick={onSheepClick}
          teaser={sheepCard.teaser && !isEdit ? <Teaser kind="dream" optedIn={sheepOn} /> : null}
          open={sheep.open}
          waiting={sheep.waiting}
          reading={sheep.reading}
          partial={sheep.partial}
          silence={sheep.silence}
          onForget={sheep.onForget}
        />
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
  // the day (and query) of the dreams page while the rows are its own: what opens on load is
  // decided once per key. Search passes none: nothing opens, the sheep rests
  loadKey?: string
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
  loadKey,
}: DreamListProps) => {
  const [editDreamId, setEditDreamId] = useState<number | null>(null)
  const user = useCurrentUser()
  const online = useOnlineStatus()
  const sheepOn = !!user?.electricSheep
  // one sheep per list, offline none at all
  const sheepCardProps = useSheepPlacement({
    cards: dreams.map((d) => ({
      id: d.id,
      hasReading: interpretationText(d.interpretation) !== null,
    })),
    optedIn: sheepOn,
    online,
    loadKey: isLoading ? undefined : loadKey,
  })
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
                sheepOn={sheepOn}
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
