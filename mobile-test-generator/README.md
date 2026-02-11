# Mobile Test Generator

A comprehensive mobile app testing platform that automates test case generation and execution.

## Features

- **Project Management**: Organize your testing projects
- **App File Management**: Upload and manage APK/IPA files
- **Device Management**: Connect and manage Android/iOS devices and emulators
- **Automated Test Generation**: AI-powered test case generation
- **Test Execution**: Run tests on real devices and emulators

## Setup Instructions

### Prerequisites

1. **Node.js** (v18 or higher)
2. **PostgreSQL** database
3. **Android SDK** (for Android testing)
4. **Xcode** (for iOS testing, macOS only)

### Installation

1. Clone the repository
2. Install dependencies:
   \`\`\`bash
   npm install
   \`\`\`

3. Set up environment variables:
   \`\`\`bash
   # Create .env file
   DATABASE_URL="postgresql://username:password@localhost:5432/mobile_test_db"
   GOOGLE_AI_API_KEY="your-google-ai-api-key"
   \`\`\`

4. Set up the database:
   \`\`\`bash
   npm run db:generate
   npm run db:push
   \`\`\`

5. Start the development server:
   \`\`\`bash
   npm run dev
   \`\`\`

### Device Setup

#### Android Devices
1. Enable USB debugging on your Android device
2. Connect via USB
3. Run `adb devices` to verify connection

#### Android Emulators
1. Install Android Studio
2. Create and start an AVD (Android Virtual Device)
3. The app will automatically detect running emulators

#### iOS Simulators (macOS only)
1. Install Xcode
2. Start a simulator from Xcode
3. The app will automatically detect running simulators

## Usage

1. **Create a Project**: Start by creating a new project to organize your testing
2. **Upload Apps**: Upload APK (Android) or IPA (iOS) files to your project
3. **Connect Devices**: Ensure your devices/emulators are connected and detected
4. **Generate Tests**: Use AI-powered test generation or create manual test cases
5. **Run Tests**: Execute tests on your connected devices

## API Endpoints

- `GET /api/projects` - List all projects
- `POST /api/projects` - Create a new project
- `GET /api/devices` - List connected devices
- `POST /api/upload` - Upload app files
- `GET /api/projects/[id]` - Get project details

## Troubleshooting

### No Devices Detected
- Ensure ADB is installed and in your PATH
- Check USB debugging is enabled on Android devices
- Verify emulators/simulators are running

### Database Connection Issues
- Check your DATABASE_URL environment variable
- Ensure PostgreSQL is running
- Run database migrations: `npm run db:push`

### File Upload Issues
- Check file permissions in the uploads directory
- Ensure file size is under 100MB
- Verify file format (APK for Android, IPA for iOS)
