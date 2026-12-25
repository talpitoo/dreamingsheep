// Transactional email templates, rendered on the server only.
// Every value that comes from a person (a name, a URL) is HTML-escaped before it
// goes into the markup, so it can never add markup of its own.

export type EmailData = {
  otp: { name: string; code: string }
  "reset-password": { name: string; url: string }
  welcome: { name: string; code: string }
}

// One fixed subject per template: a caller never chooses it, so nothing a person
// typed can reach the Subject header.
export const EMAIL_SUBJECTS: { [K in keyof EmailData]: string } = {
  otp: "Verification code",
  "reset-password": "Reset your password",
  welcome: "Long time no sleep?",
}

export const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")

// Every mail is a page with a stack in it. All but a notice with a picture have one thing on the
// stack: a column with the sheep, the title and what the mail says.
const page = (stack: string): string => `
<!doctype html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <title></title>
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style type="text/css">
    #outlook a { padding: 0; }
    body { margin: 0; padding: 0; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { border-collapse: collapse; mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    img { border: 0; height: auto; line-height: 100%; outline: none; text-decoration: none; -ms-interpolation-mode: bicubic; }
    p { display: block; margin: 13px 0; }
  </style>
</head>
<body style="word-spacing:normal;background-color:white;">
  <div style="background-color:white;">${stack}
  </div>
</body>
</html>
  `

// `room`: the column's padding above and below (a notice with a picture is several columns)
const column = (rows: string, room: string): string => `
    <div style="margin:0px auto;max-width:600px;">
      <table align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="width:100%;">
        <tbody>
          <tr>
            <td style="direction:ltr;font-size:0px;padding:${room};text-align:center;">
              <div class="mj-column-per-100 mj-outlook-group-fix" style="font-size:0px;text-align:left;direction:ltr;display:inline-block;vertical-align:top;width:100%;">
                <table border="0" cellpadding="0" cellspacing="0" role="presentation" style="vertical-align:top;" width="100%">
                  <tbody>${rows}
                  </tbody>
                </table>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>`

const LOGO = `
                    <tr>
                      <td align="center" style="font-size:0px;padding:10px 25px;word-break:break-word;">
                        <table border="0" cellpadding="0" cellspacing="0" role="presentation" style="border-collapse:collapse;border-spacing:0px;">
                          <tbody>
                            <tr>
                              <td style="width:325px;">
                                <img alt="🐏" height="auto" src="https://dreamingsheep.net/assets/sheep-dreamingsheep.png" style="border:0;display:block;outline:none;text-decoration:none;height:auto;width:100%;font-size:13px;" width="325">
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </td>
                    </tr>
                    <tr>
                      <td align="center" style="font-size:0px;padding:10px 25px;word-break:break-word;">
                        <table border="0" cellpadding="0" cellspacing="0" role="presentation" style="border-collapse:collapse;border-spacing:0px;">
                          <tbody>
                            <tr>
                              <td style="width:302px;">
                                <img alt="dreamingsheep" height="auto" src="https://dreamingsheep.net/assets/title-dreamingsheep.png" style="border:0;display:block;outline:none;text-decoration:none;height:auto;width:100%;font-size:13px;" width="302">
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </td>
                    </tr>`

const textRow = (body: string): string => `
                    <tr>
                      <td align="left" style="font-size:0px;padding:10px 25px;word-break:break-word;">
                        <div style="font-family:helvetica;font-size:18px;line-height:1;text-align:left;color:#202020;">
                          ${body}
                        </div>
                      </td>
                    </tr>`

const shell = (body: string): string => page(column(LOGO + textRow(body), "20px 0"))

const renderers: { [K in keyof EmailData]: (data: EmailData[K]) => string } = {
  otp: ({ name, code }) =>
    shell(`<p>Meh ${escapeHtml(name)},</p>
                          <p>Your new verification code is <b>${escapeHtml(code)}</b>.</p>`),
  "reset-password": ({ name, url }) =>
    shell(`<p>Meh ${escapeHtml(name)},</p>
                          <p>Please go to <a href="${escapeHtml(
                            url
                          )}" style="color: #e84122;">${escapeHtml(
      url
    )}</a> to reset your password.</p>`),
  welcome: ({ name, code }) =>
    shell(`<p>Meh ${escapeHtml(name)}, welcome to <em>dreamingsheep</em>!</p>
                          <p>Your confirmation code for signing up is <b>${escapeHtml(
                            code
                          )}</b>.</p>`),
}

export const renderEmail = <K extends keyof EmailData>(template: K, data: EmailData[K]): string =>
  renderers[template](data)

// A notice to the people with an account (src/notice/, sent by scripts/send-notice.ts and by
// nothing else) in the same shell. It arrives in parts (`noticeParts`): `text` is markup for the
// column, every character of the notice's text escaped by its maker, so this takes it as it is;
// `picture` is what a picture is drawn with, as typed, and is escaped here.
export type NoticePicture = { src: string; alt: string; href: string }
export type NoticePart = { text: string } | { picture: NoticePicture }

// A picture in a strip of its own, stacked between two columns: wider than the column where the
// window has the room, and with the column's own 25px at its sides, so on a phone it is as wide
// as the text. Nothing leaves its container (a negative margin is what mail programs drop), and
// no media query is needed. A mail program that reads no styles takes the width="550": the
// picture is as wide as the column's text there.
const STRIP_WIDTH = 800
const strip = (picture: NoticePicture): string => {
  const [src, alt, href] = [picture.src, picture.alt, picture.href].map(escapeHtml)
  return `
    <div style="margin:0px auto;max-width:${STRIP_WIDTH}px;">
      <table align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="width:100%;">
        <tbody>
          <tr>
            <td align="center" style="font-size:0px;padding:13px 25px 0;word-break:break-word;">
              <a href="${href}"><img alt="${alt}" height="auto" src="${src}" style="border:0;display:block;outline:none;text-decoration:none;height:auto;width:100%;font-size:13px;" width="550"></a>
            </td>
          </tr>
        </tbody>
      </table>
    </div>`
}

// A notice without a picture is the one column of every other mail. With pictures it is a stack:
// a column of text, a strip, a column of text; the sheep and the title above the first only, and
// the shell's room above the first and under the last.
export const renderNotice = (parts: NoticePart[]): string => {
  const stack: ({ rows: string } | { strip: string })[] = [{ rows: LOGO }]
  for (const part of parts) {
    const last = stack[stack.length - 1]
    if ("picture" in part) stack.push({ strip: strip(part.picture) })
    else if (last && "rows" in last) last.rows += textRow(part.text)
    else stack.push({ rows: textRow(part.text) })
  }
  return page(
    stack
      .map((layer, at) => {
        if ("strip" in layer) return layer.strip
        const above = at === 0 ? "20px" : "0"
        const below = at === stack.length - 1 ? "20px" : "0"
        return column(layer.rows, above === below ? `${above} 0` : `${above} 0 ${below}`)
      })
      .join("")
  )
}
