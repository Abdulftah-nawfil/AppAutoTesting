"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Play, Square, RefreshCw, Download, Settings } from "lucide-react"

export default function TestRunner({ projects = [], devices = [] }) {
  const [selectedProject, setSelectedProject] = useState(null)
  const [selectedDevice, setSelectedDevice] = useState(null)
  const [testResults, setTestResults] = useState([])
  const [isRunning, setIsRunning] = useState(false)
  const [currentTest, setCurrentTest] = useState(null)

  const runTests = async () => {
    if (!selectedProject || !selectedDevice) {
      alert("Please select both a project and device")
      return
    }

    setIsRunning(true)
    setCurrentTest("Initializing test run...")

    try {
      const response = await fetch("/api/test-runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: selectedProject.id,
          deviceId: selectedDevice.id,
        }),
      })

      const data = await response.json()
      if (data.success) {
        setCurrentTest("Test run started successfully")
        // Poll for results
        pollTestResults(data.runId)
      }
    } catch (error) {
      console.error("Error running tests:", error)
      setCurrentTest("Error starting test run")
    } finally {
      setIsRunning(false)
    }
  }

  const pollTestResults = async (runId) => {
    const interval = setInterval(async () => {
      try {
        const response = await fetch(`/api/test-runs/${runId}`)
        const data = await response.json()

        if (data.success) {
          setTestResults(data.results)
          setCurrentTest(data.status)

          if (data.completed) {
            clearInterval(interval)
            setIsRunning(false)
            setCurrentTest("Test run completed")
          }
        }
      } catch (error) {
        console.error("Error polling results:", error)
        clearInterval(interval)
        setIsRunning(false)
      }
    }, 2000)
  }

  const stopTests = async () => {
    setIsRunning(false)
    setCurrentTest("Stopping tests...")
    // Implementation for stopping tests
  }

  const getResultBadge = (status) => {
    const statusConfig = {
      passed: { color: "bg-green-100 text-green-800", label: "Passed" },
      failed: { color: "bg-red-100 text-red-800", label: "Failed" },
      skipped: { color: "bg-yellow-100 text-yellow-800", label: "Skipped" },
      running: { color: "bg-blue-100 text-blue-800", label: "Running" },
    }

    const config = statusConfig[status] || statusConfig.running

    return <Badge className={`${config.color} border-0`}>{config.label}</Badge>
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Test Runner</h2>
          <p className="text-gray-600">Execute tests on your mobile devices</p>
        </div>
        <div className="flex space-x-2">
          {isRunning ? (
            <Button onClick={stopTests} variant="destructive" className="flex items-center space-x-2">
              <Square className="h-4 w-4" />
              <span>Stop Tests</span>
            </Button>
          ) : (
            <Button onClick={runTests} className="flex items-center space-x-2">
              <Play className="h-4 w-4" />
              <span>Run Tests</span>
            </Button>
          )}
        </div>
      </div>

      {/* Configuration */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Select Project</CardTitle>
            <CardDescription>Choose the project to test</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {projects.length === 0 ? (
                <p className="text-gray-500 text-center py-4">No projects available</p>
              ) : (
                projects.map((project) => (
                  <div
                    key={project.id}
                    onClick={() => setSelectedProject(project)}
                    className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                      selectedProject?.id === project.id
                        ? "border-blue-500 bg-blue-50"
                        : "border-gray-200 hover:border-gray-300"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-medium">{project.name}</h4>
                        <p className="text-sm text-gray-600">{project.description}</p>
                      </div>
                      <Badge variant="outline">{project.testCount || 0} tests</Badge>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Select Device</CardTitle>
            <CardDescription>Choose the device to run tests on</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {devices.filter((d) => d.status === "connected").length === 0 ? (
                <p className="text-gray-500 text-center py-4">No connected devices</p>
              ) : (
                devices
                  .filter((d) => d.status === "connected")
                  .map((device) => (
                    <div
                      key={device.id}
                      onClick={() => setSelectedDevice(device)}
                      className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                        selectedDevice?.id === device.id
                          ? "border-blue-500 bg-blue-50"
                          : "border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="font-medium">{device.name}</h4>
                          <p className="text-sm text-gray-600">{device.model}</p>
                        </div>
                        <Badge variant="outline" className="bg-green-100 text-green-800">
                          Connected
                        </Badge>
                      </div>
                    </div>
                  ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Test Status */}
      {(isRunning || currentTest) && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              {isRunning && <RefreshCw className="h-5 w-5 animate-spin" />}
              <span>Test Execution Status</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-medium">Current Status:</span>
                <span className="text-blue-600">{currentTest}</span>
              </div>

              {selectedProject && selectedDevice && (
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="font-medium text-gray-600">Project:</span>
                    <span className="ml-2">{selectedProject.name}</span>
                  </div>
                  <div>
                    <span className="font-medium text-gray-600">Device:</span>
                    <span className="ml-2">{selectedDevice.name}</span>
                  </div>
                </div>
              )}

              {isRunning && (
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div className="bg-blue-600 h-2 rounded-full animate-pulse" style={{ width: "45%" }}></div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Test Results */}
      {testResults.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Test Results</CardTitle>
                <CardDescription>Latest test execution results</CardDescription>
              </div>
              <Button variant="outline" size="sm">
                <Download className="h-4 w-4 mr-1" />
                Export
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {testResults.map((result, index) => (
                <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center space-x-3">
                    <div className="flex-shrink-0">{getResultBadge(result.status)}</div>
                    <div>
                      <h4 className="font-medium">{result.testName}</h4>
                      <p className="text-sm text-gray-600">{result.description}</p>
                    </div>
                  </div>
                  <div className="text-right text-sm text-gray-600">
                    <div>{result.duration}ms</div>
                    <div>{new Date(result.timestamp).toLocaleTimeString()}</div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Tests</p>
                <p className="text-2xl font-bold text-gray-900">{testResults.length}</p>
              </div>
              <Play className="h-8 w-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Passed</p>
                <p className="text-2xl font-bold text-green-600">
                  {testResults.filter((r) => r.status === "passed").length}
                </p>
              </div>
              <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                <span className="text-green-600 font-bold">✓</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Failed</p>
                <p className="text-2xl font-bold text-red-600">
                  {testResults.filter((r) => r.status === "failed").length}
                </p>
              </div>
              <div className="w-8 h-8 bg-red-100 rounded-full flex items-center justify-center">
                <span className="text-red-600 font-bold">✗</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Success Rate</p>
                <p className="text-2xl font-bold text-blue-600">
                  {testResults.length > 0
                    ? Math.round((testResults.filter((r) => r.status === "passed").length / testResults.length) * 100)
                    : 0}
                  %
                </p>
              </div>
              <Settings className="h-8 w-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
