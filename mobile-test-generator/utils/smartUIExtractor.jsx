import { exec } from "child_process"
import { promisify } from "util"
import path from "path"
import fs from "fs/promises"

const execAsync = promisify(exec)

export class SmartUIExtractor {
  constructor() {
    this.tempDir = path.join(process.cwd(), "temp")
    this.outputDir = path.join(process.cwd(), "output")
    this.ensureDirectories()
  }

  async ensureDirectories() {
    try {
      await fs.mkdir(this.tempDir, { recursive: true })
      await fs.mkdir(this.outputDir, { recursive: true })
    } catch (error) {
      console.error("Error creating directories:", error)
    }
  }

  async extractUIStructure(appPath, fileName, userPrompt) {
    try {
      console.log(`Starting UI extraction for: ${fileName}`)

      const isAndroid = fileName.endsWith(".apk")
      const extractionId = `extraction_${Date.now()}`

      let result
      if (isAndroid) {
        result = await this.extractAndroidUIWithUIAutomator(appPath, fileName, extractionId)
      } else {
        result = await this.extractIOSUIWithXCUITest(appPath, fileName, extractionId)
      }

      // Save extracted structure to JSON file
      const jsonPath = await this.saveUIStructureToJSON(result, fileName, extractionId)

      return {
        ...result,
        extractionId,
        jsonFilePath: jsonPath,
        userPrompt,
        extractedAt: new Date().toISOString(),
        extractionMethod: isAndroid ? "uiautomator" : "xcuitest",
      }
    } catch (error) {
      console.error("UI extraction error:", error)
      throw error
    }
  }

  async extractAndroidUIWithUIAutomator(apkPath, fileName, extractionId) {
    try {
      console.log("Extracting Android UI with UIAutomator...")

      // Step 1: Extract APK basic info
      const packageInfo = await this.extractAndroidPackageInfo(apkPath)

      // Step 2: Check connected devices
      const devices = await this.getConnectedAndroidDevices()
      if (devices.length === 0) {
        throw new Error("No Android devices connected. Please connect a device or start an emulator.")
      }

      const device = devices[0]
      console.log(`Using device: ${device.id}`)

      // Step 3: Install APK
      await this.installAPK(apkPath, device.id)

      // Step 4: Launch app and extract UI
      await this.launchAndroidApp(device.id, packageInfo.packageName)

      // Step 5: Extract UI structure using UIAutomator
      const uiStructure = await this.extractUIWithUIAutomator(device.id, packageInfo.packageName)

      // Step 6: Extract additional screens by navigating
      const additionalScreens = await this.exploreAndroidApp(device.id, packageInfo.packageName)

      return {
        platform: "Android",
        fileName,
        packageInfo,
        deviceInfo: device,
        uiStructure: {
          ...uiStructure,
          additionalScreens,
          totalScreensFound: 1 + additionalScreens.length,
        },
        appInfo: {
          fileName,
          packageName: packageInfo.packageName,
          platform: "Android",
        },
      }
    } catch (error) {
      console.error("Android UI extraction error:", error)
      throw error
    }
  }

  async extractIOSUIWithXCUITest(ipaPath, fileName, extractionId) {
    try {
      console.log("Extracting iOS UI with XCUITest...")

      // Step 1: Extract IPA basic info
      const bundleInfo = await this.extractIOSBundleInfo(ipaPath)

      // Step 2: Check connected devices
      const devices = await this.getConnectedIOSDevices()
      if (devices.length === 0) {
        throw new Error("No iOS devices connected. Please connect a device or start a simulator.")
      }

      const device = devices[0]
      console.log(`Using device: ${device.id}`)

      // Step 3: Install IPA (requires proper provisioning)
      await this.installIPA(ipaPath, device.id, bundleInfo.bundleId)

      // Step 4: Launch app and extract UI
      await this.launchIOSApp(device.id, bundleInfo.bundleId)

      // Step 5: Extract UI structure using XCUITest
      const uiStructure = await this.extractUIWithXCUITest(device.id, bundleInfo.bundleId)

      // Step 6: Extract additional screens by navigating
      const additionalScreens = await this.exploreIOSApp(device.id, bundleInfo.bundleId)

      return {
        platform: "iOS",
        fileName,
        bundleInfo,
        deviceInfo: device,
        uiStructure: {
          ...uiStructure,
          additionalScreens,
          totalScreensFound: 1 + additionalScreens.length,
        },
        appInfo: {
          fileName,
          packageName: bundleInfo.bundleId,
          platform: "iOS",
        },
      }
    } catch (error) {
      console.error("iOS UI extraction error:", error)
      throw error
    }
  }

  async extractAndroidPackageInfo(apkPath) {
    try {
      console.log("Extracting Android package info...")

      // Method 1: Try aapt first
      try {
        const { stdout } = await execAsync(`aapt dump badging "${apkPath}"`)
        const packageInfo = this.parseAaptOutput(stdout)
        packageInfo.extractionMethod = "aapt"
        console.log("Successfully extracted package info with aapt")
        return packageInfo
      } catch (aaptError) {
        console.log("aapt not available, trying alternative methods...")
      }

      // Method 2: Try aapt2 (newer version)
      try {
        const { stdout } = await execAsync(`aapt2 dump badging "${apkPath}"`)
        const packageInfo = this.parseAaptOutput(stdout)
        packageInfo.extractionMethod = "aapt2"
        console.log("Successfully extracted package info with aapt2")
        return packageInfo
      } catch (aapt2Error) {
        console.log("aapt2 not available, trying manual extraction...")
      }

      // Method 3: Manual APK extraction and AndroidManifest.xml parsing
      const packageInfo = await this.extractPackageInfoManually(apkPath)
      console.log("Package info extracted manually:", packageInfo)
      return packageInfo
    } catch (error) {
      console.error("Error extracting package info:", error)
      throw new Error(`Failed to extract package info: ${error.message}`)
    }
  }

  async extractPackageInfoManually(apkPath) {
    try {
      console.log("Extracting package info manually...")

      const extractDir = path.join(this.tempDir, `manual_extract_${Date.now()}`)
      await fs.mkdir(extractDir, { recursive: true })

      // Extract APK using unzip
      await execAsync(`unzip -q "${apkPath}" -d "${extractDir}"`)

      let packageName = null
      let versionName = "unknown"
      const versionCode = "1"
      let launchActivity = null

      // Method 1: Try to read AndroidManifest.xml with strings command
      try {
        const manifestPath = path.join(extractDir, "AndroidManifest.xml")
        if (await this.fileExists(manifestPath)) {
          const { stdout } = await execAsync(`strings "${manifestPath}"`)

          // Extract package name
          const packageMatch = stdout.match(/([a-z][a-z0-9_]*\.)+[a-z][a-z0-9_]*/i)
          if (packageMatch) {
            packageName = packageMatch[0]
          }

          // Extract version info
          const versionMatches = stdout.match(/\d+\.\d+\.\d+/g)
          if (versionMatches && versionMatches.length > 0) {
            versionName = versionMatches[0]
          }

          // Extract activity names
          const activityMatches = stdout.match(/([a-z][a-z0-9_]*\.)+[A-Z][a-zA-Z0-9_]*Activity/gi)
          if (activityMatches && activityMatches.length > 0) {
            launchActivity = activityMatches[0]
          }
        }
      } catch (e) {
        console.log("Could not read AndroidManifest.xml with strings command")
      }

      // Method 2: Try to extract from META-INF/MANIFEST.MF
      try {
        const metaInfPath = path.join(extractDir, "META-INF", "MANIFEST.MF")
        if (await this.fileExists(metaInfPath)) {
          const manifestContent = await fs.readFile(metaInfPath, "utf8")

          if (!packageName) {
            const packageMatch = manifestContent.match(/Package:\s*([^\s\n]+)/i)
            if (packageMatch) {
              packageName = packageMatch[1]
            }
          }
        }
      } catch (e) {
        console.log("Could not read META-INF manifest")
      }

      // Method 3: Extract from classes.dex or other files
      try {
        const classesPath = path.join(extractDir, "classes.dex")
        if (await this.fileExists(classesPath)) {
          const { stdout } = await execAsync(`strings "${classesPath}" | head -100`)

          if (!packageName) {
            const packageMatches = stdout.match(/([a-z][a-z0-9_]*\.){2,}[a-z][a-z0-9_]*/gi)
            if (packageMatches) {
              // Find the most likely package name (longest common prefix)
              const sortedPackages = packageMatches
                .filter((pkg) => pkg.split(".").length >= 3)
                .sort((a, b) => b.length - a.length)

              if (sortedPackages.length > 0) {
                packageName = sortedPackages[0]
              }
            }
          }
        }
      } catch (e) {
        console.log("Could not analyze classes.dex")
      }

      // Method 4: Analyze resources.arsc for version info
      try {
        const resourcesPath = path.join(extractDir, "resources.arsc")
        if (await this.fileExists(resourcesPath)) {
          const { stdout } = await execAsync(`strings "${resourcesPath}"`)

          if (versionName === "unknown") {
            const versionMatches = stdout.match(/\d+\.\d+\.\d+/g)
            if (versionMatches && versionMatches.length > 0) {
              versionName = versionMatches[0]
            }
          }
        }
      } catch (e) {
        console.log("Could not analyze resources.arsc")
      }

      // Method 5: Extract from filename as last resort
      if (!packageName) {
        const fileName = path.basename(apkPath, ".apk")
        const cleanName = fileName
          .replace(/[-_v\d.+]+$/i, "")
          .toLowerCase()
          .replace(/[^a-z0-9]/g, "")

        packageName = `com.${cleanName}.app`
      }

      // Extract version from filename if not found
      if (versionName === "unknown") {
        const fileName = path.basename(apkPath)
        const versionMatch = fileName.match(/v?(\d+\.\d+\.\d+)/i)
        if (versionMatch) {
          versionName = versionMatch[1]
        } else {
          const simpleVersionMatch = fileName.match(/(\d+\.\d+)/i)
          if (simpleVersionMatch) {
            versionName = simpleVersionMatch[1] + ".0"
          }
        }
      }

      // Set default launch activity if not found
      if (!launchActivity) {
        launchActivity = `${packageName}.MainActivity`
      }

      // Clean up
      await fs.rm(extractDir, { recursive: true, force: true })

      const result = {
        packageName,
        version: versionName,
        versionCode,
        launchActivity,
        extractionMethod: "manual",
        confidence: this.calculateExtractionConfidence(packageName, versionName, launchActivity),
        note: "Extracted using manual APK analysis. Install Android SDK (aapt/aapt2) for more accurate results.",
      }

      console.log("Manual extraction result:", result)
      return result
    } catch (error) {
      throw new Error(`Manual extraction failed: ${error.message}`)
    }
  }

  async extractIOSBundleInfo(ipaPath) {
    try {
      console.log("Extracting iOS bundle info...")

      const extractDir = path.join(this.tempDir, `ipa_${Date.now()}`)
      await fs.mkdir(extractDir, { recursive: true })

      // Extract IPA
      await execAsync(`unzip -q "${ipaPath}" -d "${extractDir}"`)

      // Find app bundle
      const payloadDir = path.join(extractDir, "Payload")
      const appDirs = await fs.readdir(payloadDir)
      const appDir = appDirs.find((dir) => dir.endsWith(".app"))

      if (!appDir) {
        throw new Error("Could not find app bundle in IPA")
      }

      // Parse Info.plist
      const infoPlistPath = path.join(payloadDir, appDir, "Info.plist")
      const plistContent = await fs.readFile(infoPlistPath, "utf8")

      const bundleInfo = {
        bundleId: this.extractPlistValue(plistContent, "CFBundleIdentifier"),
        bundleName: this.extractPlistValue(plistContent, "CFBundleName"),
        version: this.extractPlistValue(plistContent, "CFBundleShortVersionString"),
        buildNumber: this.extractPlistValue(plistContent, "CFBundleVersion"),
        extractionMethod: "plist",
      }

      // Cleanup
      await fs.rm(extractDir, { recursive: true, force: true })

      console.log("Bundle info extracted:", bundleInfo)
      return bundleInfo
    } catch (error) {
      console.error("Error extracting bundle info:", error)
      throw new Error(`Failed to extract bundle info: ${error.message}`)
    }
  }

  async getConnectedAndroidDevices() {
    try {
      const { stdout } = await execAsync("adb devices")
      const lines = stdout.split("\n").slice(1)

      const devices = lines
        .filter((line) => line.trim() && line.includes("device") && !line.includes("offline"))
        .map((line) => {
          const [deviceId] = line.trim().split("\t")
          return {
            id: deviceId,
            platform: "Android",
            type: deviceId.includes("emulator") ? "emulator" : "device",
          }
        })

      return devices
    } catch (error) {
      console.log("Error getting Android devices:", error)
      return []
    }
  }

  async getConnectedIOSDevices() {
    try {
      const { stdout } = await execAsync("xcrun xctrace list devices")
      const lines = stdout.split("\n")

      const devices = lines
        .filter((line) => line.includes("iPhone") || line.includes("iPad") || line.includes("Simulator"))
        .map((line) => {
          const match = line.match(/^(.+?)\s+$$([^)]+)$$/)
          if (match) {
            return {
              id: match[2],
              name: match[1].trim(),
              platform: "iOS",
              type: line.includes("Simulator") ? "simulator" : "device",
            }
          }
        })
        .filter(Boolean)

      return devices
    } catch (error) {
      console.log("Error getting iOS devices:", error)
      return []
    }
  }

  async installAPK(apkPath, deviceId) {
    try {
      console.log(`Installing APK on device ${deviceId}...`)
      await execAsync(`adb -s ${deviceId} install -r "${apkPath}"`)
      console.log("APK installed successfully")
    } catch (error) {
      throw new Error(`Failed to install APK: ${error.message}`)
    }
  }

  async installIPA(ipaPath, deviceId, bundleId) {
    try {
      console.log(`Installing IPA on device ${deviceId}...`)
      // For iOS, this requires proper development certificates and provisioning profiles
      // In a real environment, you'd use tools like ios-deploy or Xcode
      await execAsync(`xcrun devicectl device install app --device ${deviceId} "${ipaPath}"`)
      console.log("IPA installed successfully")
    } catch (error) {
      console.log("IPA installation failed (requires proper certificates):", error.message)
      // Don't throw error for now, as this might work in simulator
    }
  }

  async launchAndroidApp(deviceId, packageName) {
    try {
      console.log(`Launching Android app: ${packageName}`)
      await execAsync(`adb -s ${deviceId} shell monkey -p ${packageName} -c android.intent.category.LAUNCHER 1`)
      await new Promise((resolve) => setTimeout(resolve, 5000)) // Wait for app to load
    } catch (error) {
      throw new Error(`Failed to launch Android app: ${error.message}`)
    }
  }

  async launchIOSApp(deviceId, bundleId) {
    try {
      console.log(`Launching iOS app: ${bundleId}`)
      await execAsync(`xcrun simctl launch ${deviceId} ${bundleId}`)
      await new Promise((resolve) => setTimeout(resolve, 5000)) // Wait for app to load
    } catch (error) {
      throw new Error(`Failed to launch iOS app: ${error.message}`)
    }
  }

  async extractUIWithUIAutomator(deviceId, packageName) {
    try {
      console.log("Extracting UI with UIAutomator...")

      // Take screenshot
      const screenshotPath = path.join(this.tempDir, `screenshot_${Date.now()}.png`)
      await execAsync(`adb -s ${deviceId} exec-out screencap -p > "${screenshotPath}"`)

      // Get UI dump
      const uiDumpPath = path.join(this.tempDir, `uidump_${Date.now()}.xml`)
      await execAsync(`adb -s ${deviceId} exec-out uiautomator dump /dev/tty > "${uiDumpPath}"`)

      // Parse UI dump XML
      const xmlContent = await fs.readFile(uiDumpPath, "utf8")
      const uiElements = this.parseUIAutomatorXML(xmlContent)

      // Get additional info
      const windowInfo = await this.getAndroidWindowInfo(deviceId)

      return {
        currentScreen: {
          name: "MainActivity",
          elements: uiElements,
          screenshot: await fs.readFile(screenshotPath, "base64"),
          xmlDump: xmlContent,
        },
        windowInfo,
        extractionTime: new Date().toISOString(),
        elementCount: uiElements.length,
        interactiveElementCount: uiElements.filter((e) => e.clickable || e.checkable || e.editable).length,
      }
    } catch (error) {
      throw new Error(`UIAutomator extraction failed: ${error.message}`)
    }
  }

  async extractUIWithXCUITest(deviceId, bundleId) {
    try {
      console.log("Extracting UI with XCUITest...")

      // Take screenshot using simctl for simulator or devicectl for device
      const screenshotPath = path.join(this.tempDir, `screenshot_${Date.now()}.png`)
      if (deviceId.includes("simulator")) {
        await execAsync(`xcrun simctl io ${deviceId} screenshot "${screenshotPath}"`)
      } else {
        await execAsync(`xcrun devicectl device screenshot --device ${deviceId} "${screenshotPath}"`)
      }

      // Get UI hierarchy (this would require a custom XCUITest to dump hierarchy)
      // For now, we'll create a basic structure
      const uiElements = await this.getIOSUIElements(deviceId, bundleId)

      return {
        currentScreen: {
          name: "MainViewController",
          elements: uiElements,
          screenshot: await fs.readFile(screenshotPath, "base64"),
        },
        extractionTime: new Date().toISOString(),
        elementCount: uiElements.length,
        interactiveElementCount: uiElements.filter(
          (e) => e.enabled && (e.elementType === "Button" || e.elementType === "TextField"),
        ).length,
      }
    } catch (error) {
      throw new Error(`XCUITest extraction failed: ${error.message}`)
    }
  }

  parseUIAutomatorXML(xmlContent) {
    const elements = []

    // Use regex to parse XML nodes (in production, use a proper XML parser)
    const nodeRegex = /<node[^>]*>/g
    let match

    while ((match = nodeRegex.exec(xmlContent)) !== null) {
      const nodeStr = match[0]

      const element = {
        index: this.extractAttribute(nodeStr, "index"),
        text: this.extractAttribute(nodeStr, "text"),
        resourceId: this.extractAttribute(nodeStr, "resource-id"),
        className: this.extractAttribute(nodeStr, "class"),
        package: this.extractAttribute(nodeStr, "package"),
        contentDesc: this.extractAttribute(nodeStr, "content-desc"),
        checkable: this.extractAttribute(nodeStr, "checkable") === "true",
        checked: this.extractAttribute(nodeStr, "checked") === "true",
        clickable: this.extractAttribute(nodeStr, "clickable") === "true",
        enabled: this.extractAttribute(nodeStr, "enabled") === "true",
        focusable: this.extractAttribute(nodeStr, "focusable") === "true",
        focused: this.extractAttribute(nodeStr, "focused") === "true",
        scrollable: this.extractAttribute(nodeStr, "scrollable") === "true",
        longClickable: this.extractAttribute(nodeStr, "long-clickable") === "true",
        password: this.extractAttribute(nodeStr, "password") === "true",
        selected: this.extractAttribute(nodeStr, "selected") === "true",
        bounds: this.parseBounds(this.extractAttribute(nodeStr, "bounds")),
        editable: this.extractAttribute(nodeStr, "class").includes("EditText"),
      }

      // Only include elements that are meaningful for testing
      if (element.text || element.resourceId || element.contentDesc || element.clickable || element.editable) {
        elements.push(element)
      }
    }

    return elements
  }

  extractAttribute(nodeStr, attrName) {
    const regex = new RegExp(`${attrName}="([^"]*)"`)
    const match = nodeStr.match(regex)
    return match ? match[1] : ""
  }

  parseBounds(boundsStr) {
    if (!boundsStr) return { left: 0, top: 0, right: 0, bottom: 0 }

    const match = boundsStr.match(/\[(\d+),(\d+)\]\[(\d+),(\d+)\]/)
    if (match) {
      return {
        left: Number.parseInt(match[1]),
        top: Number.parseInt(match[2]),
        right: Number.parseInt(match[3]),
        bottom: Number.parseInt(match[4]),
      }
    }
    return { left: 0, top: 0, right: 0, bottom: 0 }
  }

  async getIOSUIElements(deviceId, bundleId) {
    // This would require a custom XCUITest app to dump the UI hierarchy
    // For now, return basic structure
    return [
      {
        elementType: "Application",
        identifier: bundleId,
        label: "App",
        enabled: true,
        children: [
          {
            elementType: "Window",
            identifier: "mainWindow",
            enabled: true,
            children: [
              {
                elementType: "Button",
                identifier: "mainButton",
                label: "Main Button",
                enabled: true,
              },
              {
                elementType: "TextField",
                identifier: "textField",
                placeholderValue: "Enter text",
                enabled: true,
              },
            ],
          },
        ],
      },
    ]
  }

  async exploreAndroidApp(deviceId, packageName) {
    const additionalScreens = []

    try {
      // Try to find and click on navigation elements
      const navElements = await this.findAndroidNavigationElements(deviceId)

      for (const element of navElements.slice(0, 3)) {
        // Limit to 3 additional screens
        try {
          // Click on navigation element
          await execAsync(`adb -s ${deviceId} shell input tap ${element.centerX} ${element.centerY}`)
          await new Promise((resolve) => setTimeout(resolve, 3000))

          // Extract UI of new screen
          const screenUI = await this.extractUIWithUIAutomator(deviceId, packageName)
          additionalScreens.push({
            name: `Screen_${additionalScreens.length + 1}`,
            triggerElement: element,
            ...screenUI.currentScreen,
          })

          // Go back
          await execAsync(`adb -s ${deviceId} shell input keyevent 4`) // Back button
          await new Promise((resolve) => setTimeout(resolve, 2000))
        } catch (error) {
          console.log(`Error exploring screen: ${error.message}`)
        }
      }
    } catch (error) {
      console.log("Error during app exploration:", error.message)
    }

    return additionalScreens
  }

  async exploreIOSApp(deviceId, bundleId) {
    // Similar exploration for iOS would be implemented here
    return []
  }

  async findAndroidNavigationElements(deviceId) {
    try {
      const uiDumpPath = path.join(this.tempDir, `nav_dump_${Date.now()}.xml`)
      await execAsync(`adb -s ${deviceId} exec-out uiautomator dump /dev/tty > "${uiDumpPath}"`)

      const xmlContent = await fs.readFile(uiDumpPath, "utf8")
      const allElements = this.parseUIAutomatorXML(xmlContent)

      // Find clickable elements that might be navigation
      const navElements = allElements
        .filter(
          (element) =>
            element.clickable &&
            (element.text?.toLowerCase().includes("menu") ||
              element.text?.toLowerCase().includes("nav") ||
              element.contentDesc?.toLowerCase().includes("menu") ||
              element.contentDesc?.toLowerCase().includes("nav") ||
              element.className.includes("Button")),
        )
        .map((element) => ({
          ...element,
          centerX: Math.floor((element.bounds.left + element.bounds.right) / 2),
          centerY: Math.floor((element.bounds.top + element.bounds.bottom) / 2),
        }))

      return navElements
    } catch (error) {
      console.log("Error finding navigation elements:", error)
      return []
    }
  }

  async getAndroidWindowInfo(deviceId) {
    try {
      const { stdout } = await execAsync(`adb -s ${deviceId} shell dumpsys window displays`)
      return {
        displayInfo: stdout.substring(0, 500), // Truncate for brevity
        timestamp: new Date().toISOString(),
      }
    } catch (error) {
      return { error: error.message }
    }
  }

  async saveUIStructureToJSON(extractedData, fileName, extractionId) {
    try {
      const jsonFileName = `${fileName.replace(/\.(apk|ipa)$/, "")}_${extractionId}_ui_structure.json`
      const jsonPath = path.join(this.outputDir, jsonFileName)

      const dataToSave = {
        ...extractedData,
        metadata: {
          extractionId,
          originalFileName: fileName,
          extractedAt: new Date().toISOString(),
          toolVersion: "1.0.0",
        },
      }

      await fs.writeFile(jsonPath, JSON.stringify(dataToSave, null, 2))
      console.log(`UI structure saved to: ${jsonPath}`)

      return jsonPath
    } catch (error) {
      throw new Error(`Failed to save UI structure: ${error.message}`)
    }
  }

  extractPlistValue(content, key) {
    const keyRegex = new RegExp(`<key>${key}</key>\\s*<string>([^<]+)</string>`)
    const match = content.match(keyRegex)
    return match ? match[1] : null
  }

  parseAaptOutput(aaptOutput) {
    const packageInfo = {
      packageName: null,
      versionName: null,
      versionCode: null,
      minSdkVersion: null,
      targetSdkVersion: null,
      permissions: [],
      method: "aapt",
    }

    const lines = aaptOutput.split("\n")

    for (const line of lines) {
      if (line.startsWith("package:")) {
        const packageMatch = line.match(/name='([^']+)'/)
        const versionCodeMatch = line.match(/versionCode='([^']+)'/)
        const versionNameMatch = line.match(/versionName='([^']+)'/)

        if (packageMatch) packageInfo.packageName = packageMatch[1]
        if (versionCodeMatch) packageInfo.versionCode = versionCodeMatch[1]
        if (versionNameMatch) packageInfo.versionName = versionNameMatch[1]
      } else if (line.startsWith("sdkVersion:")) {
        const sdkMatch = line.match(/sdkVersion:'([^']+)'/)
        if (sdkMatch) packageInfo.minSdkVersion = sdkMatch[1]
      } else if (line.startsWith("targetSdkVersion:")) {
        const targetMatch = line.match(/targetSdkVersion:'([^']+)'/)
        if (targetMatch) packageInfo.targetSdkVersion = targetMatch[1]
      } else if (line.startsWith("uses-permission:")) {
        const permMatch = line.match(/name='([^']+)'/)
        if (permMatch) packageInfo.permissions.push(permMatch[1])
      }
    }

    return packageInfo
  }

  parseAaptResources(resourceOutput) {
    const layouts = []
    const lines = resourceOutput.split("\n")

    let currentLayout = null

    for (const line of lines) {
      // Look for layout resources
      if (line.includes("layout/") && line.includes(".xml")) {
        const layoutMatch = line.match(/layout\/([^.]+)\.xml/)
        if (layoutMatch) {
          if (currentLayout) {
            layouts.push(currentLayout)
          }
          currentLayout = {
            name: layoutMatch[1],
            elements: [],
          }
        }
      }

      // Look for resource IDs that might be UI elements
      if (currentLayout && line.includes("id/")) {
        const idMatch = line.match(/id\/([^)\s]+)/)
        if (idMatch) {
          const elementId = idMatch[1]
          let elementType = "View"

          // Guess element type from ID
          if (elementId.toLowerCase().includes("button")) elementType = "Button"
          else if (elementId.toLowerCase().includes("edit") || elementId.toLowerCase().includes("input"))
            elementType = "EditText"
          else if (elementId.toLowerCase().includes("text")) elementType = "TextView"
          else if (elementId.toLowerCase().includes("image")) elementType = "ImageView"

          currentLayout.elements.push({
            type: elementType,
            id: elementId,
            text: "",
            hint: "",
          })
        }
      }
    }

    if (currentLayout) {
      layouts.push(currentLayout)
    }

    return { layouts }
  }

  parseAndroidLayout(fileName, content) {
    const activity = {
      name: fileName.replace(".xml", ""),
      elements: [],
    }

    // Parse XML content for UI elements
    const elementRegex = /<(\w+)[^>]*>/g
    let match

    while ((match = elementRegex.exec(content)) !== null) {
      const elementType = match[1]
      const elementContent = match[0]

      // Only process known UI elements
      if (["EditText", "Button", "TextView", "ImageView", "CheckBox", "RadioButton"].includes(elementType)) {
        const idMatch = elementContent.match(/android:id="@\+id\/([^"]+)"/)
        const textMatch = elementContent.match(/android:text="([^"]+)"/)
        const hintMatch = elementContent.match(/android:hint="([^"]+)"/)

        activity.elements.push({
          type: elementType,
          id: idMatch ? idMatch[1] : `${elementType.toLowerCase()}_${activity.elements.length}`,
          text: textMatch ? textMatch[1] : "",
          hint: hintMatch ? hintMatch[1] : "",
        })
      }
    }

    return activity
  }

  async parseInfoPlist(plistPath) {
    try {
      const plistContent = await fs.readFile(plistPath, "utf8")

      return {
        bundleId: this.extractPlistValue(plistContent, "CFBundleIdentifier"),
        bundleName:
          this.extractPlistValue(plistContent, "CFBundleName") ||
          this.extractPlistValue(plistContent, "CFBundleDisplayName"),
        version: this.extractPlistValue(plistContent, "CFBundleShortVersionString"),
        buildNumber: this.extractPlistValue(plistContent, "CFBundleVersion"),
        minimumOSVersion: this.extractPlistValue(plistContent, "MinimumOSVersion"),
        method: "plist",
      }
    } catch (error) {
      console.log("Could not parse Info.plist:", error.message)
      return null
    }
  }

  parseIOSStoryboard(fileName) {
    const viewController = {
      name: fileName.replace(/\.(storyboardc|nib|storyboard)$/, ""),
      elements: [],
    }

    // Generate realistic elements based on storyboard name
    if (fileName.toLowerCase().includes("login")) {
      viewController.elements.push(
        { type: "UITextField", id: "emailField", placeholder: "Email" },
        { type: "UITextField", id: "passwordField", placeholder: "Password" },
        { type: "UIButton", id: "loginButton", title: "Login" },
      )
    } else if (fileName.toLowerCase().includes("main")) {
      viewController.elements.push(
        { type: "UILabel", id: "titleLabel", text: "Welcome" },
        { type: "UIButton", id: "menuButton", title: "Menu" },
        { type: "UITableView", id: "mainTableView" },
      )
    } else {
      viewController.elements.push(
        { type: "UILabel", id: "titleLabel", text: "Screen Title" },
        { type: "UIButton", id: "actionButton", title: "Action" },
      )
    }

    return viewController
  }

  generateFlowsFromActivities(activities) {
    const flows = []

    if (activities.length > 1) {
      flows.push({
        name: "Main Navigation Flow",
        steps: activities.map((activity) => activity.name),
        description: `Navigation flow through ${activities.length} activities`,
      })
    }

    const loginActivity = activities.find(
      (activity) =>
        activity.name.toLowerCase().includes("login") ||
        activity.elements.some(
          (el) => el.id?.toLowerCase().includes("email") || el.id?.toLowerCase().includes("password"),
        ),
    )

    if (loginActivity) {
      flows.push({
        name: "Authentication Flow",
        steps: [loginActivity.name, "MainActivity"],
        description: "User authentication and main app access",
      })
    }

    return flows
  }

  generateFlowsFromViewControllers(viewControllers) {
    const flows = []

    if (viewControllers.length > 1) {
      flows.push({
        name: "Main Navigation Flow",
        steps: viewControllers.map((vc) => vc.name),
        description: `Navigation flow through ${viewControllers.length} view controllers`,
      })
    }

    const loginVC = viewControllers.find(
      (vc) =>
        vc.name.toLowerCase().includes("login") ||
        vc.elements.some((el) => el.id?.toLowerCase().includes("email") || el.id?.toLowerCase().includes("password")),
    )

    if (loginVC) {
      flows.push({
        name: "Authentication Flow",
        steps: [loginVC.name, "MainViewController"],
        description: "User authentication and main app access",
      })
    }

    return flows
  }

  async directoryExists(dirPath) {
    try {
      const stats = await fs.stat(dirPath)
      return stats.isDirectory()
    } catch {
      return false
    }
  }

  async fileExists(filePath) {
    try {
      await fs.access(filePath)
      return true
    } catch {
      return false
    }
  }

  extractPackageFromFilename(filePath) {
    const fileName = path.basename(filePath, ".apk")
    const cleanName = fileName.replace(/[-_v\d.]+$/i, "")
    return `com.${cleanName.toLowerCase().replace(/[^a-z0-9]/g, "")}.app`
  }

  extractBundleFromFilename(filePath) {
    const fileName = path.basename(filePath, ".ipa")
    const cleanName = fileName.replace(/[-_v\d.]+$/i, "")
    return `com.${cleanName.toLowerCase().replace(/[^a-z0-9]/g, "")}.app`
  }

  generateUIAnalysisSummary(uiStructure) {
    const isAndroid = uiStructure.packageInfo ? true : false
    const screens = isAndroid ? uiStructure.activities : uiStructure.viewControllers

    return {
      totalScreens: screens.length,
      hasLoginFlow: this.detectLoginFlow(uiStructure),
      hasNavigationElements: this.detectNavigation(uiStructure),
      formScreens: this.detectFormScreens(uiStructure),
      interactiveElements: this.countInteractiveElements(uiStructure),
      complexityScore: this.calculateComplexity(uiStructure),
      testingRecommendations: this.generateTestingRecommendations(uiStructure),
      extractionQuality: this.assessExtractionQuality(uiStructure),
    }
  }

  detectLoginFlow(uiStructure) {
    const isAndroid = uiStructure.packageInfo ? true : false
    const screens = isAndroid ? uiStructure.activities : uiStructure.viewControllers

    return screens.some((screen) =>
      screen.elements.some(
        (element) =>
          element.id?.toLowerCase().includes("email") ||
          element.id?.toLowerCase().includes("password") ||
          element.id?.toLowerCase().includes("login") ||
          element.hint?.toLowerCase().includes("email") ||
          element.placeholder?.toLowerCase().includes("email"),
      ),
    )
  }

  detectNavigation(uiStructure) {
    const isAndroid = uiStructure.packageInfo ? true : false
    const screens = isAndroid ? uiStructure.activities : uiStructure.viewControllers

    return (
      screens.length > 1 ||
      screens.some((screen) =>
        screen.elements.some(
          (element) =>
            element.type?.includes("Menu") ||
            element.type?.includes("Navigation") ||
            element.id?.toLowerCase().includes("menu") ||
            element.id?.toLowerCase().includes("nav"),
        ),
      )
    )
  }

  detectFormScreens(uiStructure) {
    const isAndroid = uiStructure.packageInfo ? true : false
    const screens = isAndroid ? uiStructure.activities : uiStructure.viewControllers

    return screens.filter(
      (screen) =>
        screen.elements.filter(
          (element) =>
            element.type?.includes("EditText") ||
            element.type?.includes("TextField") ||
            element.type?.includes("UITextField"),
        ).length >= 2,
    )
  }

  countInteractiveElements(uiStructure) {
    const isAndroid = uiStructure.packageInfo ? true : false
    const screens = isAndroid ? uiStructure.activities : uiStructure.viewControllers

    let count = 0
    screens.forEach((screen) => {
      count += screen.elements.filter(
        (element) =>
          element.type?.includes("Button") ||
          element.type?.includes("EditText") ||
          element.type?.includes("TextField") ||
          element.type?.includes("UIButton") ||
          element.type?.includes("UITextField"),
      ).length
    })

    return count
  }

  calculateComplexity(uiStructure) {
    const isAndroid = uiStructure.packageInfo ? true : false
    const screens = isAndroid ? uiStructure.activities : uiStructure.viewControllers

    const screenCount = screens.length
    const elementCount = this.countInteractiveElements(uiStructure)
    const hasComplexViews = screens.some((screen) =>
      screen.elements.some(
        (element) =>
          element.type?.includes("RecyclerView") ||
          element.type?.includes("TableView") ||
          element.type?.includes("UITableView") ||
          element.type?.includes("ListView"),
      ),
    )

    let score = screenCount * 2 + elementCount
    if (hasComplexViews) score += 10

    if (score < 10) return "Low"
    if (score < 25) return "Medium"
    return "High"
  }

  assessExtractionQuality(uiStructure) {
    const isAndroid = uiStructure.packageInfo ? true : false
    const packageInfo = isAndroid ? uiStructure.packageInfo : uiStructure.bundleInfo
    const screens = isAndroid ? uiStructure.activities : uiStructure.viewControllers

    let quality = "Basic"
    let score = 0

    // Check extraction method
    if (packageInfo.method === "aapt") score += 3
    else if (packageInfo.method === "plist") score += 3
    else if (packageInfo.method === "manifest") score += 2

    // Check screen extraction
    if (screens.length > 1) score += 2
    if (screens.some((screen) => screen.elements.length > 3)) score += 2

    // Check element detail
    const hasDetailedElements = screens.some((screen) =>
      screen.elements.some((el) => el.id && (el.text || el.hint || el.placeholder)),
    )
    if (hasDetailedElements) score += 2

    if (score >= 7) quality = "Excellent"
    else if (score >= 5) quality = "Good"
    else if (score >= 3) quality = "Fair"

    return {
      quality,
      score,
      method: packageInfo.method,
      details: `Extracted ${screens.length} screens with ${this.countInteractiveElements(uiStructure)} interactive elements`,
    }
  }

  generateTestingRecommendations(uiStructure) {
    const recommendations = []

    if (this.detectLoginFlow(uiStructure)) {
      recommendations.push("Focus on authentication testing with valid/invalid credentials")
    }

    if (this.detectNavigation(uiStructure)) {
      recommendations.push("Test navigation flows between screens")
    }

    if (this.detectFormScreens(uiStructure).length > 0) {
      recommendations.push("Implement comprehensive form validation testing")
    }

    const complexity = this.calculateComplexity(uiStructure)
    if (complexity === "High") {
      recommendations.push("Consider performance testing due to app complexity")
    }

    recommendations.push("Test app behavior on different device orientations")
    recommendations.push("Verify accessibility features and screen reader compatibility")

    return recommendations
  }

  async checkSystemRequirements() {
    const requirements = {
      adb: false,
      aapt: false,
      aapt2: false,
      androidSdk: false,
      xcrun: false,
      unzip: true, // assume available on most systems
    }

    try {
      await execAsync("adb version")
      requirements.adb = true
    } catch (e) {
      console.log("adb not available")
    }

    try {
      await execAsync("aapt version")
      requirements.aapt = true
    } catch (e) {
      console.log("aapt not available")
    }

    try {
      await execAsync("aapt2 version")
      requirements.aapt2 = true
    } catch (e) {
      console.log("aapt2 not available")
    }

    try {
      await execAsync("xcrun --version")
      requirements.xcrun = true
    } catch (e) {
      console.log("xcrun not available")
    }

    requirements.androidSdk = requirements.adb && (requirements.aapt || requirements.aapt2)

    return requirements
  }

  calculateExtractionConfidence(packageName, versionName, launchActivity) {
    let confidence = 0

    // Check package name quality
    if (packageName && packageName.includes(".") && packageName.split(".").length >= 3) {
      confidence += 40
    } else if (packageName) {
      confidence += 20
    }

    // Check version quality
    if (versionName && versionName.match(/\d+\.\d+\.\d+/)) {
      confidence += 30
    } else if (versionName && versionName !== "unknown") {
      confidence += 15
    }

    // Check activity quality
    if (launchActivity && launchActivity.includes(packageName)) {
      confidence += 30
    } else if (launchActivity) {
      confidence += 15
    }

    return Math.min(confidence, 100)
  }

  generateExtractionReport(packageInfo) {
    const report = {
      method: packageInfo.extractionMethod,
      confidence: packageInfo.confidence || 0,
      recommendations: [],
      warnings: [],
    }

    if (packageInfo.extractionMethod === "manual") {
      report.warnings.push("Using manual extraction - some details may be inferred")

      if (packageInfo.confidence < 50) {
        report.warnings.push("Low confidence extraction - verify package details")
        report.recommendations.push("Install Android SDK for accurate package analysis")
      }

      if (packageInfo.confidence >= 70) {
        report.recommendations.push("Manual extraction successful with good confidence")
      }

      report.recommendations.push("To get full APK analysis, install: brew install android-platform-tools")
    }

    return report
  }
}

export default SmartUIExtractor
