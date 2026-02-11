import fs from "fs"
import path from "path"
import { exec } from "child_process"
import { promisify } from "util"
import { generateWebDriverIOConfig, generateTestScript } from "./webdriverioConfig.js"

const execAsync = promisify(exec)

class WebDriverIOTestRunner {
  constructor() {
    this.testDir = "./test-runs"
    this.ensureTestDirectory()
  }

  ensureTestDirectory() {
    if (!fs.existsSync(this.testDir)) {
      fs.mkdirSync(this.testDir, { recursive: true })
      console.log("📁 [RUNNER] Created test directory:", this.testDir)
    }

    // Ensure results directory
    const resultsDir = path.join(this.testDir, "test-results")
    if (!fs.existsSync(resultsDir)) {
      fs.mkdirSync(resultsDir, { recursive: true })
      console.log("📁 [RUNNER] Created results directory:", resultsDir)
    }
  }

  async executeTest(testCase, device, app) {
    console.log("🚀 [RUNNER] Starting XPath-focused WebDriverIO test with Unicode support")
    console.log("📱 [RUNNER] Device:", device.id)
    console.log("📱 [RUNNER] App:", {
      name: app?.name,
      packageName: app?.packageName,
      mainActivity: app?.mainActivity,
      filePath: app?.filePath,
    })

    const startTime = Date.now()

    try {
      // Validate app data
      if (!app?.packageName || !app?.mainActivity || !app?.filePath) {
        throw new Error("Missing required app data (packageName, mainActivity, or filePath)")
      }

      // Generate unique test ID to avoid conflicts
      const testId = `${testCase.id}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      const configFileName = `wdio.${testId}.conf.js`
      const testFileName = `${testCase.name.replace(/[^a-zA-Z0-9]/g, "_")}_${testId}.js`

      console.log("📝 [RUNNER] Generating WebDriverIO configuration...")
      console.log("📝 [RUNNER] Test file name:", testFileName)
      console.log("📝 [RUNNER] Config file name:", configFileName)

      // Generate config with the correct test file name
      const config = generateWebDriverIOConfig(device, app, testCase, testFileName)
      const configContent = `exports.config = ${JSON.stringify(config, null, 2)};`

      // Write configuration
      const configPath = path.join(this.testDir, configFileName)
      fs.writeFileSync(configPath, configContent)
      console.log("✅ [RUNNER] Config written:", configPath)

      // Generate test script
      console.log("📝 [RUNNER] Generating test script...")
      const testScript = generateTestScript(testCase, device, app)

      // Write test script
      const testPath = path.join(this.testDir, testFileName)
      fs.writeFileSync(testPath, testScript)
      console.log("✅ [RUNNER] Test script written:", testPath)

      // Verify files exist before execution
      if (!fs.existsSync(configPath)) {
        throw new Error(`Config file not found: ${configPath}`)
      }
      if (!fs.existsSync(testPath)) {
        throw new Error(`Test file not found: ${testPath}`)
      }

      console.log("🔍 [RUNNER] Files verified:")
      console.log("🔍 [RUNNER] Config exists:", fs.existsSync(configPath))
      console.log("🔍 [RUNNER] Test exists:", fs.existsSync(testPath))

      // Execute WebDriverIO test
      console.log("🎬 [RUNNER] Executing WebDriverIO test...")
      const command = `npx wdio run ${configFileName}`

      console.log("🔧 [RUNNER] Command:", command)
      console.log("📁 [RUNNER] Working directory:", this.testDir)

      const { stdout, stderr } = await execAsync(command, {
        cwd: this.testDir,
        timeout: 600000, // 10 minutes
        env: {
          ...process.env,
          NODE_ENV: "test",
        },
      })

      const duration = Date.now() - startTime

      console.log("✅ [RUNNER] Test execution completed")
      console.log("⏱️ [RUNNER] Duration:", duration, "ms")

      // Parse results
      const testResults = this.parseTestResults(stdout, stderr, duration)

      // Read JSON results if available
      const resultsDir = path.join(this.testDir, "test-results")
      const jsonResults = this.readJsonResults(resultsDir, testId)

      return {
        ...testResults,
        configPath,
        testPath,
        jsonResults,
        logs: {
          stdout: stdout || "",
          stderr: stderr || "",
        },
      }
    } catch (error) {
      const duration = Date.now() - startTime

      console.error("❌ [RUNNER] Test execution failed:", error.message)

      return {
        success: false,
        duration,
        error: error.message,
        summary: {
          total: 0,
          passed: 0,
          failed: 1,
          skipped: 0,
        },
        steps: [],
        logs: {
          stdout: error.stdout || "",
          stderr: error.stderr || "",
        },
      }
    }
  }

  parseTestResults(stdout, stderr, duration) {
    console.log("📊 [RUNNER] Parsing test results...")

    const results = {
      success: false,
      duration,
      summary: {
        total: 0,
        passed: 0,
        failed: 0,
        skipped: 0,
      },
      steps: [],
      screenshots: [],
      errors: [],
    }

    if (!stdout) {
      console.log("⚠️ [RUNNER] No stdout to parse")
      return results
    }

    const lines = stdout.split("\n")
    let currentStep = null

    for (const line of lines) {
      // Parse step start
      if (line.includes("=== Step") && line.includes("===")) {
        const stepMatch = line.match(/Step (\d+):\s*(.+?)\s*===/)
        if (stepMatch) {
          if (currentStep) {
            // Finish previous step
            results.steps.push(currentStep)
          }
          currentStep = {
            stepNumber: Number.parseInt(stepMatch[1]),
            action: stepMatch[2],
            status: "running",
            logs: [],
            startTime: new Date().toISOString(),
          }
        }
      }

      // Parse step completion
      if (line.includes("Step") && line.includes("completed")) {
        const stepMatch = line.match(/Step (\d+) completed/)
        if (stepMatch && currentStep && currentStep.stepNumber === Number.parseInt(stepMatch[1])) {
          currentStep.status = "passed"
          currentStep.endTime = new Date().toISOString()
          results.summary.passed++
        }
      }

      // Parse step failure
      if (line.includes("Step") && line.includes("failed")) {
        const stepMatch = line.match(/Step (\d+) failed/)
        if (stepMatch && currentStep && currentStep.stepNumber === Number.parseInt(stepMatch[1])) {
          currentStep.status = "failed"
          currentStep.endTime = new Date().toISOString()
          results.summary.failed++
        }
      }

      // Parse screenshots
      if (line.includes("screenshot taken")) {
        results.screenshots.push({
          timestamp: new Date().toISOString(),
          description: line.trim(),
        })
      }

      // Parse errors
      if (line.includes("❌") || line.includes("Error:")) {
        results.errors.push({
          message: line.trim(),
          timestamp: new Date().toISOString(),
        })
      }

      // Add logs to current step
      if (currentStep) {
        currentStep.logs.push(line.trim())
      }
    }

    // Finish last step
    if (currentStep) {
      results.steps.push(currentStep)
    }

    // Calculate totals
    results.summary.total = results.summary.passed + results.summary.failed + results.summary.skipped

    // Determine overall success
    results.success = results.summary.failed === 0 && results.summary.passed > 0 && !stderr.includes("Error")

    console.log("📊 [RUNNER] Parsed results:", {
      success: results.success,
      total: results.summary.total,
      passed: results.summary.passed,
      failed: results.summary.failed,
      screenshots: results.screenshots.length,
      errors: results.errors.length,
    })

    return results
  }

  readJsonResults(resultsDir, testId) {
    try {
      const files = fs.readdirSync(resultsDir)
      const jsonFile = files.find((file) => file.includes(testId) && file.endsWith(".json"))

      if (jsonFile) {
        const jsonPath = path.join(resultsDir, jsonFile)
        const jsonContent = fs.readFileSync(jsonPath, "utf8")
        const jsonResults = JSON.parse(jsonContent)
        console.log("📊 [RUNNER] JSON results loaded:", jsonFile)
        return jsonResults
      }
    } catch (error) {
      console.log("⚠️ [RUNNER] Could not read JSON results:", error.message)
    }

    return null
  }

  async cleanup(testCase) {
    try {
      // Clean up all files with this test case pattern
      const testPattern = testCase.name.replace(/[^a-zA-Z0-9]/g, "_")
      const files = fs.readdirSync(this.testDir)

      for (const file of files) {
        if (file.includes(testPattern) && (file.endsWith(".js") || file.endsWith(".conf.js"))) {
          const filePath = path.join(this.testDir, file)
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath)
            console.log("🗑️ [RUNNER] Cleaned up file:", filePath)
          }
        }
      }
    } catch (error) {
      console.warn("⚠️ [RUNNER] Cleanup failed:", error.message)
    }
  }
}

export default WebDriverIOTestRunner
