import { NextResponse } from "next/server"
import prisma from "../../../../lib/database.js"

export async function POST(request) {
  try {
    const body = await request.json()
    const { deviceId, deviceName, platform, type } = body

    console.log("📱 Registering device:", { deviceId, deviceName, platform, type })

    if (!deviceId) {
      return NextResponse.json({ success: false, error: "Device ID is required" }, { status: 400 })
    }

    // Check if device already exists
    const existingDevice = await prisma.device.findUnique({
      where: { deviceId: deviceId },
    })

    if (existingDevice) {
      console.log("✅ Device already registered:", existingDevice.deviceId)
      return NextResponse.json({
        success: true,
        device: existingDevice,
        message: "Device already registered",
      })
    }

    // Create new device record - using only fields that exist in schema
    const device = await prisma.device.create({
      data: {
        deviceId: deviceId,
        name: deviceName || deviceId,
        platform: platform || "Android",
        type: "physical", // Add type field that exists in schema
        status: "connected",
        lastSeen: new Date(),
      },
    })

    console.log("✅ Device registered successfully:", device.deviceId)

    return NextResponse.json({
      success: true,
      device: device,
      message: "Device registered successfully",
    })
  } catch (error) {
    console.error("❌ Error registering device:", error)
    return NextResponse.json(
      {
        success: false,
        error: "Failed to register device: " + error.message,
        details: error.stack,
      },
      { status: 500 },
    )
  }
}

export async function GET(request) {
  try {
    const devices = await prisma.device.findMany({
      orderBy: { lastSeen: "desc" },
    })

    return NextResponse.json({
      success: true,
      devices: devices,
    })
  } catch (error) {
    console.error("❌ Error fetching devices:", error)
    return NextResponse.json({ success: false, error: "Failed to fetch devices: " + error.message }, { status: 500 })
  }
}
