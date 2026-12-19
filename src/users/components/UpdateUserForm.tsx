import classnames from "src/utils/classnames"
import Link from "next/link"
import { useRouter } from "next/router"
import { useSession } from "src/auth/client"
import { useMutation } from "src/core/rpc-client"
import { forgetDeviceData } from "src/core/offline/deviceData"
import { showOfflineNotice } from "src/core/offline/offlineNotice"
import { Routes } from "src/routes"
import { Form, FormProps } from "src/core/components/Form"
import { LabeledTextField } from "src/core/components/LabeledTextField"
import { SymbolsRadioList } from "src/core/components/SymbolsRadioList"
import { LabeledIconButton } from "src/core/components/LabeledIconButton"
import React, { Fragment, useEffect, useRef, useState } from "react"
import { EXPANDED, linkedCardId, withCard } from "src/core/cardLink"
import { whenVisible } from "src/core/whenVisible"
import { LinkedCard } from "src/core/components/LinkedCard"
import { Typography, FormControlLabel, Box } from "@mui/material"
import { z } from "zod"

import { Button, Card, CardActions, CardContent, CardHeader, Grid } from "@mui/material"
import { deleteUser } from "src/users/client"
import { ExportDreams } from "src/settings/components/ExportDreams"
import { FORM_RESET, FORM_ERROR } from "src/core/components/Form"
import { updateUser } from "src/users/client"
import { CheckboxField } from "src/core/components/CheckboxField"
import { ChangePassword } from "src/auth/validations"
import { changePassword } from "src/auth/client-mutations"
import { UseFormProps } from "react-hook-form"
import DeletionConfirmationDialog from "src/core/components/DeletionConfirmationDIalog"
import { deleteFolder } from "src/core/components/FileUpload/hooks"
import {
  SETTINGS_HELP,
  SETTINGS_LABEL,
  SETTINGS_SHEEP,
  type SettingsHelpCard,
} from "src/electricSheep/copy"
import { AroundSpeechBubble } from "src/electricSheep/components/SpeechBubbleIcon"
import { TipLine, TipSheep, useSheepMoved } from "src/electricSheep/components/TipSheep"
import { usePageView } from "src/electricSheep/pageView"
import { findCard } from "src/core/cards"
import { useCurrentUser } from "src/core/hooks/useCurrentUser"
import HourglassTopIcon from "@mui/icons-material/HourglassTop"
import { featuresSwitchedOn, track } from "src/core/analytics"
import { settingsPayload, type SettingsForm } from "src/users/settingsPayload"

const FORM_TYPES = [
  "user",
  "change-password",
  "symbols",
  "bedtime",
  "advanced-charting",
  "electric-sheep",
] as const
type FormType = typeof FORM_TYPES[number]

export interface UpdateUserFormProps<S extends z.ZodType<any, any>> extends Partial<FormProps<S>> {
  // the user's row as the server has it now: the page hands over every new answer
  initialValues: UseFormProps<z.infer<S>>["defaultValues"]
  // after a save went through: the page asks the server again for what the save changed, and
  // the card closes once that is in
  onSuccess?: () => void | Promise<void>
  // how many saves the page has seen. A form reads its values once, when it mounts, so after a
  // save every card's form is made anew from the row as the server now has it: what a full
  // reload did until 2026-12-19 (a tick the server did not take shows unticked again, and a
  // card changed in another tab shows what is stored)
  saves?: number
}

export function UpdateUserForm<S extends z.ZodType<any, any>>({
  onSuccess,
  saves = 0,
  ...props
}: UpdateUserFormProps<S>) {
  const router = useRouter()
  const session = useSession()
  const [updateUserMutation, { isLoading: isUpdateUserSending }] = useMutation(updateUser)
  // a save is the request and the page's refresh after it: the buttons wait for both
  const [settling, setSettling] = useState(false)
  const isUpdateUserLoading = isUpdateUserSending || settling
  const [changePasswordMutation, { isLoading: isChangePasswordSending }] =
    useMutation(changePassword)
  // the password card waits for the same two: once the change is answered its fields still hold
  // the old current password, and a second Update would be refused as a wrong one
  const isChangePasswordLoading = isChangePasswordSending || settling
  const [deleteUserMutation] = useMutation(deleteUser)
  const [deleteDialogVisibility, setDeleteDialogVisibility] = useState(false)
  const [editForm, setEditForm] = useState<FormType | null>(null)
  const user = useCurrentUser()
  // whether the electric sheep card's box was clicked since its pencil was (see onSubmit)
  const consentClicked = useRef(false)

  // A card sends its own fields and nothing of another card's (`settingsPayload`): its form holds
  // the whole row as it was when the form was made, and a card that sent all of that would put
  // the other cards' fields back to what they were then. updateUser keeps what is stored for
  // whatever is left out. The electric sheep opt-in is consent, so even its own card sends it
  // only after a click on its box in that edit (`withConsent`): a tab opened before the box was
  // unticked elsewhere still shows it ticked, and must not tick it again by an untouched Update
  // (unticking and ticking it again is a click: that counts), and it goes with the wording the
  // box was clicked under, the label this tab shows.
  async function onSubmit(
    form: SettingsForm,
    values: z.TypeOf<S>,
    closeForm: () => void,
    withConsent = false
  ) {
    const stored = props.initialValues as { id: number }
    const payload = settingsPayload(form, stored, values, withConsent)
    setSettling(true)
    try {
      await updateUserMutation(payload)
    } catch (error: any) {
      setSettling(false)
      if (error.code === "P2002" && error.meta?.target?.includes("username")) {
        // This error comes from Prisma
        return { username: "This username is already being used" }
      } else {
        return { [FORM_ERROR]: error.toString() }
      }
    }
    // a switch counts once it is saved on: the opt-in only with a click on its box
    for (const feature of featuresSwitchedOn(user, payload)) track({ name: "feature_on", feature })
    try {
      // saved. The page takes it from here (the rest of the app learns of the change, and the
      // cards are made anew from the stored row); the card closes on what the server has
      await onSuccess?.()
    } finally {
      setSettling(false)
    }
    closeForm()
  }

  async function onDelete() {
    // captured first: the session, and the cookie carrying this id, die with the account
    const userId = session.userId
    await deleteFolder()
    // deleteUser resolves false instead of throwing when its transaction or the session revoke
    // fails: the account still exists then, and so must the device copy of its dreams
    const deleted = await deleteUserMutation()
    setDeleteDialogVisibility(false)
    if (!deleted) {
      showOfflineNotice({ kind: "deleteFailed" })
      return
    }
    // the account is gone from the server, so the device must not keep a copy of its dreams: the
    // offline journal snapshot, dreams still waiting to sync, the worker's page cache
    forgetDeviceData(userId)
    router.push(Routes.Home())
  }

  // A link to a card (`/settings?id=<its form's id>`) opens it in edit mode right away, as its
  // pencil does, and scrolls to it: the next step here is ticking a box, and nothing is saved
  // until Update. ("Your data" has no form: it is a LinkedCard, and only expands.)
  const linked = router.isReady ? linkedCardId(router.query) : null

  // The pencil opens its card and names it in the address, in place: the sheep comes over, as it
  // does for a dream's or a symbol's pencil (maintainer, 2026-12-11), and says what the card is
  // for.
  function onClickEdit(newFormType: FormType | null, currentFormType: FormType | null) {
    if (currentFormType) {
      ;(document.getElementById(currentFormType) as HTMLFormElement).reset()
    }
    if (newFormType === "electric-sheep") consentClicked.current = false
    setEditForm(newFormType)
    if (newFormType && newFormType !== linked)
      void router.replace(
        { pathname: router.pathname, query: withCard(router.query, newFormType) },
        undefined,
        { shallow: true, scroll: false }
      )
  }

  // the card a link or a pencil has moved the sheep to, if any. On this page the sheep never
  // gives a tip: it stands under that card and says what the card is for (maintainer, 2026-12-10)
  const movedTo = useSheepMoved((id) => !!findCard("settings", id))
  // The card the sheep stands under, its usual spot (the Electric sheep card) included, is as
  // wide as a card in edit mode, as on every page (maintainer, 2026-12-11). White is for edit
  // mode only: the sheep's card stays grey until its pencil is clicked.
  const sheepAt = movedTo ?? "electric-sheep"
  // what a typed message says of where the sheep stands (pageView.ts): this card, by its slug
  usePageView("settingsCard", { site: { id: sheepAt, linked: movedTo !== null } })
  const cardLook = (form: FormType) =>
    classnames(
      editForm !== form && "bg-mui-secondary-light",
      (editForm === form || sheepAt === form) && EXPANDED
    )
  const sheepUnder = (card: SettingsHelpCard) =>
    movedTo === card && (
      <TipSheep
        gap={12}
        shifted
        className="mb-3"
        fixed
        first={<TipLine tip={SETTINGS_HELP[card]} />}
      />
    )
  useEffect(() => {
    const form = FORM_TYPES.find((type) => type === linked)
    // Its own pencil has opened it already, where the click was: nothing to scroll to, and
    // nothing to undo (the address arrives a moment after the click, and a box ticked in
    // between has to count)
    if (!form || form === editForm) return undefined
    if (form === "electric-sheep") consentClicked.current = false
    setEditForm(form)
    // in a tab that is not looked at (a link opened in a new tab) once it is
    return whenVisible(() => document.getElementById(form)?.scrollIntoView({ behavior: "smooth" }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linked])

  return (
    <Fragment>
      <Form<S>
        id="user"
        key={`user-${saves}`}
        {...props}
        onSubmit={(values) => onSubmit("user", values, () => setEditForm(null))}
        onAfterReset={() => setEditForm(null)}
      >
        <Card
          className={classnames(
            "mb-3 transition-margin translate-x-0 translate-y-0 transform-gpu",
            cardLook("user")
          )}
        >
          <CardHeader title="Account" className="pb-0" component="h2" />
          <CardContent>
            <Grid container spacing={2}>
              <Grid item xs={12}>
                <LabeledTextField name="email" label="email" disabled fullWidth />
              </Grid>

              <Grid item xs={12}>
                <LabeledTextField
                  name="username"
                  label="username"
                  placeholder="username"
                  inputLabelProps={{ shrink: true, disableAnimation: true }}
                  fullWidth
                  disabled={editForm !== "user"}
                  className="translate-x-0 translate-y-0 transform-gpu"
                />
              </Grid>
            </Grid>
          </CardContent>
          <CardActions
            className={`p-4 flex-column ${editForm === "user" ? "xsmax:block flex" : "flex"}`}
          >
            <Box
              className={`flex-row flex-wrap grow overflow-hidden ${
                editForm === "user" ? "xsmax:mb-4 mb-0" : "mb-0"
              }`}
            >
              <Button
                onClick={() => setDeleteDialogVisibility(true)}
                disabled={editForm !== "user"}
                className="mr-auto"
              >
                <span className="lucidicon-trash mr-2"></span> Delete account
              </Button>
            </Box>
            {editForm === "user" && (
              <Box className="flex flex-row ml-0">
                <Button type="reset" form="user" className="ml-auto" disabled={isUpdateUserLoading}>
                  Cancel
                </Button>
                <Button
                  color="primary"
                  variant="contained"
                  type="submit"
                  form="user"
                  disabled={isUpdateUserLoading}
                  className={`w-auto transition-all ease-in-out duration-300 ${
                    isUpdateUserLoading ? "max-w-[113px]" : "max-w-[89px]"
                  }`}
                  endIcon={isUpdateUserLoading && <HourglassTopIcon className="opacity-50" />}
                >
                  Update
                </Button>
              </Box>
            )}
            {editForm !== "user" && (
              <LabeledIconButton
                color="primary"
                label="edit account"
                onClick={() => onClickEdit("user", editForm)}
                className="ml-4"
              >
                <span className="lucidicon-pencil"></span>
              </LabeledIconButton>
            )}
          </CardActions>
        </Card>
      </Form>
      {sheepUnder("user")}

      <Form
        id="change-password"
        schema={ChangePassword}
        initialValues={{ currentPassword: "", password: "", passwordConfirmation: "" }}
        onSubmit={async (values) => {
          setSettling(true)
          try {
            await changePasswordMutation(values)
            await onSuccess?.()
            setEditForm(null)
            return { [FORM_RESET]: true }
          } catch (error: any) {
            if (error.name === "WrongCurrentPasswordError") {
              return { currentPassword: "Wrong password" }
            }
            return { [FORM_ERROR]: error.toString() }
          } finally {
            setSettling(false)
          }
        }}
        onAfterReset={() => setEditForm(null)}
      >
        <Card
          className={classnames(
            "mb-3 transition-margin translate-x-0 translate-y-0 transform-gpu",
            cardLook("change-password")
          )}
        >
          <CardHeader title="Change password" className="pb-0" component="h2" />
          <CardContent>
            {editForm === "change-password" && (
              <Grid container spacing={2}>
                <Grid item xs={12}>
                  <LabeledTextField
                    name="currentPassword"
                    label="current password"
                    placeholder="current password"
                    type="password"
                    inputLabelProps={{ shrink: true, disableAnimation: true }}
                    fullWidth
                    className="translate-x-0 translate-y-0 transform-gpu"
                  />
                </Grid>

                <Grid item xs={12}>
                  <LabeledTextField
                    name="password"
                    label="new password"
                    placeholder="new password"
                    type="password"
                    // className="rounded-top"
                    inputProps={{ sx: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 } }}
                    inputLabelProps={{ shrink: true, disableAnimation: true }}
                    fullWidth
                    className="translate-x-0 translate-y-0 transform-gpu"
                  />
                  <LabeledTextField
                    name="passwordConfirmation"
                    label="confirm new password"
                    placeholder="confirm new password"
                    type="password"
                    // className="rounded-bottom"
                    inputProps={{
                      sx: { borderTopLeftRadius: 0, borderTopRightRadius: 0, marginTop: "-1px" },
                    }}
                    inputLabelProps={{ shrink: true, disableAnimation: true }}
                    fullWidth
                    className="translate-x-0 translate-y-0 transform-gpu"
                  />
                </Grid>
              </Grid>
            )}
          </CardContent>
          <CardActions className="p-4">
            {editForm === "change-password" && (
              <Fragment>
                <Button
                  type="reset"
                  form="change-password"
                  className="ml-auto"
                  disabled={isChangePasswordLoading}
                >
                  Cancel
                </Button>
                <Button
                  color="primary"
                  variant="contained"
                  type="submit"
                  form="change-password"
                  disabled={isChangePasswordLoading}
                  className={`w-auto transition-all ease-in-out duration-300 ${
                    isChangePasswordLoading ? "max-w-[113px]" : "max-w-[89px]"
                  }`}
                  endIcon={isChangePasswordLoading && <HourglassTopIcon className="opacity-50" />}
                >
                  Update
                </Button>
              </Fragment>
            )}
            {editForm !== "change-password" && (
              <LabeledIconButton
                color="primary"
                label="change password"
                onClick={() => onClickEdit("change-password", editForm)}
                className="ml-auto"
              >
                <span className="lucidicon-pencil"></span>
              </LabeledIconButton>
            )}
          </CardActions>
        </Card>
      </Form>
      {sheepUnder("change-password")}

      <Form<S>
        id="symbols"
        key={`symbols-${saves}`}
        {...props}
        onSubmit={(values) => onSubmit("symbols", values, () => setEditForm(null))}
        onAfterReset={() => setEditForm(null)}
      >
        <Card
          // edited, its picker reaches the card's edges: the card takes the padding instead
          className={classnames(
            "mb-3 transition-all",
            cardLook("symbols"),
            editForm === "symbols" && "px-4"
          )}
        >
          <CardHeader
            title="Predefined symbols"
            component="h2"
            className={classnames("pb-0", editForm !== "symbols" ? "" : "-mx-4")}
          />
          <CardContent>
            {/* what the built-in symbols are for, on the resting card too (the picker's own label,
                how to pick them, shows only while the card is edited). Greyed like a disabled
                label until then, as the other cards' first sentences are; the link keeps its
                colour. In edit mode the card is 16px wider on both sides: -mx-4, like that label */}
            <Typography
              variant="body1"
              className={classnames("mb-4", editForm !== "symbols" ? "text-black/[.38]" : "-mx-4")}
            >
              These built-in symbols are only examples, for an easier start and for the fun of it
              (nobody expects you to dream of Dracula), though some may fit your nights well. The
              real power lies in your own symbols, which you create on the{" "}
              <Link href={Routes.SymbolsPage()}>Symbols page</Link> or on the fly while writing a
              dream.
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12}>
                <SymbolsRadioList isDisabled={editForm !== "symbols"} />
              </Grid>
            </Grid>
          </CardContent>
          <CardActions
            className={classnames(
              "p-4 flex-column transition-all block sm:flex",
              editForm !== "symbols" ? "" : "px-0"
            )}
          >
            <Typography
              variant="body1"
              className={classnames(
                "text-black mb-4 sm:mb-0",
                editForm !== "symbols" ? "opacity-40" : "opacity-60"
              )}
            >
              <small>
                1 - most icons used in dreamingsheep are from{" "}
                <Link href="https://thenounproject.com/">thenounproject.com</Link>
              </small>
            </Typography>
            {editForm === "symbols" && (
              <Box className="flex flex-row ml-auto">
                <Button
                  type="reset"
                  form="symbols"
                  className="ml-auto"
                  disabled={isUpdateUserLoading}
                >
                  Cancel
                </Button>
                <Button
                  color="primary"
                  variant="contained"
                  type="submit"
                  form="symbols"
                  disabled={isUpdateUserLoading}
                  className={`w-auto transition-all ease-in-out duration-300 ${
                    isUpdateUserLoading ? "max-w-[113px]" : "max-w-[89px]"
                  }`}
                  endIcon={isUpdateUserLoading && <HourglassTopIcon className="opacity-50" />}
                >
                  Update
                </Button>
              </Box>
            )}
            {editForm !== "symbols" && (
              <Box className="flex flex-row ml-auto">
                <LabeledIconButton
                  color="primary"
                  label="edit predefined symbols"
                  onClick={() => onClickEdit("symbols", editForm)}
                  className="ml-auto"
                >
                  <span className="lucidicon-pencil"></span>
                </LabeledIconButton>
              </Box>
            )}
          </CardActions>
        </Card>
      </Form>
      {sheepUnder("symbols")}

      <Form<S>
        id="bedtime"
        key={`bedtime-${saves}`}
        {...props}
        onSubmit={(values) => onSubmit("bedtime", values, () => setEditForm(null))}
        onAfterReset={() => setEditForm(null)}
      >
        <Card
          className={classnames(
            "mb-3 transition-margin translate-x-0 translate-y-0 transform-gpu",
            cardLook("bedtime")
          )}
        >
          <CardHeader title="Bedtime/Wake-up time" className="pb-0" component="h2" />
          <CardContent>
            <FormControlLabel
              disabled={editForm !== "bedtime"}
              control={<CheckboxField name="trackSleepingTime" />}
              label="Opt-in for bedtime/wake-up time for a sleep chart on the Stats page (the future-feature has arrived)."
            />
          </CardContent>
          <CardActions className="p-4">
            {editForm === "bedtime" && (
              <Fragment>
                <Button
                  type="reset"
                  form="bedtime"
                  className="ml-auto"
                  disabled={isUpdateUserLoading}
                >
                  Cancel
                </Button>
                <Button
                  color="primary"
                  variant="contained"
                  type="submit"
                  form="bedtime"
                  disabled={isUpdateUserLoading}
                  className={`w-auto transition-all ease-in-out duration-300 ${
                    isUpdateUserLoading ? "max-w-[113px]" : "max-w-[89px]"
                  }`}
                  endIcon={isUpdateUserLoading && <HourglassTopIcon className="opacity-50" />}
                >
                  Update
                </Button>
              </Fragment>
            )}
            {editForm !== "bedtime" && (
              <LabeledIconButton
                color="primary"
                label="edit bedtime/wake-up time"
                onClick={() => onClickEdit("bedtime", editForm)}
                className="ml-auto"
              >
                <span className="lucidicon-pencil"></span>
              </LabeledIconButton>
            )}
          </CardActions>
        </Card>
      </Form>
      {sheepUnder("bedtime")}

      <Form<S>
        id="advanced-charting"
        key={`advanced-charting-${saves}`}
        {...props}
        onSubmit={(values) => onSubmit("advanced-charting", values, () => setEditForm(null))}
        onAfterReset={() => setEditForm(null)}
      >
        <Card
          className={classnames(
            "mb-3 transition-margin translate-x-0 translate-y-0 transform-gpu",
            cardLook("advanced-charting")
          )}
        >
          <CardHeader title="Advanced charting" className="pb-0" component="h2" />
          <CardContent>
            <FormControlLabel
              disabled={editForm !== "advanced-charting"}
              control={<CheckboxField name="advancedCharting" />}
              label="Opt-in for advanced charting on the Stats page (interactive charts)."
            />
          </CardContent>
          <CardActions className="p-4">
            {editForm === "advanced-charting" && (
              <Fragment>
                <Button
                  type="reset"
                  form="advanced-charting"
                  className="ml-auto"
                  disabled={isUpdateUserLoading}
                >
                  Cancel
                </Button>
                <Button
                  color="primary"
                  variant="contained"
                  type="submit"
                  form="advanced-charting"
                  disabled={isUpdateUserLoading}
                  className={`w-auto transition-all ease-in-out duration-300 ${
                    isUpdateUserLoading ? "max-w-[113px]" : "max-w-[89px]"
                  }`}
                  endIcon={isUpdateUserLoading && <HourglassTopIcon className="opacity-50" />}
                >
                  Update
                </Button>
              </Fragment>
            )}
            {editForm !== "advanced-charting" && (
              <LabeledIconButton
                color="primary"
                label="edit advanced charting"
                onClick={() => onClickEdit("advanced-charting", editForm)}
                className="ml-auto"
              >
                <span className="lucidicon-pencil"></span>
              </LabeledIconButton>
            )}
          </CardActions>
        </Card>
      </Form>
      {sheepUnder("advanced-charting")}

      <Form<S>
        id="electric-sheep"
        key={`electric-sheep-${saves}`}
        {...props}
        // a change bubbling up from the box, this card's only field (a reset fires none)
        onChange={() => {
          consentClicked.current = true
        }}
        onSubmit={(values) =>
          onSubmit("electric-sheep", values, () => setEditForm(null), consentClicked.current)
        }
        onAfterReset={() => setEditForm(null)}
      >
        <Card
          className={classnames(
            "mb-3 transition-margin translate-x-0 translate-y-0 transform-gpu",
            cardLook("electric-sheep")
          )}
        >
          <CardHeader title="Electric sheep" className="pb-0" component="h2" />
          <CardContent>
            <FormControlLabel
              disabled={editForm !== "electric-sheep"}
              control={<CheckboxField name="electricSheep" />}
              className="items-start"
              slotProps={{ typography: { className: "pt-[9px]" } }}
              label={
                <Fragment>
                  {SETTINGS_LABEL.before}
                  <strong>{SETTINGS_LABEL.never}</strong>
                  {SETTINGS_LABEL.after} More in the{" "}
                  <Link href={Routes.PrivacyPolicyPage()}>Privacy policy</Link>.
                </Fragment>
              }
            />
          </CardContent>
          <CardActions className="p-4">
            {editForm === "electric-sheep" && (
              <Fragment>
                <Button
                  type="reset"
                  form="electric-sheep"
                  className="ml-auto"
                  disabled={isUpdateUserLoading}
                >
                  Cancel
                </Button>
                <Button
                  color="primary"
                  variant="contained"
                  type="submit"
                  form="electric-sheep"
                  disabled={isUpdateUserLoading}
                  className={`w-auto transition-all ease-in-out duration-300 ${
                    isUpdateUserLoading ? "max-w-[113px]" : "max-w-[89px]"
                  }`}
                  endIcon={isUpdateUserLoading && <HourglassTopIcon className="opacity-50" />}
                >
                  Update
                </Button>
              </Fragment>
            )}
            {editForm !== "electric-sheep" && (
              <LabeledIconButton
                color="primary"
                label="edit electric sheep"
                onClick={() => onClickEdit("electric-sheep", editForm)}
                className="ml-auto"
              >
                <span className="lucidicon-pencil"></span>
              </LabeledIconButton>
            )}
          </CardActions>
        </Card>
      </Form>
      {/* the sheep's usual spot here, and where a link to this card or its pencil leaves it: it
          says what the box above switches on, and never a tip (a click on it does nothing). The
          card above is the wide one for as long. A link to another card, or that card's pencil,
          moves it there (the line after each form above), where it says what that card is for */}
      {sheepAt === "electric-sheep" && (
        <TipSheep
          gap={12}
          className="mb-3"
          shifted
          fixed
          first={
            <Typography variant="body2">
              <AroundSpeechBubble
                copy={user?.electricSheep ? SETTINGS_SHEEP.on : SETTINGS_SHEEP.off}
              />
            </Typography>
          }
        />
      )}

      <LinkedCard
        id="your-data"
        className="bg-mui-secondary-light"
        // the last card has no margin under it: the sheep brings its own gap
        sheep={{
          gap: 12,
          className: "mt-3",
          says: <TipLine tip={SETTINGS_HELP["your-data"]} />,
        }}
      >
        <CardHeader title="Your data" className="pb-0" component="h2" />
        <CardContent>
          <ExportDreams />
        </CardContent>
      </LinkedCard>

      <DeletionConfirmationDialog
        open={deleteDialogVisibility}
        title="Delete account"
        message="This action will delete your account with all your dreams and symbols. You would have
        to sign up again if you decide to do so. Are you sure?"
        onCancel={() => setDeleteDialogVisibility(false)}
        onDelete={onDelete}
        deleteButton="Yes, delete account"
      />
    </Fragment>
  )
}
