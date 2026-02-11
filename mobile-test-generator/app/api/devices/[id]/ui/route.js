import { NextResponse } from "next/server"
import AppiumManager from "../../../../../lib/appium.js"
import prisma from "../../../../../lib/database.js"

export async function POST(request, { params }) {
  try {
    const { id: deviceId } = params
    const { appId } = await request.json()

    // Get device and app from database
    const device = await prisma.device.findUnique({
      where: { deviceId },
    })

    const app = await prisma.app.findUnique({
      where: { id: appId },
    })

    if (!device || !app) {
      return NextResponse.json({ success: false, error: "Device or app not found" }, { status: 404 })
    }

    const appiumManager = new AppiumManager()

    // Ensure Appium server is running
    if (!(await appiumManager.isServerRunning())) {
      await appiumManager.startServer()
    }

    // Create capabilities
    const capabilities = {
      platformName: device.platform === "android" ? "Android" : "iOS",
      "appium:deviceName": device.name,
      "appium:app": app.filePath,
      "appium:automationName": device.platform === "android" ? "UiAutomator2" : "XCUITest",
      "appium:newCommandTimeout": 300,
    }

    if (device.platform === "android" && app.packageName) {
      capabilities["appium:appPackage"] = app.packageName
    }

    // Create session and extract UI
    const sessionResult = await appiumManager.createSession(capabilities)
    const driver = sessionResult.driver

    try {
      const uiStructure = await appiumManager.extractUIStructure(driver)

      // Save UI structure to database
      await prisma.uIStructure.upsert({
        where: { appId: app.id },
        update: {
          extractedData: uiStructure,
          totalElements: uiStructure.totalElements,
          clickableElements: uiStructure.clickableElements,
          inputElements: uiStructure.inputElements,
          buttonElements: uiStructure.buttonElements,
          extractedAt: new Date(),
        },
        create: {
          appId: app.id,
          extractedData: uiStructure,
          totalElements: uiStructure.totalElements,
          clickableElements: uiStructure.clickableElements,
          inputElements: uiStructure.inputElements,
          buttonElements: uiStructure.buttonElements,
        },
      })

      return NextResponse.json({
        success: true,
        uiStructure,
      })
    } finally {
      await driver.deleteSession()
    }
  } catch (error) {
    console.error("UI extraction error:", error)
    return NextResponse.json({ success: false, error: "Failed to extract UI structure" }, { status: 500 })
  }
}
