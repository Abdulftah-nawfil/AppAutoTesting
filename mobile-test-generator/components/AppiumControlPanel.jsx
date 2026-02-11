"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Play, Square, RefreshCw, Server } from "lucide-react"

export default function AppiumControlPanel() {
  const [status, setStatus] = useState("unknown")
  const [isLoading, setIsLoading] = useState(false)
  const [message, setMessage] = useState("")

  useEffect(() => {
    checkStatus()
    const interval = setInterval(checkStatus, 10000) // Check every 10 seconds
    return () => clearInterval(interval)
  }, [])

  const checkStatus = async () => {
    try {
      const response = await fetch("/api/appium/status")
      const data = await response.json()

      if (data.success) {
        setStatus(data.status)
        setMessage("")
      } else {
        setStatus("error")
        setMessage(data.error || "Unknown error")
      }
    } catch (error) {
      console.error("Error checking Appium status:", error)
      setStatus("error")
      setMessage("Failed to check status")
    }
  }

  const startAppium = async () => {
    setIsLoading(true)
    setMessage("Starting Appium server...")

    try {
      const response = await fetch("/api/appium/start", { method: "POST" })
      const data = await response.json()

      if (data.success) {
        setStatus("running")
        setMessage(data.message)
      } else {
        setStatus("error")
        setMessage(data.error || "Failed to start Appium")
      }
    } catch (error) {
      console.error("Error starting Appium:", error)
      setStatus("error")
      setMessage("Failed to start Appium server")
    } finally {
      setIsLoading(false)
    }
  }

  const stopAppium = async () => {
    setIsLoading(true)
    setMessage("Stopping Appium server...")

    try {
      const response = await fetch("/api/appium/stop", { method: "POST" })
      const data = await response.json()

      if (data.success) {
        setStatus("stopped")
        setMessage(data.message)
      } else {
        setStatus("error")
        setMessage(data.error || "Failed to stop Appium")
      }
    } catch (error) {
      console.error("Error stopping Appium:", error)
      setStatus("error")
      setMessage("Failed to stop Appium server")
    } finally {
      setIsLoading(false)
    }
  }

  const getStatusBadge = () => {
    switch (status) {
      case "running":
        return <Badge className="bg-green-500">Running</Badge>
      case "stopped":
        return <Badge variant="secondary">Stopped</Badge>
      case "error":
        return <Badge variant="destructive">Error</Badge>
      default:
        return <Badge variant="outline">Unknown</Badge>
    }
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2">
          <Server className="h-5 w-5" />
          Appium Server Control
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">Status:</span>
            {getStatusBadge()}
          </div>
          <Button size="sm" variant="outline" onClick={checkStatus} disabled={isLoading}>
            <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
          </Button>
        </div>

        <div className="flex gap-2">
          <Button onClick={startAppium} disabled={isLoading || status === "running"} className="flex-1">
            <Play className="mr-2 h-4 w-4" />
            Start Server
          </Button>
          <Button
            onClick={stopAppium}
            disabled={isLoading || status !== "running"}
            variant="destructive"
            className="flex-1"
          >
            <Square className="mr-2 h-4 w-4" />
            Stop Server
          </Button>
        </div>

        {message && <div className="text-sm text-muted-foreground bg-muted p-2 rounded">{message}</div>}

        <div className="text-xs text-muted-foreground">
          <p>
            • Make sure Appium is installed: <code>npm install -g appium</code>
          </p>
          <p>
            • Install drivers: <code>appium driver install uiautomator2</code>
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
