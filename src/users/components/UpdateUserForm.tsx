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
import { linkedCardId } from "src/core/cardLink"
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
  CONSENT_VERSION,
  SETTINGS_HELP,
  SETTINGS_LABEL,
  SETTINGS_SHEEP,
  type SettingsHelpCard,
} from "src/electricSheep/copy"
import { AroundSpeechBubble } from "src/electricSheep/components/SpeechBubbleIcon"
import { TipSheep, useSheepMoved } from "src/electricSheep/components/TipSheep"
import { findCard } from "src/core/cards"
import { useCurrentUser } from "src/core/hooks/useCurrentUser"
import HourglassTopIcon from "@mui/icons-material/HourglassTop"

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
  initialValues: UseFormProps<z.infer<S>>["defaultValues"]
  onSuccess?: () => void
}

export function UpdateUserForm<S extends z.ZodType<any, any>>({
  onSuccess,
  ...props
}: UpdateUserFormProps<S>) {
  const router = useRouter()
  const session = useSession()
  const [updateUserMutation, { isLoading: isUpdateUserLoading }] = useMutation(updateUser)
  const [changePasswordMutation, { isLoading: isChangePasswordLoading }] =
    useMutation(changePassword)
  const [deleteUserMutation] = useMutation(deleteUser)
  const [deleteDialogVisibility, setDeleteDialogVisibility] = useState(false)
  const [editForm, setEditForm] = useState<FormType | null>(null)
  const user = useCurrentUser()
  // whether the electric sheep card's box was clicked since its pencil was (see onSubmit)
  const consentClicked = useRef(false)

  // Every card submits the whole user row as this tab loaded it. The electric sheep opt-in is
  // consent, so only its own card sends it, and only after a click on its box in that edit
  // (`withConsent`): a tab opened before the box was unticked elsewhere still shows it ticked, and
  // must not tick it again by saving another card or that card untouched (unticking and ticking it
  // again is a click: that counts). updateUser keeps the stored value when the field is missing.
  async function onSubmit(values: z.TypeOf<S>, closeForm: () => void, withConsent = false) {
    const { electricSheep, ...rest } = values
    try {
      await updateUserMutation(
        // with the wording the box was clicked under: the label this tab shows
        withConsent ? { ...rest, electricSheep, electricSheepConsent: CONSENT_VERSION } : rest
      )
      onSuccess?.()
      closeForm()
    } catch (error: any) {
      if (error.code === "P2002" && error.meta?.target?.includes("username")) {
        // This error comes from Prisma
        return { username: "This username is already being used" }
      } else {
        return { [FORM_ERROR]: error.toString() }
      }
    }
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

  function onClickEdit(newFormType: FormType | null, currentFormType: FormType | null) {
    if (currentFormType) {
      ;(document.getElementById(currentFormType) as HTMLFormElement).reset()
    }
    if (newFormType === "electric-sheep") consentClicked.current = false
    setEditForm(newFormType)
  }

  // A link to a card (`/settings?id=<its form's id>`) opens it in edit mode right away, as its
  // pencil does, and scrolls to it: the next step here is ticking a box, and nothing is saved
  // until Update. ("Your data" has no form: it is a LinkedCard, and only expands.)
  const linked = router.isReady ? linkedCardId(router.query) : null
  // the card a link has moved the sheep to, if any. On this page the sheep never gives a tip: it
  // stands under that card and says what the card is for (maintainer, 2026-12-10)
  const movedTo = useSheepMoved((id) => !!findCard("settings", id))
  const sheepUnder = (card: SettingsHelpCard) =>
    movedTo === card && (
      <TipSheep
        gap={12}
        shifted
        className="mb-3"
        fixed
        first={<Typography variant="body2">{SETTINGS_HELP[card]}</Typography>}
      />
    )
  useEffect(() => {
    const form = FORM_TYPES.find((type) => type === linked)
    if (!form) return
    if (form === "electric-sheep") consentClicked.current = false
    setEditForm(form)
    document.getElementById(form)?.scrollIntoView({ behavior: "smooth" })
  }, [linked])

  return (
    <Fragment>
      <Form<S>
        id="user"
        {...props}
        onSubmit={(values) => onSubmit(values, () => setEditForm(null))}
        onAfterReset={() => setEditForm(null)}
      >
        <Card
          className={`mb-3 transition-margin translate-x-0 translate-y-0 transform-gpu ${
            editForm !== "user" ? "bg-mui-secondary-light" : "-mx-4"
          }`}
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
          try {
            await changePasswordMutation(values)
            onSuccess?.()
            setEditForm(null)
            return { [FORM_RESET]: true }
          } catch (error: any) {
            if (error.name === "WrongCurrentPasswordError") {
              return { currentPassword: "Wrong Password" }
            }
            return { [FORM_ERROR]: error.toString() }
          }
        }}
        onAfterReset={() => setEditForm(null)}
      >
        <Card
          className={`mb-3 transition-margin translate-x-0 translate-y-0 transform-gpu ${
            editForm !== "change-password" ? "bg-mui-secondary-light" : "-mx-4"
          }`}
        >
          <CardHeader title="Change Password" className="pb-0" component="h2" />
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
        {...props}
        onSubmit={(values) => onSubmit(values, () => setEditForm(null))}
        onAfterReset={() => setEditForm(null)}
      >
        <Card
          className={`mb-3 transition-all ${
            editForm !== "symbols" ? "bg-mui-secondary-light" : "-mx-4 px-4"
          }`}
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
        {...props}
        onSubmit={(values) => onSubmit(values, () => setEditForm(null))}
        onAfterReset={() => setEditForm(null)}
      >
        <Card
          className={`mb-3 transition-margin translate-x-0 translate-y-0 transform-gpu ${
            editForm !== "bedtime" ? "bg-mui-secondary-light" : "-mx-4"
          }`}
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
        {...props}
        onSubmit={(values) => onSubmit(values, () => setEditForm(null))}
        onAfterReset={() => setEditForm(null)}
      >
        <Card
          className={`mb-3 transition-margin translate-x-0 translate-y-0 transform-gpu ${
            editForm !== "advanced-charting" ? "bg-mui-secondary-light" : "-mx-4"
          }`}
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
        {...props}
        // a change bubbling up from the box, this card's only field (a reset fires none)
        onChange={() => {
          consentClicked.current = true
        }}
        onSubmit={(values) => onSubmit(values, () => setEditForm(null), consentClicked.current)}
        onAfterReset={() => setEditForm(null)}
      >
        <Card
          className={`mb-3 transition-margin translate-x-0 translate-y-0 transform-gpu ${
            editForm !== "electric-sheep" ? "bg-mui-secondary-light" : "-mx-4"
          }`}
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
                  <Link href={Routes.PrivacyPolicyPage()}>Privacy Policy</Link>.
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
      {/* the sheep's usual spot here, and where a link to this card leaves it: it says what the
          box above switches on, and never a tip (a click on it does nothing). It stays while the
          card above is edited. A link to another card moves it there (the line after each form
          above), where it says what that card is for */}
      {(movedTo === null || movedTo === "electric-sheep") && (
        <TipSheep
          gap={12}
          className="mb-3"
          shifted={editForm === "electric-sheep"}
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
          says: <Typography variant="body2">{SETTINGS_HELP["your-data"]}</Typography>,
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
        deleteButton="Yes, Delete Account"
      />
    </Fragment>
  )
}
