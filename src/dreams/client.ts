import type getDreamsResolver from "src/dreams/queries/getDreams"
import type getDreamResolver from "src/dreams/queries/getDream"
import type getDreamsByMonthResolver from "src/dreams/queries/getDreamsByMonth"
import type getDreamsGroupByResolver from "src/dreams/queries/getDreamsGroupBy"
import type createDreamResolver from "src/dreams/mutations/createDream"
import type updateDreamResolver from "src/dreams/mutations/updateDream"
import type deleteDreamResolver from "src/dreams/mutations/deleteDream"
import type interpretDreamResolver from "src/dreams/mutations/interpretDream"
import type forgetDreamInterpretationResolver from "src/dreams/mutations/forgetDreamInterpretation"
import { rpcMutation, rpcQuery } from "src/core/rpc-client"

export const getDreams = rpcQuery<typeof getDreamsResolver>("getDreams")
// the query key prefix of the dreams calendar's day jumps (a getDreams lookup asked under a key of
// its own, see DreamDayJumps), so whatever adds dreams behind a shown day can invalidate them too
export const DREAM_DAY_AROUND_KEY = "dreamDayAround"
export const getDream = rpcQuery<typeof getDreamResolver>("getDream")
export const getDreamsByMonth = rpcQuery<typeof getDreamsByMonthResolver>("getDreamsByMonth")
export const getDreamsGroupBy = rpcQuery<typeof getDreamsGroupByResolver>("getDreamsGroupBy")
export const createDream = rpcMutation<typeof createDreamResolver>("createDream")
export const updateDream = rpcMutation<typeof updateDreamResolver>("updateDream")
export const deleteDream = rpcMutation<typeof deleteDreamResolver>("deleteDream")
export const interpretDream = rpcMutation<typeof interpretDreamResolver>("interpretDream")
export const forgetDreamInterpretation = rpcMutation<typeof forgetDreamInterpretationResolver>(
  "forgetDreamInterpretation"
)
