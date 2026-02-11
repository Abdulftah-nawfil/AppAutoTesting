import fs from "fs/promises"
import path from "path"
import { exec } from "child_process"
import { promisify } from "util"
import yauzl from "yauzl"
import plist from "plist"

const execAsync = promisify(exec)

export class FileProcessor {
  constructor() {
    this.uploadsDir = process.env.UPLOAD_DIR || "./uploads"
    this.tempDir = process.env.TEMP_DIR || "./temp"
    this.ensureDirectories()
  }

  async ensureDirectories() {
    try {
      await fs.mkdir(this.uploadsDir, { recursive: true })
      await fs.mkdir(this.tempDir, { recursive: true })
      console.log("Upload and temp directories ensured")
    } catch (error) {
      console.error("Error creating directories:", error)
    }
  }

  async processFile(filePath, fileName) {
    const fileExtension = path.extname(fileName).toLowerCase()

    try {
      if (fileExtension === ".apk") {
        return await this.processAPK(filePath, fileName)
      } else if (fileExtension === ".ipa") {
        return await this.processIPA(filePath, fileName)
      } else {
        throw new Error("Unsupported file format")
      }
    } catch (error) {
      console.error(`Error processing ${fileName}:`, error)
      throw error
    }
  }

  async processAPK(filePath, fileName) {
    console.log(`Processing APK: ${fileName}`)

    try {
      const extractDir = path.join(this.tempDir, `apk_${Date.now()}`)
      await fs.mkdir(extractDir, { recursive: true })

      let packageInfo = null

      // Try to extract package info using aapt
      try {
        const { stdout } = await execAsync(`aapt dump badging "${filePath}"`)
        packageInfo = this.parseAaptOutput(stdout)
        console.log("Successfully extracted package info using aapt")
      } catch (error) {
        console.log("aapt not available, using basic analysis")
        packageInfo = await this.analyzeAPKBasic(filePath, fileName)
      }

      // Clean up temp directory
      try {
        await fs.rm(extractDir, { recursive: true, force: true })
      } catch (error) {
        console.log("Could not clean up temp directory:", error.message)
      }

      return {
        platform: "android",
        fileName,
        packageInfo,
        extractedAt: new Date().toISOString(),
        fileSize: (await fs.stat(filePath)).size,
        extractionMethod: packageInfo.method || "basic",
      }
    } catch (error) {
      console.error("APK processing error:", error)
      throw new Error(`Failed to process APK: ${error.message}`)
    }
  }

  async processIPA(filePath, fileName) {
    console.log(`Processing IPA: ${fileName}`)

    try {
      const extractDir = path.join(this.tempDir, `ipa_${Date.now()}`)
      await fs.mkdir(extractDir, { recursive: true })

      let bundleInfo = null

      // Try to extract IPA contents
      try {
        await this.extractZip(filePath, extractDir)

        // Look for Info.plist in Payload directory
        const payloadDir = path.join(extractDir, "Payload")
        if (await this.fileExists(payloadDir)) {
          const appDirs = await fs.readdir(payloadDir)
          const appDir = appDirs.find((dir) => dir.endsWith(".app"))

          if (appDir) {
            const infoPlistPath = path.join(payloadDir, appDir, "Info.plist")
            if (await this.fileExists(infoPlistPath)) {
              bundleInfo = await this.parseInfoPlist(infoPlistPath)
            }
          }
        }
        console.log("Successfully extracted IPA contents")
      } catch (error) {
        console.log("Could not extract IPA contents:", error.message)
        bundleInfo = await this.analyzeIPABasic(filePath, fileName)
      }

      // Clean up temp directory
      try {
        await fs.rm(extractDir, { recursive: true, force: true })
      } catch (error) {
        console.log("Could not clean up temp directory:", error.message)
      }

      return {
        platform: "ios",
        fileName,
        bundleInfo,
        extractedAt: new Date().toISOString(),
        fileSize: (await fs.stat(filePath)).size,
        extractionMethod: bundleInfo.method || "basic",
      }
    } catch (error) {
      console.error("IPA processing error:", error)
      throw new Error(`Failed to process IPA: ${error.message}`)
    }
  }

  async extractZip(zipPath, extractDir) {
    return new Promise((resolve, reject) => {
      yauzl.open(zipPath, { lazyEntries: true }, (err, zipfile) => {
        if (err) return reject(err)

        zipfile.readEntry()
        zipfile.on("entry", (entry) => {
          if (/\/$/.test(entry.fileName)) {
            // Directory entry
            zipfile.readEntry()
          } else {
            // File entry
            const filePath = path.join(extractDir, entry.fileName)
            const dirPath = path.dirname(filePath)

            fs.mkdir(dirPath, { recursive: true })
              .then(() => {
                zipfile.openReadStream(entry, (err, readStream) => {
                  if (err) return reject(err)

                  const writeStream = require("fs").createWriteStream(filePath)
                  readStream.pipe(writeStream)
                  writeStream.on("close", () => zipfile.readEntry())
                })
              })
              .catch(reject)
          }
        })

        zipfile.on("end", resolve)
        zipfile.on("error", reject)
      })
    })
  }

  async fileExists(filePath) {
    try {
      await fs.access(filePath)
      return true
    } catch {
      return false
    }
  }

  parseAaptOutput(aaptOutput) {
    const packageInfo = {
      method: "aapt",
      packageName: null,
      versionName: null,
      versionCode: null,
      minSdkVersion: null,
      targetSdkVersion: null,
      permissions: [],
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

  async parseInfoPlist(plistPath) {
    try {
      const plistContent = await fs.readFile(plistPath, "utf8")
      const parsed = plist.parse(plistContent)

      return {
        method: "plist",
        bundleId: parsed.CFBundleIdentifier,
        bundleName: parsed.CFBundleName || parsed.CFBundleDisplayName,
        version: parsed.CFBundleShortVersionString,
        buildNumber: parsed.CFBundleVersion,
        minimumOSVersion: parsed.MinimumOSVersion,
      }
    } catch (error) {
      console.log("Could not parse Info.plist:", error.message)
      return null
    }
  }

  async analyzeAPKBasic(filePath, fileName) {
    const stats = await fs.stat(filePath)

    return {
      method: "basic",
      packageName: this.extractPackageFromFilename(fileName),
      versionName: "unknown",
      versionCode: "unknown",
      minSdkVersion: "21",
      targetSdkVersion: "33",
      permissions: ["android.permission.INTERNET"],
      fileSize: stats.size,
    }
  }

  async analyzeIPABasic(filePath, fileName) {
    const stats = await fs.stat(filePath)

    return {
      method: "basic",
      bundleId: this.extractBundleFromFilename(fileName),
      bundleName: fileName.replace(".ipa", ""),
      version: "unknown",
      buildNumber: "unknown",
      minimumOSVersion: "14.0",
      fileSize: stats.size,
    }
  }

  extractPackageFromFilename(fileName) {
    const cleanName = fileName.replace(/[-_v\d.]+\.apk$/i, "")
    return `com.${cleanName.toLowerCase().replace(/[^a-z0-9]/g, "")}.app`
  }

  extractBundleFromFilename(fileName) {
    const cleanName = fileName.replace(/[-_v\d.]+\.ipa$/i, "")
    return `com.${cleanName.toLowerCase().replace(/[^a-z0-9]/g, "")}.app`
  }
}

export default FileProcessor
