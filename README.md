# DeweyDex + Evergreen Integration

## 🎯 Overview
Modern discovery layer and patron services for Evergreen ILS, designed for large library systems serving 500K+ residents with 10+ branch locations.

## 🏗️ Architecture
- **Evergreen ILS**: Core library management system (PostgreSQL native)
- **DeweyDex Discovery**: Enhanced patron discovery layer with AI/ML features
- **Shared Database**: Single PostgreSQL cluster for optimal performance
- **Hybrid Cloud**: Serverless + dedicated infrastructure for scalability

## 🚀 Quick Start

### Prerequisites
- Docker and Docker Compose
- Node.js 18+
- PostgreSQL 15+

### Development Setup
```bash
# Clone repository
git clone https://github.com/your-org/deweydex-evergreen.git
cd deweydex-evergreen

# Start development environment
docker-compose up -d

# Install dependencies
npm install

# Run database migrations
npm run migrate

# Start development server
npm run dev
```

## 📚 Documentation
- [Architecture Overview](docs/architecture/README.md)
- [Development Guide](docs/development/README.md)
- [Deployment Guide](docs/deployment/README.md)
- [User Guides](docs/user-guides/README.md)

## 🏢 Target Market
Large city library systems with:
- 500,000+ residents
- 10+ branch locations
- 2-5 million catalog items
- 100-500 concurrent users
- Complex multi-branch circulation policies

## ✨ Key Features
- **Smart Search**: AI-powered search with typo correction and semantic discovery
- **Multi-Branch Support**: Native support for complex organizational hierarchies
- **Real-Time Sync**: Instant updates between Evergreen and discovery layer
- **Mobile Ready**: Progressive web app with offline capabilities
- **Analytics Dashboard**: Comprehensive usage analytics and reporting
- **Scalable Architecture**: Handles 1,000+ concurrent users

## 🛠️ Technology Stack
- **Backend**: Node.js, Express, PostgreSQL
- **Frontend**: React, Material-UI, TypeScript
- **Search**: Elasticsearch with vector search
- **Cache**: Redis for session and search caching
- **Infrastructure**: Docker, AWS ECS, Terraform
- **CI/CD**: GitHub Actions

## 🤝 Contributing
See [CONTRIBUTING.md](CONTRIBUTING.md) for development guidelines.

## 📄 License
MIT License - see [LICENSE](LICENSE) file for details.

## 🆘 Support
- Documentation: [docs/](docs/)
- Issues: [GitHub Issues](https://github.com/your-org/deweydex-evergreen/issues)
- Discussions: [GitHub Discussions](https://github.com/your-org/deweydex-evergreen/discussions)