import { NextResponse } from "next/server"
import DockerTestRunner from "../../../../utils/dockerTestRunner.jsx"

export async function POST(request) {
  try {
    const { testCase, appInfo } = await request.json()

    if (!testCase || !appInfo) {
      return NextResponse.json(
        {
          success: false,
          error: "Missing testCase or appInfo",
        },
        { status: 400 },
      )
    }

    const dockerRunner = new DockerTestRunner()

    // Check if container is running
    const status = await dockerRunner.getContainerStatus()
    if (status.status !== "running") {
      return NextResponse.json(
        {
          success: false,
          message: "Docker container is not running. Please start the container first.",
        },
        { status: 400 },
      )
    }

    // Run the test
    const result = await dockerRunner.runTestCase(testCase, appInfo)

    return NextResponse.json(result)
  } catch (error) {
    console.error("Test execution error:", error)
    return NextResponse.json(
      {
        success: false,
        message: error.message,
        duration: 0,
      },
      { status: 500 },
    )
  }
}
