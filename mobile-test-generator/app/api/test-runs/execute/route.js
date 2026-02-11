import { NextResponse } from "next/server"
import prisma from "../../../../lib/database.js"
import WebDriverIOTestRunner from "../../../../lib/webdriverioTestRunner.js"
import APKAnalyzer from "../../../../lib/apkAnalyzer.js"

export async function POST(request) {
  try {
    console.log("🚀 [API] WebDriverIO test execution request received")

    // Parse request body
    let body
    try {
      body = await request.json()
      console.log("📝 [API] Parsed request body successfully:", JSON.stringify(body, null, 2))
    } catch (parseError) {
      console.error("❌ Failed to parse request body:", parseError)
      return NextResponse.json(
        {
          success: false,
          error: "Invalid JSON in request body",
          details: parseError.message,
        },
        { status: 400 },
      )
    }

    const { testCaseId, deviceId, projectId } = body

    console.log("📝 Extracted parameters:", { testCaseId, deviceId, projectId })

    // Validate required fields
    const missingFields = []
    if (!testCaseId) missingFields.push("testCaseId")
    if (!deviceId) missingFields.push("deviceId")
    if (!projectId) missingFields.push("projectId")

    if (missingFields.length > 0) {
      console.error("❌ Missing required fields:", missingFields)
      return NextResponse.json(
        {
          success: false,
          error: `Missing required fields: ${missingFields.join(", ")}`,
          received: { testCaseId, deviceId, projectId },
          missingFields,
        },
        { status: 400 },
      )
    }

    // Validate test case exists
    console.log("🔍 Looking up test case:", testCaseId)
    const testCase = await prisma.testCase.findUnique({
      where: { id: testCaseId },
      include: {
        app: true,
        project: true,
      },
    })

    if (!testCase) {
      console.error("❌ Test case not found:", testCaseId)
      return NextResponse.json({ success: false, error: `Test case not found: ${testCaseId}` }, { status: 404 })
    }

    console.log("✅ [API] Test case found:", {
      id: testCase.id,
      name: testCase.name,
      stepsCount: typeof testCase.steps === "string" ? JSON.parse(testCase.steps).length : testCase.steps?.length || 0,
      app: testCase.app
        ? {
            id: testCase.app.id,
            name: testCase.app.name,
            platform: testCase.app.platform,
            filePath: testCase.app.filePath,
            packageName: testCase.app.packageName,
            mainActivity: testCase.app.mainActivity,
          }
        : null,
    })

    // CRITICAL FIX: Find or create device properly
    console.log("🔍 Looking up device with ID:", deviceId)

    // First try to find device by database ID
    let device = await prisma.device.findUnique({
      where: { id: deviceId },
    })

    console.log(
      "📱 Device lookup by database ID result:",
      device
        ? {
            id: device.id,
            deviceId: device.deviceId,
            name: device.name,
            status: device.status,
          }
        : "Not found",
    )

    // If not found by database ID, try by deviceId field
    if (!device) {
      console.log("🔍 Trying to find device by deviceId field:", deviceId)
      device = await prisma.device.findFirst({
        where: { deviceId: deviceId },
      })

      console.log(
        "📱 Device lookup by deviceId field result:",
        device
          ? {
              id: device.id,
              deviceId: device.deviceId,
              name: device.name,
              status: device.status,
            }
          : "Not found",
      )
    }

    // If still not found, check if device is active and create it
    if (!device) {
      console.log("📱 Device not found in database, checking if it's active...")

      try {
        const deviceInfoResponse = await fetch(
          `${process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"}/api/devices/${deviceId}/info`,
        )

        if (deviceInfoResponse.ok) {
          const deviceInfoData = await deviceInfoResponse.json()
          if (deviceInfoData.success && deviceInfoData.info) {
            console.log("📱 Creating new device record:", {
              deviceId: deviceId,
              name: deviceInfoData.info.model || deviceId,
              platform: "Android",
              type: "emulator",
              status: "connected",
            })

            device = await prisma.device.create({
              data: {
                deviceId: deviceId,
                name: deviceInfoData.info.model || deviceId,
                platform: "Android",
                type: "emulator",
                status: "connected",
                manufacturer: deviceInfoData.info.manufacturer || "Unknown",
                model: deviceInfoData.info.model || "Unknown",
                version: deviceInfoData.info.version || "Unknown",
                lastSeen: new Date(),
                createdAt: new Date(),
                updatedAt: new Date(),
              },
            })
            console.log("✅ Device registered successfully:", {
              id: device.id,
              deviceId: device.deviceId,
              name: device.name,
            })
          } else {
            throw new Error("Device is not responsive")
          }
        } else {
          throw new Error(`Device not found or offline: ${deviceId}`)
        }
      } catch (deviceError) {
        console.error("❌ Device validation failed:", deviceError)
        return NextResponse.json(
          {
            success: false,
            error: `Device not available: ${deviceId}`,
            details: deviceError.message,
            suggestion: "Make sure the emulator is running and connected",
          },
          { status: 404 },
        )
      }
    } else {
      // Update existing device
      await prisma.device.update({
        where: { id: device.id },
        data: {
          lastSeen: new Date(),
          status: "connected",
          updatedAt: new Date(),
        },
      })
      console.log("✅ Device found and updated:", {
        id: device.id,
        deviceId: device.deviceId,
        name: device.name,
      })
    }

    // CRITICAL: Perform APK analysis BEFORE creating test run
    console.log("🔍 [API] CRITICAL: Performing APK analysis BEFORE test execution...")

    if (!testCase.app?.filePath) {
      return NextResponse.json(
        {
          success: false,
          error: "APK file path is missing from test case",
          details: "Cannot proceed without APK file",
        },
        { status: 400 },
      )
    }

    console.log("📱 [API] Starting APK analysis for:", testCase.app.filePath)
    const apkAnalysis = await APKAnalyzer.analyzeAPK(testCase.app.filePath)
    console.log("📱 [API] APK Analysis result:", JSON.stringify(apkAnalysis, null, 2))

    if (!apkAnalysis.success || !apkAnalysis.packageName) {
      return NextResponse.json(
        {
          success: false,
          error: "APK analysis failed",
          details: apkAnalysis.error || "Could not extract package information from APK",
          apkAnalysis,
        },
        { status: 400 },
      )
    }

    // Update app record with analyzed data BEFORE test execution
    console.log("💾 [API] Updating app record with analyzed data...")
    const updateData = {
      packageName: apkAnalysis.packageName,
      version: apkAnalysis.versionName || testCase.app.version || "1.0.0",
      updatedAt: new Date(),
    }

    // Determine the best activity to use
    if (apkAnalysis.mainActivity) {
      updateData.mainActivity = apkAnalysis.mainActivity
      console.log("🎯 [API] Using main activity:", apkAnalysis.mainActivity)
    } else if (apkAnalysis.launchableActivity) {
      updateData.mainActivity = apkAnalysis.launchableActivity
      console.log("🎯 [API] Using launchable activity:", apkAnalysis.launchableActivity)
    } else if (apkAnalysis.allActivities && apkAnalysis.allActivities.length > 0) {
      updateData.mainActivity = apkAnalysis.allActivities[0]
      console.log("🎯 [API] Using first available activity:", apkAnalysis.allActivities[0])
    } else {
      // Generate a reasonable default
      updateData.mainActivity = `${apkAnalysis.packageName}.MainActivity`
      console.log("🎯 [API] Using generated activity:", updateData.mainActivity)
    }

    console.log("💾 [API] Updating app record with:", updateData)

    // Update app record in database
    const updatedApp = await prisma.app.update({
      where: { id: testCase.app.id },
      data: updateData,
    })

    console.log("✅ [API] App record updated successfully:", {
      id: updatedApp.id,
      packageName: updatedApp.packageName,
      mainActivity: updatedApp.mainActivity,
      version: updatedApp.version,
    })

    // Update testCase.app with new info for immediate use
    testCase.app = updatedApp

    console.log("✅ [API] testCase.app updated with analyzed data:", {
      packageName: testCase.app.packageName,
      mainActivity: testCase.app.mainActivity,
    })

    // Validate we have required app data
    if (!testCase.app.packageName) {
      return NextResponse.json(
        {
          success: false,
          error: "Package name is still missing after APK analysis",
          details: "APK analysis did not provide a valid package name",
        },
        { status: 400 },
      )
    }

    if (!testCase.app.mainActivity) {
      return NextResponse.json(
        {
          success: false,
          error: "Main activity is still missing after APK analysis",
          details: "APK analysis did not provide a valid main activity",
        },
        { status: 400 },
      )
    }

    // CRITICAL FIX: Create test run record with CORRECT device reference
    console.log("💾 Creating test run record with device database ID:", device.id)
    console.log("💾 Device details for test run:", {
      databaseId: device.id,
      deviceId: device.deviceId,
      name: device.name,
      status: device.status,
    })

    const testRun = await prisma.testRun.create({
      data: {
        testCaseId: testCase.id,
        deviceId: device.id, // Use the database ID, not the deviceId field
        projectId: testCase.projectId,
        status: "pending",
        result: JSON.stringify({
          message: "Test queued for WebDriverIO execution with PRE-ANALYZED app data",
          timestamp: new Date().toISOString(),
          runner: "webdriverio",
          apkAnalysis: apkAnalysis,
          analyzedAppData: {
            packageName: testCase.app.packageName,
            mainActivity: testCase.app.mainActivity,
          },
          deviceInfo: {
            databaseId: device.id,
            deviceId: device.deviceId,
            name: device.name,
          },
        }),
        screenshots: JSON.stringify([]),
        createdAt: new Date(),
      },
      include: {
        testCase: {
          include: {
            app: true,
          },
        },
        device: true,
      },
    })

    console.log("✅ Test run created successfully:", {
      id: testRun.id,
      testCaseId: testRun.testCaseId,
      deviceId: testRun.deviceId,
      deviceName: testRun.device.name,
      actualDeviceId: testRun.device.deviceId,
    })

    // Start WebDriverIO test execution asynchronously with PRE-ANALYZED app data
    executeWebDriverIOTestWithPreAnalyzedData(testRun, testCase, device, apkAnalysis)

    return NextResponse.json({
      success: true,
      message: "WebDriverIO test execution started with pre-analyzed app data",
      runner: "webdriverio",
      analyzedAppData: {
        packageName: testCase.app.packageName,
        mainActivity: testCase.app.mainActivity,
      },
      deviceInfo: {
        databaseId: device.id,
        deviceId: device.deviceId,
        name: device.name,
      },
      testRun: {
        ...testRun,
        result: JSON.parse(testRun.result),
        screenshots: JSON.parse(testRun.screenshots),
      },
    })
  } catch (error) {
    console.error("❌ Error creating test run:", error)
    console.error("❌ Error stack:", error.stack)

    return NextResponse.json(
      {
        success: false,
        error: `Failed to create test run: ${error.message}`,
        details: error.stack,
      },
      { status: 500 },
    )
  }
}

// Simplified WebDriverIO test execution with XPath focus
async function executeWebDriverIOTestWithPreAnalyzedData(testRun, testCase, device, apkAnalysis) {
  console.log("🎬 [EXECUTOR] Starting XPath-focused WebDriverIO test")
  console.log("📱 [EXECUTOR] App data:", {
    packageName: testCase.app.packageName,
    mainActivity: testCase.app.mainActivity,
    name: testCase.app.name,
    filePath: testCase.app.filePath,
  })
  console.log("📱 [EXECUTOR] Device data:", {
    databaseId: device.id,
    deviceId: device.deviceId,
    name: device.name,
  })

  const runner = new WebDriverIOTestRunner()

  try {
    // Update status to running
    await prisma.testRun.update({
      where: { id: testRun.id },
      data: {
        status: "running",
        startedAt: new Date(),
        result: JSON.stringify({
          message: "Starting XPath-focused test execution...",
          timestamp: new Date().toISOString(),
          runner: "webdriverio",
          phase: "execution-start",
          appData: {
            packageName: testCase.app.packageName,
            mainActivity: testCase.app.mainActivity,
          },
          deviceInfo: {
            databaseId: device.id,
            deviceId: device.deviceId,
            name: device.name,
          },
        }),
        updatedAt: new Date(),
      },
    })

    // Execute test with WebDriverIO - pass the actual deviceId for execution
    console.log("🎬 [EXECUTOR] Executing WebDriverIO test with deviceId:", device.deviceId)
    const executionResult = await runner.executeTest(testCase, { ...device, id: device.deviceId }, testCase.app)

    console.log("📊 [EXECUTOR] Test execution result:", {
      success: executionResult.success,
      duration: executionResult.duration,
      totalSteps: executionResult.summary?.total || 0,
      passedSteps: executionResult.summary?.passed || 0,
      failedSteps: executionResult.summary?.failed || 0,
    })

    // Parse test steps for context
    const steps = typeof testCase.steps === "string" ? JSON.parse(testCase.steps) : testCase.steps || []

    // Create final result
    const finalResult = {
      status: executionResult.success ? "passed" : "failed",
      runner: "webdriverio",
      execution: {
        success: executionResult.success,
        duration: executionResult.duration,
        steps: executionResult.steps || [],
        screenshots: executionResult.screenshots || [],
        errors: executionResult.errors || [],
      },
      summary: {
        totalSteps: executionResult.summary?.total || steps.length,
        passedSteps: executionResult.summary?.passed || 0,
        failedSteps: executionResult.summary?.failed || 0,
        skippedSteps: executionResult.summary?.skipped || 0,
        duration: executionResult.duration,
        success: executionResult.success,
      },
      app: {
        name: testCase.app?.name || "Unknown App",
        packageName: testCase.app?.packageName,
        mainActivity: testCase.app?.mainActivity,
        filePath: testCase.app?.filePath,
      },
      device: {
        id: device.deviceId, // Use actual device ID for display
        name: device.name,
        platform: device.platform,
      },
      logs: {
        stdout: executionResult.logs?.stdout || "",
        stderr: executionResult.logs?.stderr || "",
      },
      jsonResults: executionResult.jsonResults,
      timestamp: {
        startTime: new Date().toISOString(),
        endTime: new Date().toISOString(),
      },
    }

    // Update test run with results
    await prisma.testRun.update({
      where: { id: testRun.id },
      data: {
        status: executionResult.success ? "passed" : "failed",
        result: JSON.stringify(finalResult),
        completedAt: new Date(),
        duration: executionResult.duration,
        updatedAt: new Date(),
      },
    })

    console.log(`✅ [EXECUTOR] XPath-focused test completed: ${executionResult.success ? "PASSED" : "FAILED"}`)
    console.log(
      `📊 [EXECUTOR] Results: ${executionResult.summary?.passed || 0}/${executionResult.summary?.total || 0} steps passed`,
    )

    // Cleanup
    await runner.cleanup(testCase)
  } catch (error) {
    console.error("❌ [EXECUTOR] Test execution error:", error)

    try {
      await prisma.testRun.update({
        where: { id: testRun.id },
        data: {
          status: "error",
          result: JSON.stringify({
            error: error.message,
            timestamp: new Date().toISOString(),
            stack: error.stack,
            type: "webdriverio-execution-error",
            runner: "webdriverio",
            deviceInfo: {
              databaseId: device.id,
              deviceId: device.deviceId,
              name: device.name,
            },
          }),
          completedAt: new Date(),
          duration: 0,
          updatedAt: new Date(),
        },
      })

      await runner.cleanup(testCase)
    } catch (updateError) {
      console.error("❌ [EXECUTOR] Failed to update test run with error:", updateError)
    }
  }
}
