# Smart Tourist Safety - System Architecture

## Overview

The Smart Tourist Safety system is designed as a microservices architecture with clear separation of concerns, enabling scalability, maintainability, and fault tolerance.

## Architecture Diagram

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Tourist App   │    │ Police/Tourism  │    │   Admin Panel   │
│   (Flutter)     │    │   Dashboard     │    │   (React)       │
│                 │    │  (Next.js)      │    │                 │
└─────────┬───────┘    └─────────┬───────┘    └─────────┬───────┘
          │                      │                      │
          └──────────────────────┼──────────────────────┘
                                 │
                    ┌────────────▼────────────┐
                    │      Load Balancer      │
                    │      (Nginx/ALB)        │
                    └────────────┬────────────┘
                                 │
          ┌──────────────────────┼──────────────────────┐
          │                      │                      │
┌─────────▼───────┐    ┌─────────▼───────┐    ┌─────────▼───────┐
│   Backend API   │    │   AI Service    │    │ Blockchain Svc  │
│   (NestJS)      │    │   (FastAPI)     │    │  (Node.js)      │
│                 │    │                 │    │                 │
└─────────┬───────┘    └─────────┬───────┘    └─────────┬───────┘
          │                      │                      │
          └──────────────────────┼──────────────────────┘
                                 │
                    ┌────────────▼────────────┐
                    │   Message Queue/Bus     │
                    │    (Redis/RabbitMQ)     │
                    └─────────────────────────┘
                                 │
          ┌──────────────────────┼──────────────────────┐
          │                      │                      │
┌─────────▼───────┐    ┌─────────▼───────┐    ┌─────────▼───────┐
│  PostgreSQL     │    │     Redis       │    │   Blockchain    │
│   Database      │    │   (Cache/Pub)   │    │   (Ethereum)    │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

## Core Components

### 1. Frontend Applications

#### Tourist Mobile App (Flutter)

- **Purpose**: Primary interface for tourists
- **Key Features**: SOS alerts, location tracking, digital ID, payments
- **Architecture**: Clean Architecture with Riverpod state management
- **Communication**: REST APIs + WebSocket for real-time features

```
lib/
├── core/           # App constants, themes, routing
├── data/           # Data layer (repositories, DTOs)
├── features/       # Feature modules (auth, maps, sos, profile)
├── providers/      # State management (Riverpod)
├── services/       # External services (API, location, push)
└── utils/          # Utilities and helpers
```

#### Web Dashboard (Next.js)

- **Purpose**: Command center for authorities
- **Key Features**: Live monitoring, analytics, alert management
- **Architecture**: Feature-based modular structure
- **Communication**: REST APIs + WebSocket + Server-Sent Events

```
src/
├── app/            # Next.js 14 app directory
├── components/     # Reusable UI components
├── features/       # Feature modules (tourists, alerts, heatmaps)
├── hooks/          # Custom React hooks
├── lib/            # Utilities and configurations
├── services/       # API clients
├── store/          # Global state (Zustand)
└── styles/         # Styling (Tailwind CSS)
```

### 2. Backend Services

#### Main API Service (NestJS)

- **Purpose**: Core business logic and data orchestration
- **Responsibilities**:
  - User authentication and authorization
  - Tourist profile management
  - Alert processing and routing
  - Geofencing calculations
  - Payment processing
  - Real-time communication hub

```
src/
├── config/         # Environment and database config
├── modules/        # Feature-based modules
│   ├── auth/       # JWT authentication
│   ├── tourists/   # Tourist management
│   ├── alerts/     # SOS and alert handling
│   ├── geofencing/ # Location-based services
│   ├── payments/   # Payment processing
│   └── dashboard/  # Dashboard APIs
├── middlewares/    # Custom middleware
├── utils/          # Shared utilities
└── app.ts          # Application bootstrap
```

#### AI/ML Service (FastAPI)

- **Purpose**: Intelligence and analytics layer
- **Responsibilities**:
  - Anomaly detection in tourist behavior
  - Risk assessment algorithms
  - Crowd density analysis
  - Predictive safety modeling
  - Pattern recognition

```
app/
├── api/            # FastAPI route handlers
├── core/           # Configuration and logging
├── models/         # ML models and weights
├── services/       # ML inference services
├── preprocessing/  # Data transformation
└── utils/          # ML utilities
```

#### Blockchain Service (Node.js + Solidity)

- **Purpose**: Digital identity and immutable records
- **Responsibilities**:
  - Tourist digital ID management
  - Smart contract interactions
  - Identity verification
  - Audit trail maintenance

```
contracts/          # Solidity smart contracts
api/               # Node.js API wrapper
scripts/           # Deployment scripts
migrations/        # Contract migrations
```

### 3. Data Layer

#### Primary Database (PostgreSQL)

```sql
-- Key Tables Structure
tourists (id, profile_data, blockchain_id, created_at)
locations (id, tourist_id, lat, lng, timestamp)
alerts (id, tourist_id, type, status, location, timestamp)
geofences (id, name, boundaries, risk_level)
payments (id, tourist_id, amount, type, status)
```

#### Cache & Session Store (Redis)

- Session management
- Real-time data caching
- Pub/Sub for WebSocket scaling
- Rate limiting storage

#### Blockchain (Ethereum)

- Smart contracts for digital identity
- Immutable audit logs
- Decentralized identity verification

## Data Flow Patterns

### 1. Real-time Alert Processing

```
Tourist App → Backend API → AI Service → Alert Processors → Dashboard
              ↓
           Database ← WebSocket Hub → Connected Clients
```

### 2. Location Tracking

```
Mobile GPS → Backend API → Geofencing Service → Risk Assessment
                        ↓
                   Database + Cache → Dashboard Updates
```

### 3. Digital Identity Verification

```
Tourist Registration → Backend API → Blockchain Service → Smart Contract
                    ↓                                         ↓
               Database Store ←──────── Identity Hash ←────────┘
```

## Security Architecture

### Authentication & Authorization

- **JWT Tokens**: Stateless authentication
- **Role-based Access**: Tourist, Police, Admin, Tourism Officer
- **API Rate Limiting**: Per-user and per-endpoint limits
- **HTTPS Everywhere**: TLS encryption for all communications

### Data Protection

- **PII Encryption**: Personal data encrypted at rest
- **Geographic Privacy**: Location data anonymization options
- **Blockchain Security**: Immutable identity records
- **Audit Logging**: Complete action traceability

### Network Security

- **API Gateway**: Central entry point with security policies
- **CORS Configuration**: Controlled cross-origin requests
- **Input Validation**: Comprehensive data sanitization
- **SQL Injection Prevention**: Parameterized queries only

## Scalability Patterns

### Horizontal Scaling

- **Microservices**: Independent service scaling
- **Load Balancing**: Multiple instance support
- **Database Sharding**: Geographic data partitioning
- **CDN Integration**: Static asset distribution

### Performance Optimization

- **Caching Strategy**: Multi-level caching (Redis, CDN)
- **Database Indexing**: Optimized query performance
- **Background Jobs**: Asynchronous processing
- **Connection Pooling**: Efficient database connections

### Monitoring & Observability

- **Application Metrics**: Custom business metrics
- **Health Checks**: Service availability monitoring
- **Distributed Tracing**: Request flow tracking
- **Log Aggregation**: Centralized logging system

## Deployment Architecture

### Container Strategy

```yaml
# Docker Services
- nginx (Load Balancer)
- api-service (Backend API)
- ai-service (ML Service)
- blockchain-service (Identity Service)
- postgresql (Database)
- redis (Cache/Message Queue)
```

### Cloud Infrastructure (AWS Example)

- **Compute**: ECS/EKS for container orchestration
- **Database**: RDS PostgreSQL with read replicas
- **Cache**: ElastiCache Redis cluster
- **Storage**: S3 for file storage
- **CDN**: CloudFront for global content delivery
- **Monitoring**: CloudWatch + Custom dashboards

## API Design Principles

### RESTful Standards

- **Resource-based URLs**: `/api/v1/tourists/{id}`
- **HTTP Methods**: Proper verb usage (GET, POST, PUT, DELETE)
- **Status Codes**: Meaningful HTTP response codes
- **Content Negotiation**: JSON primary, XML support

### Real-time Communication

- **WebSocket**: Bidirectional real-time updates
- **Server-Sent Events**: One-way live data streams
- **Push Notifications**: Mobile and web push support

### API Versioning

- **URL Versioning**: `/api/v1/` prefix
- **Backward Compatibility**: Graceful deprecation
- **Documentation**: Auto-generated OpenAPI specs

## Integration Patterns

### External Services

- **Payment Gateways**: Razorpay, PayTM, UPI integration
- **Maps & Location**: Google Maps, OpenStreetMap APIs
- **Communication**: SMS (Twilio), Email (SendGrid)
- **Push Notifications**: Firebase FCM, Apple APNs

### Data Synchronization

- **Event-driven Architecture**: Pub/Sub messaging
- **Eventual Consistency**: Asynchronous data updates
- **Conflict Resolution**: Last-write-wins strategy
- **Retry Mechanisms**: Exponential backoff patterns

This architecture ensures high availability, scalability, and maintainability while providing a secure and responsive experience for all stakeholders in the tourist safety ecosystem.
