"use client"

import { useState } from "react"
import {
  LayoutDashboard,
  TestTube,
  BarChart3,
  FolderOpen,
  Upload,
  Settings,
  X,
  Zap,
  ChevronRight,
  Search,
  Smartphone,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

export default function SidebarNavigation({ activeTab, setActiveTab, testCases, uploadedFile }) {
  const [isCollapsed, setIsCollapsed] = useState(false)

  const navigationItems = [
    {
      id: "dashboard",
      label: "Dashboard",
      icon: LayoutDashboard,
      description: "Overview & Analytics",
      disabled: false,
      badge: null,
    },
    {
      id: "projects",
      label: "Projects",
      icon: FolderOpen,
      description: "Manage Projects",
      disabled: false,
      badge: null,
    },
    {
      id: "apps",
      label: "Apps",
      icon: Upload,
      description: "Upload & Manage Apps",
      disabled: false,
      badge: uploadedFile ? "1" : null,
    },
    {
      id: "devices",
      label: "Devices",
      icon: Smartphone,
      description: "Connected Devices",
      disabled: false,
      badge: null,
    },
    {
      id: "inspector",
      label: "App Inspector",
      icon: Search,
      description: "Inspect UI Elements",
      disabled: false,
      badge: null,
    },
    {
      id: "test-cases",
      label: "Test Cases",
      icon: TestTube,
      description: "Manage Test Cases",
      disabled: false,
      badge: testCases.length > 0 ? testCases.length.toString() : null,
    },
    {
      id: "results",
      label: "Test Results",
      icon: BarChart3,
      description: "View Test Results",
      disabled: false,
      badge: null,
    },
    {
      id: "settings",
      label: "Settings",
      icon: Settings,
      description: "App Configuration",
      disabled: false,
      badge: null,
    },
  ]

  return (
    <div
      className={`bg-white border-r border-gray-200 flex flex-col shadow-lg relative z-10 transition-all duration-300 ${
        isCollapsed ? "w-20" : "w-72"
      }`}
    >
      {/* Header with Logo */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          {!isCollapsed && (
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl flex items-center justify-center">
                <Zap className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">TestGen Pro</h1>
                <p className="text-xs text-gray-500">Mobile Test Generator</p>
              </div>
            </div>
          )}

          <Button variant="ghost" size="sm" onClick={() => setIsCollapsed(!isCollapsed)} className="p-2">
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <X className="w-4 h-4" />}
          </Button>
        </div>
      </div>

      {/* Navigation Items */}
      <nav className="flex-1 p-4 space-y-2">
        {navigationItems.map((item) => (
          <button
            key={item.id}
            onClick={() => !item.disabled && setActiveTab(item.id)}
            disabled={item.disabled}
            className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-left transition-all relative group ${
              activeTab === item.id
                ? "bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-lg"
                : item.disabled
                  ? "text-gray-400 cursor-not-allowed"
                  : "text-gray-700 hover:bg-gray-100"
            }`}
          >
            <item.icon className={`w-5 h-5 ${isCollapsed ? "mx-auto" : ""}`} />

            {!isCollapsed && (
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{item.label}</p>
                    <p className="text-xs opacity-75">{item.description}</p>
                  </div>
                  {item.badge && (
                    <Badge variant={activeTab === item.id ? "secondary" : "outline"} className="text-xs">
                      {item.badge}
                    </Badge>
                  )}
                </div>
              </div>
            )}

            {/* Tooltip for collapsed state */}
            {isCollapsed && (
              <div className="absolute left-full ml-2 px-2 py-1 bg-gray-900 text-white text-sm rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">
                {item.label}
              </div>
            )}
          </button>
        ))}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-gray-200">
        {!isCollapsed && (
          <div className="text-center">
            <Badge variant="outline" className="bg-green-50 text-green-700 border-green-300">
              <Zap className="w-3 h-3 mr-1" />
              WebDriverIO Ready
            </Badge>
          </div>
        )}
      </div>
    </div>
  )
}
