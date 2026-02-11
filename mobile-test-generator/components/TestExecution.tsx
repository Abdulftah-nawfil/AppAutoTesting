"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import { Play, Square, CheckCircle, XCircle, Clock, Eye, Download, RefreshCw, Filter } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

interface TestExecutionProps {
  project: any
}

export default function TestExecution({ project }: TestExecutionProps) {
  const [testRuns, setTestRuns] = useState([])
  const [activeRun, setActiveRun] = useState(null)
  const [filter, setFilter] = useState("all")

  useEffect(() => {
    loadTestRuns()
  }, [])

  const loadTestRuns = async () => {
    // Mock test run data
    const mockRuns = [
      {
        id: 1,
        name: "Login Flow Test",
        status: "running",
        startTime: new Date().toISOString(),
        device: "Samsung Galaxy S23",
        platform: "Android",
        progress: 60,
        totalSteps: 8,
        completedSteps: 5,
        passedSteps: 4,
        failedSteps: 1,
      },
      {
        id: 2,
        name: "Checkout Process",
        status: "passed",
        startTime: "2024-01-15T10:30:00Z",
        endTime: "2024-01-15T10:35:00Z",
        device: "iPhone 14 Pro",
        platform: "iOS",
        duration: 300000,
        totalSteps: 12,
        completedSteps: 12,
        passedSteps: 12,
        failedSteps: 0,
      },
      {
        id: 3,
        name: "Registration Form",
        status: "failed",
        startTime: "2024-01-15T09:15:00Z",
        endTime: "2024-01-15T09:18:00Z",
        device: "Google Pixel 7",
        platform: "Android",
        duration: 180000,
        totalSteps: 6,
        completedSteps: 4,
        passedSteps: 3,
        failedSteps: 1,
        error: "Element not found: submit_button",
      },
    ]
    setTestRuns(mockRuns)
  }

  const getStatusColor = (status) => {
    switch (status) {
      case "running":
        return "text-blue-600 bg-blue-100"
      case "passed":
        return "text-green-600 bg-green-100"
      case "failed":
        return "text-red-600 bg-red-100"
      case "queued":
        return "text-yellow-600 bg-yellow-100"
      default:
        return "text-gray-600 bg-gray-100"
    }
  }

  const getStatusIcon = (status) => {
    switch (status) {
      case "running":
        return <RefreshCw className="w-4 h-4 animate-spin" />
      case "passed":
        return <CheckCircle className="w-4 h-4" />
      case "failed":
        return <XCircle className="w-4 h-4" />
      case "queued":
        return <Clock className="w-4 h-4" />
      default:
        return <Clock className="w-4 h-4" />
    }
  }

  const formatDuration = (ms) => {
    const seconds = Math.floor(ms / 1000)
    const minutes = Math.floor(seconds / 60)
    return `${minutes}m ${seconds % 60}s`
  }

  const filteredRuns = testRuns.filter((run) => filter === "all" || run.status === filter)

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Test Execution</h1>
          <p className="text-gray-600 mt-1">Monitor and manage test runs</p>
        </div>

        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <Filter className="w-4 h-4 text-gray-400" />
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">All Status</option>
              <option value="running">Running</option>
              <option value="passed">Passed</option>
              <option value="failed">Failed</option>
              <option value="queued">Queued</option>
            </select>
          </div>

          <Button>
            <Play className="w-4 h-4 mr-2" />
            New Test Run
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Runs</p>
                <p className="text-3xl font-bold text-gray-900">{testRuns.length}</p>
              </div>
              <Play className="w-8 h-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Passed</p>
                <p className="text-3xl font-bold text-green-600">
                  {testRuns.filter((r) => r.status === "passed").length}
                </p>
              </div>
              <CheckCircle className="w-8 h-8 text-green-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Failed</p>
                <p className="text-3xl font-bold text-red-600">
                  {testRuns.filter((r) => r.status === "failed").length}
                </p>
              </div>
              <XCircle className="w-8 h-8 text-red-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Running</p>
                <p className="text-3xl font-bold text-blue-600">
                  {testRuns.filter((r) => r.status === "running").length}
                </p>
              </div>
              <RefreshCw className="w-8 h-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Test Runs List */}
      <div className="space-y-4">
        {filteredRuns.map((run) => (
          <motion.div key={run.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <Card className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4">
                    <div
                      className={`w-12 h-12 rounded-xl flex items-center justify-center ${getStatusColor(run.status)}`}
                    >
                      {getStatusIcon(run.status)}
                    </div>

                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">{run.name}</h3>
                      <div className="flex items-center space-x-4 text-sm text-gray-600">
                        <span>{run.device}</span>
                        <Badge variant="secondary">{run.platform}</Badge>
                        <span>{new Date(run.startTime).toLocaleString()}</span>
                        {run.duration && <span>Duration: {formatDuration(run.duration)}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-4">
                    {/* Progress for running tests */}
                    {run.status === "running" && (
                      <div className="text-right">
                        <p className="text-sm font-medium text-gray-900">
                          {run.completedSteps}/{run.totalSteps} steps
                        </p>
                        <div className="w-32 h-2 bg-gray-200 rounded-full mt-1">
                          <div
                            className="h-2 bg-blue-600 rounded-full transition-all"
                            style={{ width: `${run.progress}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {/* Results for completed tests */}
                    {(run.status === "passed" || run.status === "failed") && (
                      <div className="text-right text-sm">
                        <div className="flex items-center space-x-2">
                          <span className="text-green-600">✓ {run.passedSteps}</span>
                          <span className="text-red-600">✗ {run.failedSteps}</span>
                        </div>
                        <p className="text-gray-600">{run.totalSteps} total steps</p>
                      </div>
                    )}

                    <div className="flex items-center space-x-2">
                      <Button variant="outline" size="sm">
                        <Eye className="w-4 h-4 mr-2" />
                        View
                      </Button>

                      {run.status === "running" ? (
                        <Button variant="outline" size="sm" className="text-red-600">
                          <Square className="w-4 h-4 mr-2" />
                          Stop
                        </Button>
                      ) : (
                        <Button variant="outline" size="sm">
                          <Download className="w-4 h-4 mr-2" />
                          Report
                        </Button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Error message for failed tests */}
                {run.status === "failed" && run.error && (
                  <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                    <p className="text-sm text-red-800">
                      <strong>Error:</strong> {run.error}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>
    </div>
  )
}
