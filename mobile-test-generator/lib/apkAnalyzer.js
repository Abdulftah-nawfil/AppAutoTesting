import { exec } from "child_process"
import { promisify } from "util"
import fs from "fs"
import path from "path"
import os from "os"

const execAsync = promisify(exec)

class APKAnalyzer {
  static async findAAPTPath() {
    console.log("🔍 [APK-ANALYZER] Searching for aapt tool...")

    // Check if AAPT_PATH is set in environment
    if (process.env.AAPT_PATH && fs.existsSync(process.env.AAPT_PATH)) {
      console.log("✅ [APK-ANALYZER] Using AAPT_PATH from environment:", process.env.AAPT_PATH)
      return process.env.AAPT_PATH
    }

    // Common aapt locations
    const possiblePaths = [
      // Standard aapt command (if in PATH)
      "aapt",

      // macOS common locations
      `${os.homedir()}/Library/Android/sdk/build-tools`,
      `${os.homedir()}/Android/Sdk/build-tools`,
      "/usr/local/android-sdk/build-tools",
      "/opt/android-sdk/build-tools",

      // Environment variable locations
      process.env.ANDROID_HOME ? `${process.env.ANDROID_HOME}/build-tools` : null,
      process.env.ANDROID_SDK_ROOT ? `${process.env.ANDROID_SDK_ROOT}/build-tools` : null,
    ].filter(Boolean)

    // Try each path
    for (const basePath of possiblePaths) {
      try {
        if (basePath === "aapt") {
          // Test if aapt is in PATH
          const { stdout } = await execAsync("aapt version", { timeout: 5000 })
          if (stdout.includes("Android Asset Packaging Tool")) {
            console.log("✅ [APK-ANALYZER] Found aapt in PATH")
            return "aapt"
          }
        } else if (fs.existsSync(basePath)) {
          // Look for build-tools versions
          const versions = fs
            .readdirSync(basePath)
            .filter((dir) => {
              const fullPath = path.join(basePath, dir)
              return fs.statSync(fullPath).isDirectory()
            })
            .sort()
            .reverse() // Try newest versions first

          for (const version of versions) {
            const aaptPath = path.join(basePath, version, "aapt")
            if (fs.existsSync(aaptPath)) {
              try {
                const { stdout } = await execAsync(`"${aaptPath}" version`, { timeout: 5000 })
                if (stdout.includes("Android Asset Packaging Tool")) {
                  console.log("✅ [APK-ANALYZER] Found working aapt:", aaptPath)
                  return aaptPath
                }
              } catch (error) {
                continue
              }
            }
          }
        }
      } catch (error) {
        continue
      }
    }

    // Try to find via which/where command
    try {
      const { stdout } = await execAsync(os.platform() === "win32" ? "where aapt" : "which aapt")
      const aaptPath = stdout.trim()
      if (aaptPath && fs.existsSync(aaptPath)) {
        console.log("✅ [APK-ANALYZER] Found aapt via which/where:", aaptPath)
        return aaptPath
      }
    } catch (error) {
      // Continue
    }

    throw new Error(`
❌ aapt tool not found. 

🔧 QUICK FIX:
1. Run: node scripts/find-android-sdk.js
2. Follow the setup instructions shown
3. Or set AAPT_PATH in your .env.local file

📋 MANUAL SETUP:
1. Install Android Studio or Android SDK Command Line Tools
2. Add to ~/.zshrc: export PATH="$PATH:$ANDROID_HOME/build-tools/[VERSION]"
3. Run: source ~/.zshrc
`)
  }

  static async analyzeAPK(apkPath) {
    console.log("🔍 [APK-ANALYZER] Starting comprehensive APK analysis...")
    console.log("📁 [APK-ANALYZER] APK Path:", apkPath)

    try {
      // Check if file exists
      if (!apkPath) {
        throw new Error("APK path is null or undefined")
      }

      if (!fs.existsSync(apkPath)) {
        throw new Error(`APK file not found at path: ${apkPath}`)
      }

      // Check file size and permissions
      const stats = fs.statSync(apkPath)
      console.log("📊 [APK-ANALYZER] File stats:", {
        size: stats.size,
        isFile: stats.isFile(),
      })

      if (stats.size === 0) {
        throw new Error("APK file is empty")
      }

      // Find aapt tool
      let aaptPath
      try {
        aaptPath = await this.findAAPTPath()
        console.log("🔧 [APK-ANALYZER] Using aapt at:", aaptPath)
      } catch (aaptError) {
        console.error("❌ [APK-ANALYZER] aapt not found:", aaptError.message)

        // Try alternative analysis without aapt
        console.log("🔄 [APK-ANALYZER] Attempting alternative analysis without aapt...")
        return await this.alternativeAPKAnalysis(apkPath)
      }

      const analysis = {
        success: false,
        packageName: null,
        mainActivity: null,
        launchableActivity: null,
        allActivities: [],
        versionName: null,
        versionCode: null,
        error: null,
      }

      // Method 1: Basic aapt dump badging
      console.log("📱 [APK-ANALYZER] Method 1: Basic aapt analysis...")
      try {
        const basicResult = await this.basicAAPTAnalysis(apkPath, aaptPath)
        console.log("📊 [APK-ANALYZER] Basic analysis result:", basicResult)

        if (basicResult.success) {
          Object.assign(analysis, basicResult)
          console.log("✅ [APK-ANALYZER] Basic analysis successful")
        }
      } catch (basicError) {
        console.error("❌ [APK-ANALYZER] Basic analysis failed:", basicError.message)
        analysis.error = basicError.message
      }

      // Method 2: Detailed manifest analysis
      if (!analysis.mainActivity) {
        console.log("📱 [APK-ANALYZER] Method 2: Detailed manifest analysis...")
        try {
          const manifestResult = await this.detailedManifestAnalysis(apkPath, aaptPath)
          console.log("📊 [APK-ANALYZER] Manifest analysis result:", manifestResult)

          if (manifestResult.success) {
            analysis.mainActivity = manifestResult.mainActivity || analysis.mainActivity
            analysis.allActivities = [...(analysis.allActivities || []), ...(manifestResult.allActivities || [])]
            console.log("✅ [APK-ANALYZER] Manifest analysis successful")
          }
        } catch (manifestError) {
          console.error("❌ [APK-ANALYZER] Manifest analysis failed:", manifestError.message)
        }
      }

      // Method 3: Fallback activity generation
      if (!analysis.mainActivity && analysis.packageName) {
        console.log("📱 [APK-ANALYZER] Method 3: Generating fallback activity...")
        const fallbackActivities = [
          `${analysis.packageName}.MainActivity`,
          `${analysis.packageName}.main.MainActivity`,
          `${analysis.packageName}.ui.MainActivity`,
          `${analysis.packageName}.activity.MainActivity`,
          `${analysis.packageName}.MainAct`,
          `${analysis.packageName}.Main`,
        ]

        analysis.mainActivity = fallbackActivities[0]
        analysis.allActivities = [...(analysis.allActivities || []), ...fallbackActivities]
        console.log("🎯 [APK-ANALYZER] Using fallback activity:", analysis.mainActivity)
      }

      // Final validation
      analysis.success = !!(analysis.packageName && analysis.mainActivity)

      console.log("📊 [APK-ANALYZER] Final analysis result:", {
        success: analysis.success,
        packageName: analysis.packageName,
        mainActivity: analysis.mainActivity,
        activitiesFound: analysis.allActivities?.length || 0,
        error: analysis.error,
      })

      return analysis
    } catch (error) {
      console.error("❌ [APK-ANALYZER] Critical analysis error:", error)
      console.error("❌ [APK-ANALYZER] Error stack:", error.stack)

      return {
        success: false,
        error: error.message,
        packageName: null,
        mainActivity: null,
        stack: error.stack,
      }
    }
  }

  static async alternativeAPKAnalysis(apkPath) {
    console.log("🔄 [APK-ANALYZER] Running alternative APK analysis without aapt...")

    try {
      // Check if adb is available
      try {
        await execAsync("adb version")
        console.log("✅ [APK-ANALYZER] adb is available")
      } catch (adbError) {
        console.error("❌ [APK-ANALYZER] adb not found:", adbError.message)
        throw new Error("Both aapt and adb are unavailable. Please install Android SDK tools.")
      }

      // Try using adb to install and analyze
      const { stdout: devicesOutput } = await execAsync("adb devices")
      const deviceLines = devicesOutput.split("\n").filter((line) => line.includes("\tdevice"))

      if (deviceLines.length === 0) {
        throw new Error("No connected devices found for alternative analysis")
      }

      const deviceId = deviceLines[0].split("\t")[0]
      console.log("📱 [APK-ANALYZER] Using device for analysis:", deviceId)

      // Install APK temporarily
      console.log("📱 [APK-ANALYZER] Installing APK for analysis...")
      await execAsync(`adb -s ${deviceId} install -r "${apkPath}"`)

      // Get package name from installed packages
      const { stdout: packageList } = await execAsync(`adb -s ${deviceId} shell pm list packages -3`)
      const packages = packageList
        .split("\n")
        .map((line) => line.replace("package:", "").trim())
        .filter(Boolean)

      // Find the most recently installed package (likely our APK)
      let packageName = null
      if (packages.length > 0) {
        // Try to get package info for each package to find the right one
        for (const pkg of packages) {
          try {
            const { stdout: packageInfo } = await execAsync(`adb -s ${deviceId} shell dumpsys package ${pkg}`)
            if (
              packageInfo.includes("android.intent.action.MAIN") &&
              packageInfo.includes("android.intent.category.LAUNCHER")
            ) {
              packageName = pkg
              break
            }
          } catch (error) {
            continue
          }
        }

        // Fallback to first package
        if (!packageName) {
          packageName = packages[0]
        }
      }

      if (!packageName) {
        throw new Error("Could not determine package name from installed APK")
      }

      console.log("📦 [APK-ANALYZER] Found package name:", packageName)

      // Get main activity
      const { stdout: packageInfo } = await execAsync(`adb -s ${deviceId} shell dumpsys package ${packageName}`)
      const mainActivity = this.findMainActivityFromDumpsys(packageInfo, packageName)

      // Generate fallback if not found
      const finalMainActivity = mainActivity || `${packageName}.MainActivity`

      console.log("🎯 [APK-ANALYZER] Alternative analysis result:", {
        packageName,
        mainActivity: finalMainActivity,
      })

      return {
        success: true,
        packageName: packageName,
        mainActivity: finalMainActivity,
        method: "adb-analysis",
      }
    } catch (error) {
      console.error("❌ [APK-ANALYZER] Alternative analysis failed:", error)

      // Last resort: try to extract package name from filename
      const filename = path.basename(apkPath, ".apk")
      const packageName = filename.includes("-") ? filename.split("-")[0] : filename
      const mainActivity = `${packageName}.MainActivity`

      console.log("🎯 [APK-ANALYZER] Using filename-based fallback:", {
        packageName,
        mainActivity,
      })

      return {
        success: true,
        packageName: packageName,
        mainActivity: mainActivity,
        method: "filename-fallback",
        warning: "Analysis based on filename - may not be accurate",
      }
    }
  }

  static async basicAAPTAnalysis(apkPath, aaptPath) {
    console.log("🔧 [APK-ANALYZER] Running basic aapt dump badging...")

    try {
      // Use absolute path and proper escaping
      const absolutePath = path.resolve(apkPath)
      console.log("📁 [APK-ANALYZER] Using absolute path:", absolutePath)

      const command = `"${aaptPath}" dump badging "${absolutePath}"`
      console.log("🔧 [APK-ANALYZER] Executing command:", command)

      const { stdout, stderr } = await execAsync(command, {
        timeout: 30000, // 30 second timeout
        maxBuffer: 1024 * 1024 * 10, // 10MB buffer
      })

      if (stderr) {
        console.warn("⚠️ [APK-ANALYZER] aapt stderr:", stderr)
      }

      console.log("📝 [APK-ANALYZER] aapt stdout length:", stdout.length)
      console.log("📝 [APK-ANALYZER] aapt stdout preview:", stdout.substring(0, 500))

      const analysis = {
        success: false,
        packageName: null,
        mainActivity: null,
        versionName: null,
        versionCode: null,
      }

      // Extract package name
      const packageMatch = stdout.match(/package: name='([^']+)'/)
      if (packageMatch) {
        analysis.packageName = packageMatch[1]
        console.log("📦 [APK-ANALYZER] Package name found:", analysis.packageName)
      } else {
        console.warn("⚠️ [APK-ANALYZER] Package name not found in aapt output")
      }

      // Extract version info
      const versionNameMatch = stdout.match(/versionName='([^']+)'/)
      const versionCodeMatch = stdout.match(/versionCode='([^']+)'/)
      if (versionNameMatch) analysis.versionName = versionNameMatch[1]
      if (versionCodeMatch) analysis.versionCode = versionCodeMatch[1]

      // Extract launchable activity
      const launchableMatch = stdout.match(/launchable-activity: name='([^']+)'/)
      if (launchableMatch) {
        analysis.mainActivity = launchableMatch[1]
        console.log("🚀 [APK-ANALYZER] Launchable activity found:", analysis.mainActivity)
      } else {
        console.warn("⚠️ [APK-ANALYZER] Launchable activity not found in aapt output")
      }

      analysis.success = !!analysis.packageName
      return analysis
    } catch (error) {
      console.error("❌ [APK-ANALYZER] Basic aapt analysis failed:", error)
      throw new Error(`Basic aapt analysis failed: ${error.message}`)
    }
  }

  static async detailedManifestAnalysis(apkPath, aaptPath) {
    console.log("🔧 [APK-ANALYZER] Running detailed manifest analysis...")

    try {
      const absolutePath = path.resolve(apkPath)
      const command = `"${aaptPath}" dump xmltree "${absolutePath}" AndroidManifest.xml`
      console.log("🔧 [APK-ANALYZER] Executing manifest command:", command)

      const { stdout, stderr } = await execAsync(command, {
        timeout: 30000,
        maxBuffer: 1024 * 1024 * 10,
      })

      if (stderr) {
        console.warn("⚠️ [APK-ANALYZER] Manifest aapt stderr:", stderr)
      }

      console.log("📝 [APK-ANALYZER] Manifest output length:", stdout.length)

      const analysis = {
        success: false,
        mainActivity: null,
        allActivities: [],
      }

      // Look for activity declarations with MAIN/LAUNCHER intent
      const lines = stdout.split("\n")
      let currentActivity = null
      let hasMainAction = false
      let hasLauncherCategory = false

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i]

        // Look for activity name
        if (line.includes("E: activity") || line.includes("A: android:name")) {
          const activityMatch =
            line.match(/android:name.*="([^"]+)"/) || line.match(/android:name.*=\$0x[0-9a-f]+\$"([^"]+)"/)
          if (activityMatch) {
            currentActivity = activityMatch[1]
            hasMainAction = false
            hasLauncherCategory = false
            console.log("🎯 [APK-ANALYZER] Found activity:", currentActivity)
          }
        }

        // Look for MAIN action
        if (currentActivity && line.includes("android.intent.action.MAIN")) {
          hasMainAction = true
          console.log("✅ [APK-ANALYZER] Found MAIN action for:", currentActivity)
        }

        // Look for LAUNCHER category
        if (currentActivity && line.includes("android.intent.category.LAUNCHER")) {
          hasLauncherCategory = true
          console.log("✅ [APK-ANALYZER] Found LAUNCHER category for:", currentActivity)
        }

        // If we have both MAIN and LAUNCHER, this is our main activity
        if (currentActivity && hasMainAction && hasLauncherCategory) {
          analysis.mainActivity = currentActivity
          analysis.allActivities.push(currentActivity)
          console.log("🎯 [APK-ANALYZER] Main activity identified:", currentActivity)
          break
        }
      }

      analysis.success = !!analysis.mainActivity
      return analysis
    } catch (error) {
      console.error("❌ [APK-ANALYZER] Detailed manifest analysis failed:", error)
      throw new Error(`Manifest analysis failed: ${error.message}`)
    }
  }

  static findMainActivityFromDumpsys(dumpsysOutput, packageName) {
    const lines = dumpsysOutput.split("\n")

    // Look for MAIN/LAUNCHER intent filter
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      if (line.includes("android.intent.action.MAIN") && line.includes("android.intent.category.LAUNCHER")) {
        // Look backwards for the activity name
        for (let j = i; j >= Math.max(0, i - 10); j--) {
          const prevLine = lines[j]
          const activityMatch =
            prevLine.match(/Activity #\d+ \{[^}]+ ([^}]+)\}/) || prevLine.match(/([a-zA-Z0-9_.]+\/[a-zA-Z0-9_.]+)/)
          if (activityMatch) {
            let activityName = activityMatch[1]
            if (activityName.includes("/")) {
              activityName = activityName.split("/")[1]
            }
            if (activityName.startsWith(".")) {
              activityName = packageName + activityName
            }
            return activityName
          }
        }
      }
    }

    return null
  }
}

export default APKAnalyzer
