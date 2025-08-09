# Recommendation API

The Recommendation API provides endpoints for retrieving personalized and curated recommendations from the library catalog.

## Overview

The Recommendation API offers several types of recommendations:

1. **Similar Items** - Find items similar to a specific catalog item
2. **Personalized Recommendations** - Get recommendations tailored to a user's interests and borrowing history
3. **Top Titles** - Get popular items based on ratings and popularity
4. **Category Recommendations** - Get recommendations within a specific category or genre
5. **Trending Items** - Get recently added items with high popularity

## Getting Started

### Prerequisites

- Node.js and npm installed
- Backend server running

### Testing the API

You can test the API using the provided Postman collection or the test script:

```bash
# Using the test script
node src/scripts/test-recommendation-api.js
```

### Postman Collection

Import the `recommendation-api-postman.json` file into Postman to test the API endpoints.

## API Endpoints

### Get Similar Items

```
GET /api/recommendations/similar/:itemId
```

Returns items similar to a specified catalog item based on content similarity.

### Get Personalized Recommendations

```
GET /api/recommendations/for-you
```

Returns personalized recommendations for the authenticated user based on their interests and borrowing history.

### Get Top Titles

```
GET /api/recommendations/top-titles
```

Returns popular items based on ratings and popularity.

### Get Recommendations By Category

```
GET /api/recommendations/by-category/:category
```

Returns recommendations for a specific category or genre.

### Get Trending Items

```
GET /api/recommendations/trending
```

Returns trending items based on recency and popularity.

### Enhance Item With External Ratings

```
GET /api/recommendations/enhance/:id
```

Enhances a catalog item with external ratings from sources like Goodreads.

## Implementation Details

The recommendation system uses several algorithms to generate recommendations:

- **Content-based filtering** - For similar items and category recommendations
- **Collaborative filtering** - For personalized recommendations
- **Popularity-based** - For top titles and trending items

The system also includes diversification to ensure variety in the recommendations.

## Error Handling

All endpoints return appropriate HTTP status codes:

- `200 OK` - Request successful
- `400 Bad Request` - Invalid parameters
- `401 Unauthorized` - Authentication required
- `404 Not Found` - Item or resource not found
- `500 Internal Server Error` - Server error

## Backward Compatibility

The API maintains backward compatibility with legacy endpoints:

- `/similar/:id` → `/similar/:itemId`
- `/personalized` → `/for-you`
- `/popular` → `/top-titles`
- `/category/:category` → `/by-category/:category`