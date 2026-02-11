"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Upload, Smartphone, Loader2, Trash2, Plus, FolderOpen } from "lucide-react"

export default function AppFileManager({ selectedProject, onAppSelect, onAppUploaded }) {
  const [apps, setApps] = useState([])
  const [uploading, setUploading] = useState(false)
  const [loading, setLoading] = useState(false)
  const [dragActive, setDragActive] = useState(false)

  useEffect(() => {
    if (selectedProject) {
      fetchApps()
    } else {
      setApps([])
    }
  }, [selectedProject])

  const fetchApps = async () => {
    if (!selectedProject) return

    setLoading(true)
    try {
      const response = await fetch(`/api/projects/${selectedProject.id}`)
      const data = await response.json()

      if (data.success) {
        setApps(data.project.apps || [])
      }
    } catch (error) {
      console.error("Error fetching apps:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleFileUpload = async (file) => {
    if (!file) return

    if (!selectedProject) {
      alert("Please select a project first")
      return
    }

    // Validate file type
    const validExtensions = [".apk", ".ipa"]
    const fileExtension = file.name.toLowerCase().slice(file.name.lastIndexOf("."))

    if (!validExtensions.includes(fileExtension)) {
      alert("Please upload only APK or IPA files")
      return
    }

    setUploading(true)
    try {
      const formData = new FormData()
      formData.append("file", file)
      formData.append("projectId", selectedProject.id)

      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      })

      const data = await response.json()
      if (data.success) {
        setApps((prev) => [data.app, ...prev])
        onAppUploaded?.()
        alert("File uploaded successfully!")
      } else {
        alert("Upload failed: " + data.error)
      }
    } catch (error) {
      console.error("Upload error:", error)
      alert("Upload failed: " + error.message)
    } finally {
      setUploading(false)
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
      handleFileUpload(e.dataTransfer.files[0])
    }
  }

  const handleFileInput = (e) => {
    if (e.target.files && e.target.files[0]) {
      handleFileUpload(e.target.files[0])
    }
  }

  const formatFileSize = (bytes) => {
    if (bytes === 0) return "0 Bytes"
    const k = 1024
    const sizes = ["Bytes", "KB", "MB", "GB"]
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Number.parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i]
  }

  const deleteApp = async (appId) => {
    if (!confirm("Are you sure you want to delete this app?")) return

    try {
      const response = await fetch(`/api/apps/${appId}`, {
        method: "DELETE",
      })

      const data = await response.json()
      if (data.success) {
        setApps((prev) => prev.filter((app) => app.id !== appId))
        alert("App deleted successfully")
      } else {
        alert("Delete failed: " + data.error)
      }
    } catch (error) {
      console.error("Delete error:", error)
      alert("Delete failed")
    }
  }

  if (!selectedProject) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <FolderOpen className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium mb-2">No Project Selected</h3>
          <p className="text-gray-600">Please select a project from the Projects tab to manage app files.</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">App Files</h2>
          <p className="text-gray-600">
            Project: <span className="font-medium text-blue-600">{selectedProject.name}</span>
          </p>
        </div>
      </div>

      {/* Upload Area */}
      <Card>
        <CardHeader>
          <CardTitle>Upload App File</CardTitle>
          <CardDescription>Upload APK files for Android or IPA files for iOS</CardDescription>
        </CardHeader>
        <CardContent>
          <div
            className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer ${
              dragActive ? "border-blue-500 bg-blue-50" : "border-gray-300 hover:border-gray-400"
            }`}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => document.getElementById("file-upload")?.click()}
          >
            {uploading ? (
              <div className="space-y-4">
                <Loader2 className="h-12 w-12 animate-spin mx-auto text-blue-600" />
                <p className="text-lg font-medium">Uploading file...</p>
                <p className="text-gray-600">Please wait while we process your app file</p>
              </div>
            ) : (
              <div className="space-y-4">
                <Upload className="h-12 w-12 mx-auto text-gray-400" />
                <div>
                  <p className="text-lg font-medium">Drop your app file here</p>
                  <p className="text-gray-600">or click to browse</p>
                </div>
                <Input type="file" accept=".apk,.ipa" onChange={handleFileInput} className="hidden" id="file-upload" />
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Choose File
                </Button>
                <p className="text-sm text-gray-500">Supported formats: APK (Android), IPA (iOS) - Max 100MB</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* App Files List */}
      {loading ? (
        <div className="text-center py-8">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-blue-600" />
          <p className="mt-2 text-gray-600">Loading apps...</p>
        </div>
      ) : apps.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Uploaded Apps ({apps.length})</CardTitle>
            <CardDescription>Manage your uploaded app files</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {apps.map((app) => (
                <div
                  key={app.id}
                  className="flex items-center justify-between p-4 border rounded-lg hover:shadow-sm transition-shadow cursor-pointer"
                  onClick={() => onAppSelect?.(app)}
                >
                  <div className="flex items-center space-x-4">
                    <Smartphone className="h-8 w-8 text-gray-500" />
                    <div>
                      <h4 className="font-medium">{app.name}</h4>
                      <p className="text-sm text-gray-600">{app.fileName}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant={app.platform === "android" ? "default" : "secondary"}>
                          {app.platform.toUpperCase()}
                        </Badge>
                        <span className="text-xs text-gray-500">{formatFileSize(app.fileSize)}</span>
                        <span className="text-xs text-gray-500">{new Date(app.createdAt).toLocaleDateString()}</span>
                      </div>
                      {app.packageName && <p className="text-xs text-gray-400 mt-1">{app.packageName}</p>}
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={(e) => {
                        e.stopPropagation()
                        deleteApp(app.id)
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-8 text-center">
            <Smartphone className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">No Apps Uploaded</h3>
            <p className="text-gray-600 mb-4">Upload your first app file to start testing.</p>
            <div className="space-y-2 text-sm text-gray-500">
              <p>• APK files for Android apps</p>
              <p>• IPA files for iOS apps</p>
              <p>• Maximum file size: 100MB</p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
