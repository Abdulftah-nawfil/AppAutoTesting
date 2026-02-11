"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import AppFileManager from "./AppFileManager"
import TestCaseBuilder from "./TestCaseBuilder"
import ModernDeviceEmulator from "./ModernDeviceEmulator"
import TestRunner from "./TestRunner"
import { Smartphone, TestTube, Monitor, Play, ArrowLeft } from "lucide-react"

interface Project {
  id: string
  name: string
  description: string
  platform: "Android" | "iOS" | "Both"
  createdAt: string
  lastModified: string
  appFiles: AppFile[]
  testCases: TestCase[]
  status: "active" | "archived"
}

interface AppFile {
  id: string
  name: string
  size: number
  platform: "Android" | "iOS"
  uploadedAt: string
  version: string
  packageName: string
}

interface TestCase {
  id: string
  name: string
  description: string
  steps: TestStep[]
  expectedResult: string
  status: "draft" | "ready" | "running" | "passed" | "failed"
  createdAt: string
  lastRun?: string
  creationType: "manual" | "ai-generated" | "recorded"
}

interface TestStep {
  id: string
  action: "tap" | "input" | "swipe" | "wait" | "verify"
  element: string
  value?: string
  description: string
}

interface TestingWorkspaceProps {
  project: Project
  onUpdateProject: (project: Project) => void
  onBackToList: () => void
}

export default function TestingWorkspace({ project, onUpdateProject, onBackToList }: TestingWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<"apps" | "tests" | "emulator" | "runner">("apps")
  const [selectedAppFile, setSelectedAppFile] = useState<AppFile | null>(null)
  const [selectedTestCase, setSelectedTestCase] = useState<TestCase | null>(null)

  const tabs = [
    { id: "apps", label: "App Files", icon: Smartphone, count: project.appFiles.length },
    { id: "tests", label: "Test Cases", icon: TestTube, count: project.testCases.length },
    { id: "emulator", label: "Device View", icon: Monitor, disabled: !selectedAppFile },
    { id: "runner", label: "Test Runner", icon: Play, disabled: project.testCases.length === 0 },
  ]

  const updateAppFiles = (appFiles: AppFile[]) => {
    const updatedProject = { ...project, appFiles }
    onUpdateProject(updatedProject)
  }

  const updateTestCases = (testCases: TestCase[]) => {
    const updatedProject = { ...project, testCases }
    onUpdateProject(updatedProject)
  }

  const addTestCase = (testCase: Omit<TestCase, "id" | "createdAt">) => {
    const newTestCase: TestCase = {
      ...testCase,
      id: `test_${Date.now()}`,
      createdAt: new Date().toISOString(),
    }
    updateTestCases([...project.testCases, newTestCase])
  }

  const updateTestCase = (updatedTestCase: TestCase) => {
    const updatedTestCases = project.testCases.map((tc) => (tc.id === updatedTestCase.id ? updatedTestCase : tc))
    updateTestCases(updatedTestCases)
  }

  const deleteTestCase = (testCaseId: string) => {
    const updatedTestCases = project.testCases.filter((tc) => tc.id !== testCaseId)
    updateTestCases(updatedTestCases)
    if (selectedTestCase?.id === testCaseId) {
      setSelectedTestCase(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg border border-white/20 p-6"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={onBackToList}
              className="w-10 h-10 bg-gray-100 rounded-xl flex items-center justify-center hover:bg-gray-200 transition-colors"
            >
              <ArrowLeft />
            </motion.button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{project.name}</h1>
              <p className="text-gray-600">{project.description}</p>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <div className="text-right">
              <div className="text-sm text-gray-500">Platform</div>
              <div className="font-medium text-gray-900">{project.platform}</div>
            </div>
            <div className="w-12 h-12 bg-gray-100 rounded-xl flex items-center justify-center text-gray-700 text-2xl">
              {project.platform === "Android" ? (
                <Smartphone size={24} />
              ) : project.platform === "iOS" ? (
                <TestTube size={24} />
              ) : (
                <Monitor size={24} />
              )}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Navigation Tabs */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg border border-white/20 p-2"
      >
        <div className="flex space-x-2">
          {tabs.map((tab) => (
            <motion.button
              key={tab.id}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => !tab.disabled && setActiveTab(tab.id as any)}
              disabled={tab.disabled}
              className={`flex-1 flex items-center justify-center space-x-2 px-6 py-4 rounded-xl font-medium transition-all ${
                activeTab === tab.id
                  ? "bg-blue-500 text-white shadow-lg"
                  : tab.disabled
                    ? "text-gray-400 cursor-not-allowed"
                    : "text-gray-700 hover:bg-gray-100"
              }`}
            >
              <tab.icon className="h-5 w-5" />
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`px-2 py-1 rounded-lg text-xs font-bold ${
                    activeTab === tab.id ? "bg-white/20" : "bg-gray-200 text-gray-600"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </motion.button>
          ))}
        </div>
      </motion.div>

      {/* Tab Content */}
      <AnimatePresence mode="wait">
        {activeTab === "apps" && (
          <AppFileManager
            key="apps"
            project={project}
            appFiles={project.appFiles}
            onUpdateAppFiles={updateAppFiles}
            selectedAppFile={selectedAppFile}
            onSelectAppFile={setSelectedAppFile}
          />
        )}

        {activeTab === "tests" && (
          <TestCaseBuilder
            key="tests"
            project={project}
            testCases={project.testCases}
            selectedAppFile={selectedAppFile}
            onAddTestCase={addTestCase}
            onUpdateTestCase={updateTestCase}
            onDeleteTestCase={deleteTestCase}
            selectedTestCase={selectedTestCase}
            onSelectTestCase={setSelectedTestCase}
          />
        )}

        {activeTab === "emulator" && selectedAppFile && (
          <ModernDeviceEmulator
            key="emulator"
            appFile={selectedAppFile}
            project={project}
            onCreateTestFromInteraction={addTestCase}
          />
        )}

        {activeTab === "runner" && (
          <TestRunner
            key="runner"
            project={project}
            testCases={project.testCases}
            selectedAppFile={selectedAppFile}
            onUpdateTestCase={updateTestCase}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
