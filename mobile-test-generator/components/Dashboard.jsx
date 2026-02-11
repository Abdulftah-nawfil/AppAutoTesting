"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  BarChart3,
  TestTube,
  Play,
  CheckCircle,
  XCircle,
  Clock,
  Smartphone,
  Upload,
  TrendingUp,
  Activity,
  Zap,
  RefreshCw,
} from "lucide-react"

export default function Dashboard({ selectedProject, testCases, uploadedFile }) {
  const [stats, setStats] = useState({
    totalTestRuns: 0,
    passedTests: 0,
    failedTests: 0,
    totalDuration: 0,
    recentRuns: [],
    deviceCount: 0,
  })
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (selectedProject?.id) {
      fetchDashboardStats()
    }
  }, [selectedProject?.id])

  const fetchDashboardStats = async () => {
    if (!selectedProject?.id) return

    setLoading(true)
    try {
      // Fetch test runs
      const testRunsResponse = await fetch(`/api/test-runs?projectId=${selectedProject.id}`)
      const testRunsData = await testRunsResponse.json()

      // Fetch devices
      const devicesResponse = await fetch("/api/devices")
      const devicesData = await devicesResponse.json()

      if (testRunsData.success && devicesData.success) {
        const testRuns = testRunsData.testRuns || []
        const devices = devicesData.devices || []

        const passedTests = testRuns.filter((run) => run.status === "passed").length
        const failedTests = testRuns.filter((run) => run.status === "failed").length
        const totalDuration = testRuns.reduce((sum, run) => sum + (run.duration || 0), 0)
        const activeDevices = devices.filter((device) => device.status === "connected").length

        setStats({
          totalTestRuns: testRuns.length,
          passedTests,
          failedTests,
          totalDuration,
          recentRuns: testRuns.slice(0, 5),
          deviceCount: activeDevices,
        })
      }
    } catch (error) {
      console.error("Error fetching dashboard stats:", error)
    } finally {
      setLoading(false)
    }
  }

  const formatDuration = (duration) => {
    if (!duration) return "0s"
    if (duration < 1000) return `${duration}ms`
    return `${(duration / 1000).toFixed(1)}s`
  }

  const getSuccessRate = () => {
    const total = stats.passedTests + stats.failedTests
    if (total === 0) return 0
    return Math.round((stats.passedTests / total) * 100)
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-600">
            {selectedProject ? (
              <>
                Project: <span className="font-medium text-blue-600">{selectedProject.name}</span>
              </>
            ) : (
              "Select a project to view dashboard"
            )}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchDashboardStats} disabled={loading}>
          <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {!selectedProject ? (
        <Card>
          <CardContent className="p-12 text-center">
            <BarChart3 className="h-16 w-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-900 mb-2">No Project Selected</h3>
            <p className="text-gray-600">Please select a project to view the dashboard.</p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Test Runs</CardTitle>
                <Play className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.totalTestRuns}</div>
                <p className="text-xs text-muted-foreground">
                  {stats.totalTestRuns > 0 ? "Tests executed" : "No tests run yet"}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">{getSuccessRate()}%</div>
                <p className="text-xs text-muted-foreground">
                  {stats.passedTests} passed, {stats.failedTests} failed
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Test Cases</CardTitle>
                <TestTube className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{testCases.length}</div>
                <p className="text-xs text-muted-foreground">
                  {testCases.length > 0 ? "Ready to execute" : "Create test cases"}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Active Devices</CardTitle>
                <Smartphone className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.deviceCount}</div>
                <p className="text-xs text-muted-foreground">
                  {stats.deviceCount > 0 ? "Connected devices" : "No devices connected"}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="h-5 w-5" />
                Quick Actions
              </CardTitle>
              <CardDescription>Common tasks and shortcuts</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Button
                  variant="outline"
                  className="h-20 flex flex-col items-center justify-center space-y-2"
                  disabled={!uploadedFile}
                >
                  <Upload className="h-6 w-6" />
                  <span>Upload New App</span>
                </Button>
                <Button
                  variant="outline"
                  className="h-20 flex flex-col items-center justify-center space-y-2"
                  disabled={testCases.length === 0}
                >
                  <TestTube className="h-6 w-6" />
                  <span>Create Test Case</span>
                </Button>
                <Button
                  variant="outline"
                  className="h-20 flex flex-col items-center justify-center space-y-2"
                  disabled={testCases.length === 0 || stats.deviceCount === 0}
                >
                  <Play className="h-6 w-6" />
                  <span>Run Tests</span>
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Recent Test Runs */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5" />
                Recent Test Runs
              </CardTitle>
              <CardDescription>Latest test execution results</CardDescription>
            </CardHeader>
            <CardContent>
              {stats.recentRuns.length > 0 ? (
                <div className="space-y-3">
                  {stats.recentRuns.map((run, index) => (
                    <div key={run.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center space-x-3">
                        {run.status === "passed" ? (
                          <CheckCircle className="h-5 w-5 text-green-600" />
                        ) : run.status === "failed" ? (
                          <XCircle className="h-5 w-5 text-red-600" />
                        ) : (
                          <Clock className="h-5 w-5 text-yellow-600" />
                        )}
                        <div>
                          <p className="font-medium">{run.testCase?.name || "Unknown Test"}</p>
                          <p className="text-sm text-gray-600">
                            {new Date(run.createdAt).toLocaleDateString()} at{" "}
                            {new Date(run.createdAt).toLocaleTimeString()}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <Badge
                          variant={
                            run.status === "passed" ? "default" : run.status === "failed" ? "destructive" : "secondary"
                          }
                        >
                          {run.status.toUpperCase()}
                        </Badge>
                        <p className="text-sm text-gray-600 mt-1">{formatDuration(run.duration)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <Activity className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No Test Runs Yet</h3>
                  <p className="text-gray-600">Execute some test cases to see results here.</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* System Status */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="h-5 w-5" />
                System Status
              </CardTitle>
              <CardDescription>Current system health and capabilities</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="flex items-center space-x-3 p-3 bg-green-50 rounded-lg">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                  <div>
                    <p className="font-medium text-green-900">WebDriverIO</p>
                    <p className="text-sm text-green-700">Ready</p>
                  </div>
                </div>
                <div className="flex items-center space-x-3 p-3 bg-blue-50 rounded-lg">
                  <Smartphone className="h-5 w-5 text-blue-600" />
                  <div>
                    <p className="font-medium text-blue-900">Devices</p>
                    <p className="text-sm text-blue-700">{stats.deviceCount} Connected</p>
                  </div>
                </div>
                <div className="flex items-center space-x-3 p-3 bg-purple-50 rounded-lg">
                  <TestTube className="h-5 w-5 text-purple-600" />
                  <div>
                    <p className="font-medium text-purple-900">Test Cases</p>
                    <p className="text-sm text-purple-700">{testCases.length} Available</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
