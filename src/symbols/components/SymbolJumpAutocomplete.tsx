import classnames from "src/utils/classnames"
import { getQueryClient, useQuery } from "src/core/rpc-client"
import { useRouter } from "next/router"
import { Routes } from "src/routes"
import {
  Autocomplete,
  Box,
  Checkbox,
  FormControlLabel,
  Paper,
  TextField,
  Typography,
} from "@mui/material"
import { Symbol } from "db"
import React from "react"
import { useCurrentUser } from "src/core/hooks/useCurrentUser"
import { useOnlineStatus } from "src/core/offline/onlineStatus"
import { AUTOCOMPLETE_SYMBOLS_QUERY_KEY } from "src/core/offline/persistedQueries"
import { getAutocompleteSymbols } from "src/symbols/client"

interface SymbolJumpAutocompleteProps {
  customOnly: boolean
  onCustomOnlyChange: (checked: boolean) => void
}

// quick jump on the paginated Symbols page: picking a symbol navigates to
// /symbols?id=<id>, which resolves its page and expands the card — the same
// flow as following a symbol link from a dream. The "custom only"
// checkbox hides the opted-in predefined/built-in symbols from the list below,
// and from these options too — a jump target must exist in the filtered list,
// or its page position could never resolve
export const SymbolJumpAutocomplete = ({
  customOnly,
  onCustomOnlyChange,
}: SymbolJumpAutocompleteProps) => {
  const user = useCurrentUser()
  const router = useRouter()
  const online = useOnlineStatus()
  // the explicit key must include the filter, or toggling it would serve stale options
  const queryKey = [AUTOCOMPLETE_SYMBOLS_QUERY_KEY, customOnly]
  const hasCached = !!getQueryClient().getQueryData(queryKey)
  // offline and never cached on this device: no options (and no "Loading…") instead of a crash —
  // the list below carries the notice
  const [symbolsResult, { isLoading }] = useQuery(
    getAutocompleteSymbols,
    {
      orderBy: { name: "asc" },
      where: customOnly
        ? { authorId: user?.id }
        : { OR: [{ relatedTo: { some: { id: user?.id } } }, { authorId: user?.id }] },
      take: 200,
    },
    { queryKey, enabled: online || hasCached }
  )
  const symbols = symbolsResult?.symbols ?? []

  return (
    <Paper className="mb-14 p-2 px-[14px] flex flex-wrap items-center">
      <Autocomplete
        className="grow min-w-48"
        options={symbols as Symbol[]}
        autoHighlight
        handleHomeEndKeys
        loading={isLoading && online}
        // stays empty after a pick — it's a navigation box, not a filter
        value={null}
        blurOnSelect
        clearOnBlur
        forcePopupIcon={false}
        getOptionLabel={(option: Symbol) => option.name}
        isOptionEqualToValue={(option: Symbol, value: Symbol) => option.id === value.id}
        renderOption={(props, option) => (
          // props carries MUI's own option className — spread first, then merge. The key is the
          // symbol's id, not MUI's (the label): two symbols can share a name (SymbolsAutocomplete)
          <Box
            component="li"
            {...props}
            key={option.id}
            className={classnames("[&>span]:mr-4 [&>span]:shrink-0", props.className)}
          >
            {option.icon ? (
              <span className={option.icon} />
            ) : (
              <span className="lucidicon lucidicon-tag"></span>
            )}
            {option.name}
          </Box>
        )}
        onChange={(_, symbol) => {
          if (symbol) {
            // scroll: false — the SymbolCard smooth-scrolls itself into view; the default
            // scroll-to-top would stomp it when the symbol is already on the current page
            router.push(Routes.SymbolsPage({ id: symbol.id }), undefined, { scroll: false })
          }
        }}
        renderInput={(params) => (
          <TextField
            {...params}
            placeholder="type to find a symbol..."
            variant="standard"
            InputProps={{ ...params.InputProps, disableUnderline: true }}
          />
        )}
      />
      <FormControlLabel
        className="-ml-28 mr-0 whitespace-nowrap"
        control={
          <Checkbox
            size="small"
            checked={customOnly}
            onChange={(_, checked) => onCustomOnlyChange(checked)}
          />
        }
        label={<Typography variant="body2">custom only</Typography>}
      />
    </Paper>
  )
}

export default SymbolJumpAutocomplete
