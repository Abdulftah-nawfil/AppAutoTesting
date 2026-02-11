"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { AlertCircle, CheckCircle, Info, AlertTriangle, X, ChevronDown, ChevronUp, Copy, Loader2 } from "lucide-react"

interface ModernAlertProps {
  type: "success" | "error" | "warning" | "info" | "loading"
  title: string
  description: string
  tags?: string[]
  dismissible?: boolean
  onDismiss?: () => void
  showDetails?: boolean
  details?: string
  showCopy?: boolean
  copyText?: string
  gradient?: boolean
  className?: string
}

export function ModernAlert({
  type,
  title,
  description,
  tags = [],
  dismissible = true,
  onDismiss,
  showDetails = false,
  details,
  showCopy = false,
  copyText,
  gradient = false,
  className = "",
}: ModernAlertProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    if (copyText) {
      try {
        await navigator.clipboard.writeText(copyText)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      } catch (error) {
        console.error("Failed to copy:", error)
      }
    }
  }

  const getIcon = () => {
    switch (type) {
      case "success":
        return <CheckCircle className="w-5 h-5" />
      case "error":
        return <AlertCircle className="w-5 h-5" />
      case "warning":
        return <AlertTriangle className="w-5 h-5" />
      case "info":
        return <Info className="w-5 h-5" />
      case "loading":
        return <Loader2 className="w-5 h-5 animate-spin" />
      default:
        return <Info className="w-5 h-5" />
    }
  }

  const getColors = () => {
    const baseColors = {
      success: {
        bg: "bg-green-50",
        border: "border-green-200",
        text: "text-green-800",
        icon: "text-green-600",
        gradient: "from-green-50 to-emerald-50",
      },
      error: {
        bg: "bg-red-50",
        border: "border-red-200",
        text: "text-red-800",
        icon: "text-red-600",
        gradient: "from-red-50 to-rose-50",
      },
      warning: {
        bg: "bg-yellow-50",
        border: "border-yellow-200",
        text: "text-yellow-800",
        icon: "text-yellow-600",
        gradient: "from-yellow-50 to-amber-50",
      },
      info: {
        bg: "bg-blue-50",
        border: "border-blue-200",
        text: "text-blue-800",
        icon: "text-blue-600",
        gradient: "from-blue-50 to-cyan-50",
      },
      loading: {
        bg: "bg-purple-50",
        border: "border-purple-200",
        text: "text-purple-800",
        icon: "text-purple-600",
        gradient: "from-purple-50 to-indigo-50",
      },
    }

    return baseColors[type]
  }

  const colors = getColors()

  return (
    <Card
      className={`
        ${gradient ? `bg-gradient-to-r ${colors.gradient}` : colors.bg}
        ${colors.border} 
        border-l-4 
        shadow-lg 
        transition-all 
        duration-300 
        hover:shadow-xl
        ${className}
      `}
    >
      <div className="p-4">
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-3 flex-1">
            <div className={`${colors.icon} flex-shrink-0 mt-0.5`}>{getIcon()}</div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <h4 className={`font-semibold ${colors.text}`}>{title}</h4>
                {tags.length > 0 && (
                  <div className="flex gap-1 flex-wrap">
                    {tags.map((tag, index) => (
                      <Badge
                        key={index}
                        variant="outline"
                        className={`text-xs ${colors.text} ${colors.border} bg-white/50`}
                      >
                        {tag}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
              <p className={`text-sm ${colors.text} opacity-90`}>{description}</p>

              {/* Action Buttons */}
              {(showDetails || showCopy) && (
                <div className="flex items-center gap-2 mt-3">
                  {showDetails && details && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setIsExpanded(!isExpanded)}
                      className={`text-xs ${colors.text} ${colors.border} hover:bg-white/50`}
                    >
                      {isExpanded ? <ChevronUp className="w-3 h-3 mr-1" /> : <ChevronDown className="w-3 h-3 mr-1" />}
                      {isExpanded ? "Hide" : "Show"} Details
                    </Button>
                  )}
                  {showCopy && copyText && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleCopy}
                      className={`text-xs ${colors.text} ${colors.border} hover:bg-white/50`}
                    >
                      <Copy className="w-3 h-3 mr-1" />
                      {copied ? "Copied!" : "Copy"}
                    </Button>
                  )}
                </div>
              )}

              {/* Expandable Details */}
              {isExpanded && details && (
                <div className="mt-3 p-3 bg-white/50 rounded-lg border border-white/20">
                  <pre className={`text-xs ${colors.text} whitespace-pre-wrap font-mono overflow-x-auto`}>
                    {details}
                  </pre>
                </div>
              )}
            </div>
          </div>

          {/* Dismiss Button */}
          {dismissible && onDismiss && (
            <Button
              size="sm"
              variant="ghost"
              onClick={onDismiss}
              className={`${colors.text} hover:bg-white/20 flex-shrink-0 ml-2`}
            >
              <X className="w-4 h-4" />
            </Button>
          )}
        </div>
      </div>
    </Card>
  )
}

export default ModernAlert
