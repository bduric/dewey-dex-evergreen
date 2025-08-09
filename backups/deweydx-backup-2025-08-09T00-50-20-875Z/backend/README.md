# Library Catalog Backend API

This is the backend API for the Library Catalog application, providing endpoints for catalog browsing, searching, and more.

## Getting Started

### Prerequisites

- Node.js (v14 or higher)
- npm or yarn

### Installation

1. Install dependencies:

```bash
npm install
```

2. Create a `.env` file in the root directory based on the `.env.example` file:

```bash
cp .env.example .env
```

Then update the values in the `.env` file with your specific configuration.

Key environment variables include:

```
PORT=3001
NODE_ENV=development

REDIS_ENABLED=false
```

### Running the API

Start the development server:

```bash
npm run dev
```

The API will be available at `http://localhost:3001`.

### Building for Production

Build the TypeScript code:

```bash
npm run build
```

Start the production server:

```bash
npm start
```

## Testing

Run all tests:

```bash
npm test
```

Run integration tests only:

```bash
npm run test:integration
```

Run tests in watch mode:

```bash
npm run test:watch
```

## API Documentation

See the following documentation for details on available endpoints:

- [Catalog API Documentation](src/docs/catalog-api.md) - Core catalog functionality
- [Recommendation API Documentation](src/docs/recommendation-api.md) - Recommendation system and external ratings integration

### Testing with Postman

A Postman collection is available at `src/docs/catalog-api-postman.json`. Import this file into Postman to test the API endpoints.

### Quick Test Script

You can run a quick test of the API endpoints using the provided script:

```bash
npx ts-node src/scripts/test-catalog-api.ts
```

Make sure the API server is running before executing this script.

## Project Structure

- `src/app.ts` - Express application setup
- `src/server.ts` - Server entry point
- `src/controllers/` - Request handlers
- `src/models/` - Data models
- `src/routes/` - API routes
- `src/services/` - Business logic
- `src/utils/` - Utility functions
- `src/__tests__/` - Test files
- `src/docs/` - API documentation