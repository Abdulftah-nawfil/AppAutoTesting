"use client"

export default function AppAnalysisSection({ extractedData }) {
  if (!extractedData) return null

  const isAndroid = extractedData.type === "apk"
  const appInfo = isAndroid ? extractedData.packageInfo : extractedData.bundleInfo
  const uiStructure = extractedData.uiStructure

  return (
    <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
      <h3 className="text-xl font-semibold text-gray-900 mb-4 flex items-center gap-2">
        <svg className="h-6 w-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
          />
        </svg>
        App Analysis Results
      </h3>

      <div className="grid md:grid-cols-2 gap-6">
        {/* App Information */}
        <div className="space-y-4">
          <h4 className="font-semibold text-gray-800 border-b border-gray-200 pb-2">Application Information</h4>

          <div className="space-y-3">
            <div className="flex items-center gap-3">
              {extractedData.appIcon && (
                <img
                  src={extractedData.appIcon || "/placeholder.svg"}
                  alt="App Icon"
                  className="w-12 h-12 rounded-lg border border-gray-200"
                />
              )}
              <div>
                <p className="font-medium text-gray-900">{isAndroid ? appInfo.packageName : appInfo.bundleName}</p>
                <p className="text-sm text-gray-600">
                  Version: {isAndroid ? appInfo.versionName : appInfo.version}
                  {isAndroid && ` (${appInfo.versionCode})`}
                  {!isAndroid && appInfo.buildNumber && ` (${appInfo.buildNumber})`}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-600">Platform:</span>
                <span className="ml-2 font-medium">{isAndroid ? "Android" : "iOS"}</span>
              </div>
              <div>
                <span className="text-gray-600">File Size:</span>
                <span className="ml-2 font-medium">{formatFileSize(extractedData.fileSize)}</span>
              </div>
              {isAndroid && (
                <>
                  <div>
                    <span className="text-gray-600">Min SDK:</span>
                    <span className="ml-2 font-medium">{appInfo.minSdkVersion || "N/A"}</span>
                  </div>
                  <div>
                    <span className="text-gray-600">Target SDK:</span>
                    <span className="ml-2 font-medium">{appInfo.targetSdkVersion || "N/A"}</span>
                  </div>
                </>
              )}
              {!isAndroid && (
                <>
                  <div>
                    <span className="text-gray-600">Min iOS:</span>
                    <span className="ml-2 font-medium">{appInfo.minimumOSVersion || "N/A"}</span>
                  </div>
                  <div>
                    <span className="text-gray-600">Bundle ID:</span>
                    <span className="ml-2 font-medium text-xs">{appInfo.bundleId}</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* UI Structure Analysis */}
        <div className="space-y-4">
          <h4 className="font-semibold text-gray-800 border-b border-gray-200 pb-2">UI Structure Analysis</h4>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-blue-50 rounded-lg p-3 text-center">
                <div className="text-2xl font-bold text-blue-600">{uiStructure.totalScreens}</div>
                <div className="text-sm text-blue-800">{isAndroid ? "Activities" : "View Controllers"}</div>
              </div>
              <div className="bg-green-50 rounded-lg p-3 text-center">
                <div className="text-2xl font-bold text-green-600">{uiStructure.formScreens?.length || 0}</div>
                <div className="text-sm text-green-800">Form Screens</div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Login Screen:</span>
                <span
                  className={`px-2 py-1 rounded-full text-xs font-medium ${
                    uiStructure.hasLoginScreen ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {uiStructure.hasLoginScreen ? "Detected" : "Not Found"}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-gray-600">Navigation:</span>
                <span
                  className={`px-2 py-1 rounded-full text-xs font-medium ${
                    (isAndroid ? uiStructure.hasNavigationDrawer : uiStructure.hasNavigationController)
                      ? "bg-green-100 text-green-800"
                      : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {(isAndroid ? uiStructure.hasNavigationDrawer : uiStructure.hasNavigationController)
                    ? "Detected"
                    : "Basic"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Permissions/Capabilities */}
      {((isAndroid && appInfo.permissions?.length > 0) || (!isAndroid && appInfo.orientations?.length > 0)) && (
        <div className="mt-6 pt-6 border-t border-gray-200">
          <h4 className="font-semibold text-gray-800 mb-3">{isAndroid ? "Permissions" : "Capabilities"}</h4>
          <div className="flex flex-wrap gap-2">
            {isAndroid
              ? appInfo.permissions.slice(0, 8).map((permission, index) => (
                  <span
                    key={index}
                    className="px-3 py-1 bg-orange-100 text-orange-800 rounded-full text-xs font-medium"
                  >
                    {permission.replace("android.permission.", "")}
                  </span>
                ))
              : appInfo.orientations?.map((orientation, index) => (
                  <span key={index} className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-medium">
                    {orientation.replace("UIInterfaceOrientation", "")}
                  </span>
                ))}
            {isAndroid && appInfo.permissions.length > 8 && (
              <span className="px-3 py-1 bg-gray-100 text-gray-600 rounded-full text-xs font-medium">
                +{appInfo.permissions.length - 8} more
              </span>
            )}
          </div>
        </div>
      )}

      {/* Extracted Timestamp */}
      <div className="mt-4 pt-4 border-t border-gray-100">
        <p className="text-xs text-gray-500">Analyzed on {new Date(extractedData.extractedAt).toLocaleString()}</p>
      </div>
    </div>
  )

  function formatFileSize(bytes) {
    if (bytes === 0) return "0 Bytes"
    const k = 1024
    const sizes = ["Bytes", "KB", "MB", "GB"]
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Number.parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i]
  }
}
