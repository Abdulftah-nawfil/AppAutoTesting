"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { RefreshCw, Bug, EyeOff } from "lucide-react"

export default function SequentialTestDebugPanel({
  currentTestIndex,
  testCases,
  isRunning,
  isPaused,
  currentTestRun,
  testResults,
}) {
  const [isVisible, setIsVisible] = useState(false)
  const [debugLogs, setDebugLogs] = useState([])

  useEffect(() => {
    // Add debug log entry
    const addLog = (message, type = "info") => {
      const timestamp = new Date().toLocaleTimeString()
      setDebugLogs((prev) => [...prev.slice(-20), { timestamp, message, type }])
    }

    // Log state changes
    addLog(`State: index=${currentTestIndex}, running=${isRunning}, paused=${isPaused}`, "state")

    if (currentTestRun) {
      addLog(`Current test run: ${currentTestRun.id} (${currentTestRun.status})`, "test")
    }
  }, [currentTestIndex, isRunning, isPaused, currentTestRun])

  const clearLogs = () => {
    setDebugLogs([])
  }

  if (!isVisible) {
    return (
      <Button onClick={() => setIsVisible(true)} variant="outline" size="sm" className="fixed bottom-4 right-4 z-50">
        <Bug className="w-4 h-4 mr-2" />
        Debug
      </Button>
    )
  }

  return (
    <Card className="fixed bottom-4 right-4 w-96 max-h-96 overflow-hidden z-50 shadow-lg">
      <CardHeader className="pb-2">
        <div className="flex justify-between items-center">
          <CardTitle className="text-sm flex items-center gap-2">
            <Bug className="w-4 h-4" />
            Debug Panel
          </CardTitle>
          <div className="flex gap-1">
            <Button onClick={clearLogs} variant="ghost" size="sm">
              <RefreshCw className="w-3 h-3" />
            </Button>
            <Button onClick={() => setIsVisible(false)} variant="ghost" size="sm">
              <EyeOff className="w-3 h-3" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-3 space-y-2">
        {/* Current State */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div>
            <Badge variant="outline">Index: {currentTestIndex}</Badge>
          </div>
          <div>
            <Badge variant={isRunning ? "default" : "secondary"}>{isRunning ? "Running" : "Stopped"}</Badge>
          </div>
          <div>
            <Badge variant={isPaused ? "destructive" : "secondary"}>{isPaused ? "Paused" : "Active"}</Badge>
          </div>
          <div>
            <Badge variant="outline">Results: {testResults.length}</Badge>
          </div>
        </div>

        {/* Current Test */}
        {testCases[currentTestIndex] && (
          <div className="p-2 bg-blue-50 rounded text-xs">
            <strong>Current:</strong> {testCases[currentTestIndex].name}
          </div>
        )}

        {/* Current Test Run */}
        {currentTestRun && (
          <div className="p-2 bg-green-50 rounded text-xs">
            <strong>Test Run:</strong> {currentTestRun.id}
            <br />
            <strong>Status:</strong> {currentTestRun.status}
          </div>
        )}

        {/* Debug Logs */}
        <div className="max-h-32 overflow-y-auto space-y-1">
          {debugLogs.slice(-10).map((log, index) => (
            <div
              key={index}
              className="text-xs p-1 rounded"
              style={{
                backgroundColor:
                  log.type === "error"
                    ? "#fee2e2"
                    : log.type === "test"
                      ? "#dbeafe"
                      : log.type === "state"
                        ? "#f3e8ff"
                        : "#f9fafb",
              }}
            >
              <span className="text-gray-500">{log.timestamp}</span> {log.message}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
