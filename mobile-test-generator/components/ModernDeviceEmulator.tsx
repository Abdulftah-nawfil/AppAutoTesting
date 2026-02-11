"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Smartphone,
  RotateCcw,
  Home,
  ArrowLeft,
  Menu,
  Maximize2,
  Minimize2,
  Wifi,
  Battery,
  Signal,
  Camera,
  Square,
  Circle,
  Eye,
  Upload,
  RefreshCw,
} from "lucide-react"

export default function ModernDeviceEmulator({
  selectedDevice,
  onElementSelect,
  isRecording,
  onToggleRecording,
  recordedSteps = [],
}) {
  const [deviceScreen, setDeviceScreen] = useState(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [deviceStatus, setDeviceStatus] = useState("disconnected")
  const [isLoading, setIsLoading] = useState(false)
  const [elementInspector, setElementInspector] = useState(false)
  const [hoveredElement, setHoveredElement] = useState(null)
  const [deviceInfo, setDeviceInfo] = useState({
    name: "Android Device",
    version: "11.0",
    resolution: "1080x1920",
    battery: 85,
    time: "12:34",
  })
  const canvasRef = useRef(null)
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 })

  // Simulate device connection
  useEffect(() => {
    if (selectedDevice) {
      connectToDevice()
    }
  }, [selectedDevice])

  const connectToDevice = async () => {
    setIsLoading(true)
    setDeviceStatus("connecting")

    try {
      // Simulate connection delay
      await new Promise((resolve) => setTimeout(resolve, 2000))

      // Generate mock screenshot
      generateMockScreen()
      setDeviceStatus("connected")

      // Update device info based on selected device
      if (selectedDevice) {
        setDeviceInfo({
          name: selectedDevice.name || "Android Device",
          version: selectedDevice.platform === "iOS" ? "15.0" : "11.0",
          resolution: "1080x1920",
          battery: Math.floor(Math.random() * 40) + 60,
          time: new Date().toLocaleTimeString("en-US", {
            hour12: false,
            hour: "2-digit",
            minute: "2-digit",
          }),
        })
      }
    } catch (error) {
      console.error("Failed to connect to device:", error)
      setDeviceStatus("error")
    } finally {
      setIsLoading(false)
    }
  }

  const generateMockScreen = () => {
    // Create a mock Android/iOS screen
    const canvas = document.createElement("canvas")
    canvas.width = 360
    canvas.height = 640
    const ctx = canvas.getContext("2d")

    // Background
    ctx.fillStyle = "#f5f5f5"
    ctx.fillRect(0, 0, 360, 640)

    // Status bar
    ctx.fillStyle = "#2196F3"
    ctx.fillRect(0, 0, 360, 60)

    // App content area
    ctx.fillStyle = "#ffffff"
    ctx.fillRect(0, 60, 360, 520)

    // Mock app elements
    ctx.fillStyle = "#e0e0e0"
    ctx.fillRect(20, 80, 320, 50) // Header
    ctx.fillRect(20, 150, 150, 40) // Button 1
    ctx.fillRect(190, 150, 150, 40) // Button 2
    ctx.fillRect(20, 210, 320, 100) // Content area
    ctx.fillRect(20, 330, 320, 60) // Input field

    // Navigation bar
    ctx.fillStyle = "#424242"
    ctx.fillRect(0, 580, 360, 60)

    setDeviceScreen(canvas.toDataURL())
  }

  const handleScreenClick = (event) => {
    if (!elementInspector) return

    const rect = event.target.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top

    // Convert to device coordinates
    const deviceX = Math.floor((x / rect.width) * 360)
    const deviceY = Math.floor((y / rect.height) * 640)

    // Mock element detection
    const mockElement = {
      id: `element_${Date.now()}`,
      type: "button",
      text: "Mock Element",
      bounds: { x: deviceX - 20, y: deviceY - 20, width: 40, height: 40 },
      clickable: true,
      className: "android.widget.Button",
    }

    setHoveredElement(mockElement)
    if (onElementSelect) {
      onElementSelect(mockElement)
    }

    // Add to recorded steps if recording
    if (isRecording) {
      const step = {
        id: Date.now(),
        action: "click",
        element: mockElement,
        coordinates: { x: deviceX, y: deviceY },
        timestamp: new Date().toISOString(),
      }
      // This would be handled by parent component
    }
  }

  const handleDeviceAction = async (action) => {
    setIsLoading(true)
    try {
      await new Promise((resolve) => setTimeout(resolve, 1000))

      switch (action) {
        case "home":
          generateMockScreen()
          break
        case "back":
          generateMockScreen()
          break
        case "menu":
          generateMockScreen()
          break
        case "rotate":
          // Simulate rotation
          generateMockScreen()
          break
        case "screenshot":
          // Trigger screenshot download
          if (deviceScreen) {
            const link = document.createElement("a")
            link.download = `screenshot_${Date.now()}.png`
            link.href = deviceScreen
            link.click()
          }
          break
      }
    } catch (error) {
      console.error("Device action failed:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const installApp = async (file) => {
    setIsLoading(true)
    try {
      // Simulate app installation
      await new Promise((resolve) => setTimeout(resolve, 3000))
      generateMockScreen() // Show app installed
    } catch (error) {
      console.error("App installation failed:", error)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex flex-col h-full bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Device Controls Header */}
      <div className="flex items-center justify-between p-4 bg-white border-b border-slate-200">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-blue-600" />
            <span className="font-semibold text-slate-800">{deviceInfo.name}</span>
            <Badge variant={deviceStatus === "connected" ? "default" : "secondary"}>{deviceStatus}</Badge>
          </div>

          {deviceStatus === "connected" && (
            <div className="flex items-center gap-4 text-sm text-slate-600">
              <span>{deviceInfo.version}</span>
              <span>{deviceInfo.resolution}</span>
              <div className="flex items-center gap-1">
                <Battery className="w-4 h-4" />
                <span>{deviceInfo.battery}%</span>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setElementInspector(!elementInspector)}
            className={elementInspector ? "bg-blue-50 border-blue-200" : ""}
          >
            <Eye className="w-4 h-4 mr-2" />
            Inspector
          </Button>

          <Button variant="outline" size="sm" onClick={() => setIsFullscreen(!isFullscreen)}>
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </Button>
        </div>
      </div>

      <div className="flex flex-1 gap-4 p-4">
        {/* Device Frame */}
        <div className="flex-1 flex justify-center">
          <div className={`relative ${isFullscreen ? "w-full h-full" : "w-80"}`}>
            {/* Device Frame */}
            <div className="relative bg-black rounded-3xl p-4 shadow-2xl">
              {/* Device Status Bar */}
              <div className="flex items-center justify-between px-4 py-2 text-white text-xs">
                <div className="flex items-center gap-2">
                  <Signal className="w-3 h-3" />
                  <Wifi className="w-3 h-3" />
                </div>
                <span className="font-mono">{deviceInfo.time}</span>
                <div className="flex items-center gap-1">
                  <span>{deviceInfo.battery}%</span>
                  <Battery className="w-3 h-3" />
                </div>
              </div>

              {/* Screen */}
              <div className="relative bg-white rounded-2xl overflow-hidden">
                {isLoading && (
                  <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center z-10">
                    <div className="text-white text-center">
                      <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2" />
                      <p>Loading...</p>
                    </div>
                  </div>
                )}

                {deviceScreen ? (
                  <img
                    ref={canvasRef}
                    src={deviceScreen || "/placeholder.svg"}
                    alt="Device Screen"
                    className="w-full h-auto cursor-crosshair"
                    onClick={handleScreenClick}
                    onMouseMove={(e) => {
                      const rect = e.target.getBoundingClientRect()
                      setMousePosition({
                        x: e.clientX - rect.left,
                        y: e.clientY - rect.top,
                      })
                    }}
                  />
                ) : (
                  <div className="aspect-[9/16] flex items-center justify-center bg-slate-100">
                    <div className="text-center text-slate-500">
                      <Smartphone className="w-16 h-16 mx-auto mb-4 opacity-50" />
                      <p>No device connected</p>
                      <Button onClick={connectToDevice} className="mt-4" disabled={isLoading}>
                        Connect Device
                      </Button>
                    </div>
                  </div>
                )}

                {/* Element Highlight Overlay */}
                {elementInspector && hoveredElement && (
                  <div
                    className="absolute border-2 border-red-500 bg-red-500 bg-opacity-20 pointer-events-none"
                    style={{
                      left: `${(hoveredElement.bounds.x / 360) * 100}%`,
                      top: `${(hoveredElement.bounds.y / 640) * 100}%`,
                      width: `${(hoveredElement.bounds.width / 360) * 100}%`,
                      height: `${(hoveredElement.bounds.height / 640) * 100}%`,
                    }}
                  />
                )}
              </div>

              {/* Device Navigation */}
              <div className="flex items-center justify-center gap-8 py-3">
                <button
                  onClick={() => handleDeviceAction("back")}
                  className="w-8 h-8 rounded-full bg-gray-700 flex items-center justify-center text-white hover:bg-gray-600 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDeviceAction("home")}
                  className="w-8 h-8 rounded-full bg-gray-700 flex items-center justify-center text-white hover:bg-gray-600 transition-colors"
                >
                  <Home className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDeviceAction("menu")}
                  className="w-8 h-8 rounded-full bg-gray-700 flex items-center justify-center text-white hover:bg-gray-600 transition-colors"
                >
                  <Menu className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Control Panel */}
        <div className="w-80 space-y-4">
          {/* Device Actions */}
          <Card>
            <CardContent className="p-4">
              <h3 className="font-semibold mb-3">Device Actions</h3>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDeviceAction("screenshot")}
                  disabled={deviceStatus !== "connected"}
                >
                  <Camera className="w-4 h-4 mr-2" />
                  Screenshot
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDeviceAction("rotate")}
                  disabled={deviceStatus !== "connected"}
                >
                  <RotateCcw className="w-4 h-4 mr-2" />
                  Rotate
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDeviceAction("home")}
                  disabled={deviceStatus !== "connected"}
                >
                  <Home className="w-4 h-4 mr-2" />
                  Home
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDeviceAction("back")}
                  disabled={deviceStatus !== "connected"}
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Recording Controls */}
          <Card>
            <CardContent className="p-4">
              <h3 className="font-semibold mb-3">Test Recording</h3>
              <div className="space-y-3">
                <Button
                  onClick={onToggleRecording}
                  className={`w-full ${isRecording ? "bg-red-600 hover:bg-red-700" : "bg-green-600 hover:bg-green-700"}`}
                  disabled={deviceStatus !== "connected"}
                >
                  {isRecording ? (
                    <>
                      <Square className="w-4 h-4 mr-2" />
                      Stop Recording
                    </>
                  ) : (
                    <>
                      <Circle className="w-4 h-4 mr-2" />
                      Start Recording
                    </>
                  )}
                </Button>

                {recordedSteps.length > 0 && (
                  <div className="text-sm text-slate-600">{recordedSteps.length} steps recorded</div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* App Installation */}
          <Card>
            <CardContent className="p-4">
              <h3 className="font-semibold mb-3">App Management</h3>
              <div className="space-y-2">
                <input
                  type="file"
                  accept=".apk,.ipa"
                  onChange={(e) => {
                    if (e.target.files[0]) {
                      installApp(e.target.files[0])
                    }
                  }}
                  className="hidden"
                  id="app-upload"
                />
                <label htmlFor="app-upload">
                  <Button variant="outline" className="w-full" disabled={deviceStatus !== "connected"} asChild>
                    <span>
                      <Upload className="w-4 h-4 mr-2" />
                      Install App
                    </span>
                  </Button>
                </label>
              </div>
            </CardContent>
          </Card>

          {/* Element Inspector */}
          {elementInspector && hoveredElement && (
            <Card>
              <CardContent className="p-4">
                <h3 className="font-semibold mb-3">Element Inspector</h3>
                <div className="space-y-2 text-sm">
                  <div>
                    <span className="font-medium">Type:</span> {hoveredElement.type}
                  </div>
                  <div>
                    <span className="font-medium">Text:</span> {hoveredElement.text}
                  </div>
                  <div>
                    <span className="font-medium">Class:</span> {hoveredElement.className}
                  </div>
                  <div>
                    <span className="font-medium">Bounds:</span>
                    {hoveredElement.bounds.x}, {hoveredElement.bounds.y}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
