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

const shell = (body: string): string => `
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
  <div style="background-color:white;">
    <div style="margin:0px auto;max-width:600px;">
      <table align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="width:100%;">
        <tbody>
          <tr>
            <td style="direction:ltr;font-size:0px;padding:20px 0;text-align:center;">
              <div class="mj-column-per-100 mj-outlook-group-fix" style="font-size:0px;text-align:left;direction:ltr;display:inline-block;vertical-align:top;width:100%;">
                <table border="0" cellpadding="0" cellspacing="0" role="presentation" style="vertical-align:top;" width="100%">
                  <tbody>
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
                    </tr>
                    <tr>
                      <td align="left" style="font-size:0px;padding:10px 25px;word-break:break-word;">
                        <div style="font-family:helvetica;font-size:18px;line-height:1;text-align:left;color:#202020;">
                          ${body}
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</body>
</html>
  `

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
// nothing else) in the same shell. Its body arrives as markup: `noticeHtml` has escaped every
// character of the notice's text, so this takes it as it is.
export const renderNotice = (body: string): string => shell(body)
