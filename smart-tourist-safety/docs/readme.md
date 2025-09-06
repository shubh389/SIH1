# Smart Tourist Safety System

A comprehensive digital ecosystem for tourist safety management using advanced technologies including AI, blockchain, geofencing, and real-time monitoring capabilities.

## 🏗️ System Architecture

The system consists of 5 main components:

1. **Mobile App** (Flutter) - Tourist-facing application
2. **Web Dashboard** (React/Next.js) - Police/Tourism authority dashboard
3. **Backend API** (Node.js/NestJS) - Core business logic and APIs
4. **AI Service** (Python/FastAPI) - Machine learning and analytics
5. **Blockchain Service** (Solidity/Node.js) - Digital ID management

## 🚀 Key Features

### Tourist Mobile App

- **Digital Identity Management** - Blockchain-based secure tourist profiles
- **SOS/Panic Button** - Instant emergency alerts with location
- **Geo-fencing** - Real-time safety zone monitoring
- **Live Location Sharing** - Share location with trusted contacts
- **QR/UPI Ticketing** - Seamless payment integration
- **Multi-language Support** - Localized experience

### Police/Tourism Dashboard

- **Real-time Monitoring** - Live tourist tracking and alerts
- **Risk Zone Heatmaps** - Data-driven safety visualization
- **Alert Management** - Centralized emergency response
- **Tourist Analytics** - Insights and reporting
- **Resource Management** - Officer and facility coordination

### Backend Services

- **Authentication & Authorization** - JWT-based secure access
- **Real-time Communication** - WebSocket-based live updates
- **Geofencing Engine** - PostGIS-powered location services
- **Notification System** - Multi-channel alert delivery
- **Payment Processing** - Integrated ticketing system

### AI/ML Capabilities

- **Anomaly Detection** - Unusual pattern identification
- **Risk Assessment** - Predictive safety analytics
- **Crowd Analysis** - Tourist density monitoring
- **Behavioral Insights** - Usage pattern analysis

## 📱 Tech Stack

### Mobile App

- **Framework**: Flutter 3.16+
- **State Management**: Riverpod
- **Navigation**: GoRouter
- **Maps**: Google Maps Flutter
- **Authentication**: Firebase Auth
- **Storage**: Hive + SharedPreferences

### Web Dashboard

- **Framework**: Next.js 14 (React 18)
- **Styling**: Tailwind CSS
- **State Management**: Zustand
- **HTTP Client**: Axios + SWR
- **Maps**: Leaflet + React-Leaflet
- **Charts**: Recharts

### Backend API

- **Framework**: NestJS (Node.js)
- **Database**: PostgreSQL + Prisma ORM
- **Authentication**: JWT + Passport
- **Real-time**: Socket.io
- **Documentation**: Swagger/OpenAPI
- **Caching**: Redis

### AI Service

- **Framework**: FastAPI (Python)
- **ML Libraries**: scikit-learn, TensorFlow
- **Data Processing**: Pandas, NumPy
- **Geospatial**: GeoPandas, Shapely
- **Database**: PostgreSQL + SQLAlchemy

### Blockchain Service

- **Smart Contracts**: Solidity
- **Framework**: Hardhat
- **Blockchain**: Ethereum (testnet/mainnet)
- **API**: Node.js + Express
- **Libraries**: ethers.js, OpenZeppelin

## 🛠️ Development Setup

### Prerequisites

- Node.js 18+
- Python 3.9+
- Flutter 3.16+
- PostgreSQL 15+
- Redis 6+
- Docker (optional)

### Quick Start

1. **Clone the repository**

```bash
git clone <repository-url>
cd smart-tourist-safety
```

2. **Backend API Setup**

```bash
cd backend-api
npm install
cp .env.example .env
# Configure database and environment variables
npm run prisma:migrate
npm run start:dev
```

3. **Web Dashboard Setup**

```bash
cd web-dashboard
npm install
cp .env.local.example .env.local
# Configure API endpoints
npm run dev
```

4. **Mobile App Setup**

```bash
cd mobile-app
flutter pub get
flutter run
```

5. **AI Service Setup**

```bash
cd ai-service
pip install -r requirements.txt
cp .env.example .env
# Configure database and ML model paths
uvicorn app.main:app --reload
```

6. **Blockchain Service Setup**

```bash
cd blockchain-service
npm install
cp .env.example .env
# Configure blockchain network settings
npm run compile
npm run deploy:localhost
npm run dev
```

## 🐳 Docker Deployment

Each service includes a Dockerfile for containerized deployment:

```bash
# Build and run all services
docker-compose up -d
```

## 🔧 Configuration

Each service has its own environment configuration:

- Backend API: `backend-api/.env`
- Web Dashboard: `web-dashboard/.env.local`
- AI Service: `ai-service/.env`
- Blockchain Service: `blockchain-service/.env`

## 📊 Monitoring & Logging

- **Application Logs**: Winston (Node.js), Loguru (Python)
- **Performance Monitoring**: Built-in metrics endpoints
- **Error Tracking**: Structured logging with correlation IDs

## 🧪 Testing

Each service includes comprehensive test suites:

- **Unit Tests**: Jest (JS/TS), Pytest (Python), Flutter Test
- **Integration Tests**: Supertest, FastAPI TestClient
- **E2E Tests**: Playwright (Web), Flutter Integration Tests

## 🚀 Deployment

### Production Deployment Options

1. **Cloud Platform**: AWS, GCP, or Azure
2. **Container Orchestration**: Kubernetes manifests included
3. **Infrastructure as Code**: Terraform templates provided
4. **CI/CD**: GitHub Actions workflows configured

## 📋 API Documentation

- Backend API: `http://localhost:3000/api/docs` (Swagger)
- AI Service: `http://localhost:8000/docs` (FastAPI docs)
- Blockchain Service: `http://localhost:3002/api/docs`

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

For support and questions:

- Create an issue on GitHub
- Contact the development team
- Check the documentation in `/docs`

---

## 🎯 Project Goals

This system aims to:

- Enhance tourist safety through proactive monitoring
- Streamline emergency response processes
- Provide data-driven insights for tourism authorities
- Create a seamless, secure digital experience for tourists
- Establish a foundation for smart city tourism initiatives
