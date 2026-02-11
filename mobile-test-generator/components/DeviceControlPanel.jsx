"use client"

import { useState, useEffect } from "react"

export default function DeviceControlPanel({ onDeviceChange }) {
  const [connectedDevices, setConnectedDevices] = useState([])
  const [availableEmulators, setAvailableEmulators] = useState([])
  const [availableSimulators, setAvailableSimulators] = useState([])
  const [selectedEmulator, setSelectedEmulator] = useState("")
  const [selectedSimulator, setSelectedSimulator] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [status, setStatus] = useState("")
  const [showAdvanced, setShowAdvanced] = useState(false)

  useEffect(() => {
    refreshDevices()
    const interval = setInterval(refreshDevices, 10000) // Refresh every 10 seconds
    return () => clearInterval(interval)
  }, [])

  const refreshDevices = async () => {
    try {
      const response = await fetch("/api/devices/manage")
      const data = await response.json()

      if (data.success) {
        setConnectedDevices(data.connectedDevices || [])
        setAvailableEmulators(data.availableEmulators || [])
        setAvailableSimulators(data.availableSimulators || [])
        onDeviceChange?.(data.connectedDevices || [])
      }
    } catch (error) {
      console.error("Error refreshing devices:", error)
    }
  }

  const handleDeviceAction = async (action, deviceId = null, deviceName = null) => {
    setIsLoading(true)
    setStatus(`Executing ${action}...`)

    try {
      const response = await fetch("/api/devices/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          deviceId,
          deviceName,
        }),
      })

      const data = await response.json()

      if (data.success) {
        setStatus(data.message)
        setTimeout(() => {
          refreshDevices()
          setStatus("")
        }, 2000)
      } else {
        setStatus(`Note: ${data.error}`)
      }
    } catch (error) {
      setStatus(`Note: ${error.message}`)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
          <svg className="h-6 w-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z"
            />
          </svg>
          Device Control Panel
        </h3>

        <button onClick={() => setShowAdvanced(!showAdvanced)} className="text-sm text-blue-600 hover:text-blue-700">
          {showAdvanced ? "Hide Advanced" : "Show Advanced"}
        </button>
      </div>

      {status && (
        <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
          <p className="text-blue-800">{status}</p>
        </div>
      )}

      {/* Simple Mode - Just show connected devices */}
      {!showAdvanced && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-gray-800">Connected Devices</h4>
            <button onClick={refreshDevices} className="text-sm text-blue-600 hover:text-blue-700" disabled={isLoading}>
              Refresh
            </button>
          </div>

          <div className="space-y-2 max-h-32 overflow-y-auto">
            {connectedDevices.length === 0 ? (
              <div className="p-4 border border-gray-200 rounded-lg text-center">
                <p className="text-gray-500">No devices connected</p>
                <p className="text-xs text-gray-400 mt-1">
                  Don't worry! You can still generate test code without devices.
                </p>
              </div>
            ) : (
              connectedDevices.map((device, index) => (
                <div key={index} className="p-3 border border-green-200 bg-green-50 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-gray-900">{device.name || device.id}</p>
                      <p className="text-sm text-gray-600">
                        {device.platform} • {device.type} • {device.status}
                      </p>
                    </div>
                    <div className="w-2 h-2 rounded-full bg-green-500"></div>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h5 className="font-medium text-blue-900 mb-2">💡 No Devices? No Problem!</h5>
            <p className="text-sm text-blue-800">
              This system can generate comprehensive Appium test code even without connected devices. The AI will
              analyze your app structure and create production-ready test scripts.
            </p>
          </div>
        </div>
      )}

      {/* Advanced Mode - Full device management */}
      {showAdvanced && (
        <div className="grid md:grid-cols-3 gap-6">
          {/* Connected Devices */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-semibold text-gray-800">Connected Devices</h4>
              <button
                onClick={refreshDevices}
                className="text-sm text-blue-600 hover:text-blue-700"
                disabled={isLoading}
              >
                Refresh
              </button>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto">
              {connectedDevices.length === 0 ? (
                <div className="p-4 border border-gray-200 rounded-lg text-center">
                  <p className="text-gray-500">No devices connected</p>
                </div>
              ) : (
                connectedDevices.map((device, index) => (
                  <div key={index} className="p-3 border border-green-200 bg-green-50 rounded-lg">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-gray-900">{device.name || device.id}</p>
                        <p className="text-sm text-gray-600">
                          {device.platform} • {device.type} • {device.status}
                        </p>
                      </div>
                      <div className="w-2 h-2 rounded-full bg-green-500"></div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Android Emulators */}
          <div className="space-y-4">
            <h4 className="font-semibold text-gray-800">Android Options</h4>

            <div className="space-y-3">
              <select
                value={selectedEmulator}
                onChange={(e) => setSelectedEmulator(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                disabled={isLoading}
              >
                <option value="">Select Option</option>
                {availableEmulators.map((emulator, index) => (
                  <option key={index} value={emulator.name || emulator.id}>
                    {emulator.name || emulator.id}
                    {emulator.description && ` - ${emulator.description}`}
                  </option>
                ))}
              </select>

              <div className="flex gap-2">
                <button
                  onClick={() => handleDeviceAction("start-android-emulator", null, selectedEmulator)}
                  disabled={!selectedEmulator || isLoading}
                  className="flex-1 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Start
                </button>
                <button
                  onClick={() => handleDeviceAction("stop-android-emulator")}
                  disabled={isLoading}
                  className="flex-1 px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
                >
                  Stop
                </button>
              </div>
            </div>
          </div>

          {/* iOS Simulators */}
          <div className="space-y-4">
            <h4 className="font-semibold text-gray-800">iOS Options</h4>

            <div className="space-y-3">
              <select
                value={selectedSimulator}
                onChange={(e) => setSelectedSimulator(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                disabled={isLoading}
              >
                <option value="">Select Option</option>
                {availableSimulators.map((simulator, index) => (
                  <option key={index} value={simulator.id || simulator.name}>
                    {simulator.name}
                    {simulator.runtime && ` (${simulator.runtime})`}
                    {simulator.description && ` - ${simulator.description}`}
                  </option>
                ))}
              </select>

              <div className="flex gap-2">
                <button
                  onClick={() => handleDeviceAction("start-ios-simulator", selectedSimulator)}
                  disabled={!selectedSimulator || isLoading}
                  className="flex-1 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Start
                </button>
                <button
                  onClick={() => handleDeviceAction("stop-ios-simulator", selectedSimulator)}
                  disabled={!selectedSimulator || isLoading}
                  className="flex-1 px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
                >
                  Stop
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Setup Instructions */}
      {showAdvanced && (
        <div className="mt-6 p-4 bg-amber-50 border border-amber-200 rounded-lg">
          <h5 className="font-medium text-amber-900 mb-2">Setup Options:</h5>
          <div className="text-sm text-amber-800 space-y-2">
            <div>
              <strong>Option 1 - No Setup Required:</strong>
              <p>Generate test code without any emulators. Perfect for VPS deployment!</p>
            </div>
            <div>
              <strong>Option 2 - Android SDK Only:</strong>
              <p>
                Install Android SDK tools:{" "}
                <code className="bg-amber-100 px-1 rounded">
                  sdkmanager "system-images;android-30;google_apis;x86_64"
                </code>
              </p>
            </div>
            <div>
              <strong>Option 3 - Docker Emulator:</strong>
              <p>
                Install Docker:{" "}
                <code className="bg-amber-100 px-1 rounded">docker pull budtmo/docker-android:emulator_11.0</code>
              </p>
            </div>
            <div>
              <strong>Option 4 - Cloud Testing:</strong>
              <p>Use BrowserStack, Sauce Labs, or Firebase Test Lab for real device testing</p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
