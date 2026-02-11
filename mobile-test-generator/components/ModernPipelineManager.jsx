"use client"

import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"

export default function ModernPipelineManager() {
  const [currentStep, setCurrentStep] = useState(1)
  const [uploadedFile, setUploadedFile] = useState(null)
  const [userPrompt, setUserPrompt] = useState("")
  const [extractedUI, setExtractedUI] = useState(null)
  const [generatedTests, setGeneratedTests] = useState(null)
  const [testResults, setTestResults] = useState(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [currentProcess, setCurrentProcess] = useState("")
  const [logs, setLogs] = useState([])
  const [systemRequirements, setSystemRequirements] = useState(null)
  const [isDragOver, setIsDragOver] = useState(false)

  useEffect(() => {
    checkSystemRequirements()
  }, [])

  const checkSystemRequirements = async () => {
    try {
      const response = await fetch("/api/system-check")
      const data = await response.json()
      setSystemRequirements(data.requirements)
    } catch (error) {
      console.error("Failed to check system requirements:", error)
    }
  }

  const addLog = (message, type = "info") => {
    setLogs((prev) => [
      ...prev,
      {
        id: Date.now(),
        timestamp: new Date().toLocaleTimeString(),
        message,
        type,
      },
    ])
  }

  const handleFileUpload = (file) => {
    if (file && (file.name.endsWith(".apk") || file.name.endsWith(".ipa"))) {
      setUploadedFile(file)
      addLog(`File uploaded: ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)`, "success")
      setCurrentStep(2)
    } else {
      addLog("Invalid file type. Please upload a .apk or .ipa file", "error")
    }
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragOver(false)
    const file = e.dataTransfer.files[0]
    handleFileUpload(file)
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    setIsDragOver(true)
  }

  const handleDragLeave = (e) => {
    e.preventDefault()
    setIsDragOver(false)
  }

  const runUIExtraction = async () => {
    if (!uploadedFile) {
      addLog("Please upload a file first", "error")
      return
    }

    setIsProcessing(true)
    setCurrentProcess("Extracting UI Structure")
    addLog("Starting UI extraction pipeline...", "info")

    try {
      const formData = new FormData()
      formData.append("file", uploadedFile)
      formData.append("userPrompt", userPrompt)

      const response = await fetch("/api/extract-ui-pipeline", {
        method: "POST",
        body: formData,
      })

      const data = await response.json()

      if (data.success) {
        setExtractedUI(data)
        setCurrentStep(4)
        addLog(`UI extraction completed: ${data.uiStructure.elementCount} elements found`, "success")
        addLog(`JSON saved to: ${data.jsonFilePath}`, "info")
      } else {
        throw new Error(data.error)
      }
    } catch (error) {
      addLog(`UI extraction failed: ${error.message}`, "error")
    } finally {
      setIsProcessing(false)
      setCurrentProcess("")
    }
  }

  const runTestGeneration = async () => {
    if (!extractedUI || !userPrompt.trim()) {
      addLog("Please complete UI extraction and provide test requirements", "error")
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
        setCurrentStep(5)
        addLog(`AI generated ${data.testCases.length} test cases`, "success")
      } else {
        throw new Error(data.error)
      }
    } catch (error) {
      addLog(`Test generation failed: ${error.message}`, "error")
    } finally {
      setIsProcessing(false)
      setCurrentProcess("")
    }
  }

  const runTestExecution = async () => {
    if (!generatedTests) {
      addLog("Please generate tests first", "error")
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
        setCurrentStep(6)
        addLog(`Test execution completed: ${data.summary.passed} passed, ${data.summary.failed} failed`, "success")
      } else {
        throw new Error(data.error)
      }
    } catch (error) {
      addLog(`Test execution failed: ${error.message}`, "error")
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
    { id: 1, title: "Upload", description: "Upload your mobile app", icon: "📱" },
    { id: 2, title: "Configure", description: "Define test requirements", icon: "⚙️" },
    { id: 3, title: "Extract", description: "Extract UI structure", icon: "🔍" },
    { id: 4, title: "Generate", description: "AI generates tests", icon: "🤖" },
    { id: 5, title: "Execute", description: "Run tests on device", icon: "🚀" },
    { id: 6, title: "Results", description: "View test results", icon: "📊" },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-12">
          <h1 className="text-5xl font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-indigo-600 bg-clip-text text-transparent mb-4">
            Mobile Test Automation Pipeline
          </h1>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto">
            Advanced UI extraction with UIAutomator & XCUITest, powered by Google AI for intelligent test generation
          </p>
        </motion.div>

        {/* System Requirements */}
        {systemRequirements && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 p-6 mb-8"
          >
            <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
              <span className="w-2 h-2 bg-green-500 rounded-full mr-3"></span>
              System Requirements
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {Object.entries(systemRequirements).map(([tool, available]) => (
                <div
                  key={tool}
                  className={`flex items-center space-x-2 p-3 rounded-lg ${
                    available ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700"
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${available ? "bg-green-500" : "bg-amber-500"}`}></span>
                  <span className="font-medium">{tool}</span>
                  <span className="text-sm">{available ? "✓" : "⚠️"}</span>
                </div>
              ))}
            </div>

            {!systemRequirements.androidSdk && (
              <div className="mt-4 space-y-3">
                <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <p className="text-blue-800 text-sm">
                    <strong>✨ Manual Mode Active:</strong> The system will extract APK info using alternative methods.
                    <br />
                    <span className="text-blue-600">
                      This works fine for basic testing, but installing Android SDK provides better accuracy.
                    </span>
                  </p>
                </div>

                <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
                  <p className="text-amber-800 text-sm">
                    <strong>🔧 For Full Features:</strong> Install Android SDK for complete APK analysis:
                  </p>
                  <div className="mt-2 space-y-1">
                    <code className="bg-amber-100 px-2 py-1 rounded text-xs block">
                      # macOS with Homebrew brew install android-platform-tools
                    </code>
                    <code className="bg-amber-100 px-2 py-1 rounded text-xs block">
                      # Or download Android Studio and add to PATH export PATH=$PATH:$ANDROID_HOME/build-tools/latest
                    </code>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* Progress Steps */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 p-8 mb-8"
        >
          <div className="flex items-center justify-between">
            {steps.map((step, index) => (
              <div key={step.id} className="flex items-center">
                <motion.div
                  initial={{ scale: 0.8 }}
                  animate={{ scale: currentStep >= step.id ? 1.1 : 1 }}
                  className={`relative w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-bold transition-all duration-300 ${
                    currentStep >= step.id
                      ? "bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-lg"
                      : "bg-gray-100 text-gray-400"
                  }`}
                >
                  {step.icon}
                  {currentStep > step.id && (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      className="absolute -top-1 -right-1 w-6 h-6 bg-green-500 rounded-full flex items-center justify-center"
                    >
                      <span className="text-white text-xs">✓</span>
                    </motion.div>
                  )}
                </motion.div>
                <div className="ml-4 text-left">
                  <p className="font-semibold text-gray-900">{step.title}</p>
                  <p className="text-sm text-gray-500">{step.description}</p>
                </div>
                {index < steps.length - 1 && (
                  <div
                    className={`w-20 h-1 mx-6 rounded-full transition-all duration-500 ${
                      currentStep > step.id ? "bg-gradient-to-r from-blue-500 to-purple-600" : "bg-gray-200"
                    }`}
                  />
                )}
              </div>
            ))}
          </div>

          {isProcessing && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-8">
              <div className="relative">
                <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-200 border-t-blue-600 mx-auto mb-4"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-6 h-6 bg-blue-600 rounded-full animate-pulse"></div>
                </div>
              </div>
              <p className="text-lg font-medium text-gray-700">{currentProcess}</p>
              <div className="w-64 h-2 bg-gray-200 rounded-full mx-auto mt-4 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-blue-500 to-purple-600 rounded-full animate-pulse"></div>
              </div>
            </motion.div>
          )}
        </motion.div>

        {/* Step 1: Upload */}
        <AnimatePresence>
          {currentStep >= 1 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 p-8 mb-8"
            >
              <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center">
                <span className="w-8 h-8 bg-gradient-to-r from-blue-500 to-purple-600 rounded-lg flex items-center justify-center text-white mr-3">
                  📱
                </span>
                Upload Mobile App
              </h2>

              <div
                className={`border-2 border-dashed rounded-2xl p-12 text-center transition-all duration-300 ${
                  isDragOver
                    ? "border-blue-400 bg-blue-50"
                    : uploadedFile
                      ? "border-green-400 bg-green-50"
                      : "border-gray-300 bg-gray-50 hover:border-blue-400 hover:bg-blue-50"
                }`}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
              >
                <input
                  type="file"
                  accept=".apk,.ipa"
                  onChange={(e) => handleFileUpload(e.target.files[0])}
                  className="hidden"
                  id="file-upload"
                />
                <label htmlFor="file-upload" className="cursor-pointer">
                  <motion.div
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="flex flex-col items-center"
                  >
                    <div className="w-20 h-20 bg-gradient-to-r from-blue-500 to-purple-600 rounded-2xl flex items-center justify-center mb-6">
                      <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                        />
                      </svg>
                    </div>
                    <p className="text-2xl font-bold text-gray-900 mb-2">
                      {uploadedFile ? "File Uploaded!" : "Drop your app here"}
                    </p>
                    <p className="text-gray-600 mb-4">
                      {uploadedFile ? uploadedFile.name : "Support for Android (.apk) and iOS (.ipa) files"}
                    </p>
                    {!uploadedFile && (
                      <div className="px-6 py-3 bg-gradient-to-r from-blue-500 to-purple-600 text-white rounded-xl font-medium hover:shadow-lg transition-shadow">
                        Choose File
                      </div>
                    )}
                  </motion.div>
                </label>
              </div>

              {uploadedFile && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="mt-6 p-6 bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-2xl"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <div className="w-12 h-12 bg-green-500 rounded-xl flex items-center justify-center">
                        <span className="text-white text-xl">{uploadedFile.name.endsWith(".apk") ? "🤖" : "🍎"}</span>
                      </div>
                      <div>
                        <p className="font-bold text-green-900">{uploadedFile.name}</p>
                        <p className="text-green-700">
                          {(uploadedFile.size / 1024 / 1024).toFixed(2)} MB •{" "}
                          {uploadedFile.name.endsWith(".apk") ? "Android" : "iOS"} App
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setUploadedFile(null)}
                      className="px-4 py-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      Remove
                    </button>
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Step 2: Configure */}
        <AnimatePresence>
          {currentStep >= 2 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 p-8 mb-8"
            >
              <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center">
                <span className="w-8 h-8 bg-gradient-to-r from-purple-500 to-pink-600 rounded-lg flex items-center justify-center text-white mr-3">
                  ⚙️
                </span>
                Configure Test Requirements
              </h2>

              <div className="space-y-6">
                <div>
                  <label className="block text-lg font-semibold text-gray-700 mb-3">
                    What would you like to test? (AI Prompt)
                  </label>
                  <textarea
                    value={userPrompt}
                    onChange={(e) => setUserPrompt(e.target.value)}
                    placeholder="Describe your testing requirements in detail:

• Test login functionality with valid/invalid credentials
• Verify form validation and error handling  
• Test navigation between screens and user flows
• Check core app features and functionality
• Test UI responsiveness and accessibility
• Validate data input and processing
• Test error scenarios and edge cases"
                    className="w-full px-6 py-4 border-2 border-gray-200 rounded-2xl focus:ring-4 focus:ring-blue-100 focus:border-blue-500 transition-all resize-none text-gray-700 placeholder-gray-400"
                    rows={8}
                  />
                  <div className="flex justify-between items-center mt-2">
                    <p className="text-sm text-gray-500">
                      {userPrompt.length} characters • Be specific for better AI test generation
                    </p>
                    <div className="flex space-x-2">
                      <button
                        onClick={() =>
                          setUserPrompt(
                            "Test the complete user authentication flow including login, registration, and password reset functionality. Verify form validation, error handling, and successful navigation to the main app after login.",
                          )
                        }
                        className="px-3 py-1 text-xs bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-colors"
                      >
                        Auth Example
                      </button>
                      <button
                        onClick={() =>
                          setUserPrompt(
                            "Perform comprehensive testing of all form inputs, navigation flows, and core app features. Test both positive and negative scenarios, verify UI responsiveness, and check accessibility compliance.",
                          )
                        }
                        className="px-3 py-1 text-xs bg-purple-100 text-purple-700 rounded-lg hover:bg-purple-200 transition-colors"
                      >
                        Full Test
                      </button>
                    </div>
                  </div>
                </div>

                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setCurrentStep(3)}
                  disabled={!userPrompt.trim()}
                  className="w-full py-4 bg-gradient-to-r from-purple-500 to-pink-600 text-white rounded-2xl font-bold text-lg hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  Continue to UI Extraction →
                </motion.button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Step 3: UI Extraction */}
        <AnimatePresence>
          {currentStep >= 3 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 p-8 mb-8"
            >
              <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center">
                <span className="w-8 h-8 bg-gradient-to-r from-green-500 to-teal-600 rounded-lg flex items-center justify-center text-white mr-3">
                  🔍
                </span>
                Extract UI Structure
              </h2>

              {!extractedUI ? (
                <div className="text-center space-y-6">
                  <div className="p-8 bg-gradient-to-r from-green-50 to-teal-50 rounded-2xl border border-green-200">
                    <div className="w-16 h-16 bg-gradient-to-r from-green-500 to-teal-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                      <span className="text-white text-2xl">{uploadedFile?.name.endsWith(".apk") ? "🤖" : "🍎"}</span>
                    </div>
                    <p className="text-lg font-semibold text-gray-700 mb-2">
                      Ready to extract UI using{" "}
                      <span className="text-green-600">
                        {uploadedFile?.name.endsWith(".apk") ? "UIAutomator" : "XCUITest"}
                      </span>
                    </p>
                    <p className="text-gray-600">
                      This will analyze your app's real UI structure, extract elements, and save to JSON
                    </p>
                  </div>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={runUIExtraction}
                    disabled={isProcessing}
                    className="px-8 py-4 bg-gradient-to-r from-green-500 to-teal-600 text-white rounded-2xl font-bold text-lg hover:shadow-lg disabled:opacity-50 transition-all"
                  >
                    {isProcessing ? "Extracting UI..." : "🚀 Extract UI Structure"}
                  </motion.button>
                </div>
              ) : (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="space-y-6"
                >
                  <div className="p-6 bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-2xl">
                    <h3 className="font-bold text-green-900 mb-4 flex items-center">
                      <span className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center text-white text-sm mr-3">
                        ✓
                      </span>
                      UI Structure Successfully Extracted
                    </h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="text-center p-4 bg-white rounded-xl">
                        <div className="text-2xl font-bold text-green-600">{extractedUI.uiStructure.elementCount}</div>
                        <div className="text-sm text-gray-600">UI Elements</div>
                      </div>
                      <div className="text-center p-4 bg-white rounded-xl">
                        <div className="text-2xl font-bold text-blue-600">
                          {extractedUI.uiStructure.interactiveElementCount}
                        </div>
                        <div className="text-sm text-gray-600">Interactive</div>
                      </div>
                      <div className="text-center p-4 bg-white rounded-xl">
                        <div className="text-2xl font-bold text-purple-600">
                          {extractedUI.uiStructure.totalScreensFound}
                        </div>
                        <div className="text-sm text-gray-600">Screens</div>
                      </div>
                      <div className="text-center p-4 bg-white rounded-xl">
                        <div className="text-lg font-bold text-orange-600">{extractedUI.platform}</div>
                        <div className="text-sm text-gray-600">Platform</div>
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => downloadResults("ui-structure")}
                      className="px-6 py-3 border-2 border-gray-300 rounded-xl hover:bg-gray-50 font-medium transition-all"
                    >
                      📥 Download UI JSON
                    </motion.button>
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={runTestGeneration}
                      disabled={isProcessing}
                      className="flex-1 py-3 bg-gradient-to-r from-blue-500 to-purple-600 text-white rounded-xl font-bold hover:shadow-lg transition-all"
                    >
                      🤖 Generate AI Tests →
                    </motion.button>
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Continue with other steps... */}
        {/* I'll add the remaining steps (Test Generation, Execution, Results) in the same modern style */}

        {/* Logs Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 p-8"
        >
          <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center">
            <span className="w-8 h-8 bg-gradient-to-r from-gray-500 to-slate-600 rounded-lg flex items-center justify-center text-white mr-3">
              📋
            </span>
            Pipeline Logs
          </h2>

          <div className="bg-gray-900 rounded-2xl p-6 h-80 overflow-y-auto">
            <AnimatePresence>
              {logs.map((log) => (
                <motion.div
                  key={log.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className={`text-sm font-mono mb-2 ${
                    log.type === "error" ? "text-red-400" : log.type === "success" ? "text-green-400" : "text-gray-300"
                  }`}
                >
                  <span className="text-gray-500">[{log.timestamp}]</span> {log.message}
                </motion.div>
              ))}
            </AnimatePresence>
            {logs.length === 0 && (
              <div className="text-gray-500 text-center py-8">No logs yet. Start the pipeline to see activity.</div>
            )}
          </div>
        </motion.div>

        {/* Reset Button */}
        <div className="text-center mt-8">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={resetPipeline}
            className="px-8 py-3 border-2 border-gray-300 rounded-xl text-gray-700 hover:bg-gray-50 font-medium transition-all"
          >
            🔄 Reset Pipeline
          </motion.button>
        </div>
      </div>
    </div>
  )
}
