import { NextResponse } from "next/server"
import fs from "fs/promises"
import path from "path"

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url)
    const testCaseId = searchParams.get("testCaseId")

    console.log("🔍 [DEBUG] Checking test files for test case:", testCaseId)

    const testDir = path.join(process.cwd(), "temp", "tests")

    // List all files in test directory
    let files = []
    try {
      files = await fs.readdir(testDir)
      console.log("🔍 [DEBUG] Files in test directory:", files)
    } catch (error) {
      console.log("🔍 [DEBUG] Test directory doesn't exist or is empty")
    }

    // Check if specific test files exist
    let testFileContent = null
    let configFileContent = null

    if (testCaseId) {
      const testFileName = files.find((f) => f.includes(testCaseId) && f.endsWith(".js") && !f.includes("conf"))
      const configFileName = files.find((f) => f.includes(testCaseId) && f.includes("conf"))

      if (testFileName) {
        try {
          testFileContent = await fs.readFile(path.join(testDir, testFileName), "utf8")
          console.log("🔍 [DEBUG] Test file found:", testFileName)
        } catch (error) {
          console.log("🔍 [DEBUG] Error reading test file:", error.message)
        }
      }

      if (configFileName) {
        try {
          configFileContent = await fs.readFile(path.join(testDir, configFileName), "utf8")
          console.log("🔍 [DEBUG] Config file found:", configFileName)
        } catch (error) {
          console.log("🔍 [DEBUG] Error reading config file:", error.message)
        }
      }
    }

    return NextResponse.json({
      success: true,
      testDir,
      files,
      testFileContent: testFileContent ? testFileContent.substring(0, 1000) + "..." : null,
      configFileContent: configFileContent ? configFileContent.substring(0, 1000) + "..." : null,
    })
  } catch (error) {
    console.error("❌ [DEBUG] Error checking test files:", error)
    return NextResponse.json(
      {
        success: false,
        error: error.message,
      },
      { status: 500 },
    )
  }
}
