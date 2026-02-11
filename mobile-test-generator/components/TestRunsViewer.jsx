"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  RefreshCw,
  CheckCircle,
  XCircle,
  Clock,
  FolderOpen,
  ImageIcon,
  AlertCircle,
  Loader2,
  Trash2,
} from "lucide-react"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export default function TestRunsViewer({ selectedProject }) {
  const [testRuns, setTestRuns] = useState([])
  const [loading, setLoading] = useState(false)
  const [deletingIds, setDeletingIds] = useState(new Set())
  const [error, setError] = useState(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [dateFilter, setDateFilter] = useState("all")

  useEffect(() => {
    if (selectedProject?.id) {
      fetchTestRuns()
      // Auto-refresh every 5 seconds to show real-time updates
      const interval = setInterval(fetchTestRuns, 5000)
      return () => clearInterval(interval)
    } else {
      setTestRuns([])
    }
  }, [selectedProject?.id])

  const fetchTestRuns = async () => {
    if (!selectedProject?.id) return

    setLoading(true)
    setError(null)

    try {
      const url = `/api/test-runs?projectId=${selectedProject.id}`
      console.log("📊 Fetching test runs from:", url)

      const response = await fetch(url)

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }

      const data = await response.json()

      if (data.success) {
        setTestRuns(data.testRuns || [])
        console.log("📊 Test runs loaded:", data.testRuns?.length || 0)
      } else {
        throw new Error(data.error || "Failed to fetch test runs")
      }
    } catch (error) {
      console.error("❌ Error fetching test runs:", error)
      setError("Failed to load test runs: " + error.message)
      setTestRuns([])
    } finally {
      setLoading(false)
    }
  }

  const deleteTestRun = async (testRunId) => {
    if (!confirm("Are you sure you want to delete this test run? This action cannot be undone.")) {
      return
    }

    setDeletingIds((prev) => new Set([...prev, testRunId]))

    try {
      console.log(`🗑️ Deleting test run: ${testRunId}`)
      const response = await fetch(`/api/test-runs/${testRunId}`, {
        method: "DELETE",
      })

      const data = await response.json()

      if (data.success) {
        console.log("✅ Test run deleted successfully")
        // Remove from local state
        setTestRuns((prev) => prev.filter((run) => run.id !== testRunId))
      } else {
        throw new Error(data.error || "Failed to delete test run")
      }
    } catch (error) {
      console.error("❌ Error deleting test run:", error)
      setError("Failed to delete test run: " + error.message)
    } finally {
      setDeletingIds((prev) => {
        const newSet = new Set(prev)
        newSet.delete(testRunId)
        return newSet
      })
    }
  }

  const getStatusIcon = (status) => {
    switch (status) {
      case "passed":
        return <CheckCircle className="h-5 w-5 text-green-600" />
      case "failed":
        return <XCircle className="h-5 w-5 text-red-600" />
      case "running":
        return <Loader2 className="h-5 w-5 text-blue-600 animate-spin" />
      case "pending":
        return <Clock className="h-5 w-5 text-yellow-600" />
      default:
        return <AlertCircle className="h-5 w-5 text-gray-600" />
    }
  }

  const getStatusColor = (status) => {
    switch (status) {
      case "passed":
        return "bg-green-100 text-green-800 border-green-200"
      case "failed":
        return "bg-red-100 text-red-800 border-red-200"
      case "running":
        return "bg-blue-100 text-blue-800 border-blue-200"
      case "pending":
        return "bg-yellow-100 text-yellow-800 border-yellow-200"
      default:
        return "bg-gray-100 text-gray-800 border-gray-200"
    }
  }

  const formatDuration = (duration) => {
    if (!duration) return "N/A"
    if (duration < 1000) return `${duration}ms`
    return `${(duration / 1000).toFixed(1)}s`
  }

  const formatTimestamp = (timestamp) => {
    if (!timestamp) return "N/A"
    return new Date(timestamp).toLocaleString()
  }

  if (!selectedProject) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <FolderOpen className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium mb-2">No Project Selected</h3>
          <p className="text-gray-600">Please select a project from the Projects tab to view test runs.</p>
        </CardContent>
      </Card>
    )
  }

  // Add filtering logic:
  const filteredTestRuns = testRuns.filter((run) => {
    const matchesSearch =
      run.testCase?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      run.deviceId?.toLowerCase().includes(searchQuery.toLowerCase())

    const matchesStatus = statusFilter === "all" || run.status === statusFilter

    const matchesDate =
      dateFilter === "all" ||
      (() => {
        const runDate = new Date(run.createdAt)
        const now = new Date()
        switch (dateFilter) {
          case "today":
            return runDate.toDateString() === now.toDateString()
          case "week":
            return now - runDate <= 7 * 24 * 60 * 60 * 1000
          case "month":
            return now - runDate <= 30 * 24 * 60 * 60 * 1000
          default:
            return true
        }
      })()

    return matchesSearch && matchesStatus && matchesDate
  })

  // Group test runs by execution batch/time for better separation:
  const groupedTestRuns = filteredTestRuns.reduce((groups, run) => {
    const date = new Date(run.createdAt).toDateString()
    if (!groups[date]) {
      groups[date] = []
    }
    groups[date].push(run)
    return groups
  }, {})

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">Test Runs</h2>
          <p className="text-gray-600">
            Project: <span className="font-medium text-blue-600">{selectedProject.name}</span>
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchTestRuns} disabled={loading}>
          <RefreshCw className={`w-4 h-4 mr-1 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded flex items-center">
          <AlertCircle className="h-5 w-5 mr-2" />
          {error}
          <Button variant="outline" size="sm" className="ml-auto" onClick={fetchTestRuns}>
            Retry
          </Button>
        </div>
      )}

      {loading && testRuns.length === 0 ? (
        <div className="text-center py-8">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-blue-600" />
          <p className="mt-2 text-gray-600">Loading test runs...</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Search and filter UI */}
          <div className="bg-white rounded-xl shadow-lg p-6 space-y-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1">
                <Input
                  placeholder="Search test runs..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full"
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="passed">Passed</SelectItem>
                  <SelectItem value="failed">Failed</SelectItem>
                  <SelectItem value="running">Running</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                </SelectContent>
              </Select>
              <Select value={dateFilter} onValueChange={setDateFilter}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Filter by date" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Time</SelectItem>
                  <SelectItem value="today">Today</SelectItem>
                  <SelectItem value="week">This Week</SelectItem>
                  <SelectItem value="month">This Month</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="text-sm text-gray-600">
              Showing {filteredTestRuns.length} of {testRuns.length} test runs
            </div>
          </div>

          {/* Display grouped test runs */}
          {Object.entries(groupedTestRuns).map(([date, runs]) => (
            <div key={date} className="space-y-4">
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-semibold text-gray-900">{date}</h3>
                <Badge variant="outline">{runs.length} runs</Badge>
              </div>

              <div className="grid gap-4">
                {runs.map((testRun) => (
                  <Card key={testRun.id}>
                    <CardHeader>
                      <div className="flex justify-between items-start">
                        <div>
                          <CardTitle className="text-lg flex items-center gap-2">
                            {getStatusIcon(testRun.status)}
                            {testRun.testCase?.name || "Unknown Test"}
                          </CardTitle>
                          <CardDescription>
                            App: {testRun.testCase?.app?.name || "Unknown"} • Platform:{" "}
                            {testRun.testCase?.app?.platform?.toUpperCase() || "UNKNOWN"}
                          </CardDescription>
                          <div className="flex items-center gap-2 mt-2">
                            <Badge className={getStatusColor(testRun.status)}>{testRun.status.toUpperCase()}</Badge>
                            <Badge variant="outline">Device: {testRun.deviceId}</Badge>
                            <Badge variant="outline">Duration: {formatDuration(testRun.duration)}</Badge>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="text-right text-sm text-gray-500">
                            <p>Started: {formatTimestamp(testRun.startedAt)}</p>
                            {testRun.completedAt && <p>Completed: {formatTimestamp(testRun.completedAt)}</p>}
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => deleteTestRun(testRun.id)}
                            disabled={deletingIds.has(testRun.id)}
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          >
                            {deletingIds.has(testRun.id) ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      {testRun.result && (
                        <div className="space-y-4">
                          {/* Test Summary */}
                          {testRun.result.summary && (
                            <div className="grid grid-cols-3 gap-4 p-3 bg-gray-50 rounded">
                              <div className="text-center">
                                <p className="text-2xl font-bold text-green-600">
                                  {testRun.result.summary.passed || 0}
                                </p>
                                <p className="text-sm text-gray-600">Passed</p>
                              </div>
                              <div className="text-center">
                                <p className="text-2xl font-bold text-red-600">{testRun.result.summary.failed || 0}</p>
                                <p className="text-sm text-gray-600">Failed</p>
                              </div>
                              <div className="text-center">
                                <p className="text-2xl font-bold text-blue-600">{testRun.result.summary.total || 0}</p>
                                <p className="text-sm text-gray-600">Total</p>
                              </div>
                            </div>
                          )}

                          {/* Test Steps */}
                          {testRun.result.steps && testRun.result.steps.length > 0 && (
                            <div className="space-y-2">
                              <h4 className="font-medium">Test Steps:</h4>
                              {testRun.result.steps.map((step, index) => (
                                <div key={index} className="flex items-center gap-2 p-2 bg-gray-50 rounded">
                                  <Badge variant="outline">{step.step}</Badge>
                                  <span className="text-sm flex-1">
                                    <strong>{step.action}</strong> on "{step.target}"
                                    {step.value && ` with "${step.value}"`}
                                  </span>
                                  <Badge
                                    className={
                                      step.status === "passed"
                                        ? "bg-green-100 text-green-800"
                                        : "bg-red-100 text-red-800"
                                    }
                                  >
                                    {step.status}
                                  </Badge>
                                  {step.duration && (
                                    <span className="text-xs text-gray-500">{formatDuration(step.duration)}</span>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Error Message */}
                          {testRun.result.error && (
                            <div className="p-3 bg-red-50 border border-red-200 rounded">
                              <h4 className="font-medium text-red-800 mb-2">Error:</h4>
                              <p className="text-sm text-red-700">{testRun.result.error}</p>
                            </div>
                          )}

                          {/* Screenshots */}
                          {testRun.screenshots && testRun.screenshots.length > 0 && (
                            <div className="space-y-2">
                              <h4 className="font-medium flex items-center gap-2">
                                <ImageIcon className="h-4 w-4" />
                                Screenshots:
                              </h4>
                              <div className="flex gap-2">
                                {testRun.screenshots.map((screenshot, index) => (
                                  <div key={index} className="text-center">
                                    <img
                                      src={screenshot.data || "/placeholder.svg"}
                                      alt={`Screenshot ${index + 1}`}
                                      className="w-20 h-20 object-cover border rounded cursor-pointer hover:scale-105 transition-transform"
                                      onClick={() => window.open(screenshot.data, "_blank")}
                                    />
                                    <p className="text-xs text-gray-500 mt-1">{screenshot.step}</p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
