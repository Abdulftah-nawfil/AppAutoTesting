import { NextResponse } from "next/server"

export async function GET() {
  try {
    // For VPS deployment, we don't need local SDK tools
    // Docker containers provide the testing environment

    return NextResponse.json({
      success: true,
      message: "Using Docker-based testing environment",
      availableEmulators: [
        {
          name: "Docker Android Emulator",
          type: "docker",
          platform: "Android",
          description: "Android emulator running in Docker container",
        },
      ],
      availableSimulators: [],
      dockerAvailable: true,
      localSDKRequired: false,
    })
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: error.message,
      },
      { status: 500 },
    )
  }
}
