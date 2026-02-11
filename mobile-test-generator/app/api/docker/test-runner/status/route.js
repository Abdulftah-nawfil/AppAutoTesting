import { NextResponse } from "next/server"
import DockerTestRunner from "../../../../../utils/dockerTestRunner.jsx"

export async function GET() {
  try {
    const dockerRunner = new DockerTestRunner()

    const dockerAvailable = await dockerRunner.isDockerRunning()
    if (!dockerAvailable) {
      return NextResponse.json({
        success: true,
        status: "docker_unavailable",
        message: "Docker is not running",
        vncUrl: null,
      })
    }

    const status = await dockerRunner.getContainerStatus()
    const vncUrl = status.status === "running" ? await dockerRunner.getVNCUrl() : null

    return NextResponse.json({
      success: true,
      status: status.status,
      message: status.message,
      vncUrl: vncUrl,
    })
  } catch (error) {
    return NextResponse.json({
      success: false,
      status: "error",
      message: error.message,
      vncUrl: null,
    })
  }
}
