# Recommendation API Documentation

This document describes the recommendation API endpoints available in the library catalog system.

## Base URL

All API endpoints are relative to the base URL: `/api/recommendations`

## Authentication

Some endpoints require authentication. For these endpoints, include a valid JWT token in the Authorization header:

```
Authorization: Bearer <your_token>
```

## Endpoints

### Get Similar Items

Returns items similar to a specified catalog item based on content similarity.

**URL:** `/similar/:itemId`

**Method:** `GET`

**URL Parameters:**
- `itemId` (required): The ID of the catalog item to find similar items for

**Query Parameters:**
- `limit` (optional): Maximum number of recommendations to return (default: 5, max: 20)

**Authentication Required:** No

**Success Response:**
- **Code:** 200 OK
- **Content:** Array of catalog items

**Error Responses:**
- **Code:** 400 Bad Request
  - **Content:** `{ "error": "Item ID is required" }`
  - **Content:** `{ "error": "Limit must be a number between 1 and 20" }`
- **Code:** 404 Not Found
  - **Content:** `{ "error": "Item not found" }`
- **Code:** 500 Internal Server Error
  - **Content:** `{ "error": "Failed to retrieve similar items" }`

**Example Request:**
```
GET /api/recommendations/similar/catalog_001?limit=3
```

### Get Personalized Recommendations

Returns personalized recommendations for the authenticated user based on their interests and borrowing history.

**URL:** `/for-you`

**Method:** `GET`

**Query Parameters:**
- `limit` (optional): Maximum number of recommendations to return (default: 10, max: 50)

**Authentication Required:** Yes

**Success Response:**
- **Code:** 200 OK
- **Content:** Array of catalog items

**Error Responses:**
- **Code:** 400 Bad Request
  - **Content:** `{ "error": "Limit must be a number between 1 and 50" }`
- **Code:** 401 Unauthorized
  - **Content:** `{ "error": "Authentication required" }`
- **Code:** 404 Not Found
  - **Content:** `{ "error": "User not found" }`
- **Code:** 500 Internal Server Error
  - **Content:** `{ "error": "Failed to retrieve personalized recommendations" }`

**Example Request:**
```
GET /api/recommendations/for-you?limit=10
```

### Get Top Titles

Returns popular items based on ratings and popularity.

**URL:** `/top-titles`

**Method:** `GET`

**Query Parameters:**
- `limit` (optional): Maximum number of recommendations to return (default: 10, max: 50)
- `externalRatings` (optional): Whether to enhance results with external ratings (default: false)

**Authentication Required:** No

**Success Response:**
- **Code:** 200 OK
- **Content:** Array of catalog items

**Error Responses:**
- **Code:** 400 Bad Request
  - **Content:** `{ "error": "Limit must be a number between 1 and 50" }`
- **Code:** 500 Internal Server Error
  - **Content:** `{ "error": "Failed to retrieve popular items" }`

**Example Request:**
```
GET /api/recommendations/top-titles?limit=5&externalRatings=true
```

### Get Recommendations By Category

Returns recommendations for a specific category or genre.

**URL:** `/by-category/:category`

**Method:** `GET`

**URL Parameters:**
- `category` (required): The category/genre to get recommendations for

**Query Parameters:**
- `limit` (optional): Maximum number of recommendations to return (default: 10, max: 50)

**Authentication Required:** No

**Success Response:**
- **Code:** 200 OK
- **Content:** Array of catalog items

**Error Responses:**
- **Code:** 400 Bad Request
  - **Content:** `{ "error": "Category is required" }`
  - **Content:** `{ "error": "Limit must be a number between 1 and 50" }`
- **Code:** 500 Internal Server Error
  - **Content:** `{ "error": "Failed to retrieve category recommendations" }`

**Example Request:**
```
GET /api/recommendations/by-category/Fiction?limit=5
```

### Get Trending Items

Returns trending items based on recency and popularity.

**URL:** `/trending`

**Method:** `GET`

**Query Parameters:**
- `limit` (optional): Maximum number of recommendations to return (default: 10, max: 50)
- `days` (optional): Number of days to consider for "recent" items (default: 30, max: 365)

**Authentication Required:** No

**Success Response:**
- **Code:** 200 OK
- **Content:** Array of catalog items

**Error Responses:**
- **Code:** 400 Bad Request
  - **Content:** `{ "error": "Limit must be a number between 1 and 50" }`
  - **Content:** `{ "error": "Days must be a number between 1 and 365" }`
- **Code:** 500 Internal Server Error
  - **Content:** `{ "error": "Failed to retrieve trending items" }`

**Example Request:**
```
GET /api/recommendations/trending?limit=5&days=14
```

### Enhance Item With External Ratings

Enhances a catalog item with external ratings from sources like Goodreads.

**URL:** `/enhance/:id`

**Method:** `GET`

**URL Parameters:**
- `id` (required): The ID of the catalog item to enhance

**Authentication Required:** No

**Success Response:**
- **Code:** 200 OK
- **Content:** Enhanced catalog item

**Error Responses:**
- **Code:** 400 Bad Request
  - **Content:** `{ "error": "Item ID is required" }`
- **Code:** 404 Not Found
  - **Content:** `{ "error": "Item not found" }`
- **Code:** 500 Internal Server Error
  - **Content:** `{ "error": "Failed to enhance item with external ratings" }`

**Example Request:**
```
GET /api/recommendations/enhance/catalog_001
```

## Response Format

All successful responses return catalog items with the following structure:

```json
{
  "id": "catalog_001",
  "ilsId": "ils_001",
  "title": "The Great Gatsby",
  "authors": ["F. Scott Fitzgerald"],
  "isbn": "9780743273565",
  "genres": ["Fiction", "Classics", "Literature"],
  "synopsis": "A story of wealth, love, and the American Dream in the 1920s.",
  "publicationYear": 1925,
  "itemType": "PHYSICAL_BOOK",
  "coverImageUrl": "https://example.com/covers/great-gatsby.jpg",
  "availability": {
    "isAvailable": true,
    "totalCopies": 5,
    "availableCopies": 3,
    "holdQueueLength": 0
  },
  "publisher": "Scribner",
  "pageCount": 180,
  "language": "English",
  "rating": 4.5,
  "ratingCount": 1500,
  "createdAt": "2023-01-15T12:00:00Z",
  "updatedAt": "2023-06-20T14:30:00Z"
}
```

## Notes

- All endpoints return a maximum of 50 items to prevent excessive data transfer
- The personalized recommendations endpoint requires authentication
- External ratings are only used when explicitly requested
- Category recommendations match items where the specified category is in the item's genres list
- Trending items are determined by a combination of recency and popularity