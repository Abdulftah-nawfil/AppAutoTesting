"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import {
  Eye,
  RefreshCw,
  MousePointer,
  Type,
  AlertCircle,
  Download,
  Play,
  Plus,
  Trash2,
  Edit,
  Save,
  Loader2,
  Smartphone,
  Layers,
  Camera,
  Settings,
  Target,
  PlayCircle,
  MoreVertical,
  Home,
  ArrowLeft,
  Menu,
  Bot,
  Sparkles,
  CheckCircle,
  Wifi,
  WifiOff,
  Copy,
  Clock,
  X,
  ChevronDown,
  ChevronUp,
  Circle,
  Pause,
  RotateCcw,
  FileVideo,
  Zap,
  StopCircle,
} from "lucide-react"
import UIAutomatorViewer from "./UIAutomatorViewer"
import { ModernAlert } from "./ModernAlert"

export default function AppInspector({ app, deviceId, onElementSelected, selectedProject, onTestCaseCreated }) {
  // UI State
  const [uiStructure, setUiStructure] = useState(null)
  const [loading, setLoading] = useState(false)
  const [screenshot, setScreenshot] = useState(null)
  const [selectedElement, setSelectedElement] = useState(null)
  const [inspecting, setInspecting] = useState(false)
  const [showUIAutomator, setShowUIAutomator] = useState(true)
  const [showElementBorders, setShowElementBorders] = useState(true)
  const [autoRefresh, setAutoRefresh] = useState(false)

  // App Installation & Launch State
  const [appInstalled, setAppInstalled] = useState(false)
  const [installing, setInstalling] = useState(false)
  const [launching, setLaunching] = useState(false)
  const [appRunning, setAppRunning] = useState(true)

  // Recording State
  const [isRecording, setIsRecording] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [recordedActions, setRecordedActions] = useState([])
  const [recordingStartTime, setRecordingStartTime] = useState(null)
  const [recordingDuration, setRecordingDuration] = useState(0)
  const [showRecordingDialog, setShowRecordingDialog] = useState(false)
  const [recordingName, setRecordingName] = useState("")
  const [recordingDescription, setRecordingDescription] = useState("")
  const recordingIntervalRef = useRef(null)
  const autoRefreshIntervalRef = useRef(null)

  // Test Cases State
  const [testCases, setTestCases] = useState([])
  const [testSteps, setTestSteps] = useState([])
  const [showTestCaseDialog, setShowTestCaseDialog] = useState(false)
  const [testCaseName, setTestCaseName] = useState("")
  const [testCaseDescription, setTestCaseDescription] = useState("")
  const [testCasePriority, setTestCasePriority] = useState("Medium")
  const [testCaseCategory, setTestCaseCategory] = useState("Functional")
  const [isSaving, setSaving] = useState(false)
  const [editingTestCase, setEditingTestCase] = useState(null)
  const [isEditing, setIsEditing] = useState(false)
  const [expandedTestCase, setExpandedTestCase] = useState(null)

  // AI Generation State
  const [loadingAI, setLoadingAI] = useState(false)
  const [errorAI, setErrorAI] = useState(null)
  const [showAIDialog, setShowAIDialog] = useState(false)
  const [aiPrompt, setAiPrompt] = useState(
    "Generate comprehensive test cases for this mobile app covering:\n- User login and authentication\n- Main navigation flows\n- Form validation and input handling\n- Core app functionality\n- Error handling scenarios\n- User experience edge cases",
  )

  // Device Status
  const [deviceStatus, setDeviceStatus] = useState("unknown")
  const [deviceInfo, setDeviceInfo] = useState(null)

  // Test Execution State
  const [runningTests, setRunningTests] = useState(new Set())

  // Modern Alerts State
  const [alerts, setAlerts] = useState([])

  const addAlert = (alert) => {
    const id = Date.now() + Math.random()
    setAlerts((prev) => [...prev, { ...alert, id }])

    // Auto-dismiss after 5 seconds for non-error alerts
    if (alert.type !== "error") {
      setTimeout(() => {
        setAlerts((prev) => prev.filter((a) => a.id !== id))
      }, 5000)
    }
  }

  const removeAlert = (id) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id))
  }

  // Recording timer effect
  useEffect(() => {
    if (isRecording && !isPaused && recordingStartTime) {
      recordingIntervalRef.current = setInterval(() => {
        setRecordingDuration(Date.now() - recordingStartTime)
      }, 1000)
    } else {
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current)
        recordingIntervalRef.current = null
      }
    }

    return () => {
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current)
        recordingIntervalRef.current = null
      }
    }
  }, [isRecording, isPaused, recordingStartTime])

  // Fetch test cases when project changes
  useEffect(() => {
    if (selectedProject) {
      fetchTestCases()
    }
  }, [selectedProject])

  // Check device status when deviceId changes
  useEffect(() => {
    if (deviceId) {
      checkDeviceStatus()
      getDeviceInfo()
    }
  }, [deviceId])

  // Cleanup intervals on unmount
  useEffect(() => {
    return () => {
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current)
      }
      if (autoRefreshIntervalRef.current) {
        clearInterval(autoRefreshIntervalRef.current)
      }
    }
  }, [])

  const registerDevice = async (deviceId, deviceInfo = null) => {
    try {
      console.log("📱 Registering device:", deviceId)
      const response = await fetch("/api/devices/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deviceId: deviceId,
          deviceName: deviceInfo?.deviceName || deviceId,
          platform: deviceInfo?.platform || "Android",
          type: "physical",
        }),
      })

      const data = await response.json()
      if (data.success) {
        console.log("✅ Device registered successfully:", data.device)
        return data.device // Return the device record with database ID
      } else {
        console.error("❌ Failed to register device:", data.error)
        throw new Error(data.error)
      }
    } catch (error) {
      console.error("❌ Device registration error:", error)
      throw error
    }
  }

  const checkDeviceStatus = async () => {
    if (!deviceId) return

    try {
      const response = await fetch(`/api/devices/${deviceId}/status`)
      const data = await response.json()

      if (data.success) {
        setDeviceStatus("connected")
        // Auto-register the device when it's connected
        await registerDevice(deviceId, deviceInfo)
      } else {
        setDeviceStatus("offline")
      }
    } catch (error) {
      console.error("Device status check failed:", error)
      setDeviceStatus("error")
    }
  }

  const getDeviceInfo = async () => {
    if (!deviceId) return

    try {
      const response = await fetch(`/api/devices/${deviceId}/info`)
      const data = await response.json()

      if (data.success) {
        setDeviceInfo(data.info)
      }
    } catch (error) {
      console.error("Failed to get device info:", error)
    }
  }

  const fetchTestCases = async () => {
    if (!selectedProject) return

    try {
      console.log("Fetching test cases for project:", selectedProject.id)
      const response = await fetch(`/api/test-cases?projectId=${selectedProject.id}`)
      const data = await response.json()

      if (data.success) {
        setTestCases(data.testCases || [])
        console.log("Found test cases:", data.testCases?.length || 0)
      } else {
        console.error("Failed to fetch test cases:", data.error)
      }
    } catch (error) {
      console.error("Error fetching test cases:", error)
    }
  }

  const installApp = async () => {
    if (!deviceId || !app) {
      addAlert({
        type: "warning",
        title: "Missing Requirements",
        description: "Please select a device and app first",
        tags: ["Device", "App", "Required"],
      })
      return
    }

    setInstalling(true)
    try {
      console.log("Installing app:", app.name, "on device:", deviceId)
      const response = await fetch(`/api/devices/${deviceId}/install-app`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appPath: app.filePath,
          packageName: app.packageName || app.name,
        }),
      })

      const data = await response.json()
      if (data.success) {
        setAppInstalled(true)
        addAlert({
          type: "success",
          title: "App Installed",
          description: `${app.name} installed successfully!`,
          tags: ["Install", "Success"],
        })
        console.log("App installed successfully")
      } else {
        addAlert({
          type: "error",
          title: "Installation Failed",
          description: data.error,
          tags: ["Install", "Error"],
          showDetails: true,
          details: data.error,
          showCopy: true,
          copyText: data.error,
        })
        console.error("App installation failed:", data.error)
      }
    } catch (error) {
      console.error("App installation error:", error)
      addAlert({
        type: "error",
        title: "Installation Error",
        description: error.message,
        tags: ["Install", "Network", "Error"],
        showDetails: true,
        details: error.stack,
        showCopy: true,
        copyText: error.message,
      })
    } finally {
      setInstalling(false)
    }
  }

  const launchApp = async () => {
    if (!deviceId || !app) {
      addAlert({
        type: "warning",
        title: "Missing Requirements",
        description: "Please install the app first",
        tags: ["Device", "App", "Required"],
      })
      return
    }

    setLaunching(true)
    try {
      console.log("Launching app:", app.packageName || app.name)
      const response = await fetch(`/api/devices/${deviceId}/launch-app`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          packageName: app.packageName || app.name,
        }),
      })

      const data = await response.json()
      if (data.success) {
        setAppRunning(true)
        addAlert({
          type: "success",
          title: "App Launched",
          description: `${app.name} launched successfully!`,
          tags: ["Launch", "Success"],
        })
        // Auto-take screenshot after launch
        setTimeout(() => {
          refreshView()
        }, 2000)
      } else {
        addAlert({
          type: "error",
          title: "Launch Failed",
          description: data.error,
          tags: ["Launch", "Error"],
          showDetails: true,
          details: data.error,
          showCopy: true,
          copyText: data.error,
        })
      }
    } catch (error) {
      console.error("App launch error:", error)
      addAlert({
        type: "error",
        title: "Launch Error",
        description: error.message,
        tags: ["Launch", "Network", "Error"],
        showDetails: true,
        details: error.stack,
        showCopy: true,
        copyText: error.message,
      })
    } finally {
      setLaunching(false)
    }
  }

  const takeScreenshot = useCallback(async () => {
    if (!deviceId) {
      console.log("❌ No deviceId for screenshot")
      return null
    }

    try {
      console.log("📸 Taking screenshot for device:", deviceId)
      const response = await fetch(`/api/devices/${deviceId}/screenshot`)
      const data = await response.json()

      if (data.success) {
        const screenshotData = `data:image/png;base64,${data.screenshot}`
        setScreenshot(screenshotData)
        console.log("✅ Screenshot captured successfully")
        return screenshotData
      } else {
        console.error("❌ Screenshot failed:", data.error)
        setScreenshot(null)
        return null
      }
    } catch (error) {
      console.error("❌ Screenshot error:", error)
      setScreenshot(null)
      return null
    }
  }, [deviceId])

  const extractUIHierarchy = useCallback(async () => {
    if (!deviceId) {
      console.log("❌ No deviceId for UI hierarchy")
      return null
    }

    try {
      console.log("🔍 Extracting UI hierarchy for device:", deviceId)
      const response = await fetch(`/api/devices/${deviceId}/hierarchy`)
      const data = await response.json()

      if (data.success) {
        setUiStructure(data.hierarchy)
        setInspecting(true)
        console.log("✅ UI hierarchy extracted:", data.hierarchy.elements?.length || 0, "elements")
        return data.hierarchy
      } else {
        console.error("❌ UI extraction failed:", data.error)
        setUiStructure(null)
        return null
      }
    } catch (error) {
      console.error("❌ UI extraction error:", error)
      setUiStructure(null)
      return null
    }
  }, [deviceId])

  // Fixed refreshView function with proper error handling
  const refreshView = useCallback(async () => {
    if (!deviceId) {
      console.log("❌ No deviceId for refresh")
      return
    }

    console.log("🔄 Starting refresh view...")
    setLoading(true)

    try {
      // Take screenshot and extract UI hierarchy in parallel
      const [screenshotResult, hierarchyResult] = await Promise.allSettled([takeScreenshot(), extractUIHierarchy()])

      if (screenshotResult.status === "fulfilled") {
        console.log("✅ Screenshot refresh completed")
      } else {
        console.error("❌ Screenshot refresh failed:", screenshotResult.reason)
      }

      if (hierarchyResult.status === "fulfilled") {
        console.log("✅ UI hierarchy refresh completed")
      } else {
        console.error("❌ UI hierarchy refresh failed:", hierarchyResult.reason)
      }

      console.log("✅ Refresh view completed")
    } catch (error) {
      console.error("❌ Error in refresh view:", error)
    } finally {
      setLoading(false)
    }
  }, [deviceId, takeScreenshot, extractUIHierarchy])

  // Fixed auto-refresh with proper cleanup and state management
  useEffect(() => {
    // Clear any existing interval
    if (autoRefreshIntervalRef.current) {
      clearInterval(autoRefreshIntervalRef.current)
      autoRefreshIntervalRef.current = null
    }

    // Check if auto-refresh should be active
    const shouldAutoRefresh = autoRefresh && deviceId && appRunning && !isRecording && !loading

    if (shouldAutoRefresh) {
      console.log("🔄 Auto-refresh ENABLED - starting interval every 3 seconds")

      autoRefreshIntervalRef.current = setInterval(() => {
        console.log("🔄 Auto-refresh: Executing refresh...")
        refreshView()
      }, 3000)
    } else {
      console.log("🔄 Auto-refresh DISABLED:", {
        autoRefresh,
        deviceId: !!deviceId,
        appRunning,
        isRecording,
        loading,
      })
    }

    // Cleanup function
    return () => {
      if (autoRefreshIntervalRef.current) {
        console.log("🔄 Auto-refresh: Cleaning up interval")
        clearInterval(autoRefreshIntervalRef.current)
        autoRefreshIntervalRef.current = null
      }
    }
  }, [autoRefresh, deviceId, appRunning, isRecording, loading, refreshView])

  const handleElementSelected = (element) => {
    setSelectedElement(element)
    onElementSelected?.(element)
    console.log("Element selected:", element)
  }

  // Recording Functions
  const startRecording = async () => {
    if (!deviceId || !appRunning) {
      addAlert({
        type: "warning",
        title: "Recording Requirements",
        description: "Please ensure the app is running before starting recording",
        tags: ["Device", "App", "Recording"],
      })
      return
    }

    console.log("🎬 Starting recording...")
    setIsRecording(true)
    setIsPaused(false)
    setRecordedActions([])
    setRecordingStartTime(Date.now())
    setRecordingDuration(0)

    // Take initial screenshot and UI hierarchy
    const initialScreenshot = await takeScreenshot()
    const initialHierarchy = await extractUIHierarchy()

    // Add initial state to recording
    const initialAction = {
      id: Date.now(),
      type: "initial_state",
      timestamp: Date.now(),
      screenshot: initialScreenshot,
      hierarchy: initialHierarchy,
      description: "Initial app state",
    }

    setRecordedActions([initialAction])
    console.log("✅ Recording started with initial state")
  }

  const pauseRecording = () => {
    setIsPaused(true)
    console.log("⏸️ Recording paused")
  }

  const resumeRecording = () => {
    setIsPaused(false)
    console.log("▶️ Recording resumed")
  }

  const stopRecording = () => {
    console.log("🛑 Stopping recording...")
    setIsRecording(false)
    setIsPaused(false)

    if (recordingIntervalRef.current) {
      clearInterval(recordingIntervalRef.current)
      recordingIntervalRef.current = null
    }

    console.log("📊 Recording stopped with", recordedActions.length, "total actions")

    // Filter out initial state to count actual actions
    const actualActions = recordedActions.filter((action) => action.type !== "initial_state")
    console.log("📊 Actual user actions recorded:", actualActions.length)

    if (actualActions.length > 0) {
      // Set default values for the recording dialog
      const defaultName = `Recorded Test - ${new Date().toLocaleString()}`
      const defaultDescription = "Test case generated from recorded user interactions"

      setRecordingName(defaultName)
      setRecordingDescription(defaultDescription)
      setShowRecordingDialog(true)
      console.log("✅ Opening recording dialog")
    } else {
      console.warn("⚠️ No user actions were recorded")
      addAlert({
        type: "info",
        title: "No Actions Recorded",
        description:
          "No actions were recorded. Please interact with the app while recording (tap buttons, enter text, etc.)",
        tags: ["Recording", "Info"],
      })
      clearRecording()
    }
  }

  // Fixed stop recording and save steps function
  const stopRecordingAndSaveSteps = () => {
    console.log("🛑 Stopping recording and saving to current test steps...")

    // Stop recording
    setIsRecording(false)
    setIsPaused(false)

    if (recordingIntervalRef.current) {
      clearInterval(recordingIntervalRef.current)
      recordingIntervalRef.current = null
    }

    // Filter out initial state and convert to test steps
    const actualActions = recordedActions.filter((action) => action.type !== "initial_state")
    console.log("📊 Converting", actualActions.length, "recorded actions to test steps")

    if (actualActions.length > 0) {
      // Convert recorded actions to test steps with proper structure
      const newTestSteps = actualActions.map((action, index) => ({
        id: Date.now() + index,
        type: "action",
        action: action.action || "tap", // Default to tap if no action specified
        target: action.target || action.element?.text || action.element?.resourceId || "Element",
        selector: action.selector || action.element?.resourceId || action.element?.text || action.element?.contentDesc,
        value: action.value || "",
        description: action.description || `${action.action || "tap"} on ${action.target || "element"}`,
        element: action.element,
        bounds: action.bounds || action.element?.bounds,
        className: action.className || action.element?.className,
        keyCode: action.keyCode,
        timestamp: action.timestamp,
        screenshot: action.screenshot,
        hierarchy: action.hierarchy,
      }))

      // Add to existing test steps
      setTestSteps((prev) => {
        const updated = [...prev, ...newTestSteps]
        console.log("✅ Added", newTestSteps.length, "steps. Total steps now:", updated.length)
        return updated
      })

      // Clear recording state
      setRecordedActions([])
      setRecordingStartTime(null)
      setRecordingDuration(0)

      console.log("✅ Recording stopped and steps saved successfully")
      addAlert({
        type: "success",
        title: "Steps Added",
        description: `Added ${newTestSteps.length} recorded steps to your current test case!`,
        tags: ["Recording", "Steps", "Success"],
      })
    } else {
      console.warn("⚠️ No user actions were recorded")
      addAlert({
        type: "info",
        title: "No Actions Recorded",
        description: "No actions were recorded. Please interact with the app while recording.",
        tags: ["Recording", "Info"],
      })
      clearRecording()
    }
  }

  const clearRecording = () => {
    console.log("🗑️ Clearing recording...")
    setIsRecording(false)
    setIsPaused(false)
    setRecordedActions([])
    setRecordingStartTime(null)
    setRecordingDuration(0)

    if (recordingIntervalRef.current) {
      clearInterval(recordingIntervalRef.current)
      recordingIntervalRef.current = null
    }
    console.log("✅ Recording cleared")
  }

  // Enhanced recordAction function to properly capture all interactions
  const recordAction = async (action, element, value = "") => {
    if (!isRecording || isPaused) {
      console.log("⏸️ Not recording action because:", { isRecording, isPaused })
      return
    }

    console.log("📹 Recording action:", action, "on element:", element?.text || element?.resourceId || "unknown")

    try {
      // Take screenshot after action (except for verify actions which don't change UI)
      let actionScreenshot = null
      let actionHierarchy = null

      if (action !== "verify" && action !== "wait") {
        // Small delay to let UI update
        await new Promise((resolve) => setTimeout(resolve, 500))
        actionScreenshot = await takeScreenshot()
        actionHierarchy = await extractUIHierarchy()
      }

      const recordedAction = {
        id: Date.now() + Math.random(),
        type: "action",
        action: action,
        element: element,

        // Use actual element data instead of generic references
        target: element.text || element.resourceId || element.contentDesc || "Element",

        // Add full selector data for priority system
        xpath: element?.xpath || generateXPathForElement(element),
        resourceId: element?.resourceId,
        text: element?.text,
        contentDesc: element?.contentDesc,
        className: element?.className,

        // Enhanced selectors object
        selectors: {
          xpath: element?.xpath || generateXPathForElement(element),
          resourceId: element?.resourceId,
          text: element?.text,
          contentDesc: element?.contentDesc,
          className: element?.className,
          uiSelector: generateUiSelectorForElement(element),
          coordinates: element?.bounds
            ? {
                x: Math.floor((element.bounds.left + element.bounds.right) / 2),
                y: Math.floor((element.bounds.top + element.bounds.bottom) / 2),
              }
            : null,
        },

        value: value,
        timestamp: Date.now(),
        screenshot: actionScreenshot,
        hierarchy: actionHierarchy,
        description: generateStepDescription(action, element, value),
        bounds: element?.bounds,
      }

      setRecordedActions((prev) => {
        const newActions = [...prev, recordedAction]
        console.log("📹 Action recorded with selectors:", recordedAction.target)
        console.log("🎯 Recorded selectors:", recordedAction.selectors)
        return newActions
      })

      console.log("✅ Action recorded successfully:", recordedAction.description)
    } catch (error) {
      console.error("❌ Error recording action:", error)
    }
  }

  const recordDeviceAction = async (keyCode) => {
    if (!isRecording || isPaused) return

    try {
      // Small delay to let UI update
      await new Promise((resolve) => setTimeout(resolve, 500))

      // Take screenshot after device action
      const actionScreenshot = await takeScreenshot()
      const actionHierarchy = await extractUIHierarchy()

      const actionNames = {
        KEYCODE_BACK: "Back",
        KEYCODE_HOME: "Home",
        KEYCODE_MENU: "Menu",
      }

      const recordedAction = {
        id: Date.now() + Math.random(),
        type: "device_action",
        action: "key",
        keyCode: keyCode,
        target: actionNames[keyCode] || keyCode,
        timestamp: Date.now(),
        screenshot: actionScreenshot,
        hierarchy: actionHierarchy,
        description: `Press ${actionNames[keyCode] || keyCode} button`,
      }

      setRecordedActions((prev) => [...prev, recordedAction])
      console.log("Device action recorded:", recordedAction.description)
    } catch (error) {
      console.error("Error recording device action:", error)
    }
  }

  const generateTestCaseFromRecording = () => {
    console.log("🔄 Generating test case from recording...")

    if (recordedActions.length <= 1) {
      addAlert({
        type: "warning",
        title: "No Actions Recorded",
        description: "No actions recorded to generate test case",
        tags: ["Recording", "Warning"],
      })
      return
    }

    // Filter out initial state and convert to test steps
    const actionSteps = recordedActions.filter((action) => action.type !== "initial_state")
    console.log("📝 Converting", actionSteps.length, "recorded actions to test steps")

    const testSteps = actionSteps.map((action, index) => {
      const step = {
        id: Date.now() + index,
        type: "action",
        action: action.action || "tap",
        target: action.target || action.element?.text || action.element?.resourceId || "Element",
        selector: action.selector || action.element?.resourceId || action.element?.text || action.element?.contentDesc,
        value: action.value || "",
        description: action.description || `${action.action || "tap"} on ${action.target || "element"}`,
        element: action.element,
        bounds: action.bounds || action.element?.bounds,
        className: action.className,
        keyCode: action.keyCode,
        timestamp: action.timestamp,
        screenshot: action.screenshot,
        hierarchy: action.hierarchy,
      }
      console.log(`📝 Step ${index + 1}:`, step.description)
      return step
    })

    // Set up test case with recorded steps
    const testName = recordingName || `Recorded Test - ${new Date().toLocaleString()}`
    const testDesc = recordingDescription || "Test case generated from recorded user interactions"

    console.log("📝 Setting up test case:", {
      name: testName,
      description: testDesc,
      steps: testSteps.length,
      priority: "Medium",
      category: "Functional",
    })

    setTestCaseName(testName)
    setTestCaseDescription(testDesc)
    setTestCasePriority("Medium")
    setTestCaseCategory("Functional")
    setTestSteps(testSteps)

    // Close recording dialog and open test case dialog
    console.log("🔄 Closing recording dialog and opening test case dialog")
    setShowRecordingDialog(false)
    setShowTestCaseDialog(true)

    console.log("✅ Generated test case from recording with", testSteps.length, "steps")

    // Show success message
    addAlert({
      type: "success",
      title: "Test Case Generated",
      description: `Successfully generated test case with ${testSteps.length} steps! You can now review and save it.`,
      tags: ["Test", "Generated", "Success"],
    })
  }

  // Enhanced addTestStep function to properly handle recording
  const addTestStep = async (element, action = "tap", value = "") => {
    console.log("🔧 Adding test step:", action, "on element:", element)
    console.log("🎯 Element data:", {
      text: element?.text,
      resourceId: element?.resourceId,
      contentDesc: element?.contentDesc,
      className: element?.className,
      xpath: element?.xpath,
    })

    // Always record the action if recording is active
    if (isRecording && !isPaused) {
      await recordAction(action, element, value)
    }

    // Create the test step with FULL element data and selectors
    const step = {
      id: Date.now() + Math.random(),
      type: "action",
      action,
      target: element.text || element.resourceId || element.contentDesc || "Element",

      // Add ALL selector data for priority system
      xpath: element.xpath || generateXPathForElement(element),
      resourceId: element.resourceId,
      text: element.text,
      contentDesc: element.contentDesc,
      className: element.className,

      // Enhanced selector object with priority data
      selectors: {
        xpath: element.xpath || generateXPathForElement(element),
        resourceId: element.resourceId,
        text: element.text,
        contentDesc: element.contentDesc,
        className: element.className,
        uiSelector: generateUiSelectorForElement(element),
        coordinates: element.bounds
          ? {
              x: Math.floor((element.bounds.left + element.bounds.right) / 2),
              y: Math.floor((element.bounds.top + element.bounds.bottom) / 2),
            }
          : null,
      },

      description: generateStepDescription(action, element, value),
      value: value,
      element: element, // Keep full element data
      bounds: element.bounds,
      timestamp: Date.now(),
    }

    // Add to test steps (for manual test building)
    if (isEditing) {
      setEditingTestCase((prev) => ({
        ...prev,
        steps: [...(prev.steps || []), step],
      }))
    } else {
      setTestSteps((prev) => [...prev, step])
    }

    console.log("✅ Test step added with selectors:", step.description)
    console.log("🎯 Step selectors:", step.selectors)
  }

  // Helper function to generate XPath for element
  function generateXPathForElement(element) {
    if (element.xpath) return element.xpath

    let xpath = "//*"
    const conditions = []

    // Priority order for XPath conditions
    if (element.resourceId) {
      conditions.push(`@resource-id="${element.resourceId}"`)
    }
    if (element.text && element.text.trim()) {
      conditions.push(`@text="${element.text.trim()}"`)
    }
    if (element.contentDesc) {
      conditions.push(`@content-desc="${element.contentDesc}"`)
    }
    if (element.className) {
      conditions.push(`@class="${element.className}"`)
    }

    if (conditions.length > 0) {
      xpath += `[${conditions.join(" and ")}]`
    }

    return xpath
  }

  // Helper function to generate UiSelector for element
  function generateUiSelectorForElement(element) {
    if (element.resourceId) {
      return `new UiSelector().resourceId("${element.resourceId}")`
    }
    if (element.text && element.text.trim()) {
      return `new UiSelector().text("${element.text.trim()}")`
    }
    if (element.contentDesc) {
      return `new UiSelector().description("${element.contentDesc}")`
    }
    if (element.className) {
      return `new UiSelector().className("${element.className}")`
    }
    return `new UiSelector().clickable(true)`
  }

  function generateStepDescription(action, element, value) {
    const elementName = element.text || element.resourceId || element.contentDesc || "Element"

    switch (action) {
      case "tap":
        return `Tap on "${elementName}"`
      case "type":
        return `Type "${value}" in "${elementName}"`
      case "verify":
        return `Verify "${elementName}" contains "${value}"`
      case "wait":
        return `Wait ${value}ms for "${elementName}"`
      case "swipe":
        return `Swipe on "${elementName}"`
      default:
        return `${action} on "${elementName}"`
    }
  }

  const removeTestStep = (stepId) => {
    if (isEditing) {
      setEditingTestCase((prev) => ({
        ...prev,
        steps: (prev.steps || []).filter((step) => step.id !== stepId),
      }))
    } else {
      setTestSteps((prev) => prev.filter((step) => step.id !== stepId))
    }
  }

  const updateTestStep = (stepId, updates) => {
    if (isEditing) {
      setEditingTestCase((prev) => ({
        ...prev,
        steps: (prev.steps || []).map((step) => (step.id === stepId ? { ...step, ...updates } : step)),
      }))
    } else {
      setTestSteps((prev) => prev.map((step) => (step.id === stepId ? { ...step, ...updates } : step)))
    }
  }

  const saveTestCase = async () => {
    const currentSteps = isEditing ? editingTestCase?.steps || [] : testSteps
    const currentName = isEditing ? editingTestCase?.name : testCaseName
    const currentDescription = isEditing ? editingTestCase?.description : testCaseDescription
    const currentPriority = isEditing ? editingTestCase?.priority : testCasePriority
    const currentCategory = isEditing ? editingTestCase?.category : testCaseCategory

    if (!currentName || !selectedProject || !app || currentSteps.length === 0) {
      addAlert({
        type: "warning",
        title: "Missing Requirements",
        description: "Please provide a test case name, select an app, and add at least one step",
        tags: ["Test", "Required"],
      })
      return
    }

    setSaving(true)
    try {
      console.log("💾 Saving test case:", currentName, "with", currentSteps.length, "steps")
      const url = isEditing ? `/api/test-cases/${editingTestCase.id}` : "/api/test-cases"
      const method = isEditing ? "PUT" : "POST"

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: selectedProject.id,
          appId: app.id,
          name: currentName,
          description: currentDescription,
          priority: currentPriority,
          category: currentCategory,
          steps: currentSteps.map((step) => ({
            action: step.action,
            target: step.target,
            value: step.value,
            description: step.description,

            // Include ALL selector data for priority system
            xpath: step.xpath || step.selectors?.xpath,
            resourceId: step.resourceId || step.selectors?.resourceId,
            text: step.text || step.selectors?.text,
            contentDesc: step.contentDesc || step.selectors?.contentDesc,
            className: step.className || step.selectors?.className,
            uiSelector: step.selectors?.uiSelector,
            coordinates: step.selectors?.coordinates,

            // Keep element data
            bounds: step.bounds,
            element: step.element,
            selectors: step.selectors, // Full selectors object
          })),
        }),
      })

      const data = await response.json()

      if (data.success) {
        if (isEditing) {
          setTestCases((prev) => prev.map((tc) => (tc.id === editingTestCase.id ? data.testCase : tc)))
          setIsEditing(false)
          setEditingTestCase(null)
        } else {
          setTestCases((prev) => [data.testCase, ...prev])
          setTestCaseName("")
          setTestCaseDescription("")
          setTestSteps([])
          setShowTestCaseDialog(false)
        }
        addAlert({
          type: "success",
          title: isEditing ? "Test Case Updated" : "Test Case Created",
          description: isEditing ? "Test case updated successfully!" : "Test case created successfully!",
          tags: ["Test", isEditing ? "Update" : "Create", "Success"],
        })
        onTestCaseCreated?.()

        // Clear recording state after successful save
        if (recordedActions.length > 0) {
          clearRecording()
        }
      } else {
        addAlert({
          type: "error",
          title: isEditing ? "Update Failed" : "Save Failed",
          description: `Error ${isEditing ? "updating" : "saving"} test case: ` + data.error,
          tags: ["Test", isEditing ? "Update" : "Save", "Error"],
          showDetails: true,
          details: data.error,
          showCopy: true,
          copyText: data.error,
        })
      }
    } catch (error) {
      console.error(`Error ${isEditing ? "updating" : "saving"} test case:`, error)
      addAlert({
        type: "error",
        title: isEditing ? "Update Error" : "Save Error",
        description: `Error ${isEditing ? "updating" : "saving"} test case: ` + error.message,
        tags: ["Test", isEditing ? "Update" : "Save", "Error", "Network"],
        showDetails: true,
        details: error.stack,
        showCopy: true,
        copyText: error.message,
      })
    } finally {
      setSaving(false)
    }
  }

  const editTestCase = (testCase) => {
    const steps = typeof testCase.steps === "string" ? JSON.parse(testCase.steps) : testCase.steps || []
    setEditingTestCase({
      ...testCase,
      steps: steps.map((step, index) => ({ ...step, id: step.id || Date.now() + index })),
    })
    setIsEditing(true)
    setShowTestCaseDialog(true)
  }

  const deleteTestCase = async (testCaseId) => {
    if (!confirm("Are you sure you want to delete this test case?")) return

    try {
      const response = await fetch(`/api/test-cases/${testCaseId}`, {
        method: "DELETE",
      })

      const data = await response.json()

      if (data.success) {
        setTestCases((prev) => prev.filter((tc) => tc.id !== testCaseId))
        addAlert({
          type: "success",
          title: "Test Case Deleted",
          description: "Test case deleted successfully!",
          tags: ["Test", "Delete", "Success"],
        })
      } else {
        addAlert({
          type: "error",
          title: "Deletion Failed",
          description: "Error deleting test case: " + data.error,
          tags: ["Test", "Delete", "Error"],
          showDetails: true,
          details: data.error,
          showCopy: true,
          copyText: data.error,
        })
      }
    } catch (error) {
      console.error("Error deleting test case:", error)
      addAlert({
        type: "error",
        title: "Deletion Error",
        description: "Error deleting test case: " + error.message,
        tags: ["Test", "Delete", "Error", "Network"],
        showDetails: true,
        details: error.stack,
        showCopy: true,
        copyText: error.message,
      })
    }
  }

  const duplicateTestCase = (testCase) => {
    const steps = typeof testCase.steps === "string" ? JSON.parse(testCase.steps) : testCase.steps || []
    setTestCaseName(testCase.name + " (Copy)")
    setTestCaseDescription(testCase.description)
    setTestCasePriority(testCase.priority || "Medium")
    setTestCaseCategory(testCase.category || "Functional")
    setTestSteps(steps.map((step, index) => ({ ...step, id: Date.now() + index })))
    setShowTestCaseDialog(true)
  }

  const generateAITests = async () => {
    if (!uiStructure) {
      addAlert({
        type: "warning",
        title: "Missing UI Structure",
        description: "Please extract UI first by taking a screenshot and extracting UI hierarchy",
        tags: ["AI", "Required"],
      })
      return
    }

    if (!aiPrompt.trim()) {
      addAlert({
        type: "warning",
        title: "Missing Prompt",
        description: "Please enter a prompt for AI test generation",
        tags: ["AI", "Required"],
      })
      return
    }

    setLoadingAI(true)
    setErrorAI(null)
    setShowAIDialog(false)

    try {
      console.log("Generating AI test cases with prompt:", aiPrompt)
      const response = await fetch("/api/generate-ai-tests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uiStructure: uiStructure,
          userPrompt: aiPrompt,
          packageInfo: {
            packageName: app?.packageName || "Unknown",
            platform: app?.platform || "Android",
          },
          deviceInfo: {
            deviceId: deviceId,
          },
        }),
      })

      const data = await response.json()

      if (data.success) {
        const aiTestCases = data.testCases.map((testCase) => ({
          ...testCase,
          id: `ai-${Date.now()}-${Math.random()}`,
          aiGenerated: true,
          isNew: true,
          projectId: selectedProject.id,
          appId: app.id,
        }))

        setTestCases((prev) => [...aiTestCases, ...prev])
        addAlert({
          type: "success",
          title: "AI Tests Generated",
          description: `Generated ${data.testCases.length} AI test cases! Review them below.`,
          tags: ["AI", "Generated", "Success"],
        })
        onTestCaseCreated?.()
      } else {
        setErrorAI(data.error || "Failed to generate AI test cases")
        addAlert({
          type: "error",
          title: "AI Generation Failed",
          description: "Failed to generate AI test cases: " + (data.error || "Unknown error"),
          tags: ["AI", "Error"],
          showDetails: true,
          details: data.error,
          showCopy: true,
          copyText: data.error,
        })
      }
    } catch (error) {
      console.error("AI test generation error:", error)
      setErrorAI("Failed to generate AI test cases: " + error.message)
      addAlert({
        type: "error",
        title: "AI Generation Error",
        description: "AI test generation failed: " + error.message,
        tags: ["AI", "Error", "Network"],
        showDetails: true,
        details: error.stack,
        showCopy: true,
        copyText: error.message,
      })
    } finally {
      setLoadingAI(false)
    }
  }

  const runTestCase = async (testCase) => {
    if (!deviceId) {
      addAlert({
        type: "error",
        title: "Device Required",
        description: "Please select a device first",
        tags: ["Device", "Error"],
      })
      return
    }

    const testKey = testCase.id
    setRunningTests((prev) => new Set([...prev, testKey]))

    try {
      // Register device first to ensure it exists in database and get the database record ID
      console.log("🔍 Registering/finding device:", deviceId)
      const deviceRecord = await registerDevice(deviceId, deviceInfo)

      if (!deviceRecord) {
        throw new Error("Failed to register device")
      }

      console.log("✅ Device record found/created:", {
        databaseId: deviceRecord.id,
        actualDeviceId: deviceRecord.deviceId,
        name: deviceRecord.name,
      })

      console.log("Running test case:", testCase.name)
      const response = await fetch("/api/test-runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          testCaseId: testCase.id,
          deviceId: deviceRecord.id, // Use the database record ID, not the actual device ID
          projectId: selectedProject.id,
        }),
      })

      const data = await response.json()
      if (data.success) {
        addAlert({
          type: "success",
          title: "Test Started",
          description: `Test case "${testCase.name}" started successfully on ${deviceRecord.name}!`,
          tags: ["Test", "Running"],
        })
      } else {
        addAlert({
          type: "error",
          title: "Test Failed to Start",
          description: data.error,
          tags: ["Test", "Error"],
          showDetails: true,
          details: data.details,
          showCopy: true,
          copyText: data.error,
        })
      }
    } catch (error) {
      console.error("Error running test case:", error)
      addAlert({
        type: "error",
        title: "Test Execution Error",
        description: error.message,
        tags: ["Test", "Network", "Error"],
        showDetails: true,
        details: error.stack,
        showCopy: true,
        copyText: error.message,
      })
    } finally {
      setRunningTests((prev) => {
        const newSet = new Set(prev)
        newSet.delete(testKey)
        return newSet
      })
    }
  }

  // Enhanced sendDeviceKey function to properly record device actions
  const sendDeviceKey = async (keyCode) => {
    if (!deviceId) return

    try {
      const response = await fetch(`/api/devices/${deviceId}/key`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keyCode }),
      })

      if (response.ok) {
        console.log("🔑 Key sent:", keyCode)

        // Record device action if recording
        if (isRecording && !isPaused) {
          await recordDeviceAction(keyCode)
        }

        // Refresh view after key press
        setTimeout(() => {
          refreshView()
        }, 1000)
      }
    } catch (error) {
      console.error("Error sending key:", error)
    }
  }

  const saveAITestCase = async (testCase) => {
    try {
      console.log("Saving AI test case:", testCase.name)
      const response = await fetch("/api/test-cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: selectedProject.id,
          appId: app.id,
          name: testCase.name || testCase.title,
          description: testCase.description,
          steps: testCase.steps || [],
          aiGenerated: true,
          priority: testCase.priority,
          category: testCase.category,
        }),
      })

      const data = await response.json()

      if (data.success) {
        setTestCases((prev) =>
          prev.map((tc) => (tc.id === testCase.id ? { ...data.testCase, isNew: false, isSaved: true } : tc)),
        )
        addAlert({
          type: "success",
          title: "AI Test Case Saved",
          description: "AI test case saved successfully!",
          tags: ["AI", "Save", "Success"],
        })
        return true
      } else {
        addAlert({
          type: "error",
          title: "AI Save Failed",
          description: "Error saving AI test case: " + data.error,
          tags: ["AI", "Save", "Error"],
          showDetails: true,
          details: data.error,
          showCopy: true,
          copyText: data.error,
        })
        return false
      }
    } catch (error) {
      console.error("Error saving AI test case:", error)
      addAlert({
        type: "error",
        title: "AI Save Error",
        description: "Error saving AI test case: " + error.message,
        tags: ["AI", "Save", "Error", "Network"],
        showDetails: true,
        details: error.stack,
        showCopy: true,
        copyText: error.message,
      })
      return false
    }
  }

  const getPriorityColor = (priority) => {
    switch (priority) {
      case "High":
        return "bg-red-100 text-red-700 border-red-300"
      case "Medium":
        return "bg-yellow-100 text-yellow-700 border-yellow-300"
      case "Low":
        return "bg-green-100 text-green-700 border-green-300"
      default:
        return "bg-gray-100 text-gray-700 border-gray-300"
    }
  }

  const formatDuration = (ms) => {
    const seconds = Math.floor(ms / 1000)
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`
  }

  // Debug function for development
  const debugState = () => {
    console.log("🐛 App Inspector Debug State:", {
      deviceId,
      appRunning,
      isRecording,
      isPaused,
      recordedActions: recordedActions.length,
      testSteps: testSteps.length,
      autoRefresh,
      loading,
      screenshot: !!screenshot,
      uiStructure: !!uiStructure,
      autoRefreshInterval: !!autoRefreshIntervalRef.current,
      recordingInterval: !!recordingIntervalRef.current,
    })
  }

  // Show requirements if device not selected
  if (!deviceId) {
    return (
      <Card className="border-2 border-dashed border-orange-200">
        <CardContent className="p-6 sm:p-12 text-center">
          <div className="w-16 h-16 sm:w-20 sm:h-20 mx-auto mb-6 bg-orange-100 rounded-full flex items-center justify-center">
            <Smartphone className="w-8 h-8 sm:w-10 sm:h-10 text-orange-500" />
          </div>
          <h3 className="text-xl sm:text-2xl font-bold mb-4 text-gray-800">Device Required</h3>
          <p className="text-gray-600 mb-6 max-w-md mx-auto text-sm sm:text-base">
            Connect an Android device or start an emulator to begin app inspection and testing
          </p>
          <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg max-w-md mx-auto">
            <div className="flex items-start gap-3">
              <Settings className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <div className="text-left">
                <p className="font-medium text-blue-800 mb-2">Setup Steps:</p>
                <ul className="text-sm text-blue-700 space-y-1">
                  <li>• Connect Android device or start emulator</li>
                  <li>• Enable USB debugging (physical devices)</li>
                  <li>• Ensure Appium server is running</li>
                  <li>• Select device from Devices tab</li>
                </ul>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (!app) {
    return (
      <Card className="border-2 border-dashed border-green-200">
        <CardContent className="p-6 sm:p-12 text-center">
          <div className="w-16 h-16 sm:w-20 sm:h-20 mx-auto mb-6 bg-green-100 rounded-full flex items-center justify-center">
            <Download className="w-8 h-8 sm:w-10 sm:h-10 text-green-500" />
          </div>
          <h3 className="text-xl sm:text-2xl font-bold mb-4 text-gray-800">App Required</h3>
          <p className="text-gray-600 mb-6 max-w-md mx-auto text-sm sm:text-base">
            Upload and select an APK file to start testing your mobile application
          </p>
          <div className="bg-green-50 border border-green-200 p-4 rounded-lg max-w-md mx-auto">
            <div className="flex items-center gap-3">
              <Plus className="w-5 h-5 text-green-600" />
              <p className="text-sm text-green-700">
                <strong>Tip:</strong> Upload an APK file in the Apps tab first
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Modern Alerts Container */}
      {alerts.length > 0 && (
        <div className="fixed top-4 right-4 z-50 space-y-2 max-w-md">
          {alerts.map((alert) => (
            <ModernAlert key={alert.id} {...alert} dismissible onDismiss={() => removeAlert(alert.id)} gradient />
          ))}
        </div>
      )}

      {/* Enhanced Header */}
      <div className="bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-200 rounded-xl p-4 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:justify-between lg:items-start gap-4">
          <div className="flex-1">
            <h2 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-2 flex items-center gap-2">
              <Smartphone className="w-6 h-6 sm:w-8 sm:h-8 text-blue-600" />
              App Inspector & Test Generator
            </h2>
            <p className="text-gray-600 mb-4 text-sm sm:text-base">
              Inspect UI elements, record interactions, and create comprehensive test cases
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
              <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-300">
                <Smartphone className="w-3 h-3 mr-1" />
                <span className="truncate max-w-24 sm:max-w-none">{deviceId}</span>
              </Badge>
              <Badge variant="outline" className="bg-green-50 text-green-700 border-green-300">
                <Download className="w-3 h-3 mr-1" />
                <span className="truncate max-w-24 sm:max-w-none">{app.name}</span>
              </Badge>
              {selectedProject && (
                <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-300">
                  <Target className="w-3 h-3 mr-1" />
                  <span className="truncate max-w-24 sm:max-w-none">{selectedProject.name}</span>
                </Badge>
              )}
              <Badge variant={deviceStatus === "connected" ? "default" : "destructive"}>
                {deviceStatus === "connected" ? (
                  <>
                    <Wifi className="w-3 h-3 mr-1" />
                    Online
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3 h-3 mr-1" />
                    Offline
                  </>
                )}
              </Badge>
              {appInstalled && (
                <Badge variant="outline" className="bg-green-50 text-green-700 border-green-300">
                  <CheckCircle className="w-3 h-3 mr-1" />
                  Installed
                </Badge>
              )}
              {appRunning && (
                <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-300">
                  <PlayCircle className="w-3 h-3 mr-1" />
                  Running
                </Badge>
              )}
              {isRecording && (
                <Badge variant="outline" className="bg-red-50 text-red-700 border-red-300 animate-pulse">
                  <Circle className="w-3 h-3 mr-1 fill-current" />
                  Recording {formatDuration(recordingDuration)}
                </Badge>
              )}
              {autoRefresh && autoRefreshIntervalRef.current && (
                <Badge variant="outline" className="bg-blue-50 text-blue-600 border-blue-300 animate-pulse">
                  <RefreshCw className="w-3 h-3 mr-1" />
                  Auto-refresh
                </Badge>
              )}
            </div>
          </div>

          {/* Enhanced Control Panel */}
          <div className="flex flex-wrap gap-2">
            {!appInstalled && (
              <Button onClick={installApp} disabled={installing} className="bg-green-600 hover:bg-green-700">
                {installing ? (
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Download className="w-4 h-4 mr-2" />
                )}
                <span className="hidden sm:inline">{installing ? "Installing..." : "Install App"}</span>
                <span className="sm:hidden">{installing ? "..." : "Install"}</span>
              </Button>
            )}

            {appInstalled && !appRunning && (
              <Button onClick={launchApp} disabled={launching} className="bg-blue-600 hover:bg-blue-700">
                {launching ? (
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <PlayCircle className="w-4 h-4 mr-2" />
                )}
                <span className="hidden sm:inline">{launching ? "Launching..." : "Launch App"}</span>
                <span className="sm:hidden">{launching ? "..." : "Launch"}</span>
              </Button>
            )}

            <Button onClick={refreshView} disabled={loading} variant="outline">
              {loading ? <RefreshCw className="w-4 h-4 mr-2 animate-spin" /> : <RefreshCw className="w-4 h-4 mr-2" />}
              <span className="hidden sm:inline">Refresh</span>
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <Settings className="w-4 h-4 mr-1" />
                  <span className="hidden sm:inline">Settings</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onClick={() => setShowUIAutomator(!showUIAutomator)}>
                  <Eye className="w-4 h-4 mr-2" />
                  {showUIAutomator ? "Hide" : "Show"} Device View
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setShowElementBorders(!showElementBorders)}>
                  <Target className="w-4 h-4 mr-2" />
                  {showElementBorders ? "Hide" : "Show"} Element Borders
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setAutoRefresh(!autoRefresh)}>
                  <RefreshCw className="w-4 h-4 mr-2" />
                  {autoRefresh ? "Disable" : "Enable"} Auto-refresh
                </DropdownMenuItem>
                {process.env.NODE_ENV === "development" && (
                  <DropdownMenuItem onClick={debugState}>🐛 Debug State</DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      {/* Recording Dialog */}
      <Dialog open={showRecordingDialog} onOpenChange={setShowRecordingDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileVideo className="h-5 w-5 text-red-600" />
              Generate Test Case from Recording
            </DialogTitle>
            <DialogDescription>
              Your recording captured {recordedActions.filter((a) => a.type !== "initial_state").length} actions. Create
              a test case from this recording.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="recordingName">Test Case Name</Label>
                <Input
                  id="recordingName"
                  value={recordingName}
                  onChange={(e) => setRecordingName(e.target.value)}
                  placeholder="e.g., User Login Flow"
                />
              </div>
              <div>
                <Label>Recording Duration</Label>
                <div className="flex items-center h-10 px-3 py-2 border border-gray-200 rounded-md bg-gray-50">
                  <Clock className="w-4 h-4 mr-2 text-gray-500" />
                  <span className="text-sm text-gray-600">{formatDuration(recordingDuration)}</span>
                </div>
              </div>
            </div>
            <div>
              <Label htmlFor="recordingDescription">Description</Label>
              <Textarea
                id="recordingDescription"
                value={recordingDescription}
                onChange={(e) => setRecordingDescription(e.target.value)}
                placeholder="Describe what this recorded test case validates..."
                rows={3}
              />
            </div>
            <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg">
              <h5 className="font-medium text-blue-800 mb-2">Recording Summary:</h5>
              <div className="grid grid-cols-2 gap-4 text-sm text-blue-700">
                <div>Total Actions: {recordedActions.filter((a) => a.type !== "initial_state").length}</div>
                <div>Duration: {formatDuration(recordingDuration)}</div>
              </div>
              {recordedActions.length > 1 && (
                <div className="mt-3">
                  <h6 className="font-medium text-blue-800 mb-1">Recorded Actions:</h6>
                  <div className="space-y-1 max-h-32 overflow-y-auto">
                    {recordedActions
                      .filter((a) => a.type !== "initial_state")
                      .map((action, index) => (
                        <div key={action.id} className="text-xs text-blue-600 flex items-center gap-2">
                          <Badge variant="outline" className="text-xs">
                            {index + 1}
                          </Badge>
                          <span>{action.description}</span>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRecordingDialog(false)}>
              Cancel
            </Button>
            <Button onClick={generateTestCaseFromRecording}>
              <Zap className="w-4 h-4 mr-2" />
              Generate Test Case
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* AI Test Generation Dialog */}
      <Dialog open={showAIDialog} onOpenChange={setShowAIDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-purple-600" />
              Generate AI Test Cases
            </DialogTitle>
            <DialogDescription>Describe what kind of test cases you want to generate for your app</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="aiPrompt">Test Generation Prompt</Label>
              <Textarea
                id="aiPrompt"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="Describe the test scenarios you want to generate..."
                rows={8}
                className="mt-2"
              />
              <p className="text-xs text-gray-500 mt-1">
                Be specific about the functionality, user flows, and edge cases you want to test
              </p>
            </div>

            <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg">
              <h4 className="font-medium text-blue-800 mb-2 flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                Tips for better AI test generation
              </h4>
              <ul className="text-sm text-blue-700 space-y-1">
                <li>• Mention specific app features you want to test</li>
                <li>• Include user scenarios (login, navigation, forms)</li>
                <li>• Specify edge cases and error conditions</li>
                <li>• Mention data validation requirements</li>
              </ul>
            </div>

            <div className="flex flex-col sm:flex-row justify-end gap-2">
              <Button variant="outline" onClick={() => setShowAIDialog(false)}>
                Cancel
              </Button>
              <Button onClick={generateAITests} disabled={loadingAI || !aiPrompt.trim()}>
                {loadingAI ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Sparkles className="w-4 h-4 mr-2" />}
                {loadingAI ? "Generating..." : "Generate Test Cases"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        {/* Enhanced UIAutomatorViewer - Left 3 columns */}
        {showUIAutomator && (
          <div className="xl:col-span-3">
            <UIAutomatorViewer
              deviceId={deviceId}
              onElementSelected={handleElementSelected}
              onElementAction={addTestStep}
              showElementBorders={showElementBorders}
              autoRefresh={autoRefresh}
              appRunning={appRunning}
              isRecording={isRecording && !isPaused}
            />
          </div>
        )}

        {/* Enhanced Test Case Builder - Right 1 column */}
        <div className={showUIAutomator ? "" : "xl:col-span-4"}>
          <div className="space-y-4">
            {/* Device Controls */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                  <Smartphone className="h-5 w-5" />
                  Device Controls
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-2 mb-3">
                  <Button size="sm" variant="outline" onClick={() => sendDeviceKey("KEYCODE_BACK")}>
                    <ArrowLeft className="w-4 h-4 mr-1" />
                    <span className="hidden sm:inline">Back</span>
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => sendDeviceKey("KEYCODE_HOME")}>
                    <Home className="w-4 h-4 mr-1" />
                    <span className="hidden sm:inline">Home</span>
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => sendDeviceKey("KEYCODE_MENU")}>
                    <Menu className="w-4 h-4 mr-1" />
                    <span className="hidden sm:inline">Menu</span>
                  </Button>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span>Auto-refresh:</span>
                    {autoRefresh && autoRefreshIntervalRef.current && (
                      <Badge variant="outline" className="text-xs bg-blue-50 text-blue-600 animate-pulse">
                        <RefreshCw className="w-3 h-3 mr-1" />
                        Active
                      </Badge>
                    )}
                  </div>
                  <Switch checked={autoRefresh} onCheckedChange={setAutoRefresh} />
                </div>
              </CardContent>
            </Card>

            {/* UI Status Dashboard */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                  <Layers className="h-5 w-5" />
                  UI Extraction Status
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="flex flex-col items-center p-2 bg-gray-50 rounded">
                    <Camera className="w-4 h-4 mb-1" />
                    <span>Screenshot</span>
                    <Badge variant={screenshot ? "default" : "secondary"} className="text-xs mt-1">
                      {screenshot ? <CheckCircle className="w-3 h-3" /> : <X className="w-3 h-3" />}
                    </Badge>
                  </div>
                  <div className="flex flex-col items-center p-2 bg-gray-50 rounded">
                    <Layers className="w-4 h-4 mb-1" />
                    <span>UI Hierarchy</span>
                    <Badge variant={uiStructure ? "default" : "secondary"} className="text-xs mt-1">
                      {uiStructure ? (
                        <span className="flex items-center gap-1">
                          <CheckCircle className="w-3 h-3" />
                          {uiStructure.elements?.length || 0}
                        </span>
                      ) : (
                        <X className="w-3 h-3" />
                      )}
                    </Badge>
                  </div>
                  <div className="flex flex-col items-center p-2 bg-gray-50 rounded">
                    <Bot className="w-4 h-4 mb-1" />
                    <span>AI Ready</span>
                    <Badge variant={uiStructure && screenshot ? "default" : "secondary"} className="text-xs mt-1">
                      {uiStructure && screenshot ? <CheckCircle className="w-3 h-3" /> : <X className="w-3 h-3" />}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Selected Element Info */}
            {selectedElement && (
              <Card className="border-blue-200 bg-blue-50">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Target className="h-4 w-4 text-blue-600" />
                    Selected Element
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 text-sm">
                    {selectedElement.text && (
                      <div className="flex justify-between">
                        <span className="text-gray-600">Text:</span>
                        <span className="font-medium truncate ml-2">{selectedElement.text}</span>
                      </div>
                    )}
                    {selectedElement.resourceId && (
                      <div className="flex justify-between">
                        <span className="text-gray-600">ID:</span>
                        <code className="text-xs bg-gray-100 px-1 rounded truncate ml-2">
                          {selectedElement.resourceId}
                        </code>
                      </div>
                    )}
                    {selectedElement.className && (
                      <div className="flex justify-between">
                        <span className="text-gray-600">Type:</span>
                        <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded ml-2">
                          {selectedElement.className.split(".").pop()}
                        </span>
                      </div>
                    )}
                    {selectedElement.contentDesc && (
                      <div className="flex justify-between">
                        <span className="text-gray-600">Description:</span>
                        <span className="text-xs text-gray-600 truncate ml-2">{selectedElement.contentDesc}</span>
                      </div>
                    )}
                  </div>
                  <Separator className="my-3" />
                  <div className="grid grid-cols-2 gap-2">
                    {/* Tap action - available for all clickable elements */}
                    {(selectedElement.clickable ||
                      selectedElement.className?.includes("Button") ||
                      selectedElement.className?.includes("ImageView") ||
                      selectedElement.className?.includes("TextView")) && (
                      <Button size="sm" onClick={() => addTestStep(selectedElement, "tap")}>
                        <MousePointer className="w-4 h-4 mr-1" />
                        Add Tap
                      </Button>
                    )}

                    {/* Type action - available for input fields */}
                    {(selectedElement.className?.includes("EditText") ||
                      selectedElement.className?.includes("TextInputEditText") ||
                      selectedElement.focusable) && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const text = prompt("Enter text to type:")
                          if (text) {
                            addTestStep(selectedElement, "type", text)
                          }
                        }}
                      >
                        <Type className="w-4 h-4 mr-1" />
                        Add Type
                      </Button>
                    )}

                    {/* Verify action - available for text elements, validation messages, etc. */}
                    {(selectedElement.text ||
                      selectedElement.contentDesc ||
                      selectedElement.className?.includes("TextView") ||
                      selectedElement.className?.includes("Text") ||
                      selectedElement.resourceId?.includes("error") ||
                      selectedElement.resourceId?.includes("message") ||
                      selectedElement.resourceId?.includes("validation")) && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const expectedText = prompt(
                            "Enter expected text to verify:",
                            selectedElement.text || selectedElement.contentDesc || "",
                          )
                          if (expectedText !== null) {
                            addTestStep(selectedElement, "verify", expectedText)
                          }
                        }}
                        className="bg-green-50 text-green-700 border-green-300 hover:bg-green-100"
                      >
                        <CheckCircle className="w-4 h-4 mr-1" />
                        Add Verify
                      </Button>
                    )}

                    {/* Wait action - available for all elements */}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const waitTime = prompt("Enter wait time in milliseconds:", "2000")
                        if (waitTime && !isNaN(waitTime)) {
                          addTestStep(selectedElement, "wait", waitTime)
                        }
                      }}
                      className="bg-yellow-50 text-yellow-700 border-yellow-300 hover:bg-yellow-100"
                    >
                      <Clock className="w-4 h-4 mr-1" />
                      Add Wait
                    </Button>
                  </div>

                  {/* Element capabilities info */}
                  <div className="mt-3 pt-3 border-t border-blue-200">
                    <div className="flex flex-wrap gap-1 text-xs">
                      {selectedElement.clickable && (
                        <Badge variant="outline" className="bg-blue-100 text-blue-700">
                          Clickable
                        </Badge>
                      )}
                      {selectedElement.focusable && (
                        <Badge variant="outline" className="bg-green-100 text-green-700">
                          Focusable
                        </Badge>
                      )}
                      {selectedElement.scrollable && (
                        <Badge variant="outline" className="bg-purple-100 text-purple-700">
                          Scrollable
                        </Badge>
                      )}
                      {selectedElement.enabled === false && (
                        <Badge variant="outline" className="bg-gray-100 text-gray-700">
                          Disabled
                        </Badge>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Enhanced Test Case Builder with Manual & Recording Combined */}
            <Card>
              <CardHeader>
                <div className="flex justify-between items-center">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Target className="h-5 w-5" />
                      Test Case Builder
                    </CardTitle>
                    <CardDescription>Build test cases manually, by recording, or generate with AI</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="manual" className="w-full">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="manual">Manual & Recording</TabsTrigger>
                    <TabsTrigger value="ai">AI Generation</TabsTrigger>
                  </TabsList>

                  {/* Manual Test Building & Recording Combined Tab */}
                  <TabsContent value="manual" className="space-y-4">
                    <div className="flex justify-between items-center">
                      <h4 className="font-medium">Manual Test Creation & Recording</h4>
                      <Dialog open={showTestCaseDialog} onOpenChange={setShowTestCaseDialog}>
                        <DialogTrigger asChild>
                          <Button
                            size="sm"
                            disabled={!selectedProject}
                            onClick={() => {
                              if (!isEditing) {
                                setTestCaseName("")
                                setTestCaseDescription("")
                                setTestCasePriority("Medium")
                                setTestCaseCategory("Functional")
                                setTestSteps([])
                              }
                            }}
                          >
                            <Plus className="w-4 h-4 mr-1" />
                            {isEditing ? "Edit Test" : "New Test"}
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                          <DialogHeader>
                            <DialogTitle className="flex items-center gap-2">
                              {isEditing ? <Edit className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
                              {isEditing ? "Edit Test Case" : "Create Test Case"}
                            </DialogTitle>
                            <DialogDescription>
                              {isEditing
                                ? "Update your test case details and steps"
                                : "Add test steps by selecting elements from the device screen or use recording"}
                            </DialogDescription>
                          </DialogHeader>
                          <div className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                <Label htmlFor="testName">Test Case Name</Label>
                                <Input
                                  id="testName"
                                  value={isEditing ? editingTestCase?.name || "" : testCaseName}
                                  onChange={(e) => {
                                    if (isEditing) {
                                      setEditingTestCase((prev) => ({ ...prev, name: e.target.value }))
                                    } else {
                                      setTestCaseName(e.target.value)
                                    }
                                  }}
                                  placeholder="e.g., Login Flow Test"
                                />
                              </div>
                              <div>
                                <Label htmlFor="testPriority">Priority</Label>
                                <Select
                                  value={isEditing ? editingTestCase?.priority || "Medium" : testCasePriority}
                                  onValueChange={(value) => {
                                    if (isEditing) {
                                      setEditingTestCase((prev) => ({ ...prev, priority: value }))
                                    } else {
                                      setTestCasePriority(value)
                                    }
                                  }}
                                >
                                  <SelectTrigger>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="High">High Priority</SelectItem>
                                    <SelectItem value="Medium">Medium Priority</SelectItem>
                                    <SelectItem value="Low">Low Priority</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                <Label htmlFor="testCategory">Category</Label>
                                <Select
                                  value={isEditing ? editingTestCase?.category || "Functional" : testCaseCategory}
                                  onValueChange={(value) => {
                                    if (isEditing) {
                                      setEditingTestCase((prev) => ({ ...prev, category: value }))
                                    } else {
                                      setTestCaseCategory(value)
                                    }
                                  }}
                                >
                                  <SelectTrigger>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="Functional">Functional</SelectItem>
                                    <SelectItem value="UI/UX">UI/UX</SelectItem>
                                    <SelectItem value="Performance">Performance</SelectItem>
                                    <SelectItem value="Security">Security</SelectItem>
                                    <SelectItem value="Regression">Regression</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                              <div className="flex items-end">
                                <div className="text-sm text-gray-600">
                                  Steps: {isEditing ? editingTestCase?.steps?.length || 0 : testSteps.length}
                                </div>
                              </div>
                            </div>

                            <div>
                              <Label htmlFor="testDescription">Description</Label>
                              <Textarea
                                id="testDescription"
                                value={isEditing ? editingTestCase?.description || "" : testCaseDescription}
                                onChange={(e) => {
                                  if (isEditing) {
                                    setEditingTestCase((prev) => ({ ...prev, description: e.target.value }))
                                  } else {
                                    setTestCaseDescription(e.target.value)
                                  }
                                }}
                                placeholder="Describe what this test case validates..."
                                rows={3}
                              />
                            </div>

                            <div>
                              <div className="flex justify-between items-center mb-3">
                                <Label>Test Steps</Label>
                                <div className="text-sm text-gray-500">
                                  {isEditing ? editingTestCase?.steps?.length || 0 : testSteps.length}
                                </div>
                              </div>
                              <ScrollArea className="h-64 border rounded-lg p-3">
                                {(isEditing ? editingTestCase?.steps || [] : testSteps).length === 0 ? (
                                  <div className="text-center text-gray-500 py-8">
                                    <Target className="w-8 h-8 mx-auto mb-2 opacity-50" />
                                    <p>No test steps added yet</p>
                                    <p className="text-xs mt-1">
                                      Select elements from the device screen or use recording to add steps
                                    </p>
                                  </div>
                                ) : (
                                  <div className="space-y-2">
                                    {(isEditing ? editingTestCase?.steps || [] : testSteps).map((step, index) => (
                                      <div key={step.id} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                                        <Badge variant="outline" className="text-xs">
                                          {index + 1}
                                        </Badge>
                                        <div className="flex-1 min-w-0">
                                          <div className="flex items-center gap-2 mb-1">
                                            <Badge
                                              variant={
                                                step.action === "tap"
                                                  ? "default"
                                                  : step.action === "type"
                                                    ? "secondary"
                                                    : "outline"
                                              }
                                              className="text-xs"
                                            >
                                              {step.action}
                                            </Badge>
                                            <span className="text-sm font-medium truncate">{step.target}</span>
                                          </div>
                                          {step.value && (
                                            <div className="text-xs text-gray-600">Value: "{step.value}"</div>
                                          )}
                                          <div className="text-xs text-gray-500 truncate">{step.description}</div>
                                        </div>
                                        <Button
                                          size="sm"
                                          variant="ghost"
                                          onClick={() => removeTestStep(step.id)}
                                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                        >
                                          <Trash2 className="w-4 h-4" />
                                        </Button>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </ScrollArea>
                            </div>

                            <div className="flex flex-col sm:flex-row justify-end gap-2">
                              <Button
                                variant="outline"
                                onClick={() => {
                                  setShowTestCaseDialog(false)
                                  if (isEditing) {
                                    setIsEditing(false)
                                    setEditingTestCase(null)
                                  }
                                }}
                              >
                                Cancel
                              </Button>
                              <Button onClick={saveTestCase} disabled={isSaving}>
                                {isSaving ? (
                                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                ) : (
                                  <Save className="w-4 h-4 mr-2" />
                                )}
                                {isEditing ? "Update Test Case" : "Save Test Case"}
                              </Button>
                            </div>
                          </div>
                        </DialogContent>
                      </Dialog>
                    </div>

                    {/* Recording Controls Section */}
                    {appRunning && (
                      <div className="border border-red-200 bg-gradient-to-r from-red-50 to-pink-50 rounded-lg p-4">
                        <div className="flex items-center justify-between mb-3">
                          <h5 className="font-medium flex items-center gap-2">
                            <FileVideo className="h-4 w-4 text-red-600" />
                            Recording Controls
                            {isRecording && (
                              <Badge variant="outline" className="bg-red-100 text-red-700 animate-pulse">
                                <Circle className="w-3 h-3 mr-1 fill-current" />
                                LIVE
                              </Badge>
                            )}
                          </h5>
                        </div>

                        <div className="flex flex-col gap-3">
                          {!isRecording ? (
                            <Button onClick={startRecording} className="bg-red-600 hover:bg-red-700">
                              <Circle className="w-4 h-4 mr-2" />
                              Start Recording
                            </Button>
                          ) : (
                            <div className="flex gap-2">
                              {!isPaused ? (
                                <Button
                                  onClick={pauseRecording}
                                  variant="outline"
                                  className="border-yellow-300 text-yellow-700"
                                >
                                  <Pause className="w-4 h-4 mr-2" />
                                  Pause
                                </Button>
                              ) : (
                                <Button onClick={resumeRecording} className="bg-green-600 hover:bg-green-700">
                                  <Play className="w-4 h-4 mr-2" />
                                  Resume
                                </Button>
                              )}
                              <Button onClick={stopRecording} className="bg-blue-600 hover:bg-blue-700">
                                <StopCircle className="w-4 h-4 mr-2" />
                                Stop & Generate
                              </Button>
                              {recordedActions.length > 1 && (
                                <Button onClick={stopRecordingAndSaveSteps} className="bg-green-600 hover:bg-green-700">
                                  <StopCircle className="w-4 h-4 mr-2" />
                                  Add to Current
                                </Button>
                              )}
                              <Button
                                onClick={clearRecording}
                                variant="outline"
                                className="border-red-300 text-red-700"
                              >
                                <RotateCcw className="w-4 h-4 mr-2" />
                                Clear
                              </Button>
                            </div>
                          )}

                          {isRecording && (
                            <div className="flex items-center gap-4 text-sm">
                              <div className="flex items-center gap-2">
                                <Clock className="w-4 h-4 text-gray-500" />
                                <span>{formatDuration(recordingDuration)}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <Zap className="w-4 h-4 text-gray-500" />
                                <span>{recordedActions.filter((a) => a.type !== "initial_state").length} actions</span>
                              </div>
                              {isPaused && (
                                <Badge variant="outline" className="bg-yellow-100 text-yellow-700">
                                  PAUSED
                                </Badge>
                              )}
                            </div>
                          )}
                        </div>

                        {recordedActions.length > 1 && (
                          <div className="mt-4 p-3 bg-white rounded-lg border">
                            <h6 className="font-medium mb-2 flex items-center gap-2">
                              <FileVideo className="w-4 h-4" />
                              Recorded Actions ({recordedActions.filter((a) => a.type !== "initial_state").length})
                            </h6>
                            <ScrollArea className="h-24">
                              <div className="space-y-1">
                                {recordedActions
                                  .filter((a) => a.type !== "initial_state")
                                  .slice(-3)
                                  .map((action, index) => (
                                    <div key={action.id} className="text-xs text-gray-600 flex items-center gap-2">
                                      <Badge variant="outline" className="text-xs">
                                        {recordedActions.filter((a) => a.type !== "initial_state").length - 2 + index}
                                      </Badge>
                                      <span>{action.description}</span>
                                    </div>
                                  ))}
                                {recordedActions.filter((a) => a.type !== "initial_state").length > 3 && (
                                  <div className="text-xs text-gray-400">
                                    ... and {recordedActions.filter((a) => a.type !== "initial_state").length - 3} more
                                    actions
                                  </div>
                                )}
                              </div>
                            </ScrollArea>
                          </div>
                        )}

                        <div className="mt-3 bg-blue-50 border border-blue-200 p-3 rounded-lg">
                          <h6 className="font-medium text-blue-800 mb-2 flex items-center gap-2">
                            <FileVideo className="w-4 h-4" />
                            Recording Tips:
                          </h6>
                          <div className="text-sm text-blue-700 space-y-1">
                            <div>• Recording captures all your interactions automatically</div>
                            <div>• Use "Add to Current" to add recorded steps to your manual test</div>
                            <div>• Use "Stop & Generate" to create a new test case from recording</div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Current Test Steps */}
                    {testSteps.length > 0 && !isEditing && (
                      <div className="mb-4">
                        <div className="flex justify-between items-center mb-2">
                          <Label className="text-sm">Current Test Steps ({testSteps.length})</Label>
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setTestSteps([])}
                              className="text-red-600 hover:text-red-700"
                            >
                              <Trash2 className="w-4 h-4 mr-1" />
                              Clear
                            </Button>
                          </div>
                        </div>
                        <ScrollArea className="h-32 border rounded p-2">
                          <div className="space-y-1">
                            {testSteps.slice(-3).map((step, index) => (
                              <div key={step.id} className="text-xs flex items-center gap-2">
                                <Badge variant="outline" className="text-xs">
                                  {testSteps.length - 2 + index}
                                </Badge>
                                <span className="truncate">{step.description}</span>
                              </div>
                            ))}
                            {testSteps.length > 3 && (
                              <div className="text-xs text-gray-400">... and {testSteps.length - 3} more steps</div>
                            )}
                          </div>
                        </ScrollArea>
                      </div>
                    )}

                    <div className="text-center text-gray-500 text-sm">
                      {!selectedProject ? (
                        <div className="flex items-center justify-center gap-2">
                          <AlertCircle className="w-4 h-4" />
                          Select a project to create test cases
                        </div>
                      ) : !appRunning ? (
                        <div className="flex items-center justify-center gap-2">
                          <PlayCircle className="w-4 h-4" />
                          Launch the app to start building tests
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="flex items-center justify-center gap-2">
                            <Target className="w-4 h-4" />
                            Select elements from the device screen to add test steps
                          </div>
                          <div className="text-xs text-gray-400">
                            Or use recording to automatically capture your interactions
                          </div>
                        </div>
                      )}
                    </div>
                  </TabsContent>

                  {/* AI Generation Tab */}
                  <TabsContent value="ai" className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium flex items-center gap-2">
                        <Bot className="h-4 w-4 text-purple-600" />
                        AI Test Generation
                      </h4>
                      <Button
                        onClick={() => setShowAIDialog(true)}
                        disabled={!uiStructure || !selectedProject}
                        className="bg-purple-600 hover:bg-purple-700"
                      >
                        <Sparkles className="w-4 h-4 mr-2" />
                        Generate AI Tests
                      </Button>
                    </div>

                    {loadingAI && (
                      <div className="text-center py-8">
                        <Loader2 className="w-8 h-8 mx-auto mb-4 animate-spin text-purple-600" />
                        <p className="text-gray-600">Generating AI test cases...</p>
                        <p className="text-sm text-gray-500 mt-1">This may take a few moments</p>
                      </div>
                    )}

                    {!uiStructure ? (
                      <div className="text-center text-gray-500 py-8">
                        <Bot className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        <p>Extract UI first to enable AI generation</p>
                        <p className="text-xs mt-1">Take a screenshot and extract UI hierarchy</p>
                      </div>
                    ) : !selectedProject ? (
                      <div className="text-center text-gray-500 py-8">
                        <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        <p>Select a project to generate AI tests</p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="bg-purple-50 border border-purple-200 p-4 rounded-lg">
                          <h5 className="font-medium text-purple-800 mb-2 flex items-center gap-2">
                            <Sparkles className="w-4 h-4" />
                            AI Test Generation Ready
                          </h5>
                          <div className="text-sm text-purple-700 space-y-1">
                            <div>✅ UI Structure: {uiStructure.elements?.length || 0} elements detected</div>
                            <div>✅ Project: {selectedProject.name}</div>
                            <div>✅ App: {app.name}</div>
                          </div>
                        </div>

                        <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg">
                          <h5 className="font-medium text-blue-800 mb-2 flex items-center gap-2">
                            <Sparkles className="w-4 h-4" />
                            Tips for better AI test generation:
                          </h5>
                          <ul className="text-sm text-blue-700 space-y-1">
                            <li>• Mention specific app features you want to test</li>
                            <li>• Include user scenarios (login, navigation, forms)</li>
                            <li>• Specify edge cases and error conditions</li>
                            <li>• Mention data validation requirements</li>
                          </ul>
                        </div>
                      </div>
                    )}
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Enhanced Test Cases List */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-5 w-5" />
                Test Cases
                {testCases.length > 0 && (
                  <Badge variant="outline" className="ml-2">
                    {testCases.length}
                  </Badge>
                )}
              </CardTitle>
              <CardDescription>
                Manage and execute your test cases
                {selectedProject && ` for ${selectedProject.name}`}
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={fetchTestCases} disabled={!selectedProject}>
                <RefreshCw className="w-4 h-4 mr-1" />
                Refresh
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {testCases.length === 0 && !loadingAI ? (
            <div className="text-center py-12">
              <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
                <Target className="w-8 h-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">No Test Cases Yet</h3>
              <p className="text-gray-600 mb-6 max-w-md mx-auto">
                Create your first test case by recording interactions, building manually, or generating with AI
              </p>
              <div className="flex flex-col sm:flex-row gap-2 justify-center">
                <Button
                  onClick={() => setShowTestCaseDialog(true)}
                  disabled={!selectedProject}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Create Manual Test
                </Button>
                <Button
                  onClick={() => setShowAIDialog(true)}
                  disabled={!uiStructure || !selectedProject}
                  className="bg-purple-600 hover:bg-purple-700"
                >
                  <Bot className="w-4 h-4 mr-2" />
                  Generate AI Tests
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {testCases.map((testCase) => {
                const steps = typeof testCase.steps === "string" ? JSON.parse(testCase.steps) : testCase.steps || []
                const isRunning = runningTests.has(testCase.id)
                const isExpanded = expandedTestCase === testCase.id

                return (
                  <div
                    key={testCase.id}
                    className={`border rounded-lg p-4 transition-all ${
                      testCase.isNew
                        ? "border-green-300 bg-green-50"
                        : testCase.aiGenerated
                          ? "border-purple-300 bg-purple-50"
                          : "border-gray-200 bg-white"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row justify-between items-start gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2">
                          <h4 className="font-medium text-gray-800 truncate">{testCase.name || testCase.title}</h4>
                          <div className="flex gap-1">
                            {testCase.aiGenerated && (
                              <Badge variant="outline" className="bg-purple-100 text-purple-700 border-purple-300">
                                <Bot className="w-3 h-3 mr-1" />
                                AI
                              </Badge>
                            )}
                            {testCase.isNew && (
                              <Badge variant="outline" className="bg-green-100 text-green-700 border-green-300">
                                New
                              </Badge>
                            )}
                            <Badge variant="outline" className={getPriorityColor(testCase.priority)}>
                              {testCase.priority || "Medium"}
                            </Badge>
                            <Badge variant="outline" className="text-xs">
                              {testCase.category || "Functional"}
                            </Badge>
                          </div>
                        </div>
                        <p className="text-sm text-gray-600 mb-2 line-clamp-2">{testCase.description}</p>
                        <div className="flex items-center gap-4 text-xs text-gray-500">
                          <span className="flex items-center gap-1">
                            <Target className="w-3 h-3" />
                            {steps.length} steps
                          </span>
                          {testCase.created_at && (
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {new Date(testCase.created_at).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setExpandedTestCase(isExpanded ? null : testCase.id)}
                        >
                          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </Button>

                        {testCase.aiGenerated && testCase.isNew && !testCase.isSaved && (
                          <Button
                            size="sm"
                            onClick={() => saveAITestCase(testCase)}
                            className="bg-green-600 hover:bg-green-700"
                          >
                            <Save className="w-4 h-4 mr-1" />
                            Save
                          </Button>
                        )}

                        <Button
                          size="sm"
                          onClick={() => runTestCase(testCase)}
                          disabled={isRunning || !deviceId}
                          className="bg-blue-600 hover:bg-blue-700"
                        >
                          {isRunning ? (
                            <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                          ) : (
                            <Play className="w-4 h-4 mr-1" />
                          )}
                          {isRunning ? "Running..." : "Run"}
                        </Button>

                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button size="sm" variant="outline">
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent>
                            <DropdownMenuItem onClick={() => editTestCase(testCase)}>
                              <Edit className="w-4 h-4 mr-2" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => duplicateTestCase(testCase)}>
                              <Copy className="w-4 h-4 mr-2" />
                              Duplicate
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => deleteTestCase(testCase.id)}>
                              <Trash2 className="w-4 h-4 mr-2" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-4">
                        <Separator className="mb-3" />
                        <div className="space-y-2">
                          {steps.length === 0 ? (
                            <div className="text-center text-gray-500 py-4">
                              <Target className="w-6 h-6 mx-auto mb-2 opacity-50" />
                              No steps in this test case
                            </div>
                          ) : (
                            <div className="space-y-3">
                              {steps.map((step, index) => (
                                <div key={step.id} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                                  <Badge variant="outline" className="text-xs">
                                    {index + 1}
                                  </Badge>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                      <Badge
                                        variant={
                                          step.action === "tap"
                                            ? "default"
                                            : step.action === "type"
                                              ? "secondary"
                                              : "outline"
                                        }
                                        className="text-xs"
                                      >
                                        {step.action}
                                      </Badge>
                                      <span className="text-sm font-medium truncate">{step.target}</span>
                                    </div>
                                    {step.value && <div className="text-xs text-gray-600">Value: "{step.value}"</div>}
                                    <div className="text-xs text-gray-500 truncate">{step.description}</div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
