import { NextResponse } from "next/server"
import DockerTestRunner from "../../../../../utils/dockerTestRunner.jsx"

export async function POST() {
  try {
    const dockerRunner = new DockerTestRunner()

    const result = await dockerRunner.startContainer()

    if (result.success) {
      const vncUrl = await dockerRunner.getVNCUrl()
      return NextResponse.json({
        success: true,
        message: result.message,
        vncUrl: vncUrl,
      })
    } else {
      return NextResponse.json(
        {
          success: false,
          message: result.message,
        },
        { status: 500 },
      )
    }
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error.message,
      },
      { status: 500 },
    )
  }
}
