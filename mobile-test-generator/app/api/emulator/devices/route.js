import { NextResponse } from "next/server"
import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

export async function GET() {
  try {
    // Get Android devices
    const androidDevices = await getAndroidDevices()

    // Get iOS simulators
    const iosDevices = await getIOSDevices()

    const allDevices = [...androidDevices, ...iosDevices]

    return NextResponse.json({
      success: true,
      devices: allDevices,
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

async function getAndroidDevices() {
  try {
    const { stdout } = await execAsync("adb devices -l")
    const lines = stdout.split("\n").slice(1)

    const devices = []

    for (const line of lines) {
      if (line.trim() && !line.includes("offline")) {
        const parts = line.trim().split(/\s+/)
        const deviceId = parts[0]
        const status = parts[1]

        if (status === "device") {
          // Get device info
          try {
            const { stdout: modelStdout } = await execAsync(`adb -s ${deviceId} shell getprop ro.product.model`)
            const { stdout: sizeStdout } = await execAsync(`adb -s ${deviceId} shell wm size`)

            const model = modelStdout.trim()
            const sizeMatch = sizeStdout.match(/(\d+)x(\d+)/)
            const screenSize = sizeMatch
              ? { width: Number.parseInt(sizeMatch[1]), height: Number.parseInt(sizeMatch[2]) }
              : { width: 1080, height: 1920 }

            devices.push({
              id: deviceId,
              name: model || deviceId,
              platform: "Android",
              status: "connected",
              screenSize,
            })
          } catch (error) {
            // Fallback device info
            devices.push({
              id: deviceId,
              name: deviceId,
              platform: "Android",
              status: "connected",
              screenSize: { width: 1080, height: 1920 },
            })
          }
        }
      }
    }

    return devices
  } catch (error) {
    console.log("No Android devices found:", error.message)
    return []
  }
}

async function getIOSDevices() {
  try {
    const { stdout } = await execAsync("xcrun simctl list devices --json")
    const devices = JSON.parse(stdout)
    const simulators = []

    Object.keys(devices.devices).forEach((runtime) => {
      if (runtime.includes("iOS")) {
        devices.devices[runtime].forEach((device) => {
          if (device.state === "Booted") {
            simulators.push({
              id: device.udid,
              name: device.name,
              platform: "iOS",
              status: "connected",
              screenSize: getIOSScreenSize(device.name),
            })
          }
        })
      }
    })

    return simulators
  } catch (error) {
    console.log("No iOS devices found:", error.message)
    return []
  }
}

function getIOSScreenSize(deviceName) {
  // Common iOS device screen sizes
  const sizes = {
    "iPhone 15": { width: 393, height: 852 },
    "iPhone 14": { width: 390, height: 844 },
    "iPhone 13": { width: 390, height: 844 },
    iPad: { width: 820, height: 1180 },
  }

  for (const [key, size] of Object.entries(sizes)) {
    if (deviceName.includes(key)) {
      return size
    }
  }

  return { width: 390, height: 844 } // Default iPhone size
}
