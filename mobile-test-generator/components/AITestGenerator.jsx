"use client"

import { useState, useEffect } from "react"

export default function AITestGenerator({ onTestsGenerated, onReset }) {
  const [uploadedFile, setUploadedFile] = useState(null)
  const [userPrompt, setUserPrompt] = useState("")
  const [selectedEmulator, setSelectedEmulator] = useState("none")
  const [availableOptions, setAvailableOptions] = useState([])
  const [isGenerating, setIsGenerating] = useState(false)
  const [progress, setProgress] = useState(0)
  const [currentStep, setCurrentStep] = useState("")
  const [dragActive, setDragActive] = useState(false)
  const [useRealExtraction, setUseRealExtraction] = useState(false)

  useEffect(() => {
    loadAvailableOptions()
  }, [])

  const loadAvailableOptions = async () => {
    try {
      const response = await fetch("/api/devices/manage")
      const data = await response.json()

      if (data.success) {
        const allOptions = [
          {
            name: "No Emulator (Recommended)",
            type: "none",
            platform: "Any",
            description: "Generate test code only - perfect for VPS deployment",
          },
          ...(data.availableEmulators || []),
          ...(data.availableSimulators || []),
        ]
        setAvailableOptions(allOptions)
      }
    } catch (error) {
      console.error("Error loading options:", error)
      // Provide default options if API fails
      setAvailableOptions([
        {
          name: "No Emulator (Recommended)",
          type: "none",
          platform: "Any",
          description: "Generate test code only",
        },
      ])
    }
  }

  const handleDrag = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true)
    } else if (e.type === "dragleave") {
      setDragActive(false)
    }
  }

  const handleDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0]
      if (file.name.endsWith(".apk") || file.name.endsWith(".ipa")) {
        setUploadedFile(file)
      } else {
        alert("Please upload only .apk or .ipa files")
      }
    }
  }

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setUploadedFile(e.target.files[0])
    }
  }

  const getRelevantOptions = () => {
    if (!uploadedFile) return availableOptions

    const platform = uploadedFile.name.endsWith(".apk") ? "Android" : "iOS"
    return availableOptions.filter(
      (option) => option.platform === "Any" || option.platform === platform || option.type === "none",
    )
  }
  const generateTests = async () => {
    if (!uploadedFile || !userPrompt.trim()) {
      alert("Please upload a file and provide test requirements")
      return
    }

    setIsGenerating(true)
    setProgress(0)

    try {
      const formData = new FormData()
      formData.append("file", uploadedFile)
      formData.append("prompt", userPrompt.trim())
      formData.append("emulator", selectedEmulator)
      formData.append("useDockerExtraction", useRealExtraction)

      // Real progress tracking
      const currentProgress = 0

      // Start the API call
      const responsePromise = fetch(useRealExtraction ? "/api/docker/extract-ui" : "/api/generate-ai-tests", {
        method: "POST",
        body: formData,
      })

      // Real progress simulation based on actual process
      if (useRealExtraction) {
        const progressSteps = [
          { message: "Uploading APK file...", progress: 5, duration: 500 },
          { message: "Checking Docker availability...", progress: 10, duration: 1000 },
          { message: "Starting Docker Android container...", progress: 25, duration: 3000 },
          { message: "Installing APK in emulator...", progress: 60, duration: 5000 },
          { message: "Extracting real UI structure...", progress: 80, duration: 4000 },
          { message: "Analyzing UI elements...", progress: 90, duration: 2000 },
          { message: "Generating test cases...", progress: 95, duration: 2000 },
        ]

        for (const step of progressSteps) {
          setCurrentStep(step.message)
          setProgress(step.progress)
          await new Promise((resolve) => setTimeout(resolve, step.duration))
        }
      } else {
        const progressSteps = [
          { message: "Uploading and validating file...", progress: 10, duration: 1000 },
          { message: "Extracting UI structure from app...", progress: 30, duration: 2000 },
          { message: "Analyzing app components...", progress: 50, duration: 2000 },
          { message: "Generating AI test cases...", progress: 80, duration: 3000 },
          { message: "Creating test code...", progress: 95, duration: 1000 },
        ]

        for (const step of progressSteps) {
          setCurrentStep(step.message)
          setProgress(step.progress)
          await new Promise((resolve) => setTimeout(resolve, step.duration))
        }
      }

      // Wait for API response
      const response = await responsePromise
      const data = await response.json()

      setProgress(100)

      if (data.success) {
        setCurrentStep("Test cases generated successfully!")
        onTestsGenerated(data)
      } else {
        throw new Error(data.error || "Failed to generate tests")
      }
    } catch (error) {
      console.error("Error generating tests:", error)
      setCurrentStep(`Error: ${error.message}`)
      alert(`Error: ${error.message}`)
    } finally {
      setIsGenerating(false)
      setTimeout(() => {
        setProgress(0)
        setCurrentStep("")
      }, 3000)
    }
  }

  const handleExamplePrompt = (prompt) => {
    setUserPrompt(prompt)
  }

  const resetForm = () => {
    setUploadedFile(null)
    setUserPrompt("")
    setSelectedEmulator("none")
    setProgress(0)
    setCurrentStep("")
    onReset?.()
  }

  const formatFileSize = (bytes) => {
    if (bytes === 0) return "0 Bytes"
    const k = 1024
    const sizes = ["Bytes", "KB", "MB", "GB"]
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Number.parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i]
  }

  if (isGenerating) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
          <div className="bg-gradient-to-r from-purple-600 to-blue-600 px-6 py-4">
            <h2 className="text-xl font-semibold text-white flex items-center gap-2">
              <svg className="h-6 w-6 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
              Generating AI-Powered Test Cases
            </h2>
            <p className="text-purple-100 mt-1">
              Analyzing {uploadedFile?.name} and creating intelligent test scenarios...
            </p>
          </div>

          <div className="p-8 space-y-8">
            <div className="text-center">
              <div className="relative mx-auto mb-6">
                <div className="w-24 h-24 border-4 border-purple-200 rounded-full"></div>
                <div className="w-24 h-24 border-4 border-purple-600 rounded-full border-t-transparent animate-spin absolute top-0 left-0"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <svg className="h-8 w-8 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"
                    />
                  </svg>
                </div>
              </div>
              <h3 className="text-xl font-semibold text-gray-800 mb-2">AI Processing in Progress...</h3>
              <p className="text-gray-600">{currentStep}</p>
            </div>

            <div className="space-y-3">
              <div className="flex justify-between text-sm font-medium">
                <span className="text-gray-700">Progress</span>
                <span className="text-purple-600">{Math.round(progress)}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-purple-600 to-blue-600 rounded-full transition-all duration-500 ease-out"
                  style={{ width: `${progress}%` }}
                ></div>
              </div>
            </div>

            <div className="bg-purple-50 rounded-lg p-6">
              <h4 className="font-semibold text-purple-900 mb-4 flex items-center gap-2">
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                AI Processing Steps
              </h4>
              <div className="space-y-3">
                {[
                  "Extracting UI structure and components",
                  "Analyzing user interface flows",
                  "Understanding app functionality",
                  "Generating intelligent test scenarios",
                  "Creating executable Appium code",
                  "Optimizing test coverage",
                ].map((step, index) => (
                  <div key={index} className="flex items-center gap-3">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                        progress > (index / 6) * 100
                          ? "bg-green-500 text-white"
                          : progress > ((index - 0.5) / 6) * 100
                            ? "bg-purple-500 text-white animate-pulse"
                            : "bg-gray-300 text-gray-600"
                      }`}
                    >
                      {progress > (index / 6) * 100 ? "✓" : index + 1}
                    </div>
                    <span
                      className={`${
                        progress > (index / 6) * 100
                          ? "text-green-700 font-medium"
                          : progress > ((index - 0.5) / 6) * 100
                            ? "text-purple-700 font-medium"
                            : "text-gray-600"
                      }`}
                    >
                      {step}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-4">AI-Powered Test Case Generator</h2>
        <p className="text-lg text-gray-600 max-w-2xl mx-auto">
          Upload your mobile app and describe what you want to test. Our AI will analyze the UI structure and generate
          comprehensive Appium test cases.
        </p>
      </div>

      {/* Upload Section */}
      <div className="bg-white rounded-xl shadow-lg overflow-hidden">
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 px-6 py-4">
          <h3 className="text-xl font-semibold text-white flex items-center gap-2">
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
              />
            </svg>
            Upload Mobile Application
          </h3>
        </div>

        <div className="p-6">
          <div
            className={`border-2 border-dashed rounded-xl p-8 text-center transition-all duration-300 ${
              dragActive ? "border-blue-400 bg-blue-50" : "border-gray-300 hover:border-blue-400 hover:bg-gray-50"
            }`}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
          >
            <input type="file" accept=".apk,.ipa" onChange={handleFileChange} className="hidden" id="file-upload" />
            <label htmlFor="file-upload" className="cursor-pointer">
              <div className="mx-auto mb-4 w-16 h-16 bg-gradient-to-r from-blue-600 to-purple-600 rounded-full flex items-center justify-center">
                <svg className="h-8 w-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                  />
                </svg>
              </div>
              <h4 className="text-xl font-semibold text-gray-700 mb-2">Drop your app file here or click to browse</h4>
              <p className="text-gray-500 mb-4">Supports .apk (Android) and .ipa (iOS) files up to 100MB</p>
              <div className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg font-medium hover:shadow-lg transition-all duration-200">
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                Choose File
              </div>
            </label>
          </div>

          {uploadedFile && (
            <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                    <svg className="h-5 w-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                  </div>
                  <div>
                    <h4 className="font-semibold text-green-800">{uploadedFile.name}</h4>
                    <p className="text-green-600 text-sm">{formatFileSize(uploadedFile.size)}</p>
                  </div>
                </div>
                <button
                  onClick={() => setUploadedFile(null)}
                  className="text-gray-500 hover:text-red-500 transition-colors"
                >
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Docker Extraction Option */}
      {uploadedFile && uploadedFile.name.endsWith(".apk") && (
        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
          <div className="bg-gradient-to-r from-green-600 to-teal-600 px-6 py-4">
            <h3 className="text-xl font-semibold text-white flex items-center gap-2">
              <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
                />
              </svg>
              Docker-Based UI Extraction
            </h3>
          </div>

          <div className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="useDockerExtraction"
                  checked={useRealExtraction}
                  onChange={(e) => setUseRealExtraction(e.target.checked)}
                  className="w-4 h-4 text-green-600 rounded"
                />
                <label htmlFor="useDockerExtraction" className="font-medium text-green-800">
                  Use Docker for Real UI Extraction
                </label>
                <span className="px-2 py-1 bg-green-100 text-green-700 rounded text-xs font-medium">
                  Recommended for APK
                </span>
              </div>
            </div>

            <div className="text-sm text-green-700 space-y-2">
              <p>
                <strong>Benefits:</strong> Extracts actual UI structure by running your APK in a real Android emulator
                using Appium automation.
              </p>
              <p>
                <strong>Requirements:</strong> Docker must be installed and running. The system will automatically start
                the Android container when needed.
              </p>
              <p>
                <strong>Process:</strong> Installs your APK → Launches in emulator → Extracts real UI hierarchy →
                Generates accurate test cases
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Test Requirements Section */}
      {uploadedFile && (
        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
          <div className="bg-gradient-to-r from-purple-600 to-pink-600 px-6 py-4">
            <h3 className="text-xl font-semibold text-white flex items-center gap-2">
              <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"
                />
              </svg>
              Test Requirements & Configuration
            </h3>
          </div>

          <div className="p-6 space-y-6">
            {/* Test Prompt */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                What do you want to test? <span className="text-red-500">*</span>
              </label>
              <textarea
                value={userPrompt}
                onChange={(e) => setUserPrompt(e.target.value)}
                placeholder="Describe what you want to test. For example:
- Test the login functionality with valid and invalid credentials
- Verify the user registration flow and form validation
- Test navigation between different screens
- Check if the app handles network errors properly
- Validate the shopping cart and checkout process"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent resize-none"
                rows={6}
                required
              />
              <p className="text-sm text-gray-500 mt-2">
                Be specific about what functionality you want to test. The AI will analyze your app's UI and generate
                relevant test cases.
              </p>
            </div>

            {/* Device/Emulator Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Testing Environment (Optional)</label>
              <select
                value={selectedEmulator}
                onChange={(e) => setSelectedEmulator(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              >
                <option value="none">No Emulator (Recommended for VPS)</option>
                {getRelevantOptions().map((option, index) => (
                  <option key={index} value={option.name || option.id}>
                    {option.name || option.id}
                    {option.description && ` - ${option.description}`}
                  </option>
                ))}
              </select>
              <p className="text-sm text-gray-500 mt-2">
                <strong>Recommended:</strong> "No Emulator" mode generates production-ready test code without requiring
                device setup. Perfect for VPS deployment and CI/CD pipelines.
              </p>
            </div>

            {/* Generate Button */}
            <div className="flex gap-4">
              <button
                onClick={generateTests}
                disabled={!uploadedFile || !userPrompt.trim()}
                className="flex-1 inline-flex items-center justify-center gap-3 px-8 py-4 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-xl font-semibold text-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
              >
                <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                Generate AI Test Cases
              </button>

              <button
                onClick={resetForm}
                className="px-6 py-4 border border-gray-300 rounded-xl text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Example Prompts */}
      {uploadedFile && (
        <div className="bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-200 rounded-xl p-6">
          <h4 className="font-semibold text-blue-900 mb-4 flex items-center gap-2">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"
              />
            </svg>
            💡 AI Test Prompt Examples - Click to Use:
          </h4>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <button
                onClick={() =>
                  handleExamplePrompt(
                    "Test the complete user authentication system including login with email/username, password validation, registration flow, forgot password functionality, and logout. Include both positive test cases with valid credentials and negative test cases with invalid inputs, empty fields, and edge cases.",
                  )
                }
                className="w-full text-left p-4 bg-white border border-blue-200 rounded-lg hover:bg-blue-50 hover:border-blue-300 transition-all duration-200 shadow-sm hover:shadow-md"
              >
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <svg className="h-4 w-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                      />
                    </svg>
                  </div>
                  <div>
                    <strong className="text-blue-900">🔐 Complete Authentication Testing</strong>
                    <p className="text-sm text-blue-700 mt-1">Login, registration, password reset, validation</p>
                  </div>
                </div>
              </button>

              <button
                onClick={() =>
                  handleExamplePrompt(
                    "Thoroughly test all form inputs and validation including email format validation, password strength requirements, required field validation, character limits, special character handling, and proper error message display. Test form submission, reset functionality, and user feedback mechanisms.",
                  )
                }
                className="w-full text-left p-4 bg-white border border-purple-200 rounded-lg hover:bg-purple-50 hover:border-purple-300 transition-all duration-200 shadow-sm hover:shadow-md"
              >
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <svg className="h-4 w-4 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                  </div>
                  <div>
                    <strong className="text-purple-900">📝 Advanced Form Validation</strong>
                    <p className="text-sm text-purple-700 mt-1">Input validation, error handling, user feedback</p>
                  </div>
                </div>
              </button>
            </div>

            <div className="space-y-3">
              <button
                onClick={() =>
                  handleExamplePrompt(
                    "Test comprehensive navigation flows including menu navigation, screen transitions, back button functionality, deep linking, tab navigation, drawer menus, and breadcrumb navigation. Verify smooth user experience and proper state management across all screens.",
                  )
                }
                className="w-full text-left p-4 bg-white border border-green-200 rounded-lg hover:bg-green-50 hover:border-green-300 transition-all duration-200 shadow-sm hover:shadow-md"
              >
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <svg className="h-4 w-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M13 9l3 3m0 0l-3 3m3-3H8m13 0a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                  </div>
                  <div>
                    <strong className="text-green-900">🧭 Navigation & User Flow</strong>
                    <p className="text-sm text-green-700 mt-1">Screen transitions, menus, back navigation</p>
                  </div>
                </div>
              </button>

              <button
                onClick={() =>
                  handleExamplePrompt(
                    "Test the app's core business functionality including data processing, search and filtering capabilities, CRUD operations, API integrations, offline functionality, data synchronization, and any transaction or workflow processes specific to this application's domain.",
                  )
                }
                className="w-full text-left p-4 bg-white border border-orange-200 rounded-lg hover:bg-orange-50 hover:border-orange-300 transition-all duration-200 shadow-sm hover:shadow-md"
              >
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <svg className="h-4 w-4 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2-2v2m8 0V6a2 2 0 012 2v6a2 2 0 01-2 2H8a2 2 0 01-2-2V8a2 2 0 012-2h8z"
                      />
                    </svg>
                  </div>
                  <div>
                    <strong className="text-orange-900">⚙️ Business Logic & Features</strong>
                    <p className="text-sm text-orange-700 mt-1">Core functionality, data operations, workflows</p>
                  </div>
                </div>
              </button>
            </div>
          </div>

          <div className="mt-4 p-3 bg-white/50 rounded-lg border border-blue-100">
            <p className="text-sm text-blue-800">
              <strong>💡 Pro Tip:</strong> Be specific about what you want to test. The AI will analyze your app's UI
              structure and generate relevant test cases based on the actual elements it finds.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
