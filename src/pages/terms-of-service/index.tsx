import Head from "next/head"
import PageTitle from "src/core/components/PageTitle"
import Link from "next/link"
import Image from "next/image"
import { AppPage as BlitzPage } from "src/core/types"
import { Routes } from "src/routes"
import { Fragment, Suspense } from "react"
import Layout from "src/core/layouts/Layout"
import { CardContent, CardHeader, Container, Grid, Typography, Alert } from "@mui/material"
import { isCardOf } from "src/core/cards"
import { LinkedCard } from "src/core/components/LinkedCard"
import titleTermsOfService from "public/assets/title-terms-of-service.png"
import sheepSignup from "public/assets/sheep-signup.png"
import ogCoverImageTermsOfService from "public/assets/cover1200x630-terms-of-service.jpg"
import AuthenticationContainer from "src/core/components/AuthenticationContainer"
import SheepGridContainer from "src/core/components/SheepGridContainer"
import { TERMS_SHEEP } from "src/electricSheep/copy"

const TermsOfServicePage: BlitzPage = () => {
  return (
    <Fragment>
      <Head>
        <title>Terms of service | dreamingsheep</title>
      </Head>
      <Container>
        <Suspense
          fallback={
            <SheepGridContainer
              imageComponent={
                <Image
                  src={sheepSignup}
                  alt="terms sheep"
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
                src={sheepSignup}
                alt="terms sheep"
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
            <PageTitle
              image={titleTermsOfService}
              text="Terms of service"
              width={221}
              height={55}
            />

            <Alert severity="info" className="mb-6">
              <strong>Last updated:</strong> 24 December 2026
            </Alert>

            <LinkedCard id="what-is-dreamingsheep" className="bg-mui-secondary-light mb-4">
              <CardHeader title="1. What is dreamingsheep?" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1" className="mb-4">
                  <em>dreamingsheep</em> is a <strong>free, personal project</strong> created and
                  maintained by Tóth Tamás as a passion project for the lucid dreaming community.
                </Typography>
                <Typography variant="body1" className="mb-4">
                  It is an online dream journal where you can log, analyze, and explore patterns in
                  your dreams. The service is provided free of charge, as-is, for personal,
                  non-commercial use.
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="acceptance" className="bg-mui-secondary-light mb-4">
              <CardHeader title="2. Acceptance of Terms" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1">
                  By accessing or using <em>dreamingsheep</em>, you agree to be bound by these{" "}
                  <em>Terms of service</em> and our{" "}
                  <Link href={Routes.PrivacyPolicyPage()}>Privacy policy</Link>. If you do not
                  agree, please do not use the service.
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="user-accounts" className="bg-mui-secondary-light mb-4">
              <CardHeader title="3. User Accounts" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1" component="div">
                  <ul className="mt-0">
                    <li>You must provide a valid email address to create an account</li>
                    <li>You are responsible for maintaining the security of your account</li>
                    <li>You must be at least 16 years old to use this service</li>
                    <li>One person, one account (no shared or automated accounts)</li>
                    <li>
                      The electric sheep, your dream copilot (an optional AI that interprets dreams
                      and symbols and answers your questions), is for users aged 18 or older,
                      because its AI provider&apos;s terms ask for extra safeguards for anyone
                      younger
                    </li>
                  </ul>
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="your-content" className="bg-mui-secondary-light mb-4">
              <CardHeader title="4. Your Content" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1" className="mb-4">
                  <strong>You own your dreams.</strong> All dream entries, notes, and custom symbols
                  you create remain your intellectual property.
                </Typography>
                <Typography variant="body1" className="mb-4">
                  By using <em>dreamingsheep</em>, you grant us a limited license to store and
                  display your content back to you. We do not claim ownership of your content, and
                  we do not sell, share, or analyze your dreams. There is one exception, and only
                  you can trigger it: if you switch on the electric sheep in Settings, you agree
                  that anything in your dream journal can be sent to an AI provider, Anthropic
                  (Claude), to write its interpretations and answers. It is sent only when you click
                  &quot;interpret this dream&quot; or &quot;interpret this symbol&quot; in the
                  electric sheep&apos;s bubble (that entry; for a symbol, with the most recent
                  dreams tagged with it) or type to it (what you type, the conversation so far, the
                  page in front of you, your symbols, your journal&apos;s numbers, your bedtimes and
                  wake-up times (with bedtime tracking switched on) and your most recent dreams).
                  Nothing it answers is stored on our server. See the{" "}
                  <Link href={Routes.PrivacyPolicyPage()}>Privacy policy</Link>.
                </Typography>
                <Typography variant="body1">
                  You can export or delete your data at any time from the Settings page.
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="acceptable-use" className="bg-mui-secondary-light mb-4">
              <CardHeader title="5. Acceptable Use" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1" component="div">
                  You agree not to:
                  <ul>
                    <li>Use the service for any illegal purpose</li>
                    <li>Attempt to access other users&apos; accounts or data</li>
                    <li>Upload malicious content or attempt to compromise the service</li>
                    <li>Use automated tools to scrape or overload the service</li>
                    <li>Impersonate others or misrepresent your identity</li>
                  </ul>
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="service-availability" className="bg-mui-secondary-light mb-4">
              <CardHeader title="6. Service Availability" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1" className="mb-4">
                  <em>dreamingsheep</em> is provided <strong>&quot;as is&quot;</strong> without any
                  guarantees. As a personal project:
                </Typography>
                <Typography variant="body1" component="div">
                  <ul className="mt-0">
                    <li>The service may be unavailable for maintenance or updates</li>
                    <li>Features may change or be removed</li>
                    <li>
                      The electric sheep may be limited to a number of interpretations and of typed
                      messages per day, be unavailable, or be switched off at any time
                    </li>
                    <li>We cannot guarantee 24/7 uptime or immediate bug fixes</li>
                    <li>Backups are performed regularly, but data loss is possible</li>
                    <li>
                      Dreams written offline stay on your device until the app reconnects and syncs
                      them; deleting your account or clearing the browser&apos;s site data before
                      that removes them (signing out waits until they have synced)
                    </li>
                  </ul>
                </Typography>
                <Typography variant="body1" className="mt-4">
                  <strong>Recommendation:</strong> Regularly export your dreams as a backup.
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="limitation-of-liability" className="bg-mui-secondary-light mb-4">
              <CardHeader title="7. Limitation of Liability" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1" className="mb-4">
                  To the maximum extent permitted by law:
                </Typography>
                <Typography variant="body1" component="div">
                  <ul className="mt-0">
                    <li>
                      <em>dreamingsheep</em> and its creator are not liable for any damages arising
                      from your use of the service
                    </li>
                    <li>
                      We are not responsible for any data loss, service interruptions, or security
                      breaches beyond our reasonable control
                    </li>
                    <li>This service is not a substitute for professional mental health support</li>
                    <li>
                      The electric sheep&apos;s interpretations and answers are written by an AI.
                      They can be wrong, they are not advice of any kind, and nothing they state as
                      fact should be relied on without checking it yourself
                    </li>
                  </ul>
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="account-termination" className="bg-mui-secondary-light mb-4">
              <CardHeader title="8. Account Termination" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1" component="div">
                  <ul className="mt-0">
                    <li>You can delete your account at any time from Settings</li>
                    <li>We may suspend or terminate accounts that violate these terms</li>
                    <li>
                      Inactive accounts may be deleted after 2 years of inactivity (with notice)
                    </li>
                    <li>
                      A sign-up whose email address was never confirmed may be deleted after 30 days
                    </li>
                  </ul>
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="changes" className="bg-mui-secondary-light mb-4">
              <CardHeader title="9. Changes to Terms" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1">
                  We may update these terms occasionally. Significant changes will be announced on
                  the blog or via email. Continued use after changes constitutes acceptance.
                </Typography>
              </CardContent>
            </LinkedCard>

            {/* the end of the terms: the sheep stands under this card (a public page: plain
                text, no link). Logged in it gives the tour from here, unless a link has moved it
                to another card */}
            <LinkedCard
              id="contact"
              className="bg-mui-secondary-light mb-4"
              rests={{
                isCard: isCardOf("terms-of-service"),
                first: <Typography variant="body2">{TERMS_SHEEP}</Typography>,
              }}
            >
              <CardHeader title="10. Contact" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1">
                  Questions about these terms? Contact us at{" "}
                  <Link href="mailto:meh@dreamingsheep.net">meh@dreamingsheep.net</Link>
                </Typography>
              </CardContent>
            </LinkedCard>
          </Grid>
        </Grid>

        <Grid container>
          <Grid item md={3} className="grid-spacer-md-3" />
          <Grid item md={6}>
            <Alert severity="warning" className="mt-4">
              <strong>Remember:</strong> <em>dreamingsheep</em> is a labor of love, not a
              corporation. We do our best to keep your dreams safe, but please keep local backups of
              important entries. Sweet dreams!
            </Alert>
          </Grid>
        </Grid>
      </Container>
    </Fragment>
  )
}

TermsOfServicePage.authenticate = false
TermsOfServicePage.getLayout = (page) => (
  <Layout
    title="Terms of service"
    description="The ground rules for using dreamingsheep, the online dream journal — in plain language, with the occasional footnote."
    ogCoverImage={ogCoverImageTermsOfService}
  >
    {page}
  </Layout>
)

export default TermsOfServicePage
