# DeweyDex + Evergreen Architecture

## 🏗️ System Overview

The DeweyDx + Evergreen integration provides a modern discovery layer for large library systems while maintaining Evergreen as the authoritative ILS.

## 🎯 Design Principles

### 1. **Evergreen as Source of Truth**
- All authoritative library data remains in Evergreen
- Circulation, cataloging, and patron management through Evergreen
- DeweyDx enhances discovery and patron experience

### 2. **Shared PostgreSQL Architecture**
- Single PostgreSQL cluster shared between systems
- DeweyDx extensions in separate schema
- Real-time data consistency via database triggers

### 3. **Microservices Architecture**
- Independent, scalable services
- API Gateway for unified access
- Container-based deployment

## 📊 Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                    CLIENT APPLICATIONS                     │
├─────────────────────────────────────────────────────────────┤
│  Web App (React)           Mobile App (React Native)       │
│  ├─ Search Interface       ├─ Patron Services              │
│  ├─ Patron Dashboard       ├─ Mobile Catalog               │
│  └─ Admin Interface        └─ Offline Capabilities         │
├─────────────────────────────────────────────────────────────┤
│                    API GATEWAY                              │
│  ├─ Authentication         ├─ Rate Limiting                │
│  ├─ Request Routing        ├─ Response Caching             │
│  └─ Load Balancing         └─ API Versioning               │
├─────────────────────────────────────────────────────────────┤
│                    MICROSERVICES LAYER                     │
│  ├─ Discovery Service      ├─ Analytics Service            │
│  ├─ Sync Service           ├─ Notification Service         │
│  └─ Patron Service         └─ Admin Service                │
├─────────────────────────────────────────────────────────────┤
│                    DATA LAYER                               │
│  ├─ PostgreSQL Cluster     ├─ Elasticsearch               │
│  │  ├─ Evergreen Schema    ├─ Search Indexes               │
│  │  └─ DeweyDx Schema      └─ Analytics Data               │
│  ├─ Redis Cache            ├─ File Storage (S3)            │
│  └─ Message Queue          └─ Backup Systems               │
├─────────────────────────────────────────────────────────────┤
│                    EVERGREEN ILS                           │
│  ├─ Staff Interface        ├─ Cataloging Module            │
│  ├─ Circulation Module     ├─ Acquisitions Module          │
│  └─ Reports Module         └─ Administration Module        │
└─────────────────────────────────────────────────────────────┘
```

## 🔄 Data Flow

### Search Request Flow
1. **User Search** → Web/Mobile App
2. **API Gateway** → Routes to Discovery Service
3. **Discovery Service** → Queries Elasticsearch + PostgreSQL
4. **Response** → Aggregated results with availability
5. **Caching** → Results cached in Redis

### Circulation Request Flow
1. **Patron Action** → Web/Mobile App (hold, renew, etc.)
2. **API Gateway** → Routes to Patron Service
3. **Patron Service** → Direct Evergreen database calls
4. **Sync Service** → Updates search indexes
5. **Notification** → User confirmation

## 🗄️ Database Schema Strategy

### Evergreen Schema (Unchanged)
- Core ILS functionality
- Patron records
- Bibliographic data
- Circulation transactions
- Organizational hierarchy

### DeweyDx Extensions Schema
```sql
-- Enhanced search capabilities
deweydx.search_index
deweydx.search_analytics
deweydx.user_preferences

-- AI/ML features
deweydx.recommendations
deweydx.embeddings
deweydx.popularity_scores

-- System management
deweydx.sync_status
deweydx.configuration
deweydx.audit_logs
```

## 🚀 Scalability Strategy

### Horizontal Scaling
- **API Gateway**: Multiple instances behind load balancer
- **Microservices**: Independent scaling based on demand
- **Database**: Read replicas for search queries
- **Cache**: Redis cluster for high availability

### Performance Optimization
- **Search**: Elasticsearch with optimized indexes
- **Caching**: Multi-level caching strategy
- **CDN**: Static asset delivery via CloudFront
- **Database**: Connection pooling and query optimization

## 🔒 Security Architecture

### Authentication & Authorization
- **OAuth 2.0/OIDC**: Modern authentication standards
- **JWT Tokens**: Stateless authentication
- **Role-Based Access**: Granular permissions
- **API Keys**: Service-to-service authentication

### Data Protection
- **Encryption**: At rest and in transit
- **Network Security**: VPC with private subnets
- **Access Control**: Principle of least privilege
- **Audit Logging**: Comprehensive audit trails

## 📈 Monitoring & Observability

### Application Monitoring
- **Health Checks**: Service health endpoints
- **Metrics**: Prometheus + Grafana
- **Logging**: Centralized logging with ELK stack
- **Tracing**: Distributed tracing with Jaeger

### Business Metrics
- **Usage Analytics**: Search patterns and user behavior
- **Performance Metrics**: Response times and throughput
- **Error Tracking**: Error rates and root cause analysis
- **Capacity Planning**: Resource utilization trends

## 🔧 Development & Deployment

### Development Environment
- **Docker Compose**: Local development stack
- **Hot Reloading**: Fast development iteration
- **Test Databases**: Isolated test environments
- **Mock Services**: External service mocking

### CI/CD Pipeline
- **GitHub Actions**: Automated testing and deployment
- **Container Registry**: Docker image management
- **Infrastructure as Code**: Terraform for AWS resources
- **Blue-Green Deployment**: Zero-downtime deployments

## 📋 Technology Stack

### Backend Services
- **Runtime**: Node.js 18+
- **Framework**: Express.js
- **Database**: PostgreSQL 15+
- **Search**: Elasticsearch 8+
- **Cache**: Redis 7+
- **Message Queue**: AWS SQS/SNS

### Frontend Applications
- **Web**: React 18+ with TypeScript
- **Mobile**: React Native with Expo
- **UI Library**: Material-UI (MUI)
- **State Management**: Redux Toolkit
- **Build Tool**: Vite

### Infrastructure
- **Cloud Provider**: AWS
- **Container Orchestration**: ECS Fargate
- **Load Balancer**: Application Load Balancer
- **CDN**: CloudFront
- **Monitoring**: CloudWatch + Grafana

This architecture provides a solid foundation for serving large library systems while maintaining the proven capabilities of Evergreen ILS.