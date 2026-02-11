import { NextResponse } from "next/server"
import DockerTestRunner from "../../../../../utils/dockerTestRunner.jsx"

export async function POST() {
  try {
    const dockerRunner = new DockerTestRunner()
    const result = await dockerRunner.stopContainer()

    return NextResponse.json({
      success: result.success,
      message: result.message,
    })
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
