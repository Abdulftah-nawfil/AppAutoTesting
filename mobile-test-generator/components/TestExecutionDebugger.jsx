"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export default function TestExecutionDebugger({ testCaseId, deviceId, projectId }) {
  const [debugInfo, setDebugInfo] = useState(null)
  const [loading, setLoading] = useState(false)

  const checkTestFiles = async () => {
    setLoading(true)
    try {
      const response = await fetch(`/api/debug/test-files?testCaseId=${testCaseId}`)
      const data = await response.json()
      setDebugInfo(data)
      console.log("🔍 [DEBUG] Test files info:", data)
    } catch (error) {
      console.error("❌ [DEBUG] Error checking test files:", error)
    } finally {
      setLoading(false)
    }
  }

  const executeTestWithDebug = async () => {
    console.log("🚀 [DEBUG] Starting test execution with full logging...")
    console.log("🚀 [DEBUG] Parameters:", { testCaseId, deviceId, projectId })

    try {
      const response = await fetch("/api/test-runs/execute", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          testCaseId,
          deviceId,
          projectId,
        }),
      })

      const data = await response.json()
      console.log("📊 [DEBUG] Test execution response:", data)

      if (!data.success) {
        console.error("❌ [DEBUG] Test execution failed:", data.error)
      }
    } catch (error) {
      console.error("❌ [DEBUG] Test execution error:", error)
    }
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>🔍 Test Execution Debugger</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Button onClick={checkTestFiles} disabled={loading}>
            {loading ? "Checking..." : "Check Test Files"}
          </Button>
          <Button onClick={executeTestWithDebug} variant="outline">
            Execute Test (Debug Mode)
          </Button>
        </div>

        {debugInfo && (
          <div className="space-y-2">
            <h4 className="font-semibold">Debug Information:</h4>
            <pre className="bg-gray-100 p-2 rounded text-xs overflow-auto max-h-96">
              {JSON.stringify(debugInfo, null, 2)}
            </pre>
          </div>
        )}

        <div className="text-sm text-gray-600">
          <p>📝 Check browser console for detailed logs</p>
          <p>
            🔍 Parameters: testCaseId={testCaseId}, deviceId={deviceId}
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
