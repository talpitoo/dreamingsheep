// Sends a transactional email straight through the Gmail API, server-side.
// This replaces the old /api/email/send HTTP route: there is no public endpoint,
// so only this server code (the signup / resend-code / forgot-password mutations)
// can send mail. The recipient, the fixed subject and the escaped body are the
// only things that reach the message, and nothing of them is logged.
import { google } from "googleapis"
import { EMAIL_SUBJECTS, renderEmail, type EmailData } from "./templates"

const getGmailClient = () => {
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    "https://developers.google.com/oauthplayground"
  )

  oauth2Client.setCredentials({
    refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
  })

  return google.gmail({ version: "v1", auth: oauth2Client })
}

// A header value can hold no newline, or it could smuggle extra headers.
const headerSafe = (value: string): string => value.replace(/[\r\n]+/g, " ").trim()

export const sendEmail = async <K extends keyof EmailData>(
  to: string,
  template: K,
  data: EmailData[K]
): Promise<string | null | undefined> => {
  const htmlContent = renderEmail(template, data)

  const message = [
    `To: ${headerSafe(to)}`,
    `From: dreamingsheep <${process.env.GMAIL_USER_MAIL || "meh@dreamingsheep.net"}>`,
    `Subject: ${EMAIL_SUBJECTS[template]}`,
    "MIME-Version: 1.0",
    "Content-Type: text/html; charset=utf-8",
    "",
    htmlContent,
  ].join("\n")

  return sendRawMessage(message)
}

// Hands one finished message (headers, an empty line, the body) to the Gmail API. Besides
// `sendEmail` above, only the notice script calls it (scripts/send-notice.ts), with a message
// `buildNoticeMessage` made.
export const sendRawMessage = async (message: string): Promise<string | null | undefined> => {
  const gmail = getGmailClient()
  const encodedMessage = Buffer.from(message)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "")

  const response = await gmail.users.messages.send({
    userId: "me",
    requestBody: { raw: encodedMessage },
  })

  return response.data.id
}
