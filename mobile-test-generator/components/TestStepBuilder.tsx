"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Plus, Trash2, MousePointer, Type, Clock, CheckCircle, Play, Edit, GripVertical } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

interface TestStepBuilderProps {
  steps: any[]
  onStepAdd: (step: any) => void
  onStepRemove: (stepId: number) => void
  onExecute: () => void
  selectedElement: any
}

export default function TestStepBuilder({
  steps,
  onStepAdd,
  onStepRemove,
  onExecute,
  selectedElement,
}: TestStepBuilderProps) {
  const [showAddStep, setShowAddStep] = useState(false)
  const [newStep, setNewStep] = useState({
    type: "click",
    target: "",
    value: "",
    description: "",
  })

  const stepTypes = [
    { id: "click", name: "Click", icon: MousePointer, description: "Tap on an element" },
    { id: "input", name: "Input Text", icon: Type, description: "Enter text in a field" },
    { id: "wait", name: "Wait", icon: Clock, description: "Wait for a specified time" },
    { id: "verify", name: "Verify", icon: CheckCircle, description: "Verify element exists" },
  ]

  const addStep = () => {
    if (newStep.target) {
      onStepAdd({
        ...newStep,
        id: Date.now(),
        timestamp: new Date().toISOString(),
      })
      setNewStep({ type: "click", target: "", value: "", description: "" })
      setShowAddStep(false)
    }
  }

  const getStepIcon = (type) => {
    const stepType = stepTypes.find((s) => s.id === type)
    return stepType ? stepType.icon : MousePointer
  }

  return (
    <div className="h-full flex">
      {/* Test Steps */}
      <div className="flex-1 p-6">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Test Steps</h2>
              <p className="text-gray-600">Build your test by adding steps</p>
            </div>
            <div className="flex items-center space-x-3">
              <Button variant="outline" onClick={() => setShowAddStep(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Add Step
              </Button>
              <Button onClick={onExecute} disabled={steps.length === 0} className="bg-green-600 hover:bg-green-700">
                <Play className="w-4 h-4 mr-2" />
                Execute Test
              </Button>
            </div>
          </div>

          {/* Steps List */}
          <div className="space-y-4">
            {steps.length === 0 ? (
              <Card className="border-2 border-dashed border-gray-300">
                <CardContent className="p-12 text-center">
                  <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                    <Plus className="w-8 h-8 text-gray-400" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">No test steps yet</h3>
                  <p className="text-gray-600 mb-4">Start by recording interactions or manually adding steps</p>
                  <Button onClick={() => setShowAddStep(true)}>Add First Step</Button>
                </CardContent>
              </Card>
            ) : (
              steps.map((step, index) => {
                const StepIcon = getStepIcon(step.type)
                return (
                  <motion.div
                    key={step.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                  >
                    <Card className="hover:shadow-md transition-shadow">
                      <CardContent className="p-4">
                        <div className="flex items-center space-x-4">
                          <div className="flex items-center space-x-3">
                            <GripVertical className="w-4 h-4 text-gray-400 cursor-move" />
                            <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-bold text-sm">
                              {index + 1}
                            </div>
                            <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center">
                              <StepIcon className="w-5 h-5 text-gray-600" />
                            </div>
                          </div>

                          <div className="flex-1">
                            <div className="flex items-center space-x-2 mb-1">
                              <Badge variant="secondary">{step.type}</Badge>
                              <span className="font-medium text-gray-900">
                                {step.target || step.element?.text || step.element?.resourceId}
                              </span>
                            </div>
                            <p className="text-sm text-gray-600">
                              {step.description || `${step.action || step.type} on ${step.target}`}
                            </p>
                            {step.value && <p className="text-sm text-purple-600 mt-1">Value: "{step.value}"</p>}
                          </div>

                          <div className="flex items-center space-x-2">
                            <Button variant="ghost" size="sm">
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => onStepRemove(step.id)}
                              className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                )
              })
            )}
          </div>
        </div>
      </div>

      {/* Add Step Panel */}
      <AnimatePresence>
        {showAddStep && (
          <motion.div
            initial={{ x: 400 }}
            animate={{ x: 0 }}
            exit={{ x: 400 }}
            className="w-96 bg-white border-l border-gray-200 p-6"
          >
            <Card>
              <CardHeader>
                <CardTitle>Add Test Step</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Step Type */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Step Type</label>
                  <div className="grid grid-cols-2 gap-2">
                    {stepTypes.map((type) => (
                      <button
                        key={type.id}
                        onClick={() => setNewStep({ ...newStep, type: type.id })}
                        className={`p-3 rounded-lg border-2 text-left transition-all ${
                          newStep.type === type.id
                            ? "border-blue-500 bg-blue-50"
                            : "border-gray-200 hover:border-gray-300"
                        }`}
                      >
                        <type.icon className="w-5 h-5 mb-2" />
                        <p className="font-medium text-sm">{type.name}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Target Element */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Target Element</label>
                  <input
                    type="text"
                    value={newStep.target}
                    onChange={(e) => setNewStep({ ...newStep, target: e.target.value })}
                    placeholder="Element selector or description"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  {selectedElement && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-2 w-full"
                      onClick={() =>
                        setNewStep({
                          ...newStep,
                          target: selectedElement.resourceId || selectedElement.text,
                        })
                      }
                    >
                      Use Selected Element
                    </Button>
                  )}
                </div>

                {/* Value (for input/wait steps) */}
                {(newStep.type === "input" || newStep.type === "wait") && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      {newStep.type === "input" ? "Text to Enter" : "Wait Time (ms)"}
                    </label>
                    <input
                      type="text"
                      value={newStep.value}
                      onChange={(e) => setNewStep({ ...newStep, value: e.target.value })}
                      placeholder={newStep.type === "input" ? "Enter text..." : "1000"}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                )}

                {/* Description */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Description (Optional)</label>
                  <textarea
                    value={newStep.description}
                    onChange={(e) => setNewStep({ ...newStep, description: e.target.value })}
                    placeholder="Describe what this step does..."
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                  />
                </div>

                {/* Actions */}
                <div className="flex space-x-3">
                  <Button variant="outline" onClick={() => setShowAddStep(false)} className="flex-1">
                    Cancel
                  </Button>
                  <Button onClick={addStep} disabled={!newStep.target} className="flex-1">
                    Add Step
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
