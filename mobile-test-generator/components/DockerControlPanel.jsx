"use client"

import { useState, useEffect } from "react"

export default function DockerControlPanel({ onStatusChange }) {
  const [dockerStatus, setDockerStatus] = useState("unknown")
  const [isLoading, setIsLoading] = useState(false)
  const [vncUrl, setVncUrl] = useState(null)
  const [logs, setLogs] = useState("")

  useEffect(() => {
    checkDockerStatus()
    const interval = setInterval(checkDockerStatus, 10000) // Check every 10 seconds
    return () => clearInterval(interval)
  }, [])

  const checkDockerStatus = async () => {
    try {
      const response = await fetch("/api/docker/test-runner/status")
      const data = await response.json()

      if (data.success) {
        setDockerStatus(data.status)
        setVncUrl(data.vncUrl)
        onStatusChange?.(data.status === "running")
      } else {
        setDockerStatus("error")
        onStatusChange?.(false)
      }
    } catch (error) {
      console.error("Error checking Docker status:", error)
      setDockerStatus("error")
      onStatusChange?.(false)
    }
  }

  const startDocker = async () => {
    setIsLoading(true)
    try {
      const response = await fetch("/api/docker/test-runner/start", {
        method: "POST",
      })
      const data = await response.json()

      if (data.success) {
        setDockerStatus("running")
        setVncUrl(data.vncUrl)
        onStatusChange?.(true)
      } else {
        alert(`Failed to start Docker: ${data.message}`)
      }
    } catch (error) {
      console.error("Error starting Docker:", error)
      alert("Failed to start Docker container")
    } finally {
      setIsLoading(false)
    }
  }

  const stopDocker = async () => {
    setIsLoading(true)
    try {
      const response = await fetch("/api/docker/test-runner/stop", {
        method: "POST",
      })
      const data = await response.json()

      if (data.success) {
        setDockerStatus("stopped")
        setVncUrl(null)
        onStatusChange?.(false)
      } else {
        alert(`Failed to stop Docker: ${data.message}`)
      }
    } catch (error) {
      console.error("Error stopping Docker:", error)
      alert("Failed to stop Docker container")
    } finally {
      setIsLoading(false)
    }
  }

  const getStatusColor = () => {
    switch (dockerStatus) {
      case "running":
        return "text-green-600 bg-green-50 border-green-200"
      case "stopped":
        return "text-yellow-600 bg-yellow-50 border-yellow-200"
      case "docker_unavailable":
        return "text-red-600 bg-red-50 border-red-200"
      case "error":
        return "text-red-600 bg-red-50 border-red-200"
      default:
        return "text-gray-600 bg-gray-50 border-gray-200"
    }
  }

  const getStatusText = () => {
    switch (dockerStatus) {
      case "running":
        return "🟢 Running"
      case "stopped":
        return "🟡 Stopped"
      case "docker_unavailable":
        return "🔴 Docker Unavailable"
      case "error":
        return "🔴 Error"
      case "not_found":
        return "⚪ Not Created"
      default:
        return "⚪ Unknown"
    }
  }

  return (
    <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
          <svg className="h-6 w-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
            />
          </svg>
          Docker Test Runner
        </h3>

        <div className="flex items-center gap-4">
          <div className={`px-3 py-1 rounded-full text-sm font-medium border ${getStatusColor()}`}>
            {getStatusText()}
          </div>

          {dockerStatus === "running" ? (
            <button
              onClick={stopDocker}
              disabled={isLoading}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? "Stopping..." : "Stop Container"}
            </button>
          ) : (
            <button
              onClick={startDocker}
              disabled={isLoading || dockerStatus === "docker_unavailable"}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? "Starting..." : "Start Container"}
            </button>
          )}
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Container Info */}
        <div className="space-y-4">
          <h4 className="font-medium text-gray-900">Container Information</h4>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">Container Name:</span>
              <span className="font-mono">mobile-test-runner</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Image:</span>
              <span className="font-mono">budtmo/docker-android:emulator_11.0</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Appium Port:</span>
              <span className="font-mono">4723</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">VNC Port:</span>
              <span className="font-mono">6080</span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-4">
          <h4 className="font-medium text-gray-900">Actions</h4>
          <div className="space-y-2">
            {vncUrl && (
              <a
                href={vncUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                  />
                </svg>
                View Android Emulator
              </a>
            )}

            <button
              onClick={checkDockerStatus}
              className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
              Refresh Status
            </button>
          </div>
        </div>
      </div>

      {/* Status Messages */}
      {dockerStatus === "docker_unavailable" && (
        <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
          <h5 className="font-medium text-red-800 mb-2">Docker Not Available</h5>
          <p className="text-red-700 text-sm mb-3">
            Docker is required to run the test environment. Please install Docker and ensure it's running.
          </p>
          <div className="space-y-2 text-sm">
            <p className="text-red-600">
              <strong>Installation:</strong>
            </p>
            <ul className="list-disc list-inside text-red-600 space-y-1">
              <li>Download Docker Desktop from docker.com</li>
              <li>Install and start Docker Desktop</li>
              <li>Verify installation by running: docker --version</li>
            </ul>
          </div>
        </div>
      )}

      {dockerStatus === "running" && (
        <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg">
          <h5 className="font-medium text-green-800 mb-2">✅ Container Ready</h5>
          <p className="text-green-700 text-sm">
            The Docker container is running and ready for UI extraction and test execution. You can now upload APK files
            and run tests.
          </p>
        </div>
      )}

      {isLoading && (
        <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex items-center gap-2">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
            <span className="text-blue-700 text-sm">
              {dockerStatus === "running" ? "Stopping container..." : "Starting container and Android emulator..."}
            </span>
          </div>
          <p className="text-blue-600 text-xs mt-1">This may take 1-2 minutes for the first start.</p>
        </div>
      )}
    </div>
  )
}
