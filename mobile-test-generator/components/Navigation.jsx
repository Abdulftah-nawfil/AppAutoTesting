"use client"

export default function Navigation({ activeTab, setActiveTab, uploadedFile, testCases }) {
  const tabs = [
    {
      id: "upload",
      label: "Upload App",
      icon: "📱",
      disabled: false,
    },
    {
      id: "processing",
      label: "Processing",
      icon: "⚡",
      disabled: !uploadedFile,
    },
    {
      id: "results",
      label: "Test Cases",
      icon: "📋",
      disabled: testCases.length === 0,
    },
  ]

  return (
    <div className="bg-white rounded-xl shadow-lg p-2">
      <nav className="flex space-x-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => !tab.disabled && setActiveTab(tab.id)}
            disabled={tab.disabled}
            className={`
              flex-1 flex items-center justify-center gap-2 px-6 py-4 rounded-lg font-medium transition-all duration-200
              ${
                activeTab === tab.id
                  ? "bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg transform scale-105"
                  : tab.disabled
                    ? "text-gray-400 cursor-not-allowed"
                    : "text-gray-600 hover:bg-gray-50 hover:text-gray-800"
              }
            `}
          >
            <span className="text-lg">{tab.icon}</span>
            <span>{tab.label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}
