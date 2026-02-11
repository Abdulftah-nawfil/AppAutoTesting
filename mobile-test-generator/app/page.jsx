"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { AlertCircle, CheckCircle, Database, Smartphone, TestTube, Settings } from "lucide-react"
import ProjectManager from "@/components/ProjectManager"
import AppFileManager from "@/components/AppFileManager"
import DeviceManager from "@/components/DeviceManager"
import AppInspector from "@/components/AppInspector"
import TestCaseBuilder from "@/components/TestCaseBuilder"
import TestRunsViewer from "@/components/TestRunsViewer"
import Dashboard from "@/components/Dashboard"
import SidebarNavigation from "@/components/SidebarNavigation"
import TopBar from "@/components/TopBar"

export default function HomePage() {
  const [systemStatus, setSystemStatus] = useState({
    database: "checking",
    appium: "checking",
    devices: 0,
  })
  const [selectedProject, setSelectedProject] = useState(null)
  const [selectedApp, setSelectedApp] = useState(null)
  const [selectedDevice, setSelectedDevice] = useState(null)
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [activeTab, setActiveTab] = useState("dashboard")
  const [testCases, setTestCases] = useState([])

  useEffect(() => {
    checkSystemStatus()
    const interval = setInterval(checkSystemStatus, 30000) // Check every 30 seconds
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    if (selectedProject?.id) {
      fetchTestCases()
    }
  }, [selectedProject?.id])

  const fetchTestCases = async () => {
    if (!selectedProject?.id) return

    try {
      const response = await fetch(`/api/test-cases?projectId=${selectedProject.id}`)
      const data = await response.json()

      if (data.success) {
        setTestCases(data.testCases || [])
      }
    } catch (error) {
      console.error("Error fetching test cases:", error)
      setTestCases([])
    }
  }

  const checkSystemStatus = async () => {
    try {
      // Check database
      const dbResponse = await fetch("/api/system-check")
      const dbData = await dbResponse.json()

      // Check Appium
      const appiumResponse = await fetch("/api/appium/status")
      const appiumData = await appiumResponse.json()

      // Check devices
      const devicesResponse = await fetch("/api/devices")
      const devicesData = await devicesResponse.json()

      setSystemStatus({
        database: dbData.success ? "connected" : "error",
        appium: appiumData.success ? "connected" : "error",
        devices: devicesData.devices?.length || 0,
      })
    } catch (error) {
      console.error("System status check failed:", error)
      setSystemStatus({
        database: "error",
        appium: "error",
        devices: 0,
      })
    }
  }

  const getStatusIcon = (status) => {
    switch (status) {
      case "connected":
        return <CheckCircle className="h-4 w-4 text-green-600" />
      case "checking":
        return <div className="h-4 w-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      case "error":
      default:
        return <AlertCircle className="h-4 w-4 text-red-600" />
    }
  }

  const getStatusColor = (status) => {
    switch (status) {
      case "connected":
        return "bg-green-100 text-green-800 border-green-200"
      case "checking":
        return "bg-blue-100 text-blue-800 border-blue-200"
      case "error":
      default:
        return "bg-red-100 text-red-800 border-red-200"
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Top Bar */}
      <TopBar
        selectedProject={selectedProject}
        onProjectSelect={setSelectedProject}
        onProjectCreate={(project) => {
          setSelectedProject(project)
          setRefreshTrigger((prev) => prev + 1)
        }}
        refreshTrigger={refreshTrigger}
      />

      <div className="flex flex-1">
        <SidebarNavigation
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          testCases={testCases}
          uploadedFile={selectedApp}
        />

        <div className="flex-1 overflow-auto">
          <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
              {/* Main Application Content */}
              <div className="space-y-6">
                {activeTab === "dashboard" && (
                  <Dashboard selectedProject={selectedProject} testCases={testCases} uploadedFile={selectedApp} />
                )}

                {activeTab === "projects" && (
                  <ProjectManager
                    onProjectSelect={setSelectedProject}
                    selectedProject={selectedProject}
                    refreshTrigger={refreshTrigger}
                  />
                )}

                {activeTab === "apps" && (
                  <AppFileManager
                    selectedProject={selectedProject}
                    onAppSelect={setSelectedApp}
                    selectedApp={selectedApp}
                  />
                )}

                {activeTab === "devices" && (
                  <DeviceManager onDeviceSelect={setSelectedDevice} selectedDevice={selectedDevice} />
                )}

                {activeTab === "inspector" && (
                  <AppInspector
                    app={selectedApp}
                    deviceId={selectedDevice?.deviceId}
                    selectedProject={selectedProject}
                    onTestCaseCreated={() => setRefreshTrigger((prev) => prev + 1)}
                  />
                )}

                {activeTab === "test-cases" && (
                  <TestCaseBuilder
                    selectedProject={selectedProject}
                    selectedApp={selectedApp}
                    onTestCaseCreated={() => setRefreshTrigger((prev) => prev + 1)}
                  />
                )}

                {activeTab === "settings" && (
                    <Card className="mb-8">
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2">
                            <Settings className="h-5 w-5" />
                            System Status
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div
                              className={`flex items-center gap-2 p-3 rounded-lg border ${getStatusColor(systemStatus.database)}`}
                            >
                              {getStatusIcon(systemStatus.database)}
                              <Database className="h-4 w-4" />
                              <span className="font-medium">Database</span>
                              <span className="ml-auto text-sm">
                                {systemStatus.database === "connected"
                                  ? "Ready"
                                  : systemStatus.database === "checking"
                                    ? "Checking..."
                                    : "Error"}
                              </span>
                            </div>

                            <div
                              className={`flex items-center gap-2 p-3 rounded-lg border ${getStatusColor(systemStatus.appium)}`}
                            >
                              {getStatusIcon(systemStatus.appium)}
                              <TestTube className="h-4 w-4" />
                              <span className="font-medium">Appium Server</span>
                              <span className="ml-auto text-sm">
                                {systemStatus.appium === "connected"
                                  ? "Running"
                                  : systemStatus.appium === "checking"
                                    ? "Checking..."
                                    : "Offline"}
                              </span>
                            </div>

                            <div
                              className={`flex items-center gap-2 p-3 rounded-lg border ${systemStatus.devices > 0 ? getStatusColor("connected") : getStatusColor("error")}`}
                            >
                              {systemStatus.devices > 0 ? (
                                <CheckCircle className="h-4 w-4 text-green-600" />
                              ) : (
                                <AlertCircle className="h-4 w-4 text-red-600" />
                              )}
                              <Smartphone className="h-4 w-4" />
                              <span className="font-medium">Devices</span>
                              <span className="ml-auto text-sm">{systemStatus.devices} connected</span>
                            </div>
                          </div>

                          {/* Setup Instructions */}
                          {(systemStatus.database === "error" ||
                            systemStatus.appium === "error" ||
                            systemStatus.devices === 0) && (
                            <div className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-lg">
                              <h4 className="font-medium text-amber-800 mb-2">Setup Required:</h4>
                              <div className="text-sm text-amber-700 space-y-1">
                                {systemStatus.database === "error" && (
                                  <p>
                                    • Database: Run <code className="bg-amber-100 px-1 rounded">npm run setup</code> to
                                    initialize
                                  </p>
                                )}
                                {systemStatus.appium === "error" && (
                                  <p>
                                    • Appium: Run <code className="bg-amber-100 px-1 rounded">npm run appium:start</code> in a
                                    separate terminal
                                  </p>
                                )}
                                {systemStatus.devices === 0 && <p>• Devices: Connect an Android device or start an emulator</p>}
                              </div>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                )}

                {activeTab === "results" && <TestRunsViewer selectedProject={selectedProject} />}
              </div>

              {/* Selected Items Status */}
              {(selectedProject || selectedApp || selectedDevice) && (
                <Card className="mt-8">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-4 text-sm">
                      <span className="font-medium">Selected:</span>
                      {selectedProject && (
                        <Badge variant="outline" className="text-purple-600">
                          Project: {selectedProject.name}
                        </Badge>
                      )}
                      {selectedApp && (
                        <Badge variant="outline" className="text-blue-600">
                          App: {selectedApp.name}
                        </Badge>
                      )}
                      {selectedDevice && (
                        <Badge variant="outline" className="text-green-600">
                          Device: {selectedDevice.name}
                        </Badge>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
