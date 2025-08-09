# Development Guide

## 🚀 Getting Started

### Prerequisites
- **Node.js**: 18.0.0 or higher
- **Docker**: 20.10.0 or higher
- **Docker Compose**: 2.0.0 or higher
- **Git**: Latest version
- **PostgreSQL Client**: For database management (optional)

### Initial Setup

1. **Clone the repository**
```bash
git clone https://github.com/your-org/deweydex-evergreen.git
cd deweydex-evergreen
```

2. **Install dependencies**
```bash
npm install
```

3. **Set up environment variables**
```bash
# Copy example environment file
cp .env.example .env

# Edit .env with your local settings
# DATABASE_URL=postgresql://evergreen:evergreen_dev_password@localhost:5432/evergreen
# REDIS_URL=redis://localhost:6379
# ELASTICSEARCH_URL=http://localhost:9200
```

4. **Start development environment**
```bash
# Start all services
npm run dev

# View logs
npm run dev:logs

# Stop services
npm run dev:down
```

5. **Run database migrations**
```bash
npm run migrate
npm run seed
```

6. **Verify setup**
- API Gateway: http://localhost:3000
- Web App: http://localhost:3002
- Discovery Service: http://localhost:3001
- Analytics Service: http://localhost:3003
- Elasticsearch: http://localhost:9200
- PostgreSQL: localhost:5432

## 🏗️ Project Structure

```
deweydex-evergreen/
├── services/                 # Microservices
│   ├── api-gateway/         # Main API gateway
│   ├── discovery-service/   # Search and discovery
│   ├── sync-service/        # Data synchronization
│   ├── analytics-service/   # Usage analytics
│   └── notification-service/ # Notifications
├── web-app/                 # React web application
├── mobile-app/              # React Native mobile app
├── database/                # Database schemas and migrations
├── evergreen-integration/   # Evergreen-specific code
├── infrastructure/          # Infrastructure as Code
├── tests/                   # Test suites
└── docs/                    # Documentation
```

## 🔧 Development Workflow

### 1. Feature Development

```bash
# Create feature branch
git checkout -b feature/search-improvements

# Make changes to relevant services
# Test locally
npm run test

# Commit changes
git add .
git commit -m "feat: improve search relevance algorithm"

# Push and create PR
git push origin feature/search-improvements
```

### 2. Service Development

Each service follows a standard structure:
```
services/service-name/
├── src/
│   ├── controllers/     # Request handlers
│   ├── services/        # Business logic
│   ├── models/          # Data models
│   ├── middleware/      # Express middleware
│   ├── routes/          # API routes
│   └── utils/           # Utility functions
├── tests/               # Service-specific tests
├── Dockerfile           # Container definition
├── package.json         # Dependencies
└── README.md            # Service documentation
```

### 3. Database Changes

```bash
# Create new migration
node scripts/create-migration.js add_user_preferences

# Edit migration file in database/migrations/
# Run migration
npm run migrate

# Create seed data (optional)
node scripts/create-seed.js sample_users
npm run seed
```

### 4. Testing Strategy

```bash
# Run all tests
npm run test

# Run specific test types
npm run test:unit
npm run test:integration
npm run test:e2e

# Run tests with coverage
npm run test:unit -- --coverage

# Run tests in watch mode
npm run test:unit -- --watch
```

## 🧪 Testing Guidelines

### Unit Tests
- Test individual functions and components
- Mock external dependencies
- Aim for 80%+ code coverage
- Use Jest for testing framework

```javascript
// Example unit test
describe('SearchService', () => {
  it('should format search results correctly', () => {
    const rawResults = [/* mock data */];
    const formatted = SearchService.formatResults(rawResults);
    
    expect(formatted).toHaveLength(rawResults.length);
    expect(formatted[0]).toHaveProperty('title');
    expect(formatted[0]).toHaveProperty('author');
  });
});
```

### Integration Tests
- Test service interactions
- Use test database
- Test API endpoints end-to-end

```javascript
// Example integration test
describe('Discovery API', () => {
  it('should return search results', async () => {
    const response = await request(app)
      .post('/api/search')
      .send({ query: 'javascript programming' })
      .expect(200);
    
    expect(response.body.results).toBeDefined();
    expect(response.body.total).toBeGreaterThan(0);
  });
});
```

### E2E Tests
- Test complete user workflows
- Use Cypress for browser testing
- Test critical user paths

```javascript
// Example E2E test
describe('Search Workflow', () => {
  it('should allow user to search and view item details', () => {
    cy.visit('/');
    cy.get('[data-testid=search-input]').type('javascript');
    cy.get('[data-testid=search-button]').click();
    cy.get('[data-testid=search-results]').should('be.visible');
    cy.get('[data-testid=result-item]').first().click();
    cy.get('[data-testid=item-details]').should('be.visible');
  });
});
```

## 🔍 Code Quality

### Linting and Formatting
```bash
# Check code style
npm run lint:check
npm run format:check

# Fix code style issues
npm run lint
npm run format
```

### Code Review Checklist
- [ ] Code follows project conventions
- [ ] Tests are included and passing
- [ ] Documentation is updated
- [ ] No security vulnerabilities
- [ ] Performance considerations addressed
- [ ] Error handling implemented
- [ ] Logging added for debugging

## 🐛 Debugging

### Local Debugging

1. **Service Logs**
```bash
# View all service logs
docker-compose logs -f

# View specific service logs
docker-compose logs -f api-gateway
docker-compose logs -f discovery-service
```

2. **Database Debugging**
```bash
# Connect to PostgreSQL
docker-compose exec postgres psql -U evergreen -d evergreen

# View recent queries
SELECT query, calls, total_time, mean_time 
FROM pg_stat_statements 
ORDER BY total_time DESC 
LIMIT 10;
```

3. **Elasticsearch Debugging**
```bash
# Check cluster health
curl http://localhost:9200/_cluster/health

# View indexes
curl http://localhost:9200/_cat/indices

# Search debug
curl -X POST "localhost:9200/catalog/_search?pretty" \
  -H 'Content-Type: application/json' \
  -d '{"query": {"match_all": {}}}'
```

### Remote Debugging

1. **Application Logs**
```bash
# View CloudWatch logs
aws logs tail /aws/ecs/deweydx-api-gateway --follow

# View application metrics
aws cloudwatch get-metric-statistics \
  --namespace "DeweyDx/API" \
  --metric-name "ResponseTime" \
  --start-time 2023-01-01T00:00:00Z \
  --end-time 2023-01-01T23:59:59Z \
  --period 3600 \
  --statistics Average
```

## 🚀 Deployment

### Development Deployment
```bash
# Deploy to development environment
npm run deploy:dev

# Check deployment status
kubectl get pods -n deweydx-dev
```

### Staging Deployment
```bash
# Deploy to staging
npm run deploy:staging

# Run smoke tests
npm run test:smoke -- --env=staging
```

### Production Deployment
```bash
# Deploy to production (requires approval)
npm run deploy:prod

# Monitor deployment
npm run monitor:deployment
```

## 📊 Performance Monitoring

### Local Performance Testing
```bash
# Load testing with Artillery
npm install -g artillery
artillery run tests/load/search-load-test.yml

# Database performance
npm run db:analyze
```

### Production Monitoring
- **Application Performance**: New Relic/DataDog
- **Infrastructure**: CloudWatch/Grafana
- **User Experience**: Real User Monitoring
- **Error Tracking**: Sentry

## 🤝 Contributing

### Git Workflow
1. Create feature branch from `develop`
2. Make changes and add tests
3. Ensure all tests pass
4. Create pull request
5. Code review and approval
6. Merge to `develop`
7. Deploy to staging for testing
8. Merge to `main` for production

### Commit Message Format
```
type(scope): description

feat(search): add semantic search capabilities
fix(auth): resolve token expiration issue
docs(api): update search endpoint documentation
test(discovery): add integration tests for search
```

### Branch Naming
- `feature/description` - New features
- `fix/description` - Bug fixes
- `docs/description` - Documentation updates
- `test/description` - Test improvements
- `refactor/description` - Code refactoring

## 📚 Additional Resources

- [API Documentation](../api/README.md)
- [Database Schema](../database/README.md)
- [Deployment Guide](../deployment/README.md)
- [Troubleshooting Guide](../troubleshooting/README.md)
- [Evergreen Documentation](https://evergreen-ils.org/documentation/)

## 🆘 Getting Help

- **Internal Documentation**: Check `/docs` directory
- **Team Chat**: Slack #deweydx-dev channel
- **Issues**: GitHub Issues for bug reports
- **Discussions**: GitHub Discussions for questions
- **Code Review**: Request review from team members