"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import {
  Trash2,
  Plus,
  Save,
  FileText,
  FolderOpen,
  Play,
  Edit,
  RefreshCw,
  Loader2,
  AlertCircle,
  PlayCircle,
  Monitor,
  Smartphone,
  CheckCircle,
  Settings,
  Zap,
  Clock,
  Globe,
} from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import SequentialTestRunner from "./SequentialTestRunner"

export default function TestCaseBuilder({ selectedProject, selectedApp, onTestCaseCreated }) {
  const [testCases, setTestCases] = useState([])
  const [apps, setApps] = useState([])
  const [devices, setDevices] = useState([])
  const [currentTestCase, setCurrentTestCase] = useState({
    name: "",
    description: "",
    appId: "",
    steps: [],
  })
  const [newStep, setNewStep] = useState({
    action: "",
    target: "",
    value: "",
    description: "",
  })
  const [isCreating, setIsCreating] = useState(false)
  const [isSaving, setSaving] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [editingTestCase, setEditingTestCase] = useState(null)
  const [runningTests, setRunningTests] = useState(new Set())
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [testCaseToDelete, setTestCaseToDelete] = useState(null)
  const [selectedTestCases, setSelectedTestCases] = useState(new Set())
  const [showSequentialRunner, setShowSequentialRunner] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")

  const filteredTestCases = testCases.filter((testCase) => {
    const matchesSearch =
      testCase.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      testCase.description?.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesFilter = statusFilter === "all" || testCase.status === statusFilter
    return matchesSearch && matchesFilter
  })

  const toggleTestCaseSelection = (testCaseId) => {
    setSelectedTestCases((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(testCaseId)) {
        newSet.delete(testCaseId)
      } else {
        newSet.add(testCaseId)
      }
      return newSet
    })
  }

  const selectAllTestCases = () => {
    setSelectedTestCases(new Set(filteredTestCases.map((tc) => tc.id)))
  }

  const deselectAllTestCases = () => {
    setSelectedTestCases(new Set())
  }

  const startSequentialExecution = () => {
    if (selectedTestCases.size === 0) {
      alert("Please select test cases to run")
      return
    }

    if (devices.length === 0) {
      alert("❌ No active devices found. Please connect a device or start an emulator.")
      return
    }

    const selectedTestCasesList = testCases.filter((tc) => selectedTestCases.has(tc.id))
    const totalSteps = selectedTestCasesList.reduce((sum, tc) => {
      const steps = typeof tc.steps === "string" ? JSON.parse(tc.steps) : tc.steps || []
      return sum + steps.length
    }, 0)

    const confirmed = confirm(
      `🚀 Run ${selectedTestCases.size} test cases ONE BY ONE with Arabic-Enhanced WebDriverIO?\n\n` +
        `📊 Details:\n` +
        `• Test Cases: ${selectedTestCases.size}\n` +
        `• Total Steps: ${totalSteps}\n` +
        `• Device: ${devices[0].name}\n` +
        `• Runner: Arabic-Enhanced WebDriverIO + Appium\n` +
        `• Execution: ONE BY ONE with result display\n` +
        `• Delay Between Tests: 5 seconds\n` +
        `• Arabic Text Support: ✅ Enhanced\n` +
        `• Input Field Detection: ✅ Multiple Methods\n\n` +
        `Each test will complete and show results before starting the next one.`,
    )

    if (!confirmed) return

    setShowSequentialRunner(true)
  }

  const handleSequentialComplete = (executionData) => {
    console.log("🏁 Sequential execution completed:", executionData)

    alert(
      `✅ Sequential Execution Completed!\n\n` +
        `📊 Final Results:\n` +
        `• Total Tests: ${executionData.summary.total}\n` +
        `• Passed: ${executionData.summary.passed}\n` +
        `• Failed: ${executionData.summary.failed}\n` +
        `• Total Duration: ${Math.round(executionData.summary.duration / 1000)}s\n\n` +
        `🔍 All results are displayed above. Check the Test Results tab for detailed analysis!`,
    )

    setShowSequentialRunner(false)
    setSelectedTestCases(new Set())
    fetchTestCases() // Refresh to show updated test runs
  }

  const handleSequentialCancel = () => {
    setShowSequentialRunner(false)
  }

  // ... rest of the functions remain the same ...

  const fetchTestCases = async () => {
    if (!selectedProject?.id) {
      console.log("No project ID available")
      return
    }

    setLoading(true)
    setError(null)

    try {
      console.log("Fetching test cases for project:", selectedProject.id)
      const url = `/api/test-cases?projectId=${selectedProject.id}`
      console.log("Fetching from URL:", url)

      const response = await fetch(url)
      console.log("Response status:", response.status)

      if (!response.ok) {
        const errorText = await response.text()
        console.error("Response error:", errorText)
        throw new Error(`HTTP ${response.status}: ${errorText}`)
      }

      const data = await response.json()
      console.log("Response data:", data)

      if (data.success) {
        setTestCases(data.testCases || [])
        console.log("Test cases set:", data.testCases?.length || 0)
      } else {
        throw new Error(data.error || "Failed to fetch test cases")
      }
    } catch (error) {
      console.error("Error fetching test cases:", error)
      setError("Failed to load test cases: " + error.message)
      setTestCases([])
    } finally {
      setLoading(false)
    }
  }

  const fetchProjectApps = async () => {
    if (!selectedProject?.id) return

    try {
      console.log("Fetching apps for project:", selectedProject.id)
      const response = await fetch(`/api/projects/${selectedProject.id}`)

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }

      const data = await response.json()

      if (data.success) {
        setApps(data.project.apps || [])
        console.log("Apps set:", data.project.apps?.length || 0)
      } else {
        console.error("Error fetching apps:", data.error)
        setApps([])
      }
    } catch (error) {
      console.error("Error fetching apps:", error)
      setApps([])
    }
  }

  const fetchDevices = async () => {
    try {
      const response = await fetch("/api/devices")

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }

      const data = await response.json()

      if (data.success) {
        // Only show connected/active devices for test execution
        const activeDevices = (data.devices || []).filter(
          (device) => device.status === "connected" || device.status === "online",
        )
        setDevices(activeDevices)
        console.log("Active devices set:", activeDevices.length)
        console.log(
          "Device details:",
          activeDevices.map((d) => ({ id: d.id, deviceId: d.deviceId, name: d.name })),
        )
      } else {
        console.error("Error fetching devices:", data.error)
        setDevices([])
      }
    } catch (error) {
      console.error("Error fetching devices:", error)
      setDevices([])
    }
  }

  const addStep = () => {
    if (newStep.action && newStep.target) {
      const updatedSteps = isEditing
        ? [...(editingTestCase?.steps || []), { ...newStep, id: Date.now() }]
        : [...currentTestCase.steps, { ...newStep, id: Date.now() }]

      if (isEditing) {
        setEditingTestCase((prev) => ({
          ...prev,
          steps: updatedSteps,
        }))
      } else {
        setCurrentTestCase((prev) => ({
          ...prev,
          steps: updatedSteps,
        }))
      }

      setNewStep({ action: "", target: "", value: "", description: "" })
    }
  }

  const removeStep = (stepId) => {
    if (isEditing) {
      setEditingTestCase((prev) => ({
        ...prev,
        steps: (prev?.steps || []).filter((step) => step.id !== stepId),
      }))
    } else {
      setCurrentTestCase((prev) => ({
        ...prev,
        steps: prev.steps.filter((step) => step.id !== stepId),
      }))
    }
  }

  const saveTestCase = async () => {
    const testCaseToSave = isEditing ? editingTestCase : currentTestCase

    if (!testCaseToSave?.name || !testCaseToSave?.appId || !testCaseToSave?.steps?.length) {
      alert("Please provide a test case name, select an app, and add at least one step")
      return
    }

    setSaving(true)
    try {
      const url = isEditing ? `/api/test-cases/${testCaseToSave.id}` : "/api/test-cases"
      const method = isEditing ? "PUT" : "POST"

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: selectedProject.id,
          appId: testCaseToSave.appId,
          name: testCaseToSave.name,
          description: testCaseToSave.description,
          steps: testCaseToSave.steps,
        }),
      })

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`HTTP ${response.status}: ${errorText}`)
      }

      const data = await response.json()

      if (data.success) {
        if (isEditing) {
          setTestCases((prev) => prev.map((tc) => (tc.id === testCaseToSave.id ? data.testCase : tc)))
          setIsEditing(false)
          setEditingTestCase(null)
        } else {
          setTestCases((prev) => [data.testCase, ...prev])
          setCurrentTestCase({ name: "", description: "", appId: "", steps: [] })
          setIsCreating(false)
        }

        onTestCaseCreated?.()
        alert(isEditing ? "Test case updated successfully!" : "Test case created successfully!")
      } else {
        alert(`Error ${isEditing ? "updating" : "saving"} test case: ${data.error}`)
      }
    } catch (error) {
      console.error(`Error ${isEditing ? "updating" : "saving"} test case:`, error)
      alert(`Error ${isEditing ? "updating" : "saving"} test case: ${error.message}`)
    } finally {
      setSaving(false)
    }
  }

  const editTestCase = (testCase) => {
    // Parse steps if they're stored as a string
    const steps = typeof testCase.steps === "string" ? JSON.parse(testCase.steps) : testCase.steps || []

    setEditingTestCase({
      ...testCase,
      steps,
    })
    setIsEditing(true)
    setIsCreating(false)
  }

  const deleteTestCase = async (testCaseId) => {
    setIsDeleting(true)
    try {
      const response = await fetch(`/api/test-cases/${testCaseId}`, {
        method: "DELETE",
      })

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }

      const data = await response.json()

      if (data.success) {
        setTestCases((prev) => prev.filter((tc) => tc.id !== testCaseId))
        alert("Test case deleted successfully!")
      } else {
        alert("Error deleting test case: " + data.error)
      }
    } catch (error) {
      console.error("Error deleting test case:", error)
      alert("Error deleting test case: " + error.message)
    } finally {
      setIsDeleting(false)
      setDeleteConfirmOpen(false)
      setTestCaseToDelete(null)
    }
  }

  const confirmDeleteTestCase = (testCase) => {
    setTestCaseToDelete(testCase)
    setDeleteConfirmOpen(true)
  }

  const runTestCase = async (testCase, selectedDeviceId) => {
    if (!selectedDeviceId) {
      alert("Please select a device to run the test")
      return
    }

    if (!testCase?.id) {
      alert("Invalid test case - missing ID")
      return
    }

    if (!selectedProject?.id) {
      alert("No project selected")
      return
    }

    // Find the selected device to get both database ID and actual device ID
    const selectedDevice = devices.find((d) => d.id === selectedDeviceId)
    if (!selectedDevice) {
      alert("Selected device not found")
      return
    }

    console.log("🔍 Selected device details:", {
      databaseId: selectedDevice.id,
      deviceId: selectedDevice.deviceId,
      name: selectedDevice.name,
    })

    const testKey = `${testCase.id}-${selectedDeviceId}`
    setRunningTests((prev) => new Set([...prev, testKey]))

    try {
      console.log("🚀 Starting Arabic-Enhanced WebDriverIO test execution with parameters:", {
        testCaseId: testCase.id,
        deviceId: selectedDevice.id, // Use database ID for foreign key
        actualDeviceId: selectedDevice.deviceId, // Actual device ID for execution
        projectId: selectedProject.id,
        testCaseName: testCase.name,
        deviceName: selectedDevice.name,
      })

      const requestBody = {
        testCaseId: testCase.id,
        deviceId: selectedDevice.id, // Pass database ID for foreign key resolution
        projectId: selectedProject.id,
      }

      console.log("📝 Sending request body:", JSON.stringify(requestBody, null, 2))

      const response = await fetch("/api/test-runs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(requestBody),
      })

      console.log("📡 Response status:", response.status)

      if (!response.ok) {
        const errorText = await response.text()
        console.error("❌ Response error:", errorText)

        // Try to parse as JSON for better error details
        let errorDetails = errorText
        try {
          const errorJson = JSON.parse(errorText)
          errorDetails = errorJson.error || errorText
          if (errorJson.suggestion) {
            errorDetails += `\n\nSuggestion: ${errorJson.suggestion}`
          }
        } catch (parseError) {
          // Keep original error text if JSON parsing fails
        }

        throw new Error(errorDetails)
      }

      const data = await response.json()
      console.log("📊 Response data:", data)

      if (data.success) {
        alert(
          "✅ Arabic-Enhanced WebDriverIO test execution started successfully! Check the Test Runs tab for results.",
        )
        console.log("✅ Test run created:", data.testRun?.id)
      } else {
        alert("❌ Error starting test: " + data.error)
      }
    } catch (error) {
      console.error("❌ Error running test:", error)
      alert("❌ Error running test: " + error.message)
    } finally {
      setRunningTests((prev) => {
        const newSet = new Set(prev)
        newSet.delete(testKey)
        return newSet
      })
    }
  }

  useEffect(() => {
    if (selectedProject?.id) {
      console.log("Selected project changed:", selectedProject.id)
      fetchTestCases()
      fetchProjectApps()
    } else {
      console.log("No project selected, clearing data")
      setTestCases([])
      setApps([])
    }
  }, [selectedProject?.id])

  useEffect(() => {
    fetchDevices()
    const interval = setInterval(fetchDevices, 10000) // Refresh devices every 10 seconds
    return () => clearInterval(interval)
  }, [])

  if (!selectedProject) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <FolderOpen className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium mb-2">No Project Selected</h3>
          <p className="text-gray-600">Please select a project from the Projects tab to create test cases.</p>
        </CardContent>
      </Card>
    )
  }

  // Show Sequential Runner if active
  if (showSequentialRunner) {
    const selectedTestCasesList = testCases.filter((tc) => selectedTestCases.has(tc.id))
    return (
      <SequentialTestRunner
        testCases={selectedTestCasesList}
        devices={devices}
        selectedProject={selectedProject}
        onComplete={handleSequentialComplete}
        onCancel={handleSequentialCancel}
      />
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">Test Cases</h2>
          <p className="text-gray-600">
            Project: <span className="font-medium text-blue-600">{selectedProject.name}</span>
          </p>
          <div className="flex items-center gap-2 mt-2">
            <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-300">
              <Zap className="w-3 h-3 mr-1" />
              Powered by WebDriverIO + Appium
            </Badge>
            <Badge variant="outline" className="bg-green-50 text-green-700 border-green-300">
              <Globe className="w-3 h-3 mr-1" />
              Arabic Text Support
            </Badge>
            <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-300">
              <Settings className="w-3 h-3 mr-1" />
              Enhanced Input Detection
            </Badge>
          </div>
        </div>
        <div className="flex gap-2">
          {testCases.length > 0 && devices.length > 0 && (
            <Button onClick={startSequentialExecution} className="bg-green-600 hover:bg-green-700">
              <PlayCircle className="w-4 h-4 mr-2" />
              Run One by One (Arabic-Enhanced)
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={fetchTestCases} disabled={loading}>
            <RefreshCw className={`w-4 h-4 mr-1 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            onClick={() => {
              setIsCreating(true)
              setIsEditing(false)
              setEditingTestCase(null)
            }}
            disabled={isCreating || apps.length === 0}
          >
            <Plus className="w-4 h-4 mr-2" />
            Create Test Case
          </Button>
        </div>
      </div>

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded flex items-center">
          <AlertCircle className="h-5 w-5 mr-2" />
          {error}
          <Button variant="outline" size="sm" className="ml-auto" onClick={fetchTestCases}>
            Retry
          </Button>
        </div>
      )}

      {apps.length === 0 && !loading && (
        <Card>
          <CardContent className="p-8 text-center">
            <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">No Apps Available</h3>
            <p className="text-gray-600">Please upload an app file first to create test cases.</p>
          </CardContent>
        </Card>
      )}

      {/* Enhanced Device Status */}
      {devices.length === 0 ? (
        <Card className="border-yellow-200 bg-yellow-50">
          <CardContent className="p-4">
            <div className="flex items-center">
              <AlertCircle className="h-5 w-5 text-yellow-600 mr-2" />
              <div>
                <p className="text-yellow-800 font-medium">No Active Devices/Emulators</p>
                <p className="text-yellow-700 text-sm">
                  Start an Android emulator or connect a device to run Arabic-Enhanced WebDriverIO tests
                </p>
                <div className="mt-2 text-xs text-yellow-600">
                  <p>• Start an Android emulator from Android Studio</p>
                  <p>• Connect a physical device via USB with debugging enabled</p>
                  <p>
                    • Ensure Appium server is running: <code>appium server</code>
                  </p>
                  <p>• Tests will run ONE BY ONE with result display between each test</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-green-200 bg-green-50">
          <CardContent className="p-4">
            <div className="flex items-center">
              <CheckCircle className="h-5 w-5 text-green-600 mr-2" />
              <div>
                <p className="text-green-800 font-medium">
                  {devices.length} Active Device{devices.length > 1 ? "s" : ""} Ready for One-by-One Testing
                </p>
                <p className="text-green-700 text-sm">
                  All devices are validated and ready for sequential test execution with Arabic text support
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {devices.map((device) => (
                    <Badge key={device.id} variant="outline" className="text-green-700 border-green-300">
                      {device.type === "emulator" ? "📱" : "📲"} {device.name}
                      <span className="ml-1 text-xs">({device.deviceId})</span>
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="bg-white rounded-xl shadow-lg p-6 space-y-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1">
            <Input
              placeholder="Search test cases..."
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
              <SelectItem value="all">All Test Cases</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600">
              {selectedTestCases.size} of {filteredTestCases.length} selected
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={selectAllTestCases}>
                Select All
              </Button>
              <Button size="sm" variant="outline" onClick={deselectAllTestCases}>
                Deselect All
              </Button>
            </div>
          </div>

          <Button
            onClick={startSequentialExecution}
            disabled={selectedTestCases.size === 0 || devices.length === 0}
            className="bg-green-600 hover:bg-green-700"
          >
            <PlayCircle className="w-4 h-4 mr-2" />
            <Globe className="w-3 h-3 mr-1" />
            Run Selected One by One ({selectedTestCases.size})
          </Button>
        </div>

        {/* Sequential Execution Info */}
        {selectedTestCases.size > 0 && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <Clock className="h-4 w-4 text-blue-600" />
              <span className="font-medium text-blue-800">One-by-One Execution Preview</span>
              <Badge variant="outline" className="bg-green-50 text-green-700 border-green-300">
                Arabic Support
              </Badge>
            </div>
            <div className="text-sm text-blue-700 space-y-1">
              <p>
                • <strong>{selectedTestCases.size}</strong> test cases will run ONE BY ONE with result display
              </p>
              <p>
                • Each test will <strong>complete and show results</strong> before starting the next
              </p>
              <p>
                • <strong>5-second delays</strong> between tests to prevent interference
              </p>
              <p>• Enhanced Arabic text detection and Unicode keyboard support</p>
              <p>
                • Device: <strong>{devices[0]?.name || "No device selected"}</strong>
              </p>
              <p>• You can pause/resume execution at any time</p>
            </div>
          </div>
        )}
      </div>

      {/* Rest of the component remains the same... */}
      {loading ? (
        <div className="text-center py-8">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-blue-600" />
          <p className="mt-2 text-gray-600">Loading test cases...</p>
        </div>
      ) : filteredTestCases && filteredTestCases.length > 0 ? (
        <div className="grid gap-4">
          {filteredTestCases.map((testCase) => (
            <Card
              key={testCase.id}
              className={`${selectedTestCases.has(testCase.id) ? "ring-2 ring-blue-500 bg-blue-50" : ""}`}
            >
              <CardHeader>
                <div className="flex justify-between items-start">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={selectedTestCases.has(testCase.id)}
                      onChange={() => toggleTestCaseSelection(testCase.id)}
                      className="mt-1 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                    <div>
                      <CardTitle className="text-lg">{testCase.name}</CardTitle>
                      <CardDescription>{testCase.description}</CardDescription>
                      <div className="flex items-center gap-2 mt-2">
                        <Badge variant="outline">App: {testCase.app?.name || "Unknown"}</Badge>
                        <Badge variant="outline">{testCase.app?.platform?.toUpperCase() || "UNKNOWN"}</Badge>
                        <Badge variant="outline">
                          {Array.isArray(testCase.steps)
                            ? testCase.steps.length
                            : testCase.steps
                              ? JSON.parse(testCase.steps).length
                              : 0}{" "}
                          steps
                        </Badge>
                        <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-300">
                          <Globe className="w-3 h-3 mr-1" />
                          Arabic Enhanced
                        </Badge>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => editTestCase(testCase)}>
                      <Edit className="w-4 h-4 mr-1" />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => confirmDeleteTestCase(testCase)}
                      className="text-red-500 hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4 mr-1" />
                      Delete
                    </Button>
                    {devices.length > 0 ? (
                      <Select onValueChange={(deviceId) => runTestCase(testCase, deviceId)}>
                        <SelectTrigger className="w-48">
                          <SelectValue placeholder="Run Individual Test" />
                        </SelectTrigger>
                        <SelectContent>
                          {devices.map((device) => (
                            <SelectItem key={device.id} value={device.id}>
                              <div className="flex items-center gap-2">
                                {device.type === "emulator" ? (
                                  <Monitor className="h-4 w-4" />
                                ) : (
                                  <Smartphone className="h-4 w-4" />
                                )}
                                <span>{device.name}</span>
                                <Badge variant="outline" className="text-xs">
                                  <Globe className="w-3 h-3 mr-1" />
                                  Arabic
                                </Badge>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Button size="sm" variant="outline" disabled>
                        <Play className="w-4 h-4 mr-1" />
                        No devices available
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Test Steps (executed with Arabic-Enhanced WebDriverIO):</Label>
                  {(Array.isArray(testCase.steps)
                    ? testCase.steps
                    : testCase.steps
                      ? JSON.parse(testCase.steps)
                      : []
                  ).map((step, index) => (
                    <div key={index} className="flex items-center gap-2 p-2 bg-gray-50 rounded">
                      <Badge variant="outline">{index + 1}</Badge>
                      <span className="text-sm">
                        <strong>{step.action}</strong> on "{step.target}"{step.value && ` with "${step.value}"`}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="p-8 text-center">
            <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">No Test Cases</h3>
            <p className="text-gray-600">
              Create your first test case to start testing with Arabic-Enhanced WebDriverIO.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Create/Edit Test Case Form - keeping the same as before */}
      {(isCreating || isEditing) && (
        <Card>
          <CardHeader>
            <CardTitle>{isEditing ? "Edit Test Case" : "Create New Test Case"}</CardTitle>
            <CardDescription>
              {isEditing
                ? "Update your test case"
                : "Build your test case step by step (will execute with Arabic-Enhanced WebDriverIO + Appium)"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="testName">Test Case Name</Label>
                <Input
                  id="testName"
                  value={isEditing ? editingTestCase?.name || "" : currentTestCase.name}
                  onChange={(e) => {
                    if (isEditing) {
                      setEditingTestCase((prev) => ({ ...prev, name: e.target.value }))
                    } else {
                      setCurrentTestCase((prev) => ({ ...prev, name: e.target.value }))
                    }
                  }}
                  placeholder="e.g., Login Test"
                />
              </div>
              <div>
                <Label htmlFor="appSelect">Select App</Label>
                <Select
                  value={isEditing ? editingTestCase?.appId || "" : currentTestCase.appId}
                  onValueChange={(value) => {
                    if (isEditing) {
                      setEditingTestCase((prev) => ({ ...prev, appId: value }))
                    } else {
                      setCurrentTestCase((prev) => ({ ...prev, appId: value }))
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select an app" />
                  </SelectTrigger>
                  <SelectContent>
                    {apps.map((app) => (
                      <SelectItem key={app.id} value={app.id}>
                        {app.name} ({app.platform})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="testDescription">Description</Label>
              <Textarea
                id="testDescription"
                value={isEditing ? editingTestCase?.description || "" : currentTestCase.description}
                onChange={(e) => {
                  if (isEditing) {
                    setEditingTestCase((prev) => ({ ...prev, description: e.target.value }))
                  } else {
                    setCurrentTestCase((prev) => ({ ...prev, description: e.target.value }))
                  }
                }}
                placeholder="Brief description of the test"
                rows={3}
              />
            </div>

            {/* Add Step Form */}
            <div className="border rounded-lg p-4 space-y-4">
              <h4 className="font-medium flex items-center gap-2">
                Add Test Step
                <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-300">
                  <Globe className="w-3 h-3 mr-1" />
                  Arabic Enhanced
                </Badge>
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <Label>Action</Label>
                  <Select
                    value={newStep.action}
                    onValueChange={(value) => setNewStep((prev) => ({ ...prev, action: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select action" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="tap">Tap</SelectItem>
                      <SelectItem value="type">Type Text</SelectItem>
                      <SelectItem value="swipe">Swipe</SelectItem>
                      <SelectItem value="wait">Wait</SelectItem>
                      <SelectItem value="verify">Verify Text</SelectItem>
                      <SelectItem value="screenshot">Take Screenshot</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Target Element</Label>
                  <Input
                    value={newStep.target}
                    onChange={(e) => setNewStep((prev) => ({ ...prev, target: e.target.value }))}
                    placeholder="Element ID or text (Arabic supported)"
                  />
                </div>
                <div>
                  <Label>Value (optional)</Label>
                  <Input
                    value={newStep.value}
                    onChange={(e) => setNewStep((prev) => ({ ...prev, value: e.target.value }))}
                    placeholder="Text to type or verify (Arabic supported)"
                  />
                </div>
                <div className="flex items-end">
                  <Button onClick={addStep} className="w-full">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Step
                  </Button>
                </div>
              </div>
            </div>

            {/* Current Steps */}
            {((isEditing ? editingTestCase?.steps : currentTestCase.steps) || []).length > 0 && (
              <div className="space-y-2">
                <Label>Test Steps (will execute with Arabic-Enhanced WebDriverIO):</Label>
                {((isEditing ? editingTestCase?.steps : currentTestCase.steps) || []).map((step, index) => (
                  <div key={step.id} className="flex items-center justify-between p-3 bg-blue-50 rounded">
                    <div className="flex items-center gap-2">
                      <Badge>{index + 1}</Badge>
                      <span>
                        <strong>{step.action}</strong> on "{step.target}"{step.value && ` with "${step.value}"`}
                      </span>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => removeStep(step.id)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex gap-2">
              <Button onClick={saveTestCase} disabled={isSaving}>
                <Save className="w-4 h-4 mr-2" />
                {isSaving
                  ? isEditing
                    ? "Updating..."
                    : "Saving..."
                  : isEditing
                    ? "Update Test Case"
                    : "Save Test Case"}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setIsCreating(false)
                  setIsEditing(false)
                  setEditingTestCase(null)
                }}
              >
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Test Case</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete the test case "{testCaseToDelete?.name}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => deleteTestCase(testCaseToDelete?.id)} disabled={isDeleting}>
              {isDeleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
