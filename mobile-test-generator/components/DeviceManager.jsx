"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  RefreshCw,
  Smartphone,
  Monitor,
  Wifi,
  WifiOff,
  Trash2,
  AlertCircle,
  Check,
  Loader2,
  Database,
  AlertTriangle,
} from "lucide-react"

export default function DeviceManager({ onDeviceSelect, selectedDevice }) {
  const [devices, setDevices] = useState([])
  const [allDevices, setAllDevices] = useState([]) // Store all devices including inactive
  const [loading, setLoading] = useState(false)
  const [cleaning, setCleaning] = useState(false)
  const [cleaningInactive, setCleaningInactive] = useState(false)
  const [deletingIds, setDeletingIds] = useState(new Set())
  const [error, setError] = useState(null)
  const [lastRefresh, setLastRefresh] = useState(null)
  const [showInactive, setShowInactive] = useState(false)
  const [successMessage, setSuccessMessage] = useState(null)

  const fetchDevices = async () => {
    setLoading(true)
    setError(null)
    try {
      console.log("🔄 Fetching devices...")
      const response = await fetch("/api/devices")
      const data = await response.json()

      if (data.success) {
        const allDevicesList = data.devices || []
        setAllDevices(allDevicesList)

        // Only show connected/online devices by default
        const activeDevices = allDevicesList.filter(
          (device) => device.status === "connected" || device.status === "online",
        )
        setDevices(showInactive ? allDevicesList : activeDevices)
        setLastRefresh(new Date())

        const inactiveCount = allDevicesList.length - activeDevices.length
        console.log(
          `✅ Loaded ${activeDevices.length} active devices, ${inactiveCount} inactive (${allDevicesList.length} total)`,
        )
      } else {
        setError(data.error || "Failed to fetch devices")
        setDevices([])
        setAllDevices([])
      }
    } catch (err) {
      console.error("❌ Error fetching devices:", err)
      setError("Failed to connect to device service: " + err.message)
      setDevices([])
      setAllDevices([])
    } finally {
      setLoading(false)
    }
  }

  const cleanAllDevices = async () => {
    if (
      !confirm(
        "Are you sure you want to remove ALL devices from the database? This will also delete associated test runs.",
      )
    ) {
      return
    }

    setCleaning(true)
    try {
      console.log("🧹 Cleaning all devices table...")
      const response = await fetch("/api/devices/clean", { method: "POST" })
      const data = await response.json()

      if (data.success) {
        console.log("✅ All devices table cleaned")
        await fetchDevices()

        // Clear selected device if any
        if (selectedDevice && onDeviceSelect) {
          onDeviceSelect(null)
        }

        setSuccessMessage("Successfully removed all devices and associated test runs from database")
        setTimeout(() => setSuccessMessage(null), 5000)
      } else {
        setError(data.error || "Failed to clean devices")
      }
    } catch (err) {
      console.error("❌ Error cleaning devices:", err)
      setError("Failed to clean devices: " + err.message)
    } finally {
      setCleaning(false)
    }
  }

  const cleanInactiveDevices = async () => {
    if (
      !confirm(
        "Are you sure you want to remove all inactive/offline devices from the database? This will also delete associated test runs.",
      )
    ) {
      return
    }

    setCleaningInactive(true)
    setError(null)
    setSuccessMessage(null)

    try {
      console.log("🧹 Cleaning inactive devices...")
      const response = await fetch("/api/devices/clean-inactive", { method: "POST" })
      const data = await response.json()

      if (data.success) {
        console.log(`✅ Cleaned ${data.deletedDeviceCount} inactive devices and ${data.deletedTestRunCount} test runs`)
        await fetchDevices()

        // Show success message
        setSuccessMessage(
          `Successfully removed ${data.deletedDeviceCount} inactive devices and ${data.deletedTestRunCount} associated test runs`,
        )
        setTimeout(() => setSuccessMessage(null), 5000)
      } else {
        throw new Error(data.error || "Failed to clean inactive devices")
      }
    } catch (err) {
      console.error("❌ Error cleaning inactive devices:", err)
      setError("Failed to clean inactive devices: " + err.message)
    } finally {
      setCleaningInactive(false)
    }
  }

  const deleteDevice = async (deviceId) => {
    if (
      !confirm(
        "Are you sure you want to remove this device from the database? This will also delete associated test runs.",
      )
    ) {
      return
    }

    setDeletingIds((prev) => new Set([...prev, deviceId]))
    setError(null)
    setSuccessMessage(null)

    try {
      console.log(`🗑️ Deleting device: ${deviceId}`)
      const response = await fetch(`/api/devices/${deviceId}/delete`, {
        method: "DELETE",
      })

      const data = await response.json()

      if (data.success) {
        console.log("✅ Device deleted successfully")
        // Remove from local state
        setDevices((prev) => prev.filter((device) => device.id !== deviceId))
        setAllDevices((prev) => prev.filter((device) => device.id !== deviceId))

        // If this was the selected device, clear selection
        if (selectedDevice && selectedDevice.id === deviceId) {
          if (onDeviceSelect) {
            onDeviceSelect(null)
          }
        }

        setSuccessMessage("Device and associated test runs deleted successfully")
        setTimeout(() => setSuccessMessage(null), 5000)
      } else {
        throw new Error(data.error || "Failed to delete device")
      }
    } catch (error) {
      console.error("❌ Error deleting device:", error)
      setError("Failed to delete device: " + error.message)
    } finally {
      setDeletingIds((prev) => {
        const newSet = new Set(prev)
        newSet.delete(deviceId)
        return newSet
      })
    }
  }

  const toggleShowInactive = () => {
    const newShowInactive = !showInactive
    setShowInactive(newShowInactive)

    if (newShowInactive) {
      setDevices(allDevices)
    } else {
      const activeDevices = allDevices.filter((device) => device.status === "connected" || device.status === "online")
      setDevices(activeDevices)
    }
  }

  const handleDeviceClick = (device) => {
    // Only allow selection of active devices
    if (device.status === "connected" || device.status === "online") {
      console.log("Device clicked:", device)
      if (onDeviceSelect) {
        onDeviceSelect(device)
      }
    }
  }

  useEffect(() => {
    fetchDevices()
    // Auto-refresh every 10 seconds
    const interval = setInterval(fetchDevices, 10000)
    return () => clearInterval(interval)
  }, [])

  const getDeviceIcon = (device) => {
    if (device.type === "emulator" || device.type === "simulator") {
      return <Monitor className="h-5 w-5 text-blue-500" />
    }
    return <Smartphone className="h-5 w-5 text-green-500" />
  }

  const getStatusBadge = (status) => {
    const isConnected = status === "connected" || status === "online"
    return (
      <Badge variant={isConnected ? "default" : "secondary"} className="flex items-center gap-1">
        {isConnected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
        {isConnected ? "Online" : "Offline"}
      </Badge>
    )
  }

  const getPlatformBadge = (platform) => {
    const colors = {
      android: "bg-green-100 text-green-800",
      ios: "bg-blue-100 text-blue-800",
    }
    return (
      <Badge className={`${colors[platform] || "bg-gray-100 text-gray-800"} border-0`}>{platform.toUpperCase()}</Badge>
    )
  }

  const isDeviceSelected = (device) => {
    return selectedDevice && selectedDevice.id === device.id
  }

  const isDeviceActive = (device) => {
    return device.status === "connected" || device.status === "online"
  }

  const activeDevicesCount = allDevices.filter(isDeviceActive).length
  const inactiveDevicesCount = allDevices.length - activeDevicesCount

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-2">
          <div className="flex justify-between items-center">
            <div>
              <CardTitle className="text-lg font-medium">Device Manager</CardTitle>
              <p className="text-sm text-muted-foreground">
                {activeDevicesCount} active, {inactiveDevicesCount} inactive ({allDevices.length} total)
                {lastRefresh && (
                  <span className="ml-2 text-xs">• Last updated: {lastRefresh.toLocaleTimeString()}</span>
                )}
              </p>
              {selectedDevice && (
                <p className="text-sm text-blue-600 mt-1">
                  Selected: {selectedDevice.name} ({selectedDevice.deviceId})
                </p>
              )}
            </div>
            <div className="flex gap-2 flex-wrap">
              <Button
                variant="outline"
                size="sm"
                onClick={toggleShowInactive}
                className={showInactive ? "bg-blue-50 border-blue-300" : ""}
              >
                <Database className="w-4 h-4 mr-1" />
                {showInactive ? "Show Active Only" : "Show All"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={cleanInactiveDevices}
                disabled={cleaningInactive || inactiveDevicesCount === 0}
                className="text-orange-600 hover:text-orange-700 hover:bg-orange-50"
              >
                <Trash2 className={`w-4 h-4 mr-1 ${cleaningInactive ? "animate-pulse" : ""}`} />
                {cleaningInactive ? "Cleaning..." : `Clean Inactive (${inactiveDevicesCount})`}
              </Button>
              <Button variant="outline" size="sm" onClick={cleanAllDevices} disabled={cleaning}>
                <Trash2 className={`w-4 h-4 mr-1 ${cleaning ? "animate-pulse" : ""}`} />
                {cleaning ? "Cleaning..." : "Clean All"}
              </Button>
              <Button variant="outline" size="sm" onClick={fetchDevices} disabled={loading}>
                <RefreshCw className={`w-4 h-4 mr-1 ${loading ? "animate-spin" : ""}`} />
                {loading ? "Scanning..." : "Scan"}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {successMessage && (
            <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded flex items-center mb-4">
              <Check className="h-5 w-5 mr-2" />
              {successMessage}
            </div>
          )}

          {error && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded flex items-center mb-4">
              <AlertCircle className="h-5 w-5 mr-2" />
              {error}
              <Button variant="outline" size="sm" className="ml-auto" onClick={fetchDevices}>
                Retry
              </Button>
            </div>
          )}

          {loading && (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="h-6 w-6 animate-spin mr-2 text-blue-600" />
              <span className="text-sm text-muted-foreground">Scanning for devices...</span>
            </div>
          )}

          {!loading && !error && devices.length === 0 && (
            <div className="text-center py-8">
              <Monitor className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">
                {showInactive ? "No Devices Found" : "No Active Devices Found"}
              </h3>
              <div className="text-sm text-gray-500 space-y-1 mb-4">
                <p>• Start an Android emulator from Android Studio</p>
                <p>• Boot an iOS simulator from Xcode</p>
                <p>• Connect an Android device via USB with debugging enabled</p>
                {!showInactive && inactiveDevicesCount > 0 && (
                  <p className="text-xs text-blue-600 mt-2">
                    {inactiveDevicesCount} inactive devices hidden - click "Show All" to view
                  </p>
                )}
              </div>
              <Button onClick={fetchDevices} variant="outline" size="sm">
                <RefreshCw className="h-4 w-4 mr-2" />
                Scan Again
              </Button>
            </div>
          )}

          {devices.length > 0 && (
            <div className="space-y-3">
              <p className="text-sm text-gray-600 mb-3">
                {showInactive
                  ? "All devices (only active devices can be selected for testing):"
                  : "Click on a device to select it for testing:"}
              </p>
              {devices.map((device) => {
                const isActive = isDeviceActive(device)
                return (
                  <div
                    key={device.id}
                    className={`flex items-center justify-between p-4 border rounded-lg transition-all ${
                      isDeviceSelected(device)
                        ? "border-blue-500 bg-blue-50 shadow-md"
                        : isActive
                          ? "hover:bg-gray-50 hover:border-gray-300"
                          : "bg-gray-50 border-gray-200 opacity-75"
                    }`}
                  >
                    <div
                      className={`flex items-center gap-3 flex-1 ${isActive ? "cursor-pointer" : "cursor-not-allowed"}`}
                      onClick={() => isActive && handleDeviceClick(device)}
                    >
                      {getDeviceIcon(device)}
                      <div>
                        <p className={`font-medium ${!isActive ? "text-gray-500" : ""}`}>{device.name}</p>
                        <div className="flex items-center gap-2 mt-1">
                          {getPlatformBadge(device.platform)}
                          <Badge variant="outline" className="text-xs">
                            {device.type}
                          </Badge>
                        </div>
                        <p className="text-xs text-gray-400 font-mono mt-1">{device.deviceId}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {getStatusBadge(device.status)}
                      {isDeviceSelected(device) && (
                        <Badge className="bg-blue-600 text-white flex items-center gap-1">
                          <Check className="h-3 w-3" />
                          Selected
                        </Badge>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => deleteDevice(device.id)}
                        disabled={deletingIds.has(device.id)}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      >
                        {deletingIds.has(device.id) ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {devices.length > 0 && (
            <div className="mt-4 p-3 bg-blue-50 rounded-lg">
              <div className="flex items-center mb-1">
                <AlertTriangle className="h-4 w-4 text-amber-600 mr-1" />
                <p className="text-sm font-medium text-amber-800">Important Note</p>
              </div>
              <p className="text-sm text-amber-800 mb-2">
                Deleting devices will also delete all associated test runs due to database constraints.
              </p>

              <p className="text-sm text-blue-700 mt-3">
                💡 <strong>Device Management Tips:</strong>
              </p>
              <ul className="text-sm text-blue-700 mt-1 space-y-1">
                <li>
                  • <strong>Clean Inactive:</strong> Remove only offline/disconnected devices
                </li>
                <li>
                  • <strong>Clean All:</strong> Remove all devices from database
                </li>
                <li>
                  • <strong>Show All:</strong> View both active and inactive devices
                </li>
                <li>
                  • <strong>Auto-detection:</strong> Active devices reappear automatically
                </li>
                <li>• Only active devices can be selected for testing</li>
              </ul>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
