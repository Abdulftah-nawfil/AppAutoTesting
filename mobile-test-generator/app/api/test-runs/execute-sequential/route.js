import { NextResponse } from "next/server"
import prisma from "../../../../lib/database.js"
import WebDriverIOTestRunner from "../../../../lib/webdriverioTestRunner.js"
import APKAnalyzer from "../../../../lib/apkAnalyzer.js"

export async function POST(request) {
  try {
    const { testCaseIds, deviceId, projectId } = await request.json()

    console.log("🚀 Starting WebDriverIO sequential test execution:", {
      testCaseIds,
      deviceId,
      projectId,
    })

    if (!testCaseIds || !Array.isArray(testCaseIds) || testCaseIds.length === 0) {
      return NextResponse.json({
        success: false,
        error: "No test cases provided",
      })
    }

    if (!deviceId || !projectId) {
      return NextResponse.json({
        success: false,
        error: "Device ID and Project ID are required",
      })
    }

    // Validate device exists
    const device = await prisma.device.findUnique({
      where: { id: deviceId },
    })

    if (!device) {
      return NextResponse.json({
        success: false,
        error: "Device not found",
      })
    }

    // Validate test cases exist and get full details
    const testCases = await prisma.testCase.findMany({
      where: {
        id: { in: testCaseIds },
        projectId: projectId,
      },
      include: {
        app: true,
        project: true,
      },
    })

    if (testCases.length !== testCaseIds.length) {
      return NextResponse.json({
        success: false,
        error: "Some test cases not found or don't belong to the project",
      })
    }

    console.log(`✅ Validation passed, starting WebDriverIO sequential execution of ${testCases.length} test cases`)

    // Start sequential execution asynchronously
    executeWebDriverIOSequentialTests(testCases, device, projectId)

    return NextResponse.json({
      success: true,
      message: `WebDriverIO sequential execution started: ${testCases.length} test cases`,
      summary: {
        totalTests: testCases.length,
        deviceName: device.name,
        runner: "webdriverio",
        estimatedDuration: `${testCases.length * 3} minutes`,
      },
      testCases: testCases.map((tc) => ({
        id: tc.id,
        name: tc.name,
        appName: tc.app?.name,
        steps: typeof tc.steps === "string" ? JSON.parse(tc.steps).length : tc.steps?.length || 0,
      })),
    })
  } catch (error) {
    console.error("❌ WebDriverIO sequential execution error:", error)
    return NextResponse.json({
      success: false,
      error: "Failed to start WebDriverIO sequential execution: " + error.message,
    })
  }
}

// WebDriverIO Sequential Test Execution Function
async function executeWebDriverIOSequentialTests(testCases, device, projectId) {
  console.log(`🎬 Starting WebDriverIO sequential execution of ${testCases.length} test cases`)

  const results = []
  const runner = new WebDriverIOTestRunner()

  for (let i = 0; i < testCases.length; i++) {
    const testCase = testCases[i]
    const sequenceInfo = `${i + 1}/${testCases.length}`

    try {
      console.log(`🔄 WebDriverIO Sequential Test ${sequenceInfo}: ${testCase.name}`)

      // CRITICAL: Ensure app has required data before execution
      let updatedApp = testCase.app

      if (!testCase.app?.packageName || !testCase.app?.mainActivity) {
        console.log(`🔍 App data incomplete for ${testCase.app?.name}, running APK analysis...`)

        if (!testCase.app?.filePath) {
          throw new Error("APK file path is missing")
        }

        const apkAnalysis = await APKAnalyzer.analyzeAPK(testCase.app.filePath)
        console.log("📱 APK Analysis result:", apkAnalysis)

        if (!apkAnalysis.success || !apkAnalysis.packageName) {
          throw new Error(`APK analysis failed: ${apkAnalysis.error || "Could not extract package information"}`)
        }

        // Update app record with analyzed data
        const updateData = {
          packageName: apkAnalysis.packageName,
          version: apkAnalysis.versionName || testCase.app.version || "1.0.0",
          updatedAt: new Date(),
        }

        if (apkAnalysis.mainActivity) {
          updateData.mainActivity = apkAnalysis.mainActivity
        } else if (apkAnalysis.launchableActivity) {
          updateData.mainActivity = apkAnalysis.launchableActivity
        } else if (apkAnalysis.allActivities && apkAnalysis.allActivities.length > 0) {
          updateData.mainActivity = apkAnalysis.allActivities[0]
        } else {
          updateData.mainActivity = `${apkAnalysis.packageName}.MainActivity`
        }

        console.log("💾 Updating app record with analyzed data:", updateData)

        updatedApp = await prisma.app.update({
          where: { id: testCase.app.id },
          data: updateData,
        })

        console.log("✅ App record updated successfully")
      }

      // Create test run record
      const testRun = await prisma.testRun.create({
        data: {
          testCaseId: testCase.id,
          deviceId: device.deviceId, // Use actual device ID for compatibility
          projectId: projectId,
          status: "running",
          startedAt: new Date(),
          result: JSON.stringify({
            message: `WebDriverIO Sequential Test ${sequenceInfo}`,
            runner: "webdriverio",
            sequenceIndex: i,
            totalInSequence: testCases.length,
            timestamp: new Date().toISOString(),
          }),
          screenshots: JSON.stringify([]),
        },
      })

      console.log(`📝 Created test run: ${testRun.id} for sequential test ${sequenceInfo}`)

      // Prepare device info for WebDriverIO
      const deviceInfo = {
        id: device.deviceId,
        name: device.name,
        platform: device.platform || "Android",
        version: device.version || "11.0",
      }

      // Execute test with WebDriverIO
      console.log(`🎬 Executing WebDriverIO test ${sequenceInfo}...`)
      const executionResult = await runner.executeTest(testCase, deviceInfo, updatedApp)

      console.log(`📊 WebDriverIO test ${sequenceInfo} result:`, {
        success: executionResult.success,
        duration: executionResult.duration,
        steps: executionResult.summary?.total || 0,
      })

      // Parse test steps for context
      const steps = typeof testCase.steps === "string" ? JSON.parse(testCase.steps) : testCase.steps || []

      // Create final result
      const finalResult = {
        status: executionResult.success ? "passed" : "failed",
        runner: "webdriverio",
        sequenceInfo: {
          index: i,
          total: testCases.length,
          position: sequenceInfo,
        },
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
          name: updatedApp?.name || "Unknown App",
          packageName: updatedApp?.packageName,
          mainActivity: updatedApp?.mainActivity,
          filePath: updatedApp?.filePath,
        },
        device: {
          id: device.deviceId,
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

      results.push({
        testCaseId: testCase.id,
        testRunId: testRun.id,
        testCaseName: testCase.name,
        success: executionResult.success,
        duration: executionResult.duration,
        sequenceIndex: i,
        result: finalResult,
      })

      console.log(
        `✅ WebDriverIO Sequential Test ${sequenceInfo} completed: ${executionResult.success ? "PASSED" : "FAILED"}`,
      )

      // Cleanup test files
      await runner.cleanup(testCase)

      // Wait between tests to avoid conflicts (5 seconds)
      if (i < testCases.length - 1) {
        console.log(`⏳ Waiting 5 seconds before next WebDriverIO test...`)
        await new Promise((resolve) => setTimeout(resolve, 5000))
      }
    } catch (error) {
      console.error(`❌ WebDriverIO Sequential Test ${sequenceInfo} failed:`, error)

      // Try to update test run with error if it was created
      try {
        const existingRun = await prisma.testRun.findFirst({
          where: {
            testCaseId: testCase.id,
            deviceId: device.deviceId,
            status: "running",
          },
          orderBy: { createdAt: "desc" },
        })

        if (existingRun) {
          await prisma.testRun.update({
            where: { id: existingRun.id },
            data: {
              status: "error",
              result: JSON.stringify({
                error: error.message,
                runner: "webdriverio",
                sequenceInfo: {
                  index: i,
                  total: testCases.length,
                  position: sequenceInfo,
                },
                timestamp: new Date().toISOString(),
                stack: error.stack,
              }),
              completedAt: new Date(),
              updatedAt: new Date(),
            },
          })
        }
      } catch (updateError) {
        console.error("Failed to update test run with error:", updateError)
      }

      results.push({
        testCaseId: testCase.id,
        testCaseName: testCase.name,
        success: false,
        error: error.message,
        sequenceIndex: i,
      })

      // Cleanup on error
      try {
        await runner.cleanup(testCase)
      } catch (cleanupError) {
        console.warn("⚠️ Cleanup warning:", cleanupError.message)
      }

      // Continue with next test even if current one fails
      console.log(`⚠️ Continuing with next test despite failure...`)
    }
  }

  // Calculate final summary
  const totalTests = results.length
  const passedTests = results.filter((r) => r.success).length
  const failedTests = totalTests - passedTests
  const totalDuration = results.reduce((sum, r) => sum + (r.duration || 0), 0)

  console.log(`📊 WebDriverIO Sequential Execution Summary:`, {
    totalTests,
    passedTests,
    failedTests,
    totalDuration: `${totalDuration}ms`,
    successRate: `${((passedTests / totalTests) * 100).toFixed(1)}%`,
  })

  console.log(`✅ WebDriverIO sequential execution completed: ${passedTests}/${totalTests} tests passed`)
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url)
    const projectId = searchParams.get("projectId")

    // Get recent sequential test runs
    const recentRuns = await prisma.testRun.findMany({
      where: projectId ? { projectId } : {},
      include: {
        testCase: {
          include: {
            app: true,
          },
        },
        device: true,
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    })

    // Group by potential sequential executions (same device, close timestamps)
    const sequentialGroups = []
    const processedRuns = new Set()

    for (const run of recentRuns) {
      if (processedRuns.has(run.id)) continue

      try {
        const result = typeof run.result === "string" ? JSON.parse(run.result) : run.result
        if (result?.sequenceInfo) {
          // This is part of a sequential execution
          const relatedRuns = recentRuns.filter((r) => {
            if (processedRuns.has(r.id)) return false
            try {
              const rResult = typeof r.result === "string" ? JSON.parse(r.result) : r.result
              return (
                rResult?.sequenceInfo &&
                r.deviceId === run.deviceId &&
                Math.abs(new Date(r.createdAt) - new Date(run.createdAt)) < 600000 // Within 10 minutes
              )
            } catch {
              return false
            }
          })

          relatedRuns.forEach((r) => processedRuns.add(r.id))

          sequentialGroups.push({
            id: `seq_${run.deviceId}_${new Date(run.createdAt).getTime()}`,
            deviceName: run.device?.name || "Unknown Device",
            startTime: new Date(Math.min(...relatedRuns.map((r) => new Date(r.createdAt)))),
            endTime: new Date(Math.max(...relatedRuns.map((r) => new Date(r.completedAt || r.createdAt)))),
            totalTests: relatedRuns.length,
            passedTests: relatedRuns.filter((r) => r.status === "passed").length,
            failedTests: relatedRuns.filter((r) => r.status === "failed").length,
            errorTests: relatedRuns.filter((r) => r.status === "error").length,
            runner: "webdriverio",
            runs: relatedRuns.map((r) => ({
              ...r,
              result: typeof r.result === "string" ? JSON.parse(r.result) : r.result,
            })),
          })
        }
      } catch (parseError) {
        console.warn("Failed to parse test run result:", parseError)
      }
    }

    return NextResponse.json({
      success: true,
      sequentialExecutions: sequentialGroups,
      totalExecutions: sequentialGroups.length,
    })
  } catch (error) {
    console.error("❌ Error getting sequential execution status:", error)
    return NextResponse.json({
      success: false,
      error: "Failed to get execution status: " + error.message,
    })
  }
}
