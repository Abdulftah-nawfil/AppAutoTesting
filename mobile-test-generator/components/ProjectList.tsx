"use client"

import { motion } from "framer-motion"
import { formatDistanceToNow } from "date-fns"
import { Smartphone, Apple, Monitor } from "lucide-react"

interface Project {
  id: string
  name: string
  description: string
  platform: "Android" | "iOS" | "Both"
  createdAt: string
  lastModified: string
  appFiles: any[]
  testCases: any[]
  status: "active" | "archived"
}

interface ProjectListProps {
  projects: Project[]
  onOpenProject: (project: Project) => void
  onDeleteProject: (projectId: string) => void
  onCreateNew: () => void
}

export default function ProjectList({ projects, onOpenProject, onDeleteProject, onCreateNew }: ProjectListProps) {
  const getPlatformIcon = (platform: string) => {
    switch (platform) {
      case "Android":
        return <Smartphone className="w-6 h-6" />
      case "iOS":
        return <Apple className="w-6 h-6" />
      case "Both":
        return <Monitor className="w-6 h-6" />
      default:
        return <Smartphone className="w-6 h-6" />
    }
  }

  const getPlatformColor = (platform: string) => {
    switch (platform) {
      case "Android":
        return "from-green-500 to-emerald-600"
      case "iOS":
        return "from-blue-500 to-indigo-600"
      case "Both":
        return "from-purple-500 to-pink-600"
      default:
        return "from-gray-500 to-slate-600"
    }
  }

  const getStatusColor = (testCases: any[]) => {
    const passedTests = testCases.filter((t) => t.status === "passed").length
    const failedTests = testCases.filter((t) => t.status === "failed").length
    const totalTests = testCases.length

    if (totalTests === 0) return "bg-gray-100 text-gray-600"
    if (failedTests > 0) return "bg-red-100 text-red-700"
    if (passedTests === totalTests) return "bg-green-100 text-green-700"
    return "bg-yellow-100 text-yellow-700"
  }

  if (projects.length === 0) {
    return (
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center py-16">
        <div className="max-w-md mx-auto">
          <div className="w-24 h-24 bg-gradient-to-r from-blue-500 to-purple-600 rounded-3xl flex items-center justify-center mx-auto mb-6">
            <span className="text-4xl">🧪</span>
          </div>
          <h2 className="text-3xl font-bold text-gray-900 mb-4">Welcome to TestCraft Studio</h2>
          <p className="text-lg text-gray-600 mb-8">
            Create your first mobile testing project to start building and managing test cases for your apps.
          </p>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={onCreateNew}
            className="px-8 py-4 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-2xl font-bold text-lg hover:shadow-xl transition-all"
          >
            <span className="mr-2">+</span>
            Create Your First Project
          </motion.button>
        </div>
      </motion.div>
    )
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Your Projects</h1>
          <p className="text-gray-600">Manage your mobile testing projects and test cases</p>
        </div>
        <div className="text-sm text-gray-500">
          {projects.length} project{projects.length !== 1 ? "s" : ""}
        </div>
      </div>

      {/* Projects Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {projects.map((project, index) => (
          <motion.div
            key={project.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
            whileHover={{ y: -4 }}
            className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg border border-white/20 overflow-hidden hover:shadow-xl transition-all cursor-pointer"
            onClick={() => onOpenProject(project)}
          >
            {/* Project Header */}
            <div className={`bg-gradient-to-r ${getPlatformColor(project.platform)} p-6`}>
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center text-2xl">
                  {getPlatformIcon(project.platform)}
                </div>
                <div className="flex items-center space-x-2">
                  <span className="px-2 py-1 bg-white/20 rounded-lg text-white text-xs font-medium">
                    {project.platform}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      if (confirm(`Are you sure you want to delete "${project.name}"?`)) {
                        onDeleteProject(project.id)
                      }
                    }}
                    className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center text-white hover:bg-white/30 transition-colors"
                  >
                    🗑️
                  </button>
                </div>
              </div>
              <h3 className="text-xl font-bold text-white mb-2">{project.name}</h3>
              <p className="text-white/80 text-sm line-clamp-2">{project.description}</p>
            </div>

            {/* Project Stats */}
            <div className="p-6">
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="text-center p-3 bg-gray-50 rounded-xl">
                  <div className="text-2xl font-bold text-blue-600">{project.appFiles.length}</div>
                  <div className="text-sm text-gray-600">Apps</div>
                </div>
                <div className="text-center p-3 bg-gray-50 rounded-xl">
                  <div className="text-2xl font-bold text-purple-600">{project.testCases.length}</div>
                  <div className="text-sm text-gray-600">Tests</div>
                </div>
              </div>

              {/* Status */}
              <div className="flex items-center justify-between mb-4">
                <span className={`px-3 py-1 rounded-lg text-sm font-medium ${getStatusColor(project.testCases)}`}>
                  {project.testCases.length === 0
                    ? "No tests yet"
                    : project.testCases.filter((t) => t.status === "failed").length > 0
                      ? "Has failures"
                      : project.testCases.filter((t) => t.status === "passed").length === project.testCases.length
                        ? "All passing"
                        : "In progress"}
                </span>
              </div>

              {/* Last Modified */}
              <div className="text-xs text-gray-500">
                Modified {formatDistanceToNow(new Date(project.lastModified), { addSuffix: true })}
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </motion.div>
  )
}
