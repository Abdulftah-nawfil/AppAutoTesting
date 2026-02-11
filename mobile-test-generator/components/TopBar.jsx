"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Plus, FolderOpen, ChevronDown, Folder, Calendar, TestTube, BarChart3, RefreshCw } from "lucide-react"

export default function TopBar({ selectedProject, onProjectSelect, onProjectCreate, refreshTrigger }) {
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(false)
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [newProject, setNewProject] = useState({
    name: "",
    description: "",
    platform: "Both",
  })
  const [isCreating, setIsCreating] = useState(false)

  useEffect(() => {
    fetchProjects()
  }, [refreshTrigger])

  const fetchProjects = async () => {
    try {
      setLoading(true)
      const response = await fetch("/api/projects")
      const data = await response.json()

      if (data.success) {
        setProjects(data.projects || [])
      }
    } catch (error) {
      console.error("Error fetching projects:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleCreateProject = async () => {
    if (!newProject.name.trim()) return

    try {
      setIsCreating(true)
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(newProject),
      })

      const data = await response.json()

      if (data.success) {
        setProjects((prev) => [data.project, ...prev])
        onProjectSelect(data.project)
        onProjectCreate?.(data.project)
        setShowCreateDialog(false)
        setNewProject({ name: "", description: "", platform: "Both" })
      }
    } catch (error) {
      console.error("Error creating project:", error)
    } finally {
      setIsCreating(false)
    }
  }

  const getPlatformIcon = (platform) => {
    switch (platform) {
      case "Android":
        return "🤖"
      case "iOS":
        return "🍎"
      case "Both":
        return "📱"
      default:
        return "📱"
    }
  }

  const getPlatformColor = (platform) => {
    switch (platform) {
      case "Android":
        return "bg-green-100 text-green-800"
      case "iOS":
        return "bg-blue-100 text-blue-800"
      case "Both":
        return "bg-purple-100 text-purple-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  return (
    <>
      <div className="bg-white border-b border-gray-200 px-6 py-4 shadow-sm">
        <div className="flex items-center justify-between">
          {/* Project Selection */}
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <FolderOpen className="w-5 h-5 text-gray-600" />
              <span className="text-sm font-medium text-gray-700">Current Project:</span>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="min-w-[200px] justify-between">
                  {selectedProject ? (
                    <div className="flex items-center space-x-2">
                      <span className="text-lg">{getPlatformIcon(selectedProject.platform)}</span>
                      <span className="truncate">{selectedProject.name}</span>
                    </div>
                  ) : (
                    <span className="text-gray-500">Select a project</span>
                  )}
                  <ChevronDown className="w-4 h-4 ml-2" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-80">
                <DropdownMenuLabel className="flex items-center justify-between">
                  <span>Select Project</span>
                  <Button variant="ghost" size="sm" onClick={fetchProjects} disabled={loading}>
                    <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                  </Button>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />

                {projects.length === 0 ? (
                  <div className="p-4 text-center text-gray-500">
                    <Folder className="w-8 h-8 mx-auto mb-2 text-gray-400" />
                    <p className="text-sm">No projects found</p>
                    <p className="text-xs">Create your first project</p>
                  </div>
                ) : (
                  projects.map((project) => (
                    <DropdownMenuItem
                      key={project.id}
                      onClick={() => onProjectSelect(project)}
                      className="p-3 cursor-pointer"
                    >
                      <div className="flex items-center space-x-3 w-full">
                        <span className="text-lg">{getPlatformIcon(project.platform)}</span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <p className="font-medium truncate">{project.name}</p>
                            <Badge variant="secondary" className={`text-xs ${getPlatformColor(project.platform)}`}>
                              {project.platform}
                            </Badge>
                          </div>
                          {project.description && (
                            <p className="text-xs text-gray-500 truncate mt-1">{project.description}</p>
                          )}
                          <div className="flex items-center space-x-4 mt-2 text-xs text-gray-400">
                            <span className="flex items-center">
                              <TestTube className="w-3 h-3 mr-1" />
                              {project._count?.testCases || 0} tests
                            </span>
                            <span className="flex items-center">
                              <BarChart3 className="w-3 h-3 mr-1" />
                              {project._count?.testRuns || 0} runs
                            </span>
                          </div>
                        </div>
                      </div>
                    </DropdownMenuItem>
                  ))
                )}

                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => setShowCreateDialog(true)}
                  className="p-3 cursor-pointer text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Create New Project
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Project Info & Actions */}
          <div className="flex items-center space-x-4">
            {selectedProject && (
              <>
                <div className="flex items-center space-x-4 text-sm text-gray-600">
                  <div className="flex items-center space-x-1">
                    <TestTube className="w-4 h-4" />
                    <span>{selectedProject._count?.testCases || 0} tests</span>
                  </div>
                  <div className="flex items-center space-x-1">
                    <BarChart3 className="w-4 h-4" />
                    <span>{selectedProject._count?.testRuns || 0} runs</span>
                  </div>
                  <div className="flex items-center space-x-1">
                    <Calendar className="w-4 h-4" />
                    <span>{new Date(selectedProject.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>

                <Badge variant="outline" className={getPlatformColor(selectedProject.platform)}>
                  {selectedProject.platform}
                </Badge>
              </>
            )}

            <Button variant="outline" size="sm" onClick={() => setShowCreateDialog(true)}>
              <Plus className="w-4 h-4 mr-1" />
              New Project
            </Button>
          </div>
        </div>
      </div>

      {/* Create Project Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Create New Project</DialogTitle>
            <DialogDescription>
              Set up a new mobile testing project to organize your apps and test cases.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <label className="block text-sm font-medium mb-2">
                Project Name <span className="text-red-500">*</span>
              </label>
              <Input
                value={newProject.name}
                onChange={(e) => setNewProject({ ...newProject, name: e.target.value })}
                placeholder="e.g., MyApp Mobile Testing"
                className="w-full"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Description</label>
              <Textarea
                value={newProject.description}
                onChange={(e) => setNewProject({ ...newProject, description: e.target.value })}
                placeholder="Describe what this project will test..."
                rows={3}
                className="w-full"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Target Platform</label>
              <Select
                value={newProject.platform}
                onValueChange={(value) => setNewProject({ ...newProject, platform: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Android">
                    <div className="flex items-center space-x-2">
                      <span>🤖</span>
                      <span>Android</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="iOS">
                    <div className="flex items-center space-x-2">
                      <span>🍎</span>
                      <span>iOS</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="Both">
                    <div className="flex items-center space-x-2">
                      <span>📱</span>
                      <span>Cross-Platform</span>
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateProject} disabled={!newProject.name.trim() || isCreating}>
              {isCreating ? "Creating..." : "Create Project"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
