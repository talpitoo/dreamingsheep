import Head from "next/head"
import PageTitle from "src/core/components/PageTitle"
import Link from "next/link"
import Image from "next/image"
import { AppPage as BlitzPage } from "src/core/types"
import { Fragment, Suspense } from "react"
import Layout from "src/core/layouts/Layout"
import { CardContent, CardHeader, Container, Grid, Typography, Alert } from "@mui/material"
import { isCardOf } from "src/core/cards"
import { LinkedCard } from "src/core/components/LinkedCard"
import sheepPrivacy from "public/assets/sheep-privacy.png"
import ogCoverImagePrivacyPolicy from "public/assets/cover1200x630-privacy-policy.jpg"
import titlePrivacyPolicy from "public/assets/title-privacy-policy.png"
import AuthenticationContainer from "src/core/components/AuthenticationContainer"
import SheepGridContainer from "src/core/components/SheepGridContainer"
import deleteCookies from "public/assets/delete-cookies-miguel-FERNANDEZ-gegen-den-strich.jpg"
import { PRIVACY_SHEEP } from "src/electricSheep/copy"

const PrivacyPolicyPage: BlitzPage = () => {
  return (
    <Fragment>
      <Head>
        <title>Privacy policy | dreamingsheep</title>
      </Head>
      <Container>
        <Suspense
          fallback={
            <SheepGridContainer
              imageComponent={
                <Image
                  src={sheepPrivacy}
                  alt="privacy sheep"
                  width={384}
                  height={384}
                  className="w-full h-auto"
                />
              }
            />
          }
        >
          <AuthenticationContainer
            imageComponent={
              <Image
                src={sheepPrivacy}
                alt="privacy sheep"
                width={384}
                height={384}
                className="w-full h-auto"
              />
            }
          />
        </Suspense>
        <Grid container>
          <Grid item md={2} className="grid-spacer-md-2" />
          <Grid item md={8}>
            <PageTitle image={titlePrivacyPolicy} text="Privacy policy" width={195} height={55} />

            <Alert severity="info" className="mb-6">
              <strong>Last updated:</strong> 24 December 2026, <strong> Data Controller:</strong>{" "}
              Tóth Tamás, Serbia
            </Alert>

            {/* ==================== LEGAL SECTION ==================== */}
            <LinkedCard id="data-we-collect" className="bg-mui-secondary-light mb-4">
              <CardHeader title="Data We Collect" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1" component="div">
                  <ul className="my-0">
                    <li>
                      <strong>Email address</strong> — Required for account creation and password
                      recovery
                    </li>
                    <li>
                      <strong>Password</strong> — Stored securely using one-way hashing (we cannot
                      see it)
                    </li>
                    <li>
                      <strong>Username</strong> — Optional, for display purposes, to replace your
                      email in the top navbar
                    </li>
                    <li>
                      <strong>Dream journal data</strong> — Your dream entries (title, description,
                      notes, date, mood, type, time, recall, favorite status), linked symbols, your
                      bedtimes and wake-up times (with bedtime tracking switched on), and custom
                      symbol images you upload (stored on AWS S3)
                    </li>
                    <li>
                      <strong>Electric sheep conversations</strong> — Not collected. If you switch
                      the electric sheep on in Settings, what you ask it, what goes along from your
                      journal and what it answers pass through our server on the way to our AI
                      provider and back, and are not stored on our server or written to its logs
                      (see Third-Party Services and Cookies)
                    </li>
                    <li>
                      <strong>Usage analytics</strong> — Anonymous data via Google Analytics: which
                      pages are visited, and a few steps counted as they happen (looking at the demo
                      on the home page, signing up, adding a dream or a symbol, switching a feature
                      on, asking the electric sheep, adding the app to your home screen), never what
                      was written or asked
                    </li>
                  </ul>
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="why-we-collect-it" className="bg-mui-secondary-light mb-4">
              <CardHeader title="Why We Collect It" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1" component="div">
                  <ul className="my-0">
                    <li>
                      <strong>Email/Password</strong> — To authenticate you, to recover your account
                      and, rarely, to send you a notice about a significant change (never a
                      newsletter)
                    </li>
                    <li>
                      <strong>Dream journal data</strong> — To provide the core journaling service
                    </li>
                    <li>
                      <strong>What is sent to the electric sheep</strong> — To get you its answer:
                      what you typed and what goes along from your journal are used for that one
                      request and not kept
                    </li>
                    <li>
                      <strong>Analytics</strong> — To understand how people use the app and improve
                      it
                    </li>
                  </ul>
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="legal-basis" className="bg-mui-secondary-light mb-4">
              <CardHeader title="Legal Basis (GDPR)" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1">
                  We process your data based on: (a) <strong>Contract</strong> — to provide the
                  service you signed up for, (b) <strong>Legitimate interest</strong> — for
                  anonymous analytics to improve the service, and (c) <strong>Consent</strong>&#32;—
                  for the electric sheep, which is for users aged 18 or older (its AI
                  provider&apos;s terms ask for extra safeguards for anyone younger) and stays off
                  until you tick its box in Settings (ticking it also confirms your age); untick it
                  to withdraw. Unticking it stops new requests, takes its chat box and its speech
                  bubble buttons away and forgets the conversation kept in your browser tab (a
                  request already on its way when you untick may still be answered). The consent is
                  all or nothing: it covers anything in your dream journal, as listed under
                  Third-Party Services. In December 2026 what this consent covers changed: what you
                  type to the electric sheep is sent too, your journal goes along with it, and
                  nothing it says is stored any more. The box was therefore unticked for everyone,
                  and it stays off until you tick it again under the new wording.
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="data-retention" className="bg-mui-secondary-light mb-4">
              <CardHeader title="Data Retention" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1" component="div">
                  <ul className="my-0">
                    <li>Your data is kept as long as your account is active</li>
                    <li>
                      When you delete your account, your data is removed immediately. Automated
                      backups may retain data for up to 90 days before being overwritten.
                    </li>
                    <li>
                      The electric sheep keeps nothing on our server: what you typed and what it
                      answered live in your browser tab only, until you forget the chat (its ✕),
                      bring the sheep to another dream or symbol, go to another page, close the tab
                      or log out. One answer comes along to another page: the one whose own link you
                      followed there. The interpretations its first version stored with dreams and
                      symbols were deleted in December 2026 (backups made before that may hold them
                      for up to 90 days, like any deleted data)
                    </li>
                    <li>Inactive accounts may be deleted after 2 years (with notice)</li>
                    <li>
                      A sign-up whose email address was never confirmed may be deleted after 30 days
                      (without notice: we do not write to an address nobody confirmed)
                    </li>
                  </ul>
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="your-rights" className="bg-mui-secondary-light mb-4">
              <CardHeader title="Your Rights" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1" component="div">
                  You have the right to:
                  <ul className="mb-0">
                    <li>
                      <strong>Access</strong> — Export all your data from Settings
                    </li>
                    <li>
                      <strong>Rectify</strong> — Edit your profile and dreams anytime
                    </li>
                    <li>
                      <strong>Delete</strong> — Delete your account from Settings
                    </li>
                    <li>
                      <strong>Portability</strong> — Download your dreams as PDF
                    </li>
                    <li>
                      <strong>Object</strong> — Analytics are anonymous and not tied to your
                      account. You can block Google Analytics using browser extensions such as{" "}
                      <Link href="https://tools.google.com/dlpage/gaoptout">
                        Google&apos;s official opt-out add-on
                      </Link>
                    </li>
                  </ul>
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="third-party-services" className="bg-mui-secondary-light mb-4">
              <CardHeader title="Third-Party Services" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1" component="div">
                  <ul className="my-0">
                    <li>
                      <strong>AWS S3</strong> (US) — Stores custom symbol images
                    </li>
                    <li>
                      <strong>Google Analytics</strong> (US) — Anonymous usage statistics
                    </li>
                    <li>
                      <strong>Google reCAPTCHA</strong> — Spam protection on signup
                    </li>
                    <li>
                      <strong>Gmail</strong> — Sends transactional emails (welcome, password reset)
                      and, rarely, a notice about a significant change
                    </li>
                    <li>
                      <strong>Anthropic (Claude)</strong>&#32;(US) — The AI behind the electric
                      sheep, your dream copilot. Nothing is sent unless you opted in (the opt-in is
                      for users aged 18 or older, because the AI provider&apos;s terms ask for extra
                      safeguards for anyone younger). Opting in is all or nothing: it means that
                      anything in your dream journal can be sent, and it is sent only when you do
                      one of two things.{" "}
                      <strong>
                        Clicking &quot;interpret this dream&quot; or &quot;interpret this
                        symbol&quot;
                      </strong>
                      &#32;in the sheep&apos;s bubble sends that one dream, or that one symbol of
                      your own. Sent for a dream: its title and text as you wrote it (text beyond
                      8,192 characters is cut off), date and time of day, type, recall, mood, the
                      names of its symbols with how many of your dreams carry each, and the total
                      number of dreams in your journal. Sent for a symbol: its name, your note on
                      it, how many dreams it is on, and for the most recent of those dreams, as many
                      as fit into 121,393 characters (202 dreams at most): date, title, mood, the
                      names of their other symbols and the text (cut off beyond 8,192 characters, as
                      for a dream of its own). <strong>Typing a message</strong> to it sends what
                      you typed (up to 1,024 characters), the conversation so far (the last twenty
                      things said in it: your messages, its answers with the labels of the links
                      under them, and any interpretation it gave in that chat, each cut off beyond
                      4,096 characters, 24,576 in all), the name of the page you are on and the date
                      where you are. With every message three more things go along, so that it can
                      answer about your journal. <strong>Your journal</strong>: its numbers (how
                      many dreams it holds, the first and the last day, how many of each type, mood,
                      recall and time of day, how many favorites, how many in each month, and on
                      each weekday with its moods and types), whether advanced charting and bedtime
                      tracking are switched on, your symbols (the ones you made and the built-in
                      ones you switched on: name, how many dreams each is on, and your note on the
                      ones you made, cut off beyond 314 characters; as many symbols as fit into
                      12,345 characters), while bedtime tracking is switched on your bedtimes and
                      wake-up times of your 89 most recent days with one (with how long you slept
                      and their averages, counted on our server), and your most recent dreams, as
                      many as fit into 61,803 characters (202 dreams at most): date, time of day,
                      title, type, recall, mood, favorite, the names of their symbols and the text
                      (cut off beyond 8,192 characters). <strong>What the page shows</strong>: on
                      Dreams the day you are on with its dreams; on Search your filters and search
                      words, how many dreams they find and the dreams on screen; on Symbols the
                      names of the symbols on screen; on the FAQ, this Privacy policy, the Terms of
                      service, Settings and the blog, which card or post the sheep stands on; on
                      Stats the range and the filters, the numbers the charts are drawn from, and
                      the symbols of the symbols chart with how many dreams each is on (the dreams
                      on screen are sent like the ones above, as many as fit into 20,202
                      characters). <strong>The card the sheep stands on</strong>: a dream as
                      &quot;interpret this dream&quot; sends it; of a symbol its name, the note on
                      it (for a built-in symbol the site&apos;s own text) and how many dreams it is
                      on, without those dreams. Never sent: your email, username, password or any
                      account identifier, and your pictures. Your time zone is used on our server to
                      put each dream on its day, and is not sent. None of it is stored on our server
                      or written to its logs: the conversation is kept in your browser tab only (see
                      Cookies). Anthropic may not use it to train its models (its{" "}
                      <Link href="https://www.anthropic.com/legal/commercial-terms">
                        Commercial Terms
                      </Link>
                      ); what it keeps and for how long is described in its{" "}
                      <Link href="https://platform.claude.com/docs/en/manage-claude/api-and-data-retention">
                        API data retention documentation
                      </Link>
                      .
                    </li>
                  </ul>
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="international-transfers" className="bg-mui-secondary-light mb-4">
              <CardHeader title="International Transfers" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1">
                  Some data may be processed in the United States through our service providers
                  (AWS, Google, Anthropic). These transfers are protected by Standard Contractual
                  Clauses and the providers&apos; privacy frameworks.
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="cookies" className="bg-mui-secondary-light mb-4">
              <CardHeader title="Cookies" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1" component="div">
                  <ul className="my-0">
                    <li>
                      <strong>Session cookie</strong> — Keeps you logged in (essential, prefix:{" "}
                      <code>dreamingsheep.*</code>)
                    </li>
                    <li>
                      <strong>Google Analytics cookies</strong> — Anonymous usage statistics
                      (optional, can be blocked with browser extensions)
                    </li>
                    <li>
                      <strong>Google reCAPTCHA cookies</strong> — Spam protection during signup
                      (loaded only on signup page)
                    </li>
                    <li>
                      <strong>Offline storage</strong> — So the journal works without a connection,
                      this browser keeps a local copy of your profile, your symbols, your bedtime
                      and wake-up times and the dreams you recently viewed, plus any dreams written
                      offline that are waiting to sync (essential, localStorage keys{" "}
                      <code>ds.*</code>). The copies stay on your device and are removed when you
                      log out or delete your account; dreams written offline are sent to our server
                      once you reconnect, exactly as a dream saved online would be. The app&apos;s
                      own pages, scripts and images, which contain no personal data, are cached by a
                      service worker and stay cached.
                    </li>
                    <li>
                      <strong>Electric sheep conversation</strong> — If you switched the electric
                      sheep on, your conversation with it (what you typed and what it answered) is
                      kept in this browser tab only, so that it survives a reload of the page you
                      are on (essential, sessionStorage key <code>ds.chat.*</code>). It is removed
                      when you forget the chat with its ✕, bring the sheep to another dream or
                      symbol, go to another page (only an answer whose own link you followed there
                      comes along), untick the electric sheep, log out, delete your account or close
                      the tab. It is stored nowhere else, and it is not shown while you are offline.
                    </li>
                  </ul>
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="security" className="bg-mui-secondary-light mb-4">
              <CardHeader title="Security" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1">
                  We use HTTPS encryption, secure password hashing, and regular backups. However, no
                  system is 100% secure. We recommend using a unique password. The offline copy of
                  your journal sits unencrypted in your browser&apos;s storage, so lock your device
                  and log out on shared computers.
                </Typography>
              </CardContent>
            </LinkedCard>

            {/* the policy ends here, and the sheep under this card says so (a public page: plain
                text, no link). Logged in it gives the tour from here, unless a link has moved it
                to another card */}
            <LinkedCard
              id="contact"
              className="bg-mui-secondary-light mb-4"
              rests={{
                isCard: isCardOf("privacy-policy"),
                className: "mb-4",
                first: <Typography variant="body2">{PRIVACY_SHEEP}</Typography>,
              }}
            >
              <CardHeader title="Contact" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1">
                  For privacy questions or to exercise your rights:{" "}
                  <Link href="mailto:meh@dreamingsheep.net">meh@dreamingsheep.net</Link>
                </Typography>
              </CardContent>
            </LinkedCard>

            {/* ==================== FUN SECTION ==================== */}
            <LinkedCard id="the-fun-stuff" className="bg-mui-secondary-light mb-4">
              <CardHeader title="The Fun Stuff" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1" className="italic mb-4">
                  Now that the lawyers are satisfied, here&apos;s the human version...
                </Typography>

                <Typography variant="h6" component="h3">
                  Email and password
                </Typography>
                <Typography variant="body1" className="mb-6">
                  With great password comes <em>low</em> responsibility.
                </Typography>

                <Typography variant="h6" component="h3">
                  Google Analytics data
                </Typography>
                <Typography variant="body1" className="mb-6">
                  Technically it is possible to track your every move, the question is, is it worth
                  it? (Hint: it is not.) We are using it anonymously for improving the UI/UX.
                </Typography>

                <Typography variant="h6" component="h3">
                  Cookies
                </Typography>
                <Typography variant="body1" className="mb-6">
                  We collect the cookies for the{" "}
                  <Link href="https://en.wikipedia.org/wiki/Cookie_Monster">Cookie Monster</Link>{" "}
                  from the Sesame Street only. In return he helps us in session management.
                </Typography>

                <Image
                  src={deleteCookies}
                  alt="FERNANDEZ - gegen den Strich"
                  width={353}
                  height={500}
                  className="w-full h-auto sm:w-auto mx-auto block"
                />
                <Typography variant="body1" align="right">
                  ²
                </Typography>

                <Typography variant="h6" component="h3">
                  Dreams
                </Typography>
                <Typography variant="body1" className="mb-6">
                  Not only we stalk your dreams, we are going to steal your soul{" "}
                  <span className="lucidicon lucidicon-scream"></span> bwahaha! Jokes aside, we are
                  too busy fulfilling our own dreams but if you are a Paranoid Android¹{" "}
                  <span className="lucidicon lucidicon-c-3po"></span>&#32;and don&apos;t trust us,
                  it&apos;s best to keep your journal in a notebook.
                </Typography>

                <Typography variant="h6" component="h3">
                  The electric sheep
                </Typography>
                <Typography variant="body1" className="mb-6">
                  It reads your journal only while you are talking to it: ask it to interpret a
                  dream or type to it, and it looks up from the grass. Otherwise it grazes. It keeps
                  no diary of its own either: what it told you is gone when you leave the page, but
                  for the answer whose link took you to the next one.
                </Typography>

                <Typography variant="h6" component="h3">
                  Terms of service
                </Typography>
                <Typography variant="body1" className="mb-6">
                  By signing up, you have already sold your soul to <em>dreamingsheep</em>. The
                  Terms of service just makes it official. Don&apos;t worry — we accept returns
                  within 90 dream-days, no receipt needed.
                </Typography>

                <hr />
                <Typography variant="body1">
                  <small>1 - Radiohead - Paranoid Android</small>
                  <br />
                  <small>
                    2 - &copy;{" "}
                    <Link href="https://www.facebook.com/gegendenstrich/">
                      FERNANDEZ - gegen den Strich
                    </Link>
                  </small>
                </Typography>
              </CardContent>
            </LinkedCard>
          </Grid>
        </Grid>
        <Grid container>
          <Grid item md={3} className="grid-spacer-md-3" />
          <Grid item md={6}>
            <Alert severity="warning" className="mt-4">
              If you are a serious person and still consider taking legal action against
              dreamingsheep, please <Link href="mailto:meh@dreamingsheep.net">contact us</Link>{" "}
              first and we will try to resolve the issues you are concerned about. Thank you!
            </Alert>
          </Grid>
        </Grid>
      </Container>
    </Fragment>
  )
}

PrivacyPolicyPage.authenticate = false
PrivacyPolicyPage.getLayout = (page) => (
  <Layout
    title="Privacy policy"
    description="dreamingsheep collects only your email and your dream entries. Dreams stay private to you, and you can export or delete everything from Settings."
    ogCoverImage={ogCoverImagePrivacyPolicy.src}
  >
    {page}
  </Layout>
)

export default PrivacyPolicyPage
