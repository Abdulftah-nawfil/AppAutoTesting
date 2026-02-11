"use client"

import type React from "react"

import { useState } from "react"
import { motion } from "framer-motion"
import { Smartphone, Apple, Monitor } from "lucide-react"

interface ProjectCreatorProps {
  onCreateProject: (project: {
    name: string
    description: string
    platform: "Android" | "iOS" | "Both"
    status: "active"
  }) => void
  onCancel: () => void
}

export default function ProjectCreator({ onCreateProject, onCancel }: ProjectCreatorProps) {
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    platform: "Both" as "Android" | "iOS" | "Both",
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  const validateForm = () => {
    const newErrors: Record<string, string> = {}

    if (!formData.name.trim()) {
      newErrors.name = "Project name is required"
    } else if (formData.name.length < 3) {
      newErrors.name = "Project name must be at least 3 characters"
    }

    if (!formData.description.trim()) {
      newErrors.description = "Project description is required"
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (validateForm()) {
      onCreateProject({
        ...formData,
        status: "active",
      })
    }
  }

  const platformOptions = [
    { value: "Android", label: "Android", icon: Smartphone, color: "bg-green-500" },
    { value: "iOS", label: "iOS", icon: Apple, color: "bg-blue-500" },
    { value: "Both", label: "Cross-Platform", icon: Monitor, color: "bg-purple-500" },
  ]

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="max-w-2xl mx-auto"
    >
      <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 overflow-hidden">
        {/* Header */}
        <div className=" px-8 py-6">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Create New Project</h1>
          <p className="text-gray-600">Set up a new mobile testing project to organize your apps and test cases</p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-8 space-y-8">
          {/* Project Name */}
          <div>
            <label className="block text-lg font-semibold text-gray-700 mb-3">
              Project Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g., MyApp Mobile Testing, E-commerce App Tests"
              className={`w-full px-4 py-3 border-2 rounded-xl focus:ring-4 focus:ring-blue-100 transition-all ${
                errors.name ? "border-red-300 focus:border-red-500" : "border-gray-200 focus:border-blue-500"
              }`}
            />
            {errors.name && (
              <motion.p
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-red-500 text-sm mt-2"
              >
                {errors.name}
              </motion.p>
            )}
          </div>

          {/* Project Description */}
          <div>
            <label className="block text-lg font-semibold text-gray-700 mb-3">
              Description <span className="text-red-500">*</span>
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Describe what this project will test. Include key features, user flows, and testing objectives..."
              rows={4}
              className={`w-full px-4 py-3 border-2 rounded-xl focus:ring-4 focus:ring-blue-100 transition-all resize-none ${
                errors.description ? "border-red-300 focus:border-red-500" : "border-gray-200 focus:border-blue-500"
              }`}
            />
            {errors.description && (
              <motion.p
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-red-500 text-sm mt-2"
              >
                {errors.description}
              </motion.p>
            )}
          </div>

          {/* Platform Selection */}
          <div>
            <label className="block text-lg font-semibold text-gray-700 mb-4">Target Platform</label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {platformOptions.map((option) => (
                <motion.button
                  key={option.value}
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setFormData({ ...formData, platform: option.value as any })}
                  className={`p-6 rounded-2xl border-2 transition-all ${
                    formData.platform === option.value
                      ? "border-blue-500 bg-blue-50"
                      : "border-gray-200 hover:border-gray-300 bg-white"
                  }`}
                >
                  <div
                    className={`w-12 h-12 rounded-xl ${option.color} flex items-center justify-center text-2xl mb-3 mx-auto shadow-md`}
                  >
                    <option.icon className="text-white" size={24} />
                  </div>
                  <h3 className="font-semibold text-gray-900 mb-1">{option.label}</h3>
                  <p className="text-sm text-gray-600">
                    {option.value === "Android" && "Test Android APK files"}
                    {option.value === "iOS" && "Test iOS IPA files"}
                    {option.value === "Both" && "Test both platforms"}
                  </p>
                </motion.button>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-4 pt-6">
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={onCancel}
              className="flex-1 px-6 py-3 border-2 border-gray-300 rounded-xl text-gray-700 font-medium hover:bg-gray-50 transition-all"
            >
              Cancel
            </motion.button>
            <motion.button
              type="submit"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="flex-1 px-6 py-3 bg-blue-500 text-white rounded-xl font-bold hover:shadow-lg transition-all"
            >
              Create Project
            </motion.button>
          </div>
        </form>
      </div>
    </motion.div>
  )
}
