"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import { Smartphone, Battery, Play, Square, MoreVertical, Filter, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

export default function DeviceCloud() {
  const [devices, setDevices] = useState([])
  const [filter, setFilter] = useState("all")
  const [searchTerm, setSearchTerm] = useState("")

  useEffect(() => {
    loadDevices()
  }, [])

  const loadDevices = async () => {
    // Mock device data
    const mockDevices = [
      {
        id: 1,
        name: "Samsung Galaxy S23",
        platform: "Android",
        version: "13.0",
        status: "available",
        location: "US East",
        specs: { ram: "8GB", storage: "256GB" },
        battery: 85,
        inUse: false,
      },
      {
        id: 2,
        name: "iPhone 14 Pro",
        platform: "iOS",
        version: "16.0",
        status: "available",
        location: "US West",
        specs: { ram: "6GB", storage: "128GB" },
        battery: 92,
        inUse: false,
      },
      {
        id: 3,
        name: "Google Pixel 7",
        platform: "Android",
        version: "13.0",
        status: "busy",
        location: "EU Central",
        specs: { ram: "8GB", storage: "128GB" },
        battery: 78,
        inUse: true,
        currentTest: "Login Flow Test",
      },
    ]
    setDevices(mockDevices)
  }

  const filteredDevices = devices.filter((device) => {
    const matchesFilter = filter === "all" || device.platform.toLowerCase() === filter
    const matchesSearch = device.name.toLowerCase().includes(searchTerm.toLowerCase())
    return matchesFilter && matchesSearch
  })

  const startTest = (deviceId) => {
    setDevices(
      devices.map((device) =>
        device.id === deviceId ? { ...device, status: "busy", inUse: true, currentTest: "Running Test..." } : device,
      ),
    )
  }

  const stopTest = (deviceId) => {
    setDevices(
      devices.map((device) =>
        device.id === deviceId ? { ...device, status: "available", inUse: false, currentTest: null } : device,
      ),
    )
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Device Cloud</h1>
          <p className="text-gray-600 mt-1">Real devices available for testing</p>
        </div>

        <div className="flex items-center space-x-4">
          {/* Search */}
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search devices..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {/* Filter */}
          <div className="flex items-center space-x-2">
            <Filter className="w-4 h-4 text-gray-400" />
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">All Platforms</option>
              <option value="android">Android</option>
              <option value="ios">iOS</option>
            </select>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Devices</p>
                <p className="text-3xl font-bold text-gray-900">{devices.length}</p>
              </div>
              <Smartphone className="w-8 h-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Available</p>
                <p className="text-3xl font-bold text-green-600">
                  {devices.filter((d) => d.status === "available").length}
                </p>
              </div>
              <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                <div className="w-3 h-3 bg-green-500 rounded-full" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">In Use</p>
                <p className="text-3xl font-bold text-orange-600">
                  {devices.filter((d) => d.status === "busy").length}
                </p>
              </div>
              <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center">
                <div className="w-3 h-3 bg-orange-500 rounded-full" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Offline</p>
                <p className="text-3xl font-bold text-gray-600">
                  {devices.filter((d) => d.status === "offline").length}
                </p>
              </div>
              <div className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center">
                <div className="w-3 h-3 bg-gray-500 rounded-full" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Device Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredDevices.map((device) => (
          <motion.div key={device.id} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
            <Card
              className={`cursor-pointer transition-all ${
                device.status === "available"
                  ? "border-green-200 hover:border-green-300"
                  : device.status === "busy"
                    ? "border-orange-200"
                    : "border-gray-200"
              }`}
            >
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div
                      className={`w-3 h-3 rounded-full ${
                        device.status === "available"
                          ? "bg-green-500"
                          : device.status === "busy"
                            ? "bg-orange-500"
                            : "bg-gray-500"
                      }`}
                    />
                    <Badge variant={device.platform === "iOS" ? "default" : "secondary"}>{device.platform}</Badge>
                  </div>
                  <Button variant="ghost" size="sm">
                    <MoreVertical className="w-4 h-4" />
                  </Button>
                </div>
                <CardTitle className="text-lg">{device.name}</CardTitle>
                <p className="text-sm text-gray-600">
                  {device.platform} {device.version}
                </p>
              </CardHeader>

              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">Location:</span>
                    <span className="font-medium">{device.location}</span>
                  </div>

                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">RAM/Storage:</span>
                    <span className="font-medium">
                      {device.specs.ram}/{device.specs.storage}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">Battery:</span>
                    <div className="flex items-center space-x-1">
                      <Battery className="w-4 h-4" />
                      <span className="font-medium">{device.battery}%</span>
                    </div>
                  </div>

                  {device.currentTest && (
                    <div className="text-sm">
                      <span className="text-gray-600">Running:</span>
                      <p className="font-medium text-orange-600">{device.currentTest}</p>
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-4 border-t border-gray-200">
                  {device.status === "available" ? (
                    <Button size="sm" className="w-full" onClick={() => startTest(device.id)}>
                      <Play className="w-4 h-4 mr-2" />
                      Start Test
                    </Button>
                  ) : device.status === "busy" ? (
                    <Button size="sm" variant="outline" className="w-full" onClick={() => stopTest(device.id)}>
                      <Square className="w-4 h-4 mr-2" />
                      Stop Test
                    </Button>
                  ) : (
                    <Button size="sm" disabled className="w-full">
                      Offline
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>
    </div>
  )
}
