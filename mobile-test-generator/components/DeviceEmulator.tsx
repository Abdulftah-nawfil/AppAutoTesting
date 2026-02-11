"use client"

import type React from "react"

import { useState, useRef, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Smartphone, RotateCcw, Search, Play, Square, Camera, Home, RefreshCw, Eye } from "lucide-react"

interface AppFile {
  id: string
  name: string
  platform: "Android" | "iOS"
  packageName: string
}

interface Project {
  id: string
  name: string
  platform: "Android" | "iOS" | "Both"
}

interface TestCase {
  name: string
  description: string
  steps: TestStep[]
  expectedResult: string
  status: "draft" | "ready" | "running" | "passed" | "failed"
  creationType: "manual" | "ai-generated" | "recorded"
}

interface TestStep {
  id: string
  action: "tap" | "input" | "swipe" | "wait" | "verify"
  element: string
  value?: string
  description: string
}

interface DeviceEmulatorProps {
  appFile: AppFile
  project: Project
  onCreateTestFromInteraction: (testCase: Omit<TestCase, "id" | "createdAt">) => void
}

interface UIElement {
  id: string
  type: string
  text: string
  bounds: { x: number; y: number; width: number; height: number }
  clickable: boolean
  editable: boolean
  resourceId?: string
  className?: string
  contentDesc?: string
}

interface DeviceInfo {
  id: string
  name: string
  platform: string
  status: "connected" | "disconnected" | "busy"
  screenSize: { width: number; height: number }
}

export default function DeviceEmulator({ appFile, project, onCreateTestFromInteraction }: DeviceEmulatorProps) {
  const [isRecording, setIsRecording] = useState(false)
  const [recordedSteps, setRecordedSteps] = useState<TestStep[]>([])
  const [selectedElement, setSelectedElement] = useState<UIElement | null>(null)
  const [showElementInspector, setShowElementInspector] = useState(false)
  const [deviceOrientation, setDeviceOrientation] = useState<"portrait" | "landscape">("portrait")
  const [isLoading, setIsLoading] = useState(true)
  const [uiElements, setUIElements] = useState<UIElement[]>([])
  const [connectedDevices, setConnectedDevices] = useState<DeviceInfo[]>([])
  const [selectedDevice, setSelectedDevice] = useState<DeviceInfo | null>(null)
  const [currentScreen, setCurrentScreen] = useState<string | null>(null)
  const [isAppInstalled, setIsAppInstalled] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const deviceRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    initializeEmulator()
    loadConnectedDevices()
  }, [])

  const initializeEmulator = async () => {
    setIsLoading(true)
    setError(null)

    try {
      // Check if app is installed on device
      const installResponse = await fetch("/api/emulator/check-app", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appFile: appFile.id,
          packageName: appFile.packageName,
          deviceId: selectedDevice?.id,
        }),
      })

      const installData = await installResponse.json()

      if (!installData.success) {
        // Install the app if not present
        await installApp()
      } else {
        setIsAppInstalled(true)
        await launchApp()
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "Failed to initialize emulator")
    } finally {
      setIsLoading(false)
    }
  }

  const loadConnectedDevices = async () => {
    try {
      const response = await fetch("/api/emulator/devices")
      const data = await response.json()

      if (data.success) {
        setConnectedDevices(data.devices)
        if (data.devices.length > 0 && !selectedDevice) {
          setSelectedDevice(data.devices[0])
        }
      }
    } catch (error) {
      console.error("Failed to load devices:", error)
    }
  }

  const installApp = async () => {
    if (!selectedDevice) {
      throw new Error("No device selected")
    }

    const response = await fetch("/api/emulator/install-app", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        appFile: appFile.id,
        deviceId: selectedDevice.id,
        packageName: appFile.packageName,
      }),
    })

    const data = await response.json()

    if (!data.success) {
      throw new Error(data.error || "Failed to install app")
    }

    setIsAppInstalled(true)
  }

  const launchApp = async () => {
    if (!selectedDevice || !isAppInstalled) return

    const response = await fetch("/api/emulator/launch-app", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        packageName: appFile.packageName,
        deviceId: selectedDevice.id,
      }),
    })

    const data = await response.json()

    if (data.success) {
      await extractUIElements()
    } else {
      throw new Error(data.error || "Failed to launch app")
    }
  }

  const extractUIElements = async () => {
    if (!selectedDevice) return

    const response = await fetch("/api/emulator/extract-ui", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deviceId: selectedDevice.id,
        platform: appFile.platform,
      }),
    })

    const data = await response.json()

    if (data.success) {
      setUIElements(data.elements || [])
      setCurrentScreen(data.currentActivity || data.currentScreen)
    }
  }

  const takeScreenshot = async () => {
    if (!selectedDevice) return

    const response = await fetch("/api/emulator/screenshot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deviceId: selectedDevice.id,
      }),
    })

    const data = await response.json()

    if (data.success) {
      // Update current screen with screenshot
      setCurrentScreen(data.screenshot)
    }
  }

  const handleElementClick = async (element: UIElement, event: React.MouseEvent) => {
    event.preventDefault()
    setSelectedElement(element)
    setShowElementInspector(true)

    if (isRecording) {
      const newStep: TestStep = {
        id: `step_${Date.now()}`,
        action: element.editable ? "input" : "tap",
        element: element.text || element.resourceId || element.id,
        description: `${element.editable ? "Input text in" : "Tap"} ${element.text || element.type}`,
        ...(element.editable && { value: "test_value" }),
      }
      setRecordedSteps((prev) => [...prev, newStep])

      // Perform actual interaction on device
      await performDeviceInteraction(element, newStep.action, newStep.value)
    }
  }

  const performDeviceInteraction = async (element: UIElement, action: string, value?: string) => {
    if (!selectedDevice) return

    const response = await fetch("/api/emulator/interact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deviceId: selectedDevice.id,
        action,
        element: {
          id: element.id,
          resourceId: element.resourceId,
          bounds: element.bounds,
          text: element.text,
        },
        value,
        platform: appFile.platform,
      }),
    })

    const data = await response.json()

    if (data.success) {
      // Refresh UI elements after interaction
      setTimeout(() => extractUIElements(), 1000)
    }
  }

  const startRecording = () => {
    setIsRecording(true)
    setRecordedSteps([])
  }

  const stopRecording = () => {
    setIsRecording(false)
    if (recordedSteps.length > 0) {
      const testCase: Omit<TestCase, "id" | "createdAt"> = {
        name: `Recorded Test - ${new Date().toLocaleTimeString()}`,
        description: `Test case recorded from device interaction with ${recordedSteps.length} steps`,
        steps: recordedSteps,
        expectedResult: "Verify the recorded interaction flow works as expected",
        status: "ready",
        creationType: "recorded",
      }
      onCreateTestFromInteraction(testCase)
      setRecordedSteps([])
    }
  }

  const addVerificationStep = () => {
    if (selectedElement) {
      const verifyStep: TestStep = {
        id: `step_${Date.now()}`,
        action: "verify",
        element: selectedElement.text || selectedElement.resourceId || selectedElement.id,
        description: `Verify ${selectedElement.text || selectedElement.type} is visible/present`,
      }
      setRecordedSteps((prev) => [...prev, verifyStep])
    }
  }

  const refreshUI = async () => {
    await extractUIElements()
  }

  const rotateDevice = async () => {
    if (!selectedDevice) return

    const newOrientation = deviceOrientation === "portrait" ? "landscape" : "portrait"

    const response = await fetch("/api/emulator/rotate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deviceId: selectedDevice.id,
        orientation: newOrientation,
      }),
    })

    const data = await response.json()

    if (data.success) {
      setDeviceOrientation(newOrientation)
      setTimeout(() => extractUIElements(), 1000)
    }
  }

  const goHome = async () => {
    if (!selectedDevice) return

    const response = await fetch("/api/emulator/home", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deviceId: selectedDevice.id,
        platform: appFile.platform,
      }),
    })

    if (response.ok) {
      setTimeout(() => extractUIElements(), 1000)
    }
  }

  if (error) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-xl shadow-lg border p-8"
      >
        <div className="text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Smartphone className="w-8 h-8 text-red-600" />
          </div>
          <h3 className="text-xl font-semibold text-gray-900 mb-2">Emulator Error</h3>
          <p className="text-red-600 mb-4">{error}</p>
          <button
            onClick={initializeEmulator}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Retry
          </button>
        </div>
      </motion.div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="space-y-6"
    >
      {/* Header */}
      <div className="bg-white rounded-xl shadow-lg border p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
              <Smartphone className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-gray-900">Device Emulator</h2>
              <p className="text-gray-600">{appFile.name}</p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={rotateDevice}
              className="p-2 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              title="Rotate Device"
            >
              <RotateCcw className="w-5 h-5 text-gray-600" />
            </button>
            <button
              onClick={() => setShowElementInspector(!showElementInspector)}
              className={`p-2 rounded-lg transition-colors ${
                showElementInspector ? "bg-blue-100 text-blue-600" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
              title="Element Inspector"
            >
              <Search className="w-5 h-5" />
            </button>
            <button
              onClick={takeScreenshot}
              className="p-2 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              title="Take Screenshot"
            >
              <Camera className="w-5 h-5 text-gray-600" />
            </button>
          </div>
        </div>

        {/* Device Selection */}
        {connectedDevices.length > 0 && (
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">Connected Device</label>
            <select
              value={selectedDevice?.id || ""}
              onChange={(e) => {
                const device = connectedDevices.find((d) => d.id === e.target.value)
                setSelectedDevice(device || null)
              }}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {connectedDevices.map((device) => (
                <option key={device.id} value={device.id}>
                  {device.name} ({device.platform})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Recording Controls */}
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className={`w-3 h-3 rounded-full ${isRecording ? "bg-red-500 animate-pulse" : "bg-gray-300"}`}></div>
              <div>
                <h3 className="font-medium text-red-900">{isRecording ? "Recording Test Steps" : "Test Recording"}</h3>
                <p className="text-red-700 text-sm">
                  {isRecording
                    ? `${recordedSteps.length} steps recorded - Click elements to capture interactions`
                    : "Click start to begin recording your interactions with the app"}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              {isRecording ? (
                <button
                  onClick={stopRecording}
                  className="flex items-center space-x-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                >
                  <Square className="w-4 h-4" />
                  <span>Stop & Save</span>
                </button>
              ) : (
                <button
                  onClick={startRecording}
                  className="flex items-center space-x-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                >
                  <Play className="w-4 h-4" />
                  <span>Start Recording</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Device Screen */}
        <div className="lg:col-span-3">
          <div className="bg-white rounded-xl shadow-lg border p-6">
            <div className="flex items-center justify-center">
              <div
                ref={deviceRef}
                className="relative bg-black rounded-2xl p-3 shadow-xl"
                style={{
                  width: deviceOrientation === "portrait" ? 300 : 500,
                  height: deviceOrientation === "portrait" ? 600 : 350,
                }}
              >
                {/* Device Screen */}
                <div
                  className="relative bg-white rounded-xl overflow-hidden"
                  style={{
                    width: deviceOrientation === "portrait" ? 294 : 494,
                    height: deviceOrientation === "portrait" ? 594 : 344,
                  }}
                >
                  {isLoading ? (
                    <div className="flex items-center justify-center h-full">
                      <div className="text-center">
                        <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto mb-4"></div>
                        <p className="text-gray-600">Loading {appFile.name}...</p>
                      </div>
                    </div>
                  ) : currentScreen ? (
                    <div className="relative h-full">
                      {/* Screenshot overlay if available */}
                      {currentScreen.startsWith("data:") && (
                        <img
                          src={currentScreen || "/placeholder.svg"}
                          alt="Device Screen"
                          className="w-full h-full object-cover"
                        />
                      )}

                      {/* UI Elements Overlay */}
                      {uiElements.map((element) => (
                        <div
                          key={element.id}
                          className={`absolute border-2 transition-all cursor-pointer ${
                            selectedElement?.id === element.id
                              ? "border-red-500 bg-red-100/30"
                              : showElementInspector
                                ? "border-blue-300 hover:border-blue-500 hover:bg-blue-100/20"
                                : "border-transparent hover:border-gray-300"
                          }`}
                          style={{
                            left: element.bounds.x,
                            top: element.bounds.y,
                            width: element.bounds.width,
                            height: element.bounds.height,
                          }}
                          onClick={(e) => handleElementClick(element, e)}
                          title={element.contentDesc || element.text || element.resourceId}
                        >
                          {showElementInspector && (
                            <div className="absolute -top-6 left-0 bg-black text-white text-xs px-2 py-1 rounded whitespace-nowrap z-10">
                              {element.resourceId || element.id}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex items-center justify-center h-full bg-gray-100">
                      <div className="text-center">
                        <Smartphone className="w-12 h-12 text-gray-400 mx-auto mb-2" />
                        <p className="text-gray-500">No screen data</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Side Panel */}
        <div className="space-y-6">
          {/* Element Inspector */}
          <AnimatePresence>
            {showElementInspector && selectedElement && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="bg-white rounded-xl shadow-lg border p-4"
              >
                <div className="flex items-center space-x-2 mb-4">
                  <Eye className="w-5 h-5 text-blue-600" />
                  <h3 className="font-medium text-gray-900">Element Inspector</h3>
                </div>

                <div className="space-y-3 text-sm">
                  <div>
                    <label className="font-medium text-gray-600">Resource ID</label>
                    <p className="font-mono text-xs bg-gray-100 p-2 rounded mt-1">
                      {selectedElement.resourceId || "N/A"}
                    </p>
                  </div>
                  <div>
                    <label className="font-medium text-gray-600">Type</label>
                    <p className="mt-1">{selectedElement.type}</p>
                  </div>
                  <div>
                    <label className="font-medium text-gray-600">Text</label>
                    <p className="mt-1">{selectedElement.text || "No text"}</p>
                  </div>
                  <div>
                    <label className="font-medium text-gray-600">Properties</label>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {selectedElement.clickable && (
                        <span className="px-2 py-1 bg-green-100 text-green-700 rounded text-xs">Clickable</span>
                      )}
                      {selectedElement.editable && (
                        <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs">Editable</span>
                      )}
                    </div>
                  </div>

                  {isRecording && (
                    <button
                      onClick={addVerificationStep}
                      className="w-full px-3 py-2 bg-purple-100 text-purple-700 rounded-lg hover:bg-purple-200 transition-colors"
                    >
                      Add Verification Step
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Recorded Steps */}
          {recordedSteps.length > 0 && (
            <div className="bg-white rounded-xl shadow-lg border p-4">
              <h3 className="font-medium text-gray-900 mb-3">Recorded Steps ({recordedSteps.length})</h3>

              <div className="space-y-2 max-h-48 overflow-y-auto">
                {recordedSteps.map((step, index) => (
                  <div key={step.id} className="flex items-start space-x-2 p-2 bg-gray-50 rounded-lg">
                    <div className="w-5 h-5 bg-blue-600 text-white rounded-full flex items-center justify-center text-xs font-bold">
                      {index + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900">{step.action}</p>
                      <p className="text-xs text-gray-600 truncate">{step.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Quick Actions */}
          <div className="bg-white rounded-xl shadow-lg border p-4">
            <h3 className="font-medium text-gray-900 mb-3">Quick Actions</h3>
            <div className="space-y-2">
              <button
                onClick={refreshUI}
                className="w-full flex items-center space-x-2 px-3 py-2 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors text-left"
              >
                <RefreshCw className="w-4 h-4 text-gray-600" />
                <span>Refresh UI</span>
              </button>
              <button
                onClick={takeScreenshot}
                className="w-full flex items-center space-x-2 px-3 py-2 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors text-left"
              >
                <Camera className="w-4 h-4 text-gray-600" />
                <span>Take Screenshot</span>
              </button>
              <button
                onClick={goHome}
                className="w-full flex items-center space-x-2 px-3 py-2 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors text-left"
              >
                <Home className="w-4 h-4 text-gray-600" />
                <span>Go to Home</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
