import { useEffect } from "react"
import { useRouter } from "next/router"
import { dropAnswers, useConversation } from "src/electricSheep/conversationStore"

// A conversation with the electric sheep belongs to the page it was started on: arriving on any
// other page forgets it (in the tab's storage too), by a link of the app, a full load or Back.
// All of it but the answer whose own link led to this page: that one is this page's chat now
// (the `arrived` event). Mounted once for the whole app (_app), not with the sheep: a page
// without the tour (the 404 or an error page, whose sheep only shows the way back) is another
// page all the same, and Back from there must not find the chat again.
export default function ConversationPage(): null {
  const { pathname } = useRouter()
  const [conversation, dispatch] = useConversation()
  const leftBehind = conversation.page !== null && conversation.page !== pathname
  useEffect(() => {
    if (!leftBehind) return
    dropAnswers() // its answer, if one is still on its way, is nobody's now
    dispatch({ type: "arrived", page: pathname })
  }, [leftBehind, pathname, dispatch])
  return null
}
