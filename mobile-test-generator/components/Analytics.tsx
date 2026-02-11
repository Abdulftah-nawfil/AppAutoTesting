"use client"

import { useState } from "react"
import { TrendingUp, TrendingDown, BarChart3, PieChart, Calendar, Download } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"

export default function Analytics() {
  const [timeRange, setTimeRange] = useState("7d")
  const [analytics, setAnalytics] = useState({
    testRuns: 156,
    passRate: 89.5,
    avgDuration: 245,
    deviceUsage: {
      android: 65,
      ios: 35,
    },
    trends: {
      testRuns: 12,
      passRate: -2.1,
      avgDuration: -15,
    },
  })

  const chartData = [
    { date: "Jan 1", passed: 45, failed: 5 },
    { date: "Jan 2", passed: 52, failed: 8 },
    { date: "Jan 3", passed: 48, failed: 12 },
    { date: "Jan 4", passed: 61, failed: 9 },
    { date: "Jan 5", passed: 55, failed: 15 },
    { date: "Jan 6", passed: 67, failed: 11 },
    { date: "Jan 7", passed: 59, failed: 7 },
  ]

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Analytics</h1>
          <p className="text-gray-600 mt-1">Test performance insights and trends</p>
        </div>

        <div className="flex items-center space-x-4">
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value)}
            className="px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
          </select>

          <Button variant="outline">
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Test Runs</p>
                <p className="text-3xl font-bold text-gray-900">{analytics.testRuns}</p>
                <div className="flex items-center mt-2">
                  <TrendingUp className="w-4 h-4 text-green-600 mr-1" />
                  <span className="text-sm text-green-600">+{analytics.trends.testRuns}%</span>
                </div>
              </div>
              <BarChart3 className="w-8 h-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Pass Rate</p>
                <p className="text-3xl font-bold text-gray-900">{analytics.passRate}%</p>
                <div className="flex items-center mt-2">
                  <TrendingDown className="w-4 h-4 text-red-600 mr-1" />
                  <span className="text-sm text-red-600">{analytics.trends.passRate}%</span>
                </div>
              </div>
              <PieChart className="w-8 h-8 text-green-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Avg Duration</p>
                <p className="text-3xl font-bold text-gray-900">{analytics.avgDuration}s</p>
                <div className="flex items-center mt-2">
                  <TrendingDown className="w-4 h-4 text-green-600 mr-1" />
                  <span className="text-sm text-green-600">{analytics.trends.avgDuration}s</span>
                </div>
              </div>
              <Calendar className="w-8 h-8 text-purple-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Device Usage</p>
                <div className="mt-2">
                  <div className="flex items-center justify-between text-sm">
                    <span>Android</span>
                    <span>{analytics.deviceUsage.android}%</span>
                  </div>
                  <div className="w-full h-2 bg-gray-200 rounded-full mt-1">
                    <div
                      className="h-2 bg-green-600 rounded-full"
                      style={{ width: `${analytics.deviceUsage.android}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-sm mt-2">
                    <span>iOS</span>
                    <span>{analytics.deviceUsage.ios}%</span>
                  </div>
                  <div className="w-full h-2 bg-gray-200 rounded-full mt-1">
                    <div className="h-2 bg-blue-600 rounded-full" style={{ width: `${analytics.deviceUsage.ios}%` }} />
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Test Results Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Test Results Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64 flex items-end justify-between space-x-2">
              {chartData.map((data, index) => (
                <div key={index} className="flex flex-col items-center space-y-2 flex-1">
                  <div className="flex flex-col items-center space-y-1 w-full">
                    <div
                      className="bg-green-500 rounded-t w-full"
                      style={{ height: `${(data.passed / 70) * 200}px` }}
                    />
                    <div className="bg-red-500 rounded-b w-full" style={{ height: `${(data.failed / 70) * 200}px` }} />
                  </div>
                  <span className="text-xs text-gray-600 transform -rotate-45">{data.date}</span>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-center space-x-4 mt-4">
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 bg-green-500 rounded" />
                <span className="text-sm">Passed</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 bg-red-500 rounded" />
                <span className="text-sm">Failed</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Top Failing Tests */}
        <Card>
          <CardHeader>
            <CardTitle>Top Failing Tests</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {[
                { name: "Login Flow", failures: 12, rate: 15 },
                { name: "Payment Process", failures: 8, rate: 10 },
                { name: "Registration", failures: 6, rate: 8 },
                { name: "Search Function", failures: 4, rate: 5 },
                { name: "Profile Update", failures: 3, rate: 4 },
              ].map((test, index) => (
                <div key={index} className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900">{test.name}</p>
                    <p className="text-sm text-gray-600">{test.failures} failures</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium text-red-600">{test.rate}%</p>
                    <div className="w-16 h-2 bg-gray-200 rounded-full">
                      <div className="h-2 bg-red-500 rounded-full" style={{ width: `${test.rate * 5}%` }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
