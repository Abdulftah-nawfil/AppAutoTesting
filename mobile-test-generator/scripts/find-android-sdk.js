import { exec } from "child_process"
import { promisify } from "util"
import fs from "fs"
import path from "path"
import os from "os"

const execAsync = promisify(exec)

async function findAndroidSDK() {
  console.log("🔍 Searching for Android SDK installation...")
  console.log("🏠 Home directory:", os.homedir())
  console.log("💻 Platform:", os.platform())

  const possibleSDKPaths = [
    // macOS common locations
    `${os.homedir()}/Library/Android/sdk`,
    `${os.homedir()}/Android/Sdk`,
    "/usr/local/android-sdk",
    "/opt/android-sdk",

    // Environment variables
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    process.env.ANDROID_SDK,

    // Check if Android Studio is installed
    `${os.homedir()}/Library/Android/sdk`,
    "/Applications/Android Studio.app/Contents/android-sdk",
  ].filter(Boolean)

  console.log("📍 Checking these potential SDK locations:")
  possibleSDKPaths.forEach((path, index) => {
    console.log(`   ${index + 1}. ${path}`)
  })

  let foundSDK = null
  const foundBuildTools = []

  for (const sdkPath of possibleSDKPaths) {
    try {
      if (fs.existsSync(sdkPath)) {
        console.log(`✅ Found SDK directory: ${sdkPath}`)
        foundSDK = sdkPath

        // Check for build-tools
        const buildToolsPath = path.join(sdkPath, "build-tools")
        if (fs.existsSync(buildToolsPath)) {
          const versions = fs
            .readdirSync(buildToolsPath)
            .filter((dir) => {
              const fullPath = path.join(buildToolsPath, dir)
              return fs.statSync(fullPath).isDirectory()
            })
            .sort()
            .reverse() // Newest first

          console.log(`📦 Found build-tools versions:`, versions)

          for (const version of versions) {
            const aaptPath = path.join(buildToolsPath, version, "aapt")
            if (fs.existsSync(aaptPath)) {
              foundBuildTools.push({
                version,
                aaptPath,
                fullPath: path.join(buildToolsPath, version),
              })
              console.log(`✅ Found aapt: ${aaptPath}`)
            }
          }
        }
        break
      }
    } catch (error) {
      console.log(`❌ Error checking ${sdkPath}:`, error.message)
    }
  }

  if (!foundSDK) {
    console.log("❌ Android SDK not found!")
    console.log("📋 To install Android SDK:")
    console.log("   1. Install Android Studio from https://developer.android.com/studio")
    console.log("   2. Or install command line tools from https://developer.android.com/studio#command-tools")
    return
  }

  if (foundBuildTools.length === 0) {
    console.log("❌ No build-tools with aapt found!")
    console.log("📋 To install build-tools:")
    console.log("   1. Open Android Studio")
    console.log("   2. Go to SDK Manager")
    console.log("   3. Install Android SDK Build-Tools")
    return
  }

  // Test the newest aapt
  const newestBuildTool = foundBuildTools[0]
  console.log(`🧪 Testing aapt: ${newestBuildTool.aaptPath}`)

  try {
    const { stdout } = await execAsync(`"${newestBuildTool.aaptPath}" version`)
    console.log("✅ aapt is working!")
    console.log("📄 aapt version:", stdout.trim())
  } catch (error) {
    console.log("❌ aapt test failed:", error.message)
  }

  // Generate environment setup
  console.log("\n🔧 SETUP INSTRUCTIONS:")
  console.log("=" * 50)
  console.log("Add these to your shell profile (~/.zshrc or ~/.bash_profile):")
  console.log("")
  console.log(`export ANDROID_HOME="${foundSDK}"`)
  console.log(`export ANDROID_SDK_ROOT="${foundSDK}"`)
  console.log(`export PATH="$PATH:${newestBuildTool.fullPath}"`)
  console.log("")
  console.log("Then run: source ~/.zshrc")
  console.log("")
  console.log("🔧 OR create .env.local file in your project:")
  console.log(`ANDROID_HOME=${foundSDK}`)
  console.log(`ANDROID_SDK_ROOT=${foundSDK}`)
  console.log(`AAPT_PATH=${newestBuildTool.aaptPath}`)

  return {
    sdkPath: foundSDK,
    buildTools: foundBuildTools,
    recommendedAAPT: newestBuildTool.aaptPath,
  }
}

// Run the diagnostic
findAndroidSDK().catch(console.error)
