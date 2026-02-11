import "./globals.css"

export const metadata = {
  title: "Mobile App Test Generator",
  description: "Generate and run tests for mobile applications",
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
