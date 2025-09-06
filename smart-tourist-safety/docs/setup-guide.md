# Smart Tourist Safety - Setup & Development Guide

## Prerequisites

Before setting up the development environment, ensure you have the following installed:

### Required Software

- **Node.js** v18.0.0 or higher
- **npm** v9.0.0 or higher (or **yarn** v3.0.0+)
- **Python** v3.9 or higher
- **Flutter** v3.16.0 or higher
- **PostgreSQL** v15.0 or higher
- **Redis** v6.0 or higher
- **Docker** v20.0 or higher (optional, for containerized setup)
- **Git** v2.30 or higher

### Development Tools

- **VS Code** (recommended) with extensions:
  - Flutter & Dart
  - TypeScript & JavaScript
  - Python
  - Docker
  - PostgreSQL
- **Android Studio** (for Android development)
- **Xcode** (for iOS development, macOS only)

## Initial Setup

### 1. Clone the Repository

```bash
git clone <repository-url>
cd smart-tourist-safety
```

### 2. Environment Setup

Create environment files for each service:

```bash
# Backend API
cp backend-api/.env.example backend-api/.env

# Web Dashboard
cp web-dashboard/.env.local.example web-dashboard/.env.local

# AI Service
cp ai-service/.env.example ai-service/.env

# Blockchain Service
cp blockchain-service/.env.example blockchain-service/.env
```

## Database Setup

### PostgreSQL Installation & Configuration

#### Windows

```bash
# Download and install PostgreSQL from https://www.postgresql.org/download/windows/
# Or use chocolatey
choco install postgresql

# Start PostgreSQL service
net start postgresql-x64-15
```

#### macOS

```bash
# Using Homebrew
brew install postgresql@15
brew services start postgresql@15
```

#### Linux (Ubuntu/Debian)

```bash
sudo apt update
sudo apt install postgresql-15 postgresql-contrib
sudo systemctl start postgresql
sudo systemctl enable postgresql
```

### Database Creation

```bash
# Connect to PostgreSQL
sudo -u postgres psql

# Create database and user
CREATE DATABASE smart_tourist_safety;
CREATE USER sts_user WITH ENCRYPTED PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE smart_tourist_safety TO sts_user;
\q
```

### Redis Installation

#### Windows

```bash
# Download from https://redis.io/download or use chocolatey
choco install redis-64
# Start Redis service
redis-server
```

#### macOS

```bash
brew install redis
brew services start redis
```

#### Linux

```bash
sudo apt install redis-server
sudo systemctl start redis
sudo systemctl enable redis
```

## Service Setup

### 1. Backend API (NestJS)

```bash
cd backend-api

# Install dependencies
npm install

# Configure environment variables
nano .env
```

**Backend API Environment (.env):**

```env
# Database
DATABASE_URL="postgresql://sts_user:your_password@localhost:5432/smart_tourist_safety?schema=public"

# JWT Configuration
JWT_SECRET="your-super-secret-jwt-key-change-in-production"
JWT_EXPIRES_IN="7d"

# Redis
REDIS_HOST="localhost"
REDIS_PORT=6379
REDIS_PASSWORD=""

# Firebase (for push notifications)
FIREBASE_PROJECT_ID="your-firebase-project-id"
FIREBASE_PRIVATE_KEY="your-firebase-private-key"
FIREBASE_CLIENT_EMAIL="your-firebase-client-email"

# External Services
TWILIO_ACCOUNT_SID="your-twilio-sid"
TWILIO_AUTH_TOKEN="your-twilio-token"
SENDGRID_API_KEY="your-sendgrid-key"

# Application
PORT=3000
NODE_ENV="development"
API_VERSION="v1"
```

```bash
# Run Prisma migrations
npm run prisma:generate
npm run prisma:migrate

# Start development server
npm run start:dev
```

### 2. Web Dashboard (Next.js)

```bash
cd web-dashboard

# Install dependencies
npm install

# Configure environment variables
nano .env.local
```

**Web Dashboard Environment (.env.local):**

```env
# API Configuration
NEXT_PUBLIC_API_URL="http://localhost:3000/api/v1"
NEXT_PUBLIC_WS_URL="ws://localhost:3000"

# Maps Configuration
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY="your-google-maps-api-key"
NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN="your-mapbox-token"

# Authentication
NEXTAUTH_URL="http://localhost:3001"
NEXTAUTH_SECRET="your-nextauth-secret"

# Feature Flags
NEXT_PUBLIC_ENABLE_BLOCKCHAIN="true"
NEXT_PUBLIC_ENABLE_AI_FEATURES="true"
```

```bash
# Start development server
npm run dev
```

### 3. Mobile App (Flutter)

```bash
cd mobile-app

# Install Flutter dependencies
flutter pub get

# Configure Firebase (follow Firebase setup guide)
# - Add google-services.json (Android)
# - Add GoogleService-Info.plist (iOS)

# Run code generation
flutter packages pub run build_runner build

# Run the app
flutter run
```

**Mobile App Configuration (lib/core/config.dart):**

```dart
class AppConfig {
  static const String apiBaseUrl = 'http://localhost:3000/api/v1';
  static const String wsUrl = 'ws://localhost:3000';
  static const String googleMapsApiKey = 'your-google-maps-api-key';

  // Environment-specific settings
  static const bool enableLogging = true;
  static const bool enableAnalytics = false;
}
```

### 4. AI Service (FastAPI)

```bash
cd ai-service

# Create Python virtual environment
python -m venv venv

# Activate virtual environment
# Windows
venv\Scripts\activate
# macOS/Linux
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Configure environment variables
nano .env
```

**AI Service Environment (.env):**

```env
# Database
DATABASE_URL="postgresql://sts_user:your_password@localhost:5432/smart_tourist_safety"

# ML Configuration
ML_MODEL_PATH="./app/models"
ENABLE_GPU="false"
BATCH_SIZE=32

# API Configuration
API_HOST="0.0.0.0"
API_PORT=8000
API_WORKERS=1

# Logging
LOG_LEVEL="INFO"
LOG_FORMAT="JSON"

# Redis
REDIS_URL="redis://localhost:6379"
```

```bash
# Start development server
uvicorn app.main:app --reload --port 8000
```

### 5. Blockchain Service (Node.js + Hardhat)

```bash
cd blockchain-service

# Install dependencies
npm install

# Configure environment variables
nano .env
```

**Blockchain Service Environment (.env):**

```env
# Network Configuration
ETHEREUM_NETWORK="localhost"
ETHEREUM_RPC_URL="http://127.0.0.1:8545"
PRIVATE_KEY="your-ethereum-private-key"

# Contract Configuration
CONTRACT_ADDRESS=""
GAS_LIMIT="3000000"
GAS_PRICE="20000000000"

# API Configuration
PORT=3002
NODE_ENV="development"

# Database
DATABASE_URL="postgresql://sts_user:your_password@localhost:5432/smart_tourist_safety"
```

```bash
# Start local Ethereum network (new terminal)
npx hardhat node

# Compile and deploy contracts
npm run compile
npm run deploy:localhost

# Start API service
npm run dev
```

## Development Workflow

### Running All Services

Create a script to start all services simultaneously:

**start-dev.sh (Linux/macOS) or start-dev.bat (Windows):**

```bash
#!/bin/bash

# Start Redis (if not running as service)
redis-server &

# Start PostgreSQL (if not running as service)
# pg_ctl -D /usr/local/var/postgres start &

# Start Backend API
cd backend-api && npm run start:dev &

# Start Web Dashboard
cd web-dashboard && npm run dev &

# Start AI Service
cd ai-service && source venv/bin/activate && uvicorn app.main:app --reload --port 8000 &

# Start Blockchain Service
cd blockchain-service && npm run dev &

echo "All services started!"
echo "Backend API: http://localhost:3000"
echo "Web Dashboard: http://localhost:3001"
echo "AI Service: http://localhost:8000"
echo "Blockchain Service: http://localhost:3002"
```

### Testing Setup

#### Backend API Tests

```bash
cd backend-api
npm run test          # Unit tests
npm run test:e2e      # End-to-end tests
npm run test:cov      # Coverage report
```

#### Web Dashboard Tests

```bash
cd web-dashboard
npm run test          # Jest tests
npm run test:coverage # Coverage report
```

#### Mobile App Tests

```bash
cd mobile-app
flutter test          # Unit and widget tests
flutter test integration_test/ # Integration tests
```

#### AI Service Tests

```bash
cd ai-service
source venv/bin/activate
pytest                # All tests
pytest --cov         # Coverage report
```

## Docker Setup (Alternative)

For a simplified setup using Docker:

### Prerequisites

- Docker Desktop installed
- Docker Compose v2.0+

### Quick Start with Docker

```bash
# Build and start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop all services
docker-compose down
```

### Individual Service Containers

```bash
# Backend API
cd backend-api
docker build -t smart-tourist-api .
docker run -p 3000:3000 smart-tourist-api

# AI Service
cd ai-service
docker build -t smart-tourist-ai .
docker run -p 8000:8000 smart-tourist-ai

# Web Dashboard
cd web-dashboard
docker build -t smart-tourist-dashboard .
docker run -p 3001:3001 smart-tourist-dashboard
```

## IDE Configuration

### VS Code Workspace Settings

Create `.vscode/settings.json`:

```json
{
  "typescript.preferences.importModuleSpecifier": "relative",
  "eslint.workingDirectories": [
    "backend-api",
    "web-dashboard",
    "blockchain-service"
  ],
  "python.defaultInterpreterPath": "./ai-service/venv/bin/python",
  "flutter.sdkPath": "/path/to/flutter/sdk",
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": true
  }
}
```

### Recommended Extensions

```json
{
  "recommendations": [
    "ms-vscode.vscode-typescript-next",
    "bradlc.vscode-tailwindcss",
    "dart-code.flutter",
    "ms-python.python",
    "ms-vscode.vscode-docker",
    "cweijan.vscode-postgresql-client2"
  ]
}
```

## Troubleshooting

### Common Issues

#### Port Conflicts

```bash
# Check what's running on ports
netstat -tulpn | grep :3000
lsof -i :3000

# Kill process on port
kill -9 $(lsof -t -i:3000)
```

#### Database Connection Issues

```bash
# Test PostgreSQL connection
psql -h localhost -U sts_user -d smart_tourist_safety

# Check PostgreSQL status
sudo service postgresql status
```

#### Flutter Issues

```bash
# Clean Flutter project
flutter clean
flutter pub get
flutter pub run build_runner build --delete-conflicting-outputs

# Check Flutter doctor
flutter doctor -v
```

#### Python/AI Service Issues

```bash
# Recreate virtual environment
rm -rf venv
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

### Performance Tips

1. **Use SSD**: Store databases and node_modules on SSD
2. **Increase Memory**: Allocate sufficient RAM for development
3. **Code Splitting**: Use lazy loading in frontend applications
4. **Database Indexes**: Add indexes for frequently queried columns
5. **Caching**: Use Redis for frequently accessed data

### Getting Help

- **Documentation**: Check `/docs` folder for detailed guides
- **API Documentation**:
  - Backend: `http://localhost:3000/api/docs`
  - AI Service: `http://localhost:8000/docs`
- **Issues**: Create GitHub issues for bugs or feature requests
- **Discussions**: Use GitHub Discussions for questions

## Contributing Guidelines

1. **Fork** the repository
2. **Create** feature branch from `develop`
3. **Follow** coding standards and run linters
4. **Write** tests for new features
5. **Update** documentation as needed
6. **Submit** pull request with clear description

### Code Quality Standards

- **ESLint**: JavaScript/TypeScript linting
- **Prettier**: Code formatting
- **Black**: Python code formatting
- **Flutter Analyze**: Dart code analysis
- **Husky**: Pre-commit hooks for quality checks

This setup guide should get you up and running with the Smart Tourist Safety development environment. Follow the steps carefully and refer to the troubleshooting section if you encounter any issues.
