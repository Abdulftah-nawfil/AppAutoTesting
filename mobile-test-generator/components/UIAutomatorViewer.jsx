"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import {
  Camera,
  RefreshCw,
  MousePointer,
  Smartphone,
  Layers,
  Zap,
  Eye,
  Target,
  Square,
  Circle,
  Type,
  AlertTriangle,
  Info,
  Terminal,
  CheckCircle,
  XCircle,
  Wifi,
  WifiOff,
} from "lucide-react"

export default function UIAutomatorViewer({
  deviceId,
  onElementSelected,
  onElementAction,
  showElementBorders = true,
  autoRefresh = false,
  appRunning = false,
}) {
  const [screenshot, setScreenshot] = useState(null)
  const [uiHierarchy, setUiHierarchy] = useState(null)
  const [selectedElement, setSelectedElement] = useState(null)
  const [screenshotLoading, setScreenshotLoading] = useState(false)
  const [uiLoading, setUiLoading] = useState(false)
  const [deviceStatus, setDeviceStatus] = useState("unknown")
  const [overlayElements, setOverlayElements] = useState([])
  const [deviceDimensions, setDeviceDimensions] = useState({ width: 360, height: 640 })
  const [imageError, setImageError] = useState(false)
  const [errorDetails, setErrorDetails] = useState(null)
  const [debugInfo, setDebugInfo] = useState(null)
  const imageRef = useRef(null)
  const containerRef = useRef(null)

  useEffect(() => {
    if (deviceId) {
      checkDeviceStatus()
      takeScreenshot()
    }
  }, [deviceId])

  // Auto-refresh when enabled
  useEffect(() => {
    let interval
    if (autoRefresh && deviceId && appRunning) {
      interval = setInterval(() => {
        takeScreenshot()
      }, 2000)
    }
    return () => {
      if (interval) clearInterval(interval)
    }
  }, [autoRefresh, deviceId, appRunning])

  const checkDeviceStatus = async () => {
    if (!deviceId) return

    try {
      console.log("Checking device status for:", deviceId)
      const response = await fetch(`/api/devices/${deviceId}/status`)
      const data = await response.json()

      if (data.success) {
        setDeviceStatus("connected")
        console.log("Device status: connected")
      } else {
        setDeviceStatus("offline")
        console.log("Device status: offline -", data.error)
      }
    } catch (error) {
      setDeviceStatus("error")
      console.error("Device status check failed:", error)
    }
  }

  const takeScreenshot = async () => {
    if (!deviceId) return

    setScreenshotLoading(true)
    setImageError(false)
    setErrorDetails(null)
    setDebugInfo(null)

    try {
      console.log("Taking screenshot for device:", deviceId)
      const response = await fetch(`/api/devices/${deviceId}/screenshot`)

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }

      const data = await response.json()
      console.log("Screenshot response:", {
        success: data.success,
        method: data.method,
        size: data.size,
        hasScreenshot: !!data.screenshot,
      })

      if (data.success && data.screenshot) {
        const base64Image = `data:image/png;base64,${data.screenshot}`
        setScreenshot(base64Image)
        setDebugInfo({
          method: data.method,
          size: data.size,
          timestamp: new Date().toLocaleTimeString(),
        })
        console.log("Screenshot captured successfully via", data.method)

        // Get image dimensions for proper scaling
        const img = new Image()
        img.onload = () => {
          setDeviceDimensions({ width: img.width, height: img.height })
          console.log("Image dimensions:", img.width, "x", img.height)
        }
        img.onerror = () => {
          console.error("Failed to load screenshot image")
          setImageError(true)
          setErrorDetails("Failed to load image data")
        }
        img.src = base64Image
      } else {
        console.error("Screenshot failed:", data.error)
        setScreenshot(null)
        setImageError(true)
        setErrorDetails(data.error || "No screenshot data received")
        setDebugInfo({
          attemptedMethods: data.attemptedMethods,
          deviceInfo: data.deviceInfo,
          timestamp: new Date().toLocaleTimeString(),
        })
      }
    } catch (error) {
      console.error("Screenshot error:", error)
      setScreenshot(null)
      setImageError(true)
      setErrorDetails(error.message)
    } finally {
      setScreenshotLoading(false)
    }
  }

  const extractUIHierarchy = async () => {
    if (!deviceId) return

    setUiLoading(true)
    try {
      console.log("Extracting UI hierarchy for device:", deviceId)
      const response = await fetch(`/api/devices/${deviceId}/hierarchy`)

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }

      const data = await response.json()

      if (data.success && data.hierarchy) {
        setUiHierarchy(data.hierarchy)
        generateOverlayElements(data.hierarchy)
        console.log("UI hierarchy extracted:", data.hierarchy.elements?.length || 0, "elements")
      } else {
        console.error("UI extraction failed:", data.error || "No hierarchy data")
        setUiHierarchy(null)
        setOverlayElements([])
      }
    } catch (error) {
      console.error("UI extraction error:", error)
      setUiHierarchy(null)
      setOverlayElements([])
    } finally {
      setUiLoading(false)
    }
  }

  const generateOverlayElements = (hierarchy) => {
    if (!hierarchy?.elements) return

    const overlays = hierarchy.elements
      .filter((element) => {
        if (!element.bounds) return false
        const { left, top, right, bottom } = element.bounds
        return right > left && bottom > top && right - left > 5 && bottom - top > 5
      })
      .map((element, index) => ({
        id: index,
        element,
        bounds: element.bounds,
        isClickable:
          element.clickable ||
          element.className?.includes("Button") ||
          element.className?.includes("TextView") ||
          element.className?.includes("EditText") ||
          element.className?.includes("ImageView"),
        isInput: element.className?.includes("EditText"),
        isButton: element.className?.includes("Button"),
        hasText: Boolean(element.text),
      }))

    setOverlayElements(overlays)
  }

  const handleScreenshotClick = (event) => {
    if (!uiHierarchy?.elements || !imageRef.current) {
      alert("Please extract UI hierarchy first")
      return
    }

    const rect = imageRef.current.getBoundingClientRect()
    const scaleX = deviceDimensions.width / rect.width
    const scaleY = deviceDimensions.height / rect.height

    const x = (event.clientX - rect.left) * scaleX
    const y = (event.clientY - rect.top) * scaleY

    console.log("Click coordinates:", { x, y, scaleX, scaleY })

    const element = findElementAtCoordinates(x, y)
    if (element) {
      setSelectedElement(element)
      onElementSelected?.(element)
      console.log("Element selected with selectors:", {
        text: element.text,
        resourceId: element.resourceId,
        xpath: element.xpath,
        selectors: element.selectors,
      })
    } else {
      console.log("No element found at coordinates")
    }
  }

  const findElementAtCoordinates = (x, y) => {
    if (!uiHierarchy?.elements) return null

    let bestMatch = null
    let smallestArea = Number.POSITIVE_INFINITY

    for (const element of uiHierarchy.elements) {
      if (element.bounds) {
        const { left, top, right, bottom } = element.bounds
        if (x >= left && x <= right && y >= top && y <= bottom) {
          const area = (right - left) * (bottom - top)
          if (area < smallestArea && area > 0) {
            smallestArea = area
            bestMatch = element
          }
        }
      }
    }
    return bestMatch
  }

  const interactWithElement = async (element, action, text) => {
    if (!deviceId || !element) return

    try {
      console.log("Interacting with element:", action, element)
      const response = await fetch(`/api/devices/${deviceId}/interact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          element: element,
          value: text,
        }),
      })

      const data = await response.json()
      if (data.success) {
        console.log("Interaction successful")
        // Refresh both screenshot and UI hierarchy after interaction
        setTimeout(async () => {
          await takeScreenshot()
          await extractUIHierarchy()
        }, 1500)
      } else {
        console.error("Interaction failed:", data.error)
        alert("Interaction failed: " + data.error)
      }
    } catch (error) {
      console.error("Interaction error:", error)
      alert("Interaction error: " + error.message)
    }
  }

  const refreshAll = async () => {
    await Promise.all([takeScreenshot(), extractUIHierarchy()])
  }

  const handleImageError = () => {
    console.error("Image failed to load")
    setImageError(true)
  }

  const handleImageLoad = () => {
    console.log("Image loaded successfully")
    setImageError(false)
  }

  const runDiagnostics = async () => {
    try {
      console.log("Running device diagnostics...")
      const response = await fetch(`/api/devices/${deviceId}/diagnostics`)
      const data = await response.json()

      if (data.success) {
        alert(`Device Diagnostics:\n${JSON.stringify(data.diagnostics, null, 2)}`)
      } else {
        alert(`Diagnostics failed: ${data.error}`)
      }
    } catch (error) {
      alert(`Diagnostics error: ${error.message}`)
    }
  }

  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
          <div className="flex-1">
            <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
              <Smartphone className="h-5 w-5" />
              Device Screen Inspector
            </CardTitle>
            <CardDescription className="text-sm">
              {uiHierarchy
                ? `${uiHierarchy.elements?.length || 0} UI elements detected - Click to inspect`
                : "Take screenshot and extract UI to begin inspection"}
            </CardDescription>
          </div>
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <div className="flex items-center gap-2 text-sm">
              <span>Borders:</span>
              <Switch checked={showElementBorders} onCheckedChange={() => {}} disabled />
            </div>
            <Badge variant={deviceStatus === "connected" ? "default" : "destructive"} className="w-fit">
              {deviceStatus === "connected" ? (
                <>
                  <Wifi className="w-3 h-3 mr-2" />
                  Online
                </>
              ) : (
                <>
                  <WifiOff className="w-3 h-3 mr-2" />
                  Offline
                </>
              )}
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Enhanced Control Panel */}
        <div className="flex flex-wrap gap-2">
          <Button onClick={takeScreenshot} disabled={screenshotLoading} size="sm" variant="outline">
            {screenshotLoading ? (
              <RefreshCw className="w-4 h-4 mr-1 animate-spin" />
            ) : (
              <Camera className="w-4 h-4 mr-1" />
            )}
            <span className="hidden sm:inline">Screenshot</span>
          </Button>

          <Button onClick={extractUIHierarchy} disabled={uiLoading} size="sm" variant="outline">
            {uiLoading ? <RefreshCw className="w-4 h-4 mr-1 animate-spin" /> : <Layers className="w-4 h-4 mr-1" />}
            <span className="hidden sm:inline">Extract UI</span>
          </Button>

          <Button onClick={refreshAll} disabled={screenshotLoading || uiLoading} size="sm">
            <RefreshCw className="w-4 h-4 mr-1" />
            <span className="hidden sm:inline">Refresh All</span>
          </Button>

          {imageError && (
            <Button onClick={runDiagnostics} size="sm" variant="outline">
              <Terminal className="w-4 h-4 mr-1" />
              <span className="hidden sm:inline">Diagnostics</span>
            </Button>
          )}

          {autoRefresh && appRunning && (
            <Badge variant="outline" className="bg-green-50 text-green-700 flex items-center gap-1">
              <RefreshCw className="w-3 h-3 animate-spin" />
              <span className="hidden sm:inline">Auto-refreshing</span>
            </Badge>
          )}
        </div>

        {/* Debug Info */}
        {debugInfo && (
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <Info className="w-4 h-4 text-blue-600" />
              <span className="text-sm font-medium text-blue-800">Debug Information</span>
            </div>
            <div className="text-xs text-blue-700 space-y-1">
              {debugInfo.method && <div>Method: {debugInfo.method}</div>}
              {debugInfo.size && <div>Size: {(debugInfo.size / 1024).toFixed(1)} KB</div>}
              {debugInfo.timestamp && <div>Time: {debugInfo.timestamp}</div>}
              {debugInfo.attemptedMethods && <div>Attempted: {debugInfo.attemptedMethods.join(", ")}</div>}
              {debugInfo.deviceInfo && <div>Device: Android {debugInfo.deviceInfo}</div>}
            </div>
          </div>
        )}

        {/* Enhanced Status Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div className="flex flex-col items-center p-2 bg-gray-50 rounded">
            <Camera className="w-4 h-4 mb-1" />
            <span className="text-center">Screenshot</span>
            <Badge variant={screenshot && !imageError ? "default" : "secondary"} className="text-xs mt-1">
              {screenshot && !imageError ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
            </Badge>
          </div>
          <div className="flex flex-col items-center p-2 bg-gray-50 rounded">
            <Layers className="w-4 h-4 mb-1" />
            <span className="text-center">UI Elements</span>
            <Badge variant={uiHierarchy ? "default" : "secondary"} className="text-xs mt-1">
              {uiHierarchy ? (
                <div className="flex items-center gap-1">
                  <CheckCircle className="w-3 h-3" />
                  <span>{uiHierarchy.elements?.length || 0}</span>
                </div>
              ) : (
                <XCircle className="w-3 h-3" />
              )}
            </Badge>
          </div>
          <div className="flex flex-col items-center p-2 bg-gray-50 rounded">
            <Target className="w-4 h-4 mb-1" />
            <span className="text-center">Selected</span>
            <Badge variant={selectedElement ? "default" : "secondary"} className="text-xs mt-1">
              {selectedElement ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
            </Badge>
          </div>
          <div className="flex flex-col items-center p-2 bg-gray-50 rounded">
            <Zap className="w-4 h-4 mb-1" />
            <span className="text-center">Ready</span>
            <Badge
              variant={screenshot && uiHierarchy && !imageError ? "default" : "secondary"}
              className="text-xs mt-1"
            >
              {screenshot && uiHierarchy && !imageError ? (
                <CheckCircle className="w-3 h-3" />
              ) : (
                <XCircle className="w-3 h-3" />
              )}
            </Badge>
          </div>
        </div>

        {/* Enhanced Device Screen Container */}
        <div className="relative bg-gradient-to-br from-gray-900 to-black p-3 sm:p-6 rounded-2xl shadow-2xl">
          <div
            ref={containerRef}
            className="relative mx-auto bg-black rounded-3xl shadow-2xl overflow-hidden"
            style={{
              maxWidth: "min(400px, 100%)",
              aspectRatio: `${deviceDimensions.width}/${deviceDimensions.height}`,
            }}
          >
            {/* Device Frame */}
            <div className="absolute inset-0 bg-gradient-to-br from-gray-800 to-gray-900 rounded-3xl p-2">
              <div className="relative w-full h-full bg-black rounded-2xl overflow-hidden">
                {/* Screenshot Display */}
                {screenshot && !imageError ? (
                  <div className="relative w-full h-full">
                    <img
                      ref={imageRef}
                      src={screenshot || "/placeholder.svg"}
                      alt="Device Screenshot"
                      className="w-full h-full object-contain cursor-crosshair"
                      onClick={handleScreenshotClick}
                      onError={handleImageError}
                      onLoad={handleImageLoad}
                      style={{ imageRendering: "crisp-edges" }}
                    />

                    {/* Element Overlay Borders */}
                    {showElementBorders && overlayElements.length > 0 && imageRef.current && (
                      <div className="absolute inset-0 pointer-events-none">
                        {overlayElements.map((overlay) => {
                          const rect = imageRef.current.getBoundingClientRect()
                          const containerRect = containerRef.current?.getBoundingClientRect()

                          if (!containerRect) return null

                          const scaleX = rect.width / deviceDimensions.width
                          const scaleY = rect.height / deviceDimensions.height

                          const left = overlay.bounds.left * scaleX
                          const top = overlay.bounds.top * scaleY
                          const width = (overlay.bounds.right - overlay.bounds.left) * scaleX
                          const height = (overlay.bounds.bottom - overlay.bounds.top) * scaleY

                          return (
                            <div
                              key={overlay.id}
                              className={`absolute border-2 ${
                                selectedElement === overlay.element
                                  ? "border-red-500 bg-red-500/20"
                                  : overlay.isClickable
                                    ? "border-blue-400 hover:border-blue-600"
                                    : "border-gray-400"
                              } transition-colors`}
                              style={{
                                left: `${left}px`,
                                top: `${top}px`,
                                width: `${width}px`,
                                height: `${height}px`,
                              }}
                            >
                              {/* Element Type Indicator */}
                              {overlay.isButton && (
                                <Square className="absolute -top-1 -left-1 w-3 h-3 text-blue-600 bg-white rounded-sm" />
                              )}
                              {overlay.isInput && (
                                <Type className="absolute -top-1 -left-1 w-3 h-3 text-green-600 bg-white rounded-sm" />
                              )}
                              {overlay.isClickable && !overlay.isButton && !overlay.isInput && (
                                <Circle className="absolute -top-1 -left-1 w-3 h-3 text-purple-600 bg-white rounded-full" />
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-gray-400 bg-gray-900 p-4">
                    {imageError ? (
                      <>
                        <AlertTriangle className="w-12 sm:w-16 h-12 sm:h-16 mb-4 text-red-400" />
                        <p className="text-base sm:text-lg font-medium text-red-400 mb-2 text-center">
                          Screenshot Failed
                        </p>
                        <p className="text-xs sm:text-sm text-center mb-2 px-2">
                          {errorDetails || "Unable to load device screenshot"}
                        </p>
                        <p className="text-xs text-center mb-4 text-gray-500 px-2">
                          Device: {deviceId} • Status: {deviceStatus}
                        </p>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <Button onClick={takeScreenshot} size="sm" variant="outline">
                            <RefreshCw className="w-4 h-4 mr-2" />
                            Retry Screenshot
                          </Button>
                          <Button onClick={runDiagnostics} size="sm" variant="outline">
                            <Terminal className="w-4 h-4 mr-2" />
                            Diagnostics
                          </Button>
                        </div>
                      </>
                    ) : screenshotLoading ? (
                      <>
                        <RefreshCw className="w-12 sm:w-16 h-12 sm:h-16 mb-4 animate-spin" />
                        <p className="text-base sm:text-lg font-medium mb-2 text-center">Taking Screenshot...</p>
                        <p className="text-xs sm:text-sm text-center">Please wait while we capture the device screen</p>
                      </>
                    ) : (
                      <>
                        <Camera className="w-12 sm:w-16 h-12 sm:h-16 mb-4" />
                        <p className="text-base sm:text-lg font-medium mb-2 text-center">No Screenshot</p>
                        <p className="text-xs sm:text-sm text-center mb-4">
                          Take a screenshot to begin device inspection
                        </p>
                        <Button onClick={takeScreenshot} size="sm">
                          <Camera className="w-4 h-4 mr-2" />
                          Take Screenshot
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Device Status Indicator */}
            <div className="absolute top-4 right-4">
              <div
                className={`w-3 h-3 rounded-full ${
                  deviceStatus === "connected" ? "bg-green-400 animate-pulse" : "bg-red-400"
                }`}
              />
            </div>
          </div>
        </div>

        {/* Selected Element Actions */}
        {selectedElement && (
          <div className="p-4 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg">
            <h4 className="font-medium mb-3 flex items-center gap-2">
              <Target className="h-4 w-4 text-blue-600" />
              Selected Element - Interaction Priority: XPath → UiSelector → Coordinates
            </h4>
            <div className="grid grid-cols-1 gap-2 text-sm mb-3">
              {/* Priority 1: XPath */}
              {selectedElement.xpath && (
                <div className="flex flex-col gap-1 p-2 bg-green-50 border border-green-200 rounded">
                  <div className="flex items-center gap-2">
                    <Badge variant="default" className="bg-green-600">
                      Priority 1
                    </Badge>
                    <span className="text-gray-600 font-medium">XPath:</span>
                  </div>
                  <code className="text-xs bg-white p-2 rounded break-all border">{selectedElement.xpath}</code>
                </div>
              )}

              {/* Priority 2: UiSelector */}
              {selectedElement.selectors?.androidUIAutomator && (
                <div className="flex flex-col gap-1 p-2 bg-blue-50 border border-blue-200 rounded">
                  <div className="flex items-center gap-2">
                    <Badge variant="default" className="bg-blue-600">
                      Priority 2
                    </Badge>
                    <span className="text-gray-600 font-medium">UiSelector:</span>
                  </div>
                  <code className="text-xs bg-white p-2 rounded break-all border">
                    {selectedElement.selectors.androidUIAutomator}
                  </code>
                </div>
              )}

              {/* Priority 3: Coordinates */}
              {selectedElement.selectors?.coordinates && (
                <div className="flex flex-col gap-1 p-2 bg-yellow-50 border border-yellow-200 rounded">
                  <div className="flex items-center gap-2">
                    <Badge variant="default" className="bg-yellow-600">
                      Priority 3
                    </Badge>
                    <span className="text-gray-600 font-medium">Coordinates (Fallback):</span>
                  </div>
                  <span className="text-xs bg-white p-2 rounded border">
                    ({selectedElement.selectors.coordinates.x}, {selectedElement.selectors.coordinates.y})
                  </span>
                </div>
              )}

              {/* Additional element info */}
              {selectedElement.text && (
                <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                  <span className="text-gray-600 font-medium">Text:</span>
                  <span className="font-medium break-all">{selectedElement.text}</span>
                </div>
              )}
              {selectedElement.resourceId && (
                <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                  <span className="text-gray-600 font-medium">Resource ID:</span>
                  <code className="text-xs bg-gray-100 px-1 rounded break-all">{selectedElement.resourceId}</code>
                </div>
              )}
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <Button
                size="sm"
                onClick={() => {
                  const priority = selectedElement.xpath
                    ? "XPath"
                    : selectedElement.selectors?.androidUIAutomator
                      ? "UiSelector"
                      : "Coordinates"
                  alert(`Tapping element using Priority: ${priority}`)
                  interactWithElement(selectedElement, "tap")
                  onElementAction?.(selectedElement, "tap")
                }}
                className="flex-1"
              >
                <MousePointer className="w-4 h-4 mr-1" />
                Tap Now
              </Button>
              {selectedElement.className?.includes("EditText") && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const text = prompt("Enter text to type:")
                    if (text) {
                      interactWithElement(selectedElement, "type", text)
                      onElementAction?.(selectedElement, "type", text)
                    }
                  }}
                  className="flex-1"
                >
                  <Type className="w-4 h-4 mr-1" />
                  Type Text
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  const selectorToCopy =
                    selectedElement.xpath ||
                    selectedElement.selectors?.androidUIAutomator ||
                    `Coordinates: (${selectedElement.selectors?.coordinates?.x}, ${selectedElement.selectors?.coordinates?.y})`
                  navigator.clipboard.writeText(selectorToCopy)
                  alert("Primary selector copied to clipboard!")
                }}
                className="flex-1"
              >
                Copy Selector
              </Button>
            </div>
          </div>
        )}

        {/* Troubleshooting Guide */}
        {imageError && (
          <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-yellow-600 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <h4 className="font-medium text-yellow-800 mb-2">Troubleshooting Screenshot Issues</h4>
                <ol className="text-sm text-yellow-700 space-y-1 list-decimal list-inside">
                  <li>Ensure the device is connected and shows in `adb devices`</li>
                  <li>Check that USB debugging is enabled on the device</li>
                  <li>Try disconnecting and reconnecting the device</li>
                  <li>Restart ADB server: `adb kill-server && adb start-server`</li>
                  <li>Check device permissions and storage space</li>
                  <li>Try running the app again and taking a fresh screenshot</li>
                </ol>
                <p className="text-xs text-yellow-600 mt-2 break-all">
                  Device ID: {deviceId} • Status: {deviceStatus}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Instructions */}
        {!screenshot && !screenshotLoading && !imageError && (
          <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-start gap-3">
              <Eye className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <h4 className="font-medium text-blue-800 mb-2">Getting Started</h4>
                <ol className="text-sm text-blue-700 space-y-1 list-decimal list-inside">
                  <li>Take a screenshot to see your app's current screen</li>
                  <li>Extract UI hierarchy to enable element selection</li>
                  <li>Click on elements to inspect and interact with them</li>
                  <li>Use "Tap Now" to interact and see UI changes</li>
                </ol>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
