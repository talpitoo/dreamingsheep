import Head from "next/head"
import { Fragment } from "react"
import { Typography } from "@mui/material"
import Layout from "src/core/layouts/Layout"
import CustomErrorContainer from "src/core/components/CustomErrorContainer"
import { WayBackSheep } from "src/electricSheep/components/WayBackSheep"

function Error({ statusCode }) {
  return (
    <Fragment>
      <Head>
        <title>{statusCode}: An error occurred | dreamingsheep</title>
      </Head>

      <CustomErrorContainer
        statusCode={statusCode || "Error"}
        title="Something went wrong"
        sheep={<WayBackSheep kind="broken" />}
      >
        <Typography variant="body1">
          {statusCode
            ? "Our server tripped over this one. It is us, not you: give it a moment and try again."
            : "This page tripped over something in your browser. Reloading it usually helps."}
        </Typography>
      </CustomErrorContainer>
    </Fragment>
  )
}

Error.getLayout = (page) => <Layout>{page}</Layout>

Error.getInitialProps = async ({ res, err }) => {
  const statusCode = res ? res.statusCode : err ? err.statusCode : 404
  return { statusCode }
}

export default Error
