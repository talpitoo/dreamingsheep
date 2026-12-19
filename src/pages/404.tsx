import { Typography } from "@mui/material"
import { AppPage as BlitzPage } from "src/core/types"
import Layout from "src/core/layouts/Layout"
import CustomErrorContainer from "src/core/components/CustomErrorContainer"
import { WayBackSheep } from "src/electricSheep/components/WayBackSheep"
import title404 from "public/assets/title-404.png"

// the tab's title is the Layout's ("Page not found | dreamingsheep", getLayout below); the page
// itself says "404" and "Page not found", without the site's name
const Page404: BlitzPage = () => {
  return (
    <CustomErrorContainer
      statusCode={404}
      titlePicture={{ image: title404, width: 61, height: 55 }}
      title="Page not found"
      sheep={<WayBackSheep kind="notFound" />}
    >
      <Typography variant="body1" className="mb-4">
        This page is lost in time, like tears in rain¹. Maybe it moved, maybe the link has a typo in
        it, or maybe it was only a dream and nobody wrote it down in time.
      </Typography>
      <hr />
      <Typography variant="body1">
        <small>1 - Roy Batty, Blade Runner (1982)</small>
      </Typography>
    </CustomErrorContainer>
  )
}

Page404.authenticate = false
Page404.getLayout = (page) => <Layout title="Page not found">{page}</Layout>

export default Page404
