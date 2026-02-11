"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import {
  CheckCircle,
  XCircle,
  Clock,
  Loader2,
  AlertCircle,
  PlayCircle,
  Pause,
  Square,
  Globe,
  Zap,
  Monitor,
  Smartphone,
} from "lucide-react"

export default function SequentialTestRunner({ testCases, devices, selectedProject, onComplete, onCancel }) {
  const [currentTestIndex, setCurrentTestIndex] = useState(0)
  const [testResults, setTestResults] = useState([])
  const [isRunning, setIsRunning] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [currentTestRun, setCurrentTestRun] = useState(null)
  const [error, setError] = useState(null)
  const [startTime, setStartTime] = useState(null)

  const currentTest = testCases[currentTestIndex]
  const progress = (currentTestIndex / testCases.length) * 100
  const completedTests = testResults.length
  const passedTests = testResults.filter((r) => r.status === "passed").length
  const failedTests = testResults.filter((r) => r.status === "failed").length

  const startSequentialExecution = async () => {
    setIsRunning(true)
    setIsPaused(false)
    setStartTime(new Date())
    setError(null)

    if (currentTestIndex === 0) {
      setTestResults([])
    }

    await executeCurrentTest()
  }

  const executeCurrentTest = async () => {
    if (currentTestIndex >= testCases.length) {
      completeExecution()
      return
    }

    const testCase = testCases[currentTestIndex]
    const device = devices[0] // Use first available device

    console.log(`🎬 Starting test ${currentTestIndex + 1}/${testCases.length}: ${testCase.name}`)

    try {
      // Start the test execution
      const response = await fetch("/api/test-runs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          testCaseId: testCase.id,
          deviceId: device.id,
          projectId: selectedProject.id,
        }),
      })

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${await response.text()}`)
      }

      const data = await response.json()

      if (data.success) {
        setCurrentTestRun(data.testRun)

        // Poll for test completion
        await pollTestCompletion(data.testRun.id, testCase, device)
      } else {
        throw new Error(data.error || "Failed to start test")
      }
    } catch (error) {
      console.error(`❌ Error executing test ${testCase.name}:`, error)

      // Add failed result
      const failedResult = {
        testCase,
        device,
        status: "failed",
        error: error.message,
        duration: 0,
        completedAt: new Date(),
        steps: [],
      }

      setTestResults((prev) => [...prev, failedResult])
      setError(`Test "${testCase.name}" failed: ${error.message}`)

      // Wait 3 seconds to show error, then continue
      setTimeout(() => {
        setError(null)
        moveToNextTest()
      }, 3000)
    }
  }

  const pollTestCompletion = async (testRunId, testCase, device) => {
    const maxPollingTime = 5 * 60 * 1000 // 5 minutes max
    const pollingInterval = 2000 // 2 seconds
    const startPolling = Date.now()

    const poll = async () => {
      try {
        const response = await fetch(`/api/test-runs/${testRunId}`)

        if (!response.ok) {
          throw new Error(`Failed to get test run status: ${response.status}`)
        }

        const data = await response.json()

        if (data.success && data.testRun) {
          const testRun = data.testRun
          setCurrentTestRun(testRun)

          // Check if test is complete
          if (testRun.status === "passed" || testRun.status === "failed" || testRun.status === "error") {
            console.log(`✅ Test completed: ${testRun.status}`)

            // Parse result data
            let result = {}
            try {
              result = typeof testRun.result === "string" ? JSON.parse(testRun.result) : testRun.result || {}
            } catch (e) {
              result = { error: "Failed to parse result data" }
            }

            // Add completed result
            const completedResult = {
              testCase,
              device,
              status: testRun.status,
              result,
              duration: testRun.duration || 0,
              completedAt: new Date(testRun.completedAt || new Date()),
              steps: result.steps || [],
              summary: result.summary || {},
              testRunId: testRun.id,
            }

            setTestResults((prev) => [...prev, completedResult])
            setCurrentTestRun(null)

            // Wait 2 seconds to show result, then move to next test
            setTimeout(() => {
              moveToNextTest()
            }, 2000)

            return
          }

          // Continue polling if test is still running
          if (testRun.status === "running" || testRun.status === "pending") {
            if (Date.now() - startPolling < maxPollingTime && !isPaused) {
              setTimeout(poll, pollingInterval)
            } else if (Date.now() - startPolling >= maxPollingTime) {
              throw new Error("Test execution timeout (5 minutes)")
            }
          }
        } else {
          throw new Error("Failed to get test run data")
        }
      } catch (error) {
        console.error("Polling error:", error)

        // Add error result
        const errorResult = {
          testCase,
          device,
          status: "error",
          error: error.message,
          duration: Date.now() - startPolling,
          completedAt: new Date(),
          steps: [],
        }

        setTestResults((prev) => [...prev, errorResult])
        setError(`Polling failed for "${testCase.name}": ${error.message}`)

        // Wait 3 seconds to show error, then continue
        setTimeout(() => {
          setError(null)
          moveToNextTest()
        }, 3000)
      }
    }

    // Start polling
    poll()
  }

  const moveToNextTest = () => {
    if (isPaused) return

    const nextIndex = currentTestIndex + 1

    if (nextIndex >= testCases.length) {
      completeExecution()
    } else {
      setCurrentTestIndex(nextIndex)
      // Wait 5 seconds before starting next test
      setTimeout(() => {
        if (!isPaused && isRunning) {
          executeCurrentTest()
        }
      }, 5000)
    }
  }

  const completeExecution = () => {
    setIsRunning(false)
    setIsPaused(false)
    setCurrentTestRun(null)

    const endTime = new Date()
    const totalDuration = startTime ? endTime - startTime : 0

    console.log("🏁 Sequential execution completed")
    console.log(`📊 Results: ${passedTests} passed, ${failedTests} failed out of ${testCases.length} tests`)
    console.log(`⏱️ Total duration: ${Math.round(totalDuration / 1000)}s`)

    onComplete?.({
      results: testResults,
      summary: {
        total: testCases.length,
        passed: passedTests,
        failed: failedTests,
        duration: totalDuration,
      },
    })
  }

  const pauseExecution = () => {
    setIsPaused(true)
    console.log("⏸️ Sequential execution paused")
  }

  const resumeExecution = () => {
    setIsPaused(false)
    console.log("▶️ Sequential execution resumed")

    if (currentTestIndex < testCases.length && !currentTestRun) {
      executeCurrentTest()
    }
  }

  const stopExecution = () => {
    setIsRunning(false)
    setIsPaused(false)
    setCurrentTestRun(null)
    console.log("⏹️ Sequential execution stopped")
    onCancel?.()
  }

  const formatDuration = (duration) => {
    if (!duration) return "0s"
    if (duration < 1000) return `${duration}ms`
    return `${(duration / 1000).toFixed(1)}s`
  }

  const getStatusIcon = (status) => {
    switch (status) {
      case "passed":
        return <CheckCircle className="h-5 w-5 text-green-600" />
      case "failed":
        return <XCircle className="h-5 w-5 text-red-600" />
      case "running":
        return <Loader2 className="h-5 w-5 text-blue-600 animate-spin" />
      case "error":
        return <AlertCircle className="h-5 w-5 text-red-600" />
      default:
        return <Clock className="h-5 w-5 text-gray-600" />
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
      case "error":
        return "bg-red-100 text-red-800 border-red-200"
      default:
        return "bg-gray-100 text-gray-800 border-gray-200"
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <div className="flex justify-between items-start">
            <div>
              <CardTitle className="flex items-center gap-2">
                <PlayCircle className="h-6 w-6 text-blue-600" />
                Sequential Test Execution
                <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-300">
                  <Globe className="w-3 h-3 mr-1" />
                  Arabic Enhanced
                </Badge>
              </CardTitle>
              <CardDescription>Running {testCases.length} test cases one by one with result display</CardDescription>
            </div>
            <div className="flex gap-2">
              {!isRunning ? (
                <Button onClick={startSequentialExecution} className="bg-green-600 hover:bg-green-700">
                  <PlayCircle className="w-4 h-4 mr-2" />
                  {currentTestIndex === 0 ? "Start Execution" : "Resume Execution"}
                </Button>
              ) : (
                <>
                  {!isPaused ? (
                    <Button onClick={pauseExecution} variant="outline">
                      <Pause className="w-4 h-4 mr-2" />
                      Pause
                    </Button>
                  ) : (
                    <Button onClick={resumeExecution} className="bg-green-600 hover:bg-green-700">
                      <PlayCircle className="w-4 h-4 mr-2" />
                      Resume
                    </Button>
                  )}
                  <Button onClick={stopExecution} variant="destructive">
                    <Square className="w-4 h-4 mr-2" />
                    Stop
                  </Button>
                </>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {/* Progress */}
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm text-gray-600 mb-2">
                <span>
                  Progress: {completedTests} of {testCases.length} tests completed
                </span>
                <span>{Math.round(progress)}%</span>
              </div>
              <Progress value={progress} className="h-2" />
            </div>

            {/* Summary Stats */}
            <div className="grid grid-cols-4 gap-4">
              <div className="text-center p-3 bg-blue-50 rounded">
                <p className="text-2xl font-bold text-blue-600">{testCases.length}</p>
                <p className="text-sm text-blue-700">Total Tests</p>
              </div>
              <div className="text-center p-3 bg-green-50 rounded">
                <p className="text-2xl font-bold text-green-600">{passedTests}</p>
                <p className="text-sm text-green-700">Passed</p>
              </div>
              <div className="text-center p-3 bg-red-50 rounded">
                <p className="text-2xl font-bold text-red-600">{failedTests}</p>
                <p className="text-sm text-red-700">Failed</p>
              </div>
              <div className="text-center p-3 bg-gray-50 rounded">
                <p className="text-2xl font-bold text-gray-600">{testCases.length - completedTests}</p>
                <p className="text-sm text-gray-700">Remaining</p>
              </div>
            </div>

            {/* Device Info */}
            <div className="flex items-center gap-2 p-3 bg-gray-50 rounded">
              {devices[0]?.type === "emulator" ? (
                <Monitor className="h-5 w-5 text-gray-600" />
              ) : (
                <Smartphone className="h-5 w-5 text-gray-600" />
              )}
              <span className="font-medium">Device: {devices[0]?.name}</span>
              <Badge variant="outline" className="bg-green-50 text-green-700 border-green-300">
                <Zap className="w-3 h-3 mr-1" />
                Enhanced Input
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Current Test */}
      {currentTest && isRunning && (
        <Card className="border-blue-200 bg-blue-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {currentTestRun ? (
                <Loader2 className="h-5 w-5 text-blue-600 animate-spin" />
              ) : isPaused ? (
                <Pause className="h-5 w-5 text-yellow-600" />
              ) : (
                <Clock className="h-5 w-5 text-blue-600" />
              )}
              Currently {isPaused ? "Paused" : "Running"}: {currentTest.name}
            </CardTitle>
            <CardDescription>
              Test {currentTestIndex + 1} of {testCases.length} • App: {currentTest.app?.name}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {currentTestRun && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Badge className={getStatusColor(currentTestRun.status)}>{currentTestRun.status.toUpperCase()}</Badge>
                  <span className="text-sm text-gray-600">
                    Started: {new Date(currentTestRun.startedAt || currentTestRun.createdAt).toLocaleTimeString()}
                  </span>
                </div>

                {currentTestRun.result && typeof currentTestRun.result === "object" && currentTestRun.result.steps && (
                  <div className="text-sm text-gray-600">
                    Executing step {currentTestRun.result.steps.length} of{" "}
                    {Array.isArray(currentTest.steps)
                      ? currentTest.steps.length
                      : JSON.parse(currentTest.steps || "[]").length}
                  </div>
                )}
              </div>
            )}

            {isPaused && (
              <div className="flex items-center gap-2 text-yellow-700">
                <Pause className="h-4 w-4" />
                <span className="text-sm">Execution paused. Click Resume to continue.</span>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Error Display */}
      {error && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-red-700">
              <AlertCircle className="h-5 w-5" />
              <span className="font-medium">Error:</span>
              <span>{error}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Completed Tests Results */}
      {testResults.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Completed Tests ({testResults.length})</CardTitle>
            <CardDescription>Results from completed test executions</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {testResults.map((result, index) => (
                <Card key={index} className="border-l-4 border-l-blue-500">
                  <CardHeader className="pb-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-lg flex items-center gap-2">
                          {getStatusIcon(result.status)}
                          {result.testCase.name}
                        </CardTitle>
                        <CardDescription>
                          App: {result.testCase.app?.name} • Device: {result.device.name}
                        </CardDescription>
                      </div>
                      <div className="text-right text-sm text-gray-500">
                        <Badge className={getStatusColor(result.status)}>{result.status.toUpperCase()}</Badge>
                        <p className="mt-1">Duration: {formatDuration(result.duration)}</p>
                        <p>Completed: {result.completedAt.toLocaleTimeString()}</p>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {result.summary && (
                      <div className="grid grid-cols-3 gap-4 p-3 bg-gray-50 rounded mb-4">
                        <div className="text-center">
                          <p className="text-lg font-bold text-green-600">{result.summary.passed || 0}</p>
                          <p className="text-sm text-gray-600">Passed</p>
                        </div>
                        <div className="text-center">
                          <p className="text-lg font-bold text-red-600">{result.summary.failed || 0}</p>
                          <p className="text-sm text-gray-600">Failed</p>
                        </div>
                        <div className="text-center">
                          <p className="text-lg font-bold text-blue-600">{result.summary.total || 0}</p>
                          <p className="text-sm text-gray-600">Total</p>
                        </div>
                      </div>
                    )}

                    {result.error && (
                      <div className="p-3 bg-red-50 border border-red-200 rounded mb-4">
                        <p className="text-sm text-red-700">
                          <strong>Error:</strong> {result.error}
                        </p>
                      </div>
                    )}

                    {result.steps && result.steps.length > 0 && (
                      <div className="space-y-2">
                        <h5 className="font-medium text-sm">Test Steps:</h5>
                        {result.steps.slice(0, 3).map((step, stepIndex) => (
                          <div key={stepIndex} className="flex items-center gap-2 p-2 bg-gray-50 rounded text-sm">
                            <Badge variant="outline">{step.step}</Badge>
                            <span>
                              <strong>{step.action}</strong> on "{step.target}"{step.value && ` with "${step.value}"`}
                            </span>
                            <Badge
                              className={
                                step.status === "passed" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                              }
                            >
                              {step.status}
                            </Badge>
                          </div>
                        ))}
                        {result.steps.length > 3 && (
                          <p className="text-sm text-gray-500">... and {result.steps.length - 3} more steps</p>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Upcoming Tests */}
      {isRunning && currentTestIndex < testCases.length - 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Upcoming Tests ({testCases.length - currentTestIndex - 1})</CardTitle>
            <CardDescription>Tests waiting to be executed</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {testCases.slice(currentTestIndex + 1, currentTestIndex + 4).map((testCase, index) => (
                <div key={testCase.id} className="flex items-center gap-2 p-2 bg-gray-50 rounded">
                  <Badge variant="outline">{currentTestIndex + index + 2}</Badge>
                  <span className="flex-1">{testCase.name}</span>
                  <span className="text-sm text-gray-500">App: {testCase.app?.name}</span>
                </div>
              ))}
              {testCases.length - currentTestIndex - 1 > 3 && (
                <p className="text-sm text-gray-500 text-center">
                  ... and {testCases.length - currentTestIndex - 4} more tests
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
