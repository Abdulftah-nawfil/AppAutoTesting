"use client"

import { useState } from "react"

export default function CustomPipelineManager() {
  const [currentStep, setCurrentStep] = useState(1)
  const [uploadedFile, setUploadedFile] = useState(null)
  const [userPrompt, setUserPrompt] = useState("")
  const [extractedUI, setExtractedUI] = useState(null)
  const [generatedTests, setGeneratedTests] = useState(null)
  const [testResults, setTestResults] = useState(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [currentProcess, setCurrentProcess] = useState("")
  const [logs, setLogs] = useState([])

  const addLog = (message, type = "info") => {
    setLogs((prev) => [
      ...prev,
      {
        timestamp: new Date().toLocaleTimeString(),
        message,
        type,
      },
    ])
  }

  const handleFileUpload = (e) => {
    const file = e.target.files[0]
    if (file && (file.name.endsWith(".apk") || file.name.endsWith(".ipa"))) {
      setUploadedFile(file)
      addLog(`File uploaded: ${file.name}`, "success")
    } else {
      alert("Please upload a .apk or .ipa file")
    }
  }

  const runUIExtraction = async () => {
    if (!uploadedFile) {
      alert("Please upload a file first")
      return
    }

    setIsProcessing(true)
    setCurrentProcess("Extracting UI Structure")
    addLog("Starting UI extraction pipeline...", "info")

    try {
      const formData = new FormData()
      formData.append("file", uploadedFile)
      formData.append("userPrompt", userPrompt)

      // Call the enhanced extraction API
      const response = await fetch("/api/extract-ui-pipeline", {
        method: "POST",
        body: formData,
      })

      const data = await response.json()

      if (data.success) {
        setExtractedUI(data)
        setCurrentStep(3)
        addLog(`UI extraction completed: ${data.uiStructure.elementCount} elements found`, "success")
        addLog(`JSON saved to: ${data.jsonFilePath}`, "info")
      } else {
        throw new Error(data.error)
      }
    } catch (error) {
      addLog(`UI extraction failed: ${error.message}`, "error")
      alert(`Error: ${error.message}`)
    } finally {
      setIsProcessing(false)
      setCurrentProcess("")
    }
  }

  const runTestGeneration = async () => {
    if (!extractedUI || !userPrompt.trim()) {
      alert("Please complete UI extraction and provide test requirements")
      return
    }

    setIsProcessing(true)
    setCurrentProcess("Generating AI Test Cases")
    addLog("Sending UI structure to Google AI for test generation...", "info")

    try {
      const response = await fetch("/api/generate-ai-tests-pipeline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uiStructure: extractedUI.uiStructure,
          appInfo: extractedUI.appInfo,
          userPrompt: userPrompt.trim(),
          extractionId: extractedUI.extractionId,
        }),
      })

      const data = await response.json()

      if (data.success) {
        setGeneratedTests(data)
        setCurrentStep(4)
        addLog(`AI generated ${data.testCases.length} test cases`, "success")
        addLog(`Test coverage: ${data.analysis?.coverageAreas?.join(", ")}`, "info")
      } else {
        throw new Error(data.error)
      }
    } catch (error) {
      addLog(`Test generation failed: ${error.message}`, "error")
      alert(`Error: ${error.message}`)
    } finally {
      setIsProcessing(false)
      setCurrentProcess("")
    }
  }

  const runTestExecution = async () => {
    if (!generatedTests) {
      alert("Please generate tests first")
      return
    }

    setIsProcessing(true)
    setCurrentProcess("Executing Tests on Device")
    addLog("Starting test execution on real device...", "info")

    try {
      const response = await fetch("/api/execute-tests-pipeline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          testCases: generatedTests.testCases,
          appInfo: extractedUI.appInfo,
          deviceInfo: extractedUI.deviceInfo,
          extractionId: extractedUI.extractionId,
        }),
      })

      const data = await response.json()

      if (data.success) {
        setTestResults(data)
        setCurrentStep(5)
        addLog(`Test execution completed: ${data.summary.passed} passed, ${data.summary.failed} failed`, "success")
      } else {
        throw new Error(data.error)
      }
    } catch (error) {
      addLog(`Test execution failed: ${error.message}`, "error")
      alert(`Error: ${error.message}`)
    } finally {
      setIsProcessing(false)
      setCurrentProcess("")
    }
  }

  const resetPipeline = () => {
    setCurrentStep(1)
    setUploadedFile(null)
    setUserPrompt("")
    setExtractedUI(null)
    setGeneratedTests(null)
    setTestResults(null)
    setLogs([])
    addLog("Pipeline reset", "info")
  }

  const downloadResults = (type) => {
    let data, filename

    switch (type) {
      case "ui-structure":
        data = JSON.stringify(extractedUI, null, 2)
        filename = `ui_structure_${extractedUI.extractionId}.json`
        break
      case "test-cases":
        data = JSON.stringify(generatedTests, null, 2)
        filename = `test_cases_${extractedUI.extractionId}.json`
        break
      case "test-results":
        data = JSON.stringify(testResults, null, 2)
        filename = `test_results_${extractedUI.extractionId}.json`
        break
      default:
        return
    }

    const blob = new Blob([data], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const steps = [
    { id: 1, title: "Upload App", description: "Upload APK or IPA file" },
    { id: 2, title: "Configure Tests", description: "Define test requirements" },
    { id: 3, title: "Extract UI", description: "Extract real UI structure" },
    { id: 4, title: "Generate Tests", description: "AI generates test cases" },
    { id: 5, title: "Execute Tests", description: "Run tests on device" },
  ]

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">Custom Mobile Test Automation Pipeline</h1>
        <p className="text-lg text-gray-600">UIAutomator (Android) + XCUITest (iOS) + Google AI</p>
      </div>

      {/* Progress Steps */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <div className="flex items-center justify-between mb-6">
          {steps.map((step, index) => (
            <div key={step.id} className="flex items-center">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold ${
                  currentStep >= step.id ? "bg-blue-600 text-white" : "bg-gray-200 text-gray-600"
                }`}
              >
                {step.id}
              </div>
              <div className="ml-3 text-left">
                <p className="font-medium text-gray-900">{step.title}</p>
                <p className="text-sm text-gray-500">{step.description}</p>
              </div>
              {index < steps.length - 1 && (
                <div className={`w-16 h-1 mx-4 ${currentStep > step.id ? "bg-blue-600" : "bg-gray-200"}`} />
              )}
            </div>
          ))}
        </div>

        {isProcessing && (
          <div className="text-center py-4">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
            <p className="text-gray-700">{currentProcess}</p>
          </div>
        )}
      </div>

      {/* Step 1: Upload */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <h2 className="text-xl font-semibold mb-4">Step 1: Upload Mobile App</h2>

        <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
          <input type="file" accept=".apk,.ipa" onChange={handleFileUpload} className="hidden" id="file-upload" />
          <label htmlFor="file-upload" className="cursor-pointer">
            <svg className="mx-auto h-12 w-12 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
              />
            </svg>
            <p className="text-lg font-medium text-gray-900">Upload APK or IPA file</p>
            <p className="text-gray-500">Support for Android (.apk) and iOS (.ipa)</p>
          </label>
        </div>

        {uploadedFile && (
          <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-green-900">✓ {uploadedFile.name}</p>
                <p className="text-green-700 text-sm">
                  {(uploadedFile.size / 1024 / 1024).toFixed(2)} MB •{" "}
                  {uploadedFile.name.endsWith(".apk") ? "Android" : "iOS"} App
                </p>
              </div>
              <button onClick={() => setUploadedFile(null)} className="text-red-500 hover:text-red-700">
                Remove
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Step 2: Configure */}
      {uploadedFile && (
        <div className="bg-white rounded-xl shadow-lg p-6">
          <h2 className="text-xl font-semibold mb-4">Step 2: Configure Test Requirements</h2>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Test Requirements (AI Prompt)</label>
              <textarea
                value={userPrompt}
                onChange={(e) => setUserPrompt(e.target.value)}
                placeholder="Describe what you want to test:
• Test login functionality with valid/invalid credentials
• Test form validation and error handling  
• Test navigation between screens
• Test core app features and user flows
• Test UI responsiveness and accessibility"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                rows={6}
              />
            </div>

            <button
              onClick={() => setCurrentStep(3)}
              disabled={!userPrompt.trim()}
              className="w-full py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Continue to UI Extraction
            </button>
          </div>
        </div>
      )}

      {/* Step 3: UI Extraction */}
      {currentStep >= 3 && (
        <div className="bg-white rounded-xl shadow-lg p-6">
          <h2 className="text-xl font-semibold mb-4">Step 3: Extract UI Structure</h2>

          {!extractedUI ? (
            <div className="text-center space-y-4">
              <p className="text-gray-600 mb-4">
                Using {uploadedFile?.name.endsWith(".apk") ? "UIAutomator" : "XCUITest"} to extract real UI structure
              </p>
              <button
                onClick={runUIExtraction}
                disabled={isProcessing}
                className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
              >
                {isProcessing ? "Extracting..." : "Extract UI Structure"}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                <h3 className="font-semibold text-green-900 mb-2">✓ UI Structure Extracted</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <strong>Elements:</strong> {extractedUI.uiStructure.elementCount}
                  </div>
                  <div>
                    <strong>Interactive:</strong> {extractedUI.uiStructure.interactiveElementCount}
                  </div>
                  <div>
                    <strong>Screens:</strong> {extractedUI.uiStructure.totalScreensFound}
                  </div>
                  <div>
                    <strong>Platform:</strong> {extractedUI.platform}
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => downloadResults("ui-structure")}
                  className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Download UI JSON
                </button>
                <button
                  onClick={runTestGeneration}
                  disabled={isProcessing}
                  className="px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
                >
                  Generate AI Tests
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Step 4: Test Generation */}
      {generatedTests && (
        <div className="bg-white rounded-xl shadow-lg p-6">
          <h2 className="text-xl font-semibold mb-4">Step 4: AI Generated Test Cases</h2>

          <div className="space-y-4">
            <div className="p-4 bg-purple-50 border border-purple-200 rounded-lg">
              <h3 className="font-semibold text-purple-900 mb-2">✓ Tests Generated</h3>
              <p className="text-purple-800">
                {generatedTests.testCases.length} test cases generated covering{" "}
                {generatedTests.analysis?.coverageAreas?.length || 0} areas
              </p>
            </div>

            <div className="grid gap-3">
              {generatedTests.testCases.map((test, index) => (
                <div key={test.id} className="p-3 border border-gray-200 rounded-lg">
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-medium">{test.title}</h4>
                      <p className="text-sm text-gray-600">{test.description}</p>
                      <span
                        className={`inline-block px-2 py-1 rounded text-xs mt-2 ${
                          test.priority === "High"
                            ? "bg-red-100 text-red-800"
                            : test.priority === "Medium"
                              ? "bg-yellow-100 text-yellow-800"
                              : "bg-green-100 text-green-800"
                        }`}
                      >
                        {test.priority} Priority
                      </span>
                    </div>
                    <span className="text-xs text-gray-500">{test.realElements?.length || 0} real elements</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => downloadResults("test-cases")}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Download Tests JSON
              </button>
              <button
                onClick={runTestExecution}
                disabled={isProcessing}
                className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
              >
                Execute Tests
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Step 5: Test Results */}
      {testResults && (
        <div className="bg-white rounded-xl shadow-lg p-6">
          <h2 className="text-xl font-semibold mb-4">Step 5: Test Execution Results</h2>

          <div className="space-y-4">
            <div className="grid grid-cols-4 gap-4">
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg text-center">
                <div className="text-2xl font-bold text-blue-600">{testResults.summary.totalTests}</div>
                <div className="text-sm text-blue-800">Total Tests</div>
              </div>
              <div className="p-4 bg-green-50 border border-green-200 rounded-lg text-center">
                <div className="text-2xl font-bold text-green-600">{testResults.summary.passed}</div>
                <div className="text-sm text-green-800">Passed</div>
              </div>
              <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-center">
                <div className="text-2xl font-bold text-red-600">{testResults.summary.failed}</div>
                <div className="text-sm text-red-800">Failed</div>
              </div>
              <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg text-center">
                <div className="text-2xl font-bold text-yellow-600">{testResults.summary.errors}</div>
                <div className="text-sm text-yellow-800">Errors</div>
              </div>
            </div>

            <div className="space-y-2">
              {testResults.results.map((result, index) => (
                <div
                  key={index}
                  className={`p-3 border rounded-lg ${
                    result.status === "passed"
                      ? "border-green-200 bg-green-50"
                      : result.status === "failed"
                        ? "border-red-200 bg-red-50"
                        : "border-yellow-200 bg-yellow-50"
                  }`}
                >
                  <div className="flex justify-between items-center">
                    <span className="font-medium">{result.title}</span>
                    <span
                      className={`px-2 py-1 rounded text-xs font-medium ${
                        result.status === "passed"
                          ? "bg-green-100 text-green-800"
                          : result.status === "failed"
                            ? "bg-red-100 text-red-800"
                            : "bg-yellow-100 text-yellow-800"
                      }`}
                    >
                      {result.status.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 mt-1">{result.message}</p>
                  <p className="text-xs text-gray-500">Duration: {result.duration}ms</p>
                </div>
              ))}
            </div>

            <button
              onClick={() => downloadResults("test-results")}
              className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Download Results JSON
            </button>
          </div>
        </div>
      )}

      {/* Logs */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <h2 className="text-xl font-semibold mb-4">Pipeline Logs</h2>

        <div className="bg-gray-900 rounded-lg p-4 h-64 overflow-y-auto">
          {logs.map((log, index) => (
            <div
              key={index}
              className={`text-sm font-mono ${
                log.type === "error" ? "text-red-400" : log.type === "success" ? "text-green-400" : "text-gray-300"
              }`}
            >
              <span className="text-gray-500">[{log.timestamp}]</span> {log.message}
            </div>
          ))}
        </div>
      </div>

      {/* Reset */}
      <div className="text-center">
        <button
          onClick={resetPipeline}
          className="px-6 py-3 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
        >
          Reset Pipeline
        </button>
      </div>
    </div>
  )
}
