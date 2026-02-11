"use client"

import { useState, useRef } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { ArrowLeft, Upload, Eye, Play, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import DeviceInspector from "./DeviceInspector"
import TestStepBuilder from "./TestStepBuilder"

interface TestBuilderProps {
  project: any
  onBack: () => void
}

export default function TestBuilder({ project, onBack }: TestBuilderProps) {
  const [currentStep, setCurrentStep] = useState("upload") // upload, inspect, build, execute
  const [uploadedApp, setUploadedApp] = useState(null)
  const [isRecording, setIsRecording] = useState(false)
  const [testSteps, setTestSteps] = useState([])
  const [selectedElement, setSelectedElement] = useState(null)
  const fileInputRef = useRef(null)

  const handleFileUpload = (event) => {
    const file = event.target.files[0]
    if (file && (file.name.endsWith(".apk") || file.name.endsWith(".ipa"))) {
      setUploadedApp({
        name: file.name,
        size: file.size,
        platform: file.name.endsWith(".apk") ? "Android" : "iOS",
        uploadedAt: new Date().toISOString(),
      })
      setCurrentStep("inspect")
    }
  }

  const addTestStep = (step) => {
    setTestSteps([...testSteps, { ...step, id: Date.now() }])
  }

  const removeTestStep = (stepId) => {
    setTestSteps(testSteps.filter((step) => step.id !== stepId))
  }

  const executeTest = async () => {
    setCurrentStep("execute")
    // Implementation for test execution
  }

  const stepperItems = [
    { id: "upload", title: "Upload App", icon: Upload },
    { id: "inspect", title: "Inspect UI", icon: Eye },
    { id: "build", title: "Build Test", icon: Plus },
    { id: "execute", title: "Execute", icon: Play },
  ]

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <Button variant="ghost" onClick={onBack}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Dashboard
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Test Builder</h1>
              <p className="text-gray-600">Create codeless mobile tests</p>
            </div>
          </div>

          {/* Progress Stepper */}
          <div className="flex items-center space-x-4">
            {stepperItems.map((item, index) => (
              <div key={item.id} className="flex items-center">
                <div
                  className={`flex items-center space-x-2 px-4 py-2 rounded-lg ${
                    currentStep === item.id
                      ? "bg-blue-100 text-blue-700"
                      : stepperItems.findIndex((s) => s.id === currentStep) > index
                        ? "bg-green-100 text-green-700"
                        : "bg-gray-100 text-gray-500"
                  }`}
                >
                  <item.icon className="w-4 h-4" />
                  <span className="font-medium">{item.title}</span>
                </div>
                {index < stepperItems.length - 1 && <div className="w-8 h-px bg-gray-300 mx-2" />}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        <AnimatePresence mode="wait">
          {currentStep === "upload" && (
            <motion.div
              key="upload"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="h-full flex items-center justify-center p-6"
            >
              <Card className="w-full max-w-2xl">
                <CardHeader className="text-center">
                  <CardTitle className="text-2xl">Upload Your Mobile App</CardTitle>
                  <p className="text-gray-600">Upload your .apk (Android) or .ipa (iOS) file to start testing</p>
                </CardHeader>
                <CardContent>
                  <div
                    className="border-2 border-dashed border-gray-300 rounded-xl p-12 text-center hover:border-blue-400 transition-colors cursor-pointer"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">Drop your app file here</h3>
                    <p className="text-gray-600 mb-4">or click to browse files</p>
                    <Button>Choose File</Button>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".apk,.ipa"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </CardContent>
              </Card>
            </motion.div>
          )}

          {currentStep === "inspect" && uploadedApp && (
            <motion.div
              key="inspect"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="h-full"
            >
              <DeviceInspector
                app={uploadedApp}
                onElementSelect={setSelectedElement}
                onStepAdd={addTestStep}
                isRecording={isRecording}
                onToggleRecording={setIsRecording}
                onNext={() => setCurrentStep("build")}
              />
            </motion.div>
          )}

          {currentStep === "build" && (
            <motion.div
              key="build"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="h-full"
            >
              <TestStepBuilder
                steps={testSteps}
                onStepAdd={addTestStep}
                onStepRemove={removeTestStep}
                onExecute={executeTest}
                selectedElement={selectedElement}
              />
            </motion.div>
          )}

          {currentStep === "execute" && (
            <motion.div
              key="execute"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="h-full p-6"
            >
              <Card className="h-full">
                <CardHeader>
                  <CardTitle>Test Execution</CardTitle>
                  <p className="text-gray-600">Running your test on real devices</p>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-center py-12">
                      <div className="text-center">
                        <div className="w-16 h-16 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto mb-4" />
                        <p className="text-lg font-medium">Executing test steps...</p>
                        <p className="text-gray-600">Step 3 of {testSteps.length}</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
