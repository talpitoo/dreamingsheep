export { FORM_ERROR } from "src/core/components/Form"
import { z } from "zod"
import { Form, FormProps } from "src/core/components/Form"
import {
  Button,
  ButtonGroup,
  Collapse,
  InputBase,
  Paper,
  Box,
  InputBaseProps,
  Tooltip,
} from "@mui/material"
import { forwardRef, Fragment, PropsWithoutRef, Suspense, useEffect, useState } from "react"
import { FilterAlt, KeyboardArrowDown, Search } from "@mui/icons-material"
import ToggleButtonField from "src/core/components/ToggleButtonField"
import SymbolsAutocomplete from "./SymbolsAutocomplete"
import LoadingSpiral from "src/core/components/LoadingSpiral"
import {
  FAVORITE_ICONS,
  MOOD_ICONS,
  RECALL_ICONS,
  TIME_ICONS,
  TYPE_ICONS,
} from "src/core/helpers/icons"
import { Controller, useFormContext, UseFormProps } from "react-hook-form"
import { RangeButtons, RangeWindow } from "src/stats/components/RangeToggle"
import type { Range } from "src/stats/helpers/range"
import { searchesAtOnce } from "src/dreams/utils/searchAtOnce"

interface SearchKeywordFieldProps extends PropsWithoutRef<Omit<InputBaseProps, "variant">> {
  /** Field name. */
  name: string
}
export const SearchKeywordField = forwardRef<InputBaseProps, SearchKeywordFieldProps>(
  ({ name, ...props }, ref) => {
    const {
      control,
      formState: { isSubmitting },
    } = useFormContext()

    const controllerProps = { name, control }
    const keywordFieldProps: InputBaseProps = {
      ...props,
      disabled: isSubmitting,
      ...(props.disabled ? { InputProps: { disabled: true } } : {}),
    }

    return (
      <Controller
        {...controllerProps}
        render={({ field }) => <InputBase {...field} {...keywordFieldProps} />}
      />
    )
  }
)
SearchKeywordField.displayName = "SearchKeywordField"

// The time range, with Stats' own buttons and date pickers: the form's `range`, `from` and `to`
// values. "all" (the default) searches the whole journal.
function RangeField() {
  const { watch, setValue } = useFormContext()
  const range = (watch("range") || "all") as Range
  const custom = { from: (watch("from") as string) || "", to: (watch("to") as string) || "" }
  return (
    <Box className="mb-4">
      <RangeButtons
        range={range}
        custom={custom}
        onRange={(value) => setValue("range", value, { shouldDirty: true })}
      />
      <RangeWindow
        range={range}
        custom={custom}
        onCustom={(next) => {
          if (next.from !== undefined) setValue("from", next.from, { shouldDirty: true })
          if (next.to !== undefined) setValue("to", next.to, { shouldDirty: true })
        }}
        className="mt-4 p-4 shadow-none border border-solid border-black/[.23]"
      />
    </Box>
  )
}

// A filter applies as it is clicked, like on Stats (maintainer, 2026-12-11): the range, a toggle,
// a symbol picked or taken out, each with the words that are in the box at that moment. The
// words themselves wait for the search button (`searchesAtOnce`).
function SearchAtOnce({ onFilterChange }: { onFilterChange: (values: any) => void }) {
  const { watch } = useFormContext()
  useEffect(() => {
    const subscription = watch((values, { name }) => {
      if (searchesAtOnce(name, values)) onFilterChange(values)
    })
    return () => subscription.unsubscribe()
  }, [watch, onFilterChange])
  return null
}

const isExpanded = (openState: "expanded" | "condensed") => openState === "expanded"

export interface DreamSearchFormProps<S extends z.ZodType<any, any>> extends Partial<FormProps<S>> {
  initialValues: UseFormProps<z.infer<S>>["defaultValues"]
  /** a filter was changed (not the words): the values to search with, right away */
  onFilterChange?: (values: z.infer<S>) => void
}

export function DreamSearchForm<S extends z.ZodType<any, any>>({
  initialValues,
  onFilterChange,
  ...props
}: DreamSearchFormProps<S>) {
  const [openState, setState] = useState<"expanded" | "condensed">("condensed")

  function toggle() {
    setState((prev) => (isExpanded(prev) ? "condensed" : "expanded"))
  }

  useEffect(() => {
    if (initialValues?.c === "TRUE") {
      setState("condensed")
    }
  }, [initialValues])

  return (
    <Fragment>
      <Form<S> {...props} id="search-dream" initialValues={initialValues}>
        {onFilterChange && <SearchAtOnce onFilterChange={onFilterChange} />}
        <Paper className="mb-4 pl-[14px] flex items-center">
          {/* the 14px comes from the Paper, so no ml here — mr still spaces the buttons off */}
          <SearchKeywordField className="mr-2 flex-1" name="q" placeholder="Search..." />
          <ButtonGroup size="large">
            {/* below sm the word is hidden and only the icon shows: the name stays */}
            <Button
              variant="outlined"
              aria-label="filters"
              endIcon={<KeyboardArrowDown />}
              onClick={toggle}
            >
              <FilterAlt className="inline sm:hidden" />{" "}
              <Box className="hidden sm:inline">Filters</Box>
            </Button>
            {/* ButtonGroup hands each button its position through context, so a Tooltip around
                one keeps the group's corners */}
            <Tooltip title="search">
              <Button variant="contained" type="submit" form="search-dream" aria-label="search">
                <Search />
              </Button>
            </Tooltip>
          </ButtonGroup>
        </Paper>

        {/* Collapse (same animation as the stats page's advanced panel) keeps the fields
            mounted, so toggling never loses in-progress filter values */}
        <Collapse in={isExpanded(openState)}>
          <Paper className="mb-4 p-4">
            <RangeField />
            <ToggleButtonField
              label="favorite"
              name="favorite"
              exclusive={true}
              buttons={FAVORITE_ICONS}
              className="mb-4 flex-wrap"
            />
            <ToggleButtonField
              label="time"
              name="time"
              exclusive={false}
              buttons={TIME_ICONS}
              className="mb-4 flex-wrap"
            />
            <ToggleButtonField
              label="mood"
              name="mood"
              exclusive={false}
              buttons={MOOD_ICONS}
              className="mb-4 flex-wrap"
            />
            <ToggleButtonField
              label="recall"
              exclusive={false}
              name="recall"
              buttons={RECALL_ICONS}
              className="mb-4 flex-wrap"
            />
            <ToggleButtonField
              label="type"
              name="type"
              exclusive={false}
              buttons={TYPE_ICONS}
              className="mb-4 flex-wrap"
            />

            <Suspense fallback={<LoadingSpiral />}>
              <SymbolsAutocomplete />
            </Suspense>
          </Paper>
        </Collapse>
      </Form>
    </Fragment>
  )
}
