"use client"

import { useState, useEffect, useRef } from "react"
import { Eye, Square, Circle, Home, ArrowLeft, Camera, RefreshCw, Zap } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

interface DeviceInspectorProps {
  app: any
  onElementSelect: (element: any) => void
  onStepAdd: (step: any) => void
  isRecording: boolean
  onToggleRecording: (recording: boolean) => void
  onNext: () => void
}

export default function DeviceInspector({
  app,
  onElementSelect,
  onStepAdd,
  isRecording,
  onToggleRecording,
  onNext,
}: DeviceInspectorProps) {
  const [deviceScreen, setDeviceScreen] = useState(null)
  const [uiElements, setUIElements] = useState([])
  const [selectedElement, setSelectedElement] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [deviceStatus, setDeviceStatus] = useState("connecting")
  const canvasRef = useRef(null)

  useEffect(() => {
    initializeDevice()
  }, [app])

  const initializeDevice = async () => {
    setIsLoading(true)
    setDeviceStatus("connecting")

    try {
      // Simulate device connection and app installation
      await new Promise((resolve) => setTimeout(resolve, 3000))

      // Generate mock device screen
      generateMockScreen()
      setDeviceStatus("connected")

      // Mock UI elements
      setUIElements([
        {
          id: "username_field",
          type: "EditText",
          text: "",
          placeholder: "Username",
          bounds: { x: 50, y: 200, width: 260, height: 50 },
          clickable: true,
          editable: true,
          resourceId: "com.example:id/username",
        },
        {
          id: "password_field",
          type: "EditText",
          text: "",
          placeholder: "Password",
          bounds: { x: 50, y: 270, width: 260, height: 50 },
          clickable: true,
          editable: true,
          resourceId: "com.example:id/password",
        },
        {
          id: "login_button",
          type: "Button",
          text: "Login",
          bounds: { x: 50, y: 350, width: 260, height: 50 },
          clickable: true,
          editable: false,
          resourceId: "com.example:id/login_btn",
        },
      ])
    } catch (error) {
      setDeviceStatus("error")
    } finally {
      setIsLoading(false)
    }
  }

  const generateMockScreen = () => {
    const canvas = document.createElement("canvas")
    canvas.width = 360
    canvas.height = 640
    const ctx = canvas.getContext("2d")

    // Background
    ctx.fillStyle = "#f8f9fa"
    ctx.fillRect(0, 0, 360, 640)

    // Status bar
    ctx.fillStyle = "#2563eb"
    ctx.fillRect(0, 0, 360, 60)

    // Status bar text
    ctx.fillStyle = "#ffffff"
    ctx.font = "12px Arial"
    ctx.fillText("9:41 AM", 20, 35)
    ctx.fillText("100%", 310, 35)

    // App header
    ctx.fillStyle = "#ffffff"
    ctx.fillRect(0, 60, 360, 80)
    ctx.fillStyle = "#1f2937"
    ctx.font = "bold 18px Arial"
    ctx.fillText("Login", 20, 110)

    // Login form
    ctx.fillStyle = "#ffffff"
    ctx.fillRect(50, 200, 260, 50) // Username field
    ctx.fillRect(50, 270, 260, 50) // Password field

    // Login button
    ctx.fillStyle = "#2563eb"
    ctx.fillRect(50, 350, 260, 50)
    ctx.fillStyle = "#ffffff"
    ctx.font = "bold 16px Arial"
    ctx.fillText("Login", 170, 380)

    // Field labels
    ctx.fillStyle = "#6b7280"
    ctx.font = "14px Arial"
    ctx.fillText("Username", 60, 220)
    ctx.fillText("Password", 60, 290)

    setDeviceScreen(canvas.toDataURL())
  }

  const handleElementClick = (element, event) => {
    event.preventDefault()
    setSelectedElement(element)
    onElementSelect(element)

    if (isRecording) {
      const step = {
        type: element.editable ? "input" : "click",
        element: element,
        action: element.editable ? "Enter text" : "Click",
        target: element.text || element.placeholder || element.resourceId,
        timestamp: new Date().toISOString(),
      }
      onStepAdd(step)
    }
  }

  const handleDeviceAction = async (action) => {
    setIsLoading(true)
    try {
      await new Promise((resolve) => setTimeout(resolve, 1000))

      switch (action) {
        case "home":
        case "back":
        case "refresh":
          generateMockScreen()
          break
        case "screenshot":
          // Download screenshot
          if (deviceScreen) {
            const link = document.createElement("a")
            link.download = `screenshot_${Date.now()}.png`
            link.href = deviceScreen
            link.click()
          }
          break
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="h-full flex">
      {/* Device View */}
      <div className="flex-1 p-6 flex justify-center">
        <div className="relative">
          {/* Device Frame */}
          <div className="relative bg-black rounded-3xl p-4 shadow-2xl">
            {/* Device Status */}
            <div className="absolute -top-12 left-0 right-0 flex justify-center">
              <Badge variant={deviceStatus === "connected" ? "default" : "secondary"}>
                {deviceStatus === "connecting" && <RefreshCw className="w-3 h-3 mr-1 animate-spin" />}
                {deviceStatus}
              </Badge>
            </div>

            {/* Screen */}
            <div className="relative bg-white rounded-2xl overflow-hidden w-80 h-[640px]">
              {isLoading && (
                <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center z-20">
                  <div className="text-white text-center">
                    <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2" />
                    <p>Loading app...</p>
                  </div>
                </div>
              )}

              {deviceScreen && (
                <img
                  ref={canvasRef}
                  src={deviceScreen || "/placeholder.svg"}
                  alt="Device Screen"
                  className="w-full h-full object-cover cursor-crosshair"
                />
              )}

              {/* UI Elements Overlay */}
              {uiElements.map((element) => (
                <div
                  key={element.id}
                  className={`absolute border-2 transition-all cursor-pointer ${
                    selectedElement?.id === element.id
                      ? "border-red-500 bg-red-500 bg-opacity-20"
                      : "border-blue-400 border-opacity-0 hover:border-opacity-100 hover:bg-blue-400 hover:bg-opacity-10"
                  }`}
                  style={{
                    left: `${(element.bounds.x / 360) * 100}%`,
                    top: `${(element.bounds.y / 640) * 100}%`,
                    width: `${(element.bounds.width / 360) * 100}%`,
                    height: `${(element.bounds.height / 640) * 100}%`,
                  }}
                  onClick={(e) => handleElementClick(element, e)}
                  title={element.resourceId}
                />
              ))}
            </div>

            {/* Device Controls */}
            <div className="flex justify-center space-x-4 mt-4">
              <button
                onClick={() => handleDeviceAction("back")}
                className="w-10 h-10 bg-gray-700 rounded-full flex items-center justify-center text-white hover:bg-gray-600"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <button
                onClick={() => handleDeviceAction("home")}
                className="w-10 h-10 bg-gray-700 rounded-full flex items-center justify-center text-white hover:bg-gray-600"
              >
                <Home className="w-5 h-5" />
              </button>
              <button
                onClick={() => handleDeviceAction("refresh")}
                className="w-10 h-10 bg-gray-700 rounded-full flex items-center justify-center text-white hover:bg-gray-600"
              >
                <RefreshCw className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Inspector Panel */}
      <div className="w-96 bg-white border-l border-gray-200 p-6 space-y-6">
        {/* Recording Controls */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Zap className="w-5 h-5 mr-2" />
              Test Recording
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <Button
                onClick={() => onToggleRecording(!isRecording)}
                className={`w-full ${isRecording ? "bg-red-600 hover:bg-red-700" : "bg-green-600 hover:bg-green-700"}`}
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

              {isRecording && (
                <div className="flex items-center space-x-2 text-sm text-red-600">
                  <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                  <span>Recording interactions...</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Element Inspector */}
        {selectedElement && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Eye className="w-5 h-5 mr-2" />
                Element Inspector
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 text-sm">
                <div>
                  <label className="font-medium text-gray-600">Type</label>
                  <p className="mt-1 px-3 py-2 bg-gray-50 rounded">{selectedElement.type}</p>
                </div>

                <div>
                  <label className="font-medium text-gray-600">Resource ID</label>
                  <p className="mt-1 px-3 py-2 bg-gray-50 rounded font-mono text-xs break-all">
                    {selectedElement.resourceId}
                  </p>
                </div>

                <div>
                  <label className="font-medium text-gray-600">Text</label>
                  <p className="mt-1 px-3 py-2 bg-gray-50 rounded">
                    {selectedElement.text || selectedElement.placeholder || "No text"}
                  </p>
                </div>

                <div>
                  <label className="font-medium text-gray-600">Properties</label>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {selectedElement.clickable && <Badge variant="secondary">Clickable</Badge>}
                    {selectedElement.editable && <Badge variant="secondary">Editable</Badge>}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" size="sm" onClick={() => handleDeviceAction("screenshot")}>
                <Camera className="w-4 h-4 mr-2" />
                Screenshot
              </Button>
              <Button variant="outline" size="sm" onClick={() => handleDeviceAction("refresh")}>
                <RefreshCw className="w-4 h-4 mr-2" />
                Refresh
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Next Step */}
        <Button onClick={onNext} className="w-full">
          Continue to Test Builder
        </Button>
      </div>
    </div>
  )
}
