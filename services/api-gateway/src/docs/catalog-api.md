# Catalog API Documentation

This document describes the Catalog API endpoints for the Library Catalog application.

## Base URL

All endpoints are prefixed with `/api/catalog`.

## Authentication

Protected endpoints require authentication using a JWT token in the Authorization header:

```
Authorization: Bearer <token>
```

## Endpoints

### Get Catalog Item by ID

Retrieves a specific catalog item by its unique identifier.

- **URL**: `/items/:id`
- **Method**: `GET`
- **URL Parameters**: 
  - `id` (required): The unique identifier of the catalog item

#### Success Response

- **Code**: 200 OK
- **Content Example**:

```json
{
  "id": "catalog_001",
  "ilsId": "ils_1234",
  "title": "The Great Gatsby",
  "authors": ["F. Scott Fitzgerald"],
  "genres": ["Fiction", "Classics"],
  "synopsis": "A story of wealth, love, and the American Dream in the Jazz Age.",
  "publicationYear": 1925,
  "itemType": "PHYSICAL_BOOK",
  "isbn": "9780743273565",
  "coverImageUrl": "https://example.com/covers/gatsby.jpg",
  "availability": {
    "isAvailable": true,
    "totalCopies": 5,
    "availableCopies": 2,
    "holdQueueLength": 0,
    "lastUpdated": "2023-09-15T12:00:00Z"
  },
  "rating": 4.2,
  "ratingCount": 3842,
  "createdAt": "2023-01-15T12:00:00Z",
  "updatedAt": "2023-09-15T12:00:00Z"
}
```

#### Error Responses

- **Code**: 404 Not Found
  - **Content**: `{ "error": "Item not found" }`
- **Code**: 500 Internal Server Error
  - **Content**: `{ "error": "Failed to retrieve catalog item" }`

### Search Catalog Items

Searches for catalog items based on various criteria.

- **URL**: `/search`
- **Method**: `GET`
- **Query Parameters**:
  - `query` (optional): Text to search for in titles, authors, and descriptions
  - `limit` (optional): Maximum number of results to return (default: 20)
  - `offset` (optional): Number of results to skip for pagination (default: 0)
  - `sort` (optional): Field to sort by (options: 'title', 'author', 'year', 'popularity', 'added_date')
  - `order` (optional): Sort order (options: 'asc', 'desc')
  - `filters` (optional): JSON string containing filter criteria:
    ```json
    {
      "authors": ["Author Name"],
      "genres": ["Genre Name"],
      "itemTypes": ["PHYSICAL_BOOK", "EBOOK"],
      "yearRange": {
        "start": 2000,
        "end": 2023
      },
      "availability": true
    }
    ```

#### Success Response

- **Code**: 200 OK
- **Content Example**:

```json
{
  "items": [
    {
      "id": "catalog_001",
      "title": "The Great Gatsby",
      "authors": ["F. Scott Fitzgerald"],
      "genres": ["Fiction", "Classics"],
      "publicationYear": 1925,
      "itemType": "PHYSICAL_BOOK",
      "availability": {
        "isAvailable": true,
        "totalCopies": 5,
        "availableCopies": 2,
        "holdQueueLength": 0
      }
    },
    // More items...
  ],
  "total": 42,
  "limit": 20,
  "offset": 0
}
```

#### Error Responses

- **Code**: 400 Bad Request
  - **Content**: `{ "error": "Invalid filters format" }`
- **Code**: 400 Bad Request
  - **Content**: `{ "error": "Invalid sort field" }`
- **Code**: 500 Internal Server Error
  - **Content**: `{ "error": "Failed to search catalog" }`

### Get Categories

Retrieves all available categories/genres.

- **URL**: `/categories`
- **Method**: `GET`

#### Success Response

- **Code**: 200 OK
- **Content Example**:

```json
[
  "Fiction",
  "Non-Fiction",
  "Mystery",
  "Science Fiction",
  "Fantasy",
  "Biography",
  "History",
  "Self-Help",
  "Children's",
  "Young Adult"
]
```

#### Error Response

- **Code**: 500 Internal Server Error
  - **Content**: `{ "error": "Failed to retrieve categories" }`

### Get New Arrivals

Retrieves recently added catalog items.

- **URL**: `/new-arrivals`
- **Method**: `GET`
- **Query Parameters**:
  - `limit` (optional): Maximum number of results to return (default: 10, max: 50)

#### Success Response

- **Code**: 200 OK
- **Content Example**:

```json
[
  {
    "id": "catalog_012",
    "title": "The Four Winds",
    "authors": ["Kristin Hannah"],
    "genres": ["Fiction", "Historical Fiction"],
    "publicationYear": 2021,
    "itemType": "PHYSICAL_BOOK",
    "availability": {
      "isAvailable": false,
      "totalCopies": 3,
      "availableCopies": 0,
      "holdQueueLength": 5
    },
    "createdAt": "2023-09-15T12:00:00Z"
  },
  // More items...
]
```

#### Error Responses

- **Code**: 400 Bad Request
  - **Content**: `{ "error": "Limit must be a number between 1 and 50" }`
- **Code**: 500 Internal Server Error
  - **Content**: `{ "error": "Failed to retrieve new arrivals" }`

### Check Item Availability

Checks the real-time availability status of a catalog item.

- **URL**: `/availability/:id`
- **Method**: `GET`
- **URL Parameters**: 
  - `id` (required): The unique identifier of the catalog item

#### Success Response

- **Code**: 200 OK
- **Content Example**:

```json
{
  "item": {
    "id": "catalog_001",
    "title": "The Great Gatsby",
    "itemType": "PHYSICAL_BOOK"
  },
  "availability": {
    "isAvailable": true,
    "totalCopies": 5,
    "availableCopies": 2,
    "holdQueueLength": 0,
    "lastUpdated": "2023-09-15T12:00:00Z"
  }
}
```

#### Error Responses

- **Code**: 404 Not Found
  - **Content**: `{ "error": "Item not found" }`
- **Code**: 503 Service Unavailable
  - **Content**: `{ "error": "Library system integration is currently unavailable", "retryAfter": 300 }`
- **Code**: 500 Internal Server Error
  - **Content**: `{ "error": "Failed to check availability" }`

### Borrow Item

Borrows a catalog item for the authenticated user.

- **URL**: `/borrow/:id`
- **Method**: `POST`
- **URL Parameters**: 
  - `id` (required): The unique identifier of the catalog item
- **Authentication**: Required

#### Success Response

- **Code**: 200 OK
- **Content Example**:

```json
{
  "success": true,
  "message": "Item borrowed successfully",
  "dueDate": "2023-10-15T12:00:00Z",
  "transactionId": "txn_1234567890",
  "item": {
    "id": "catalog_001",
    "title": "The Great Gatsby",
    "authors": ["F. Scott Fitzgerald"],
    "availability": {
      "isAvailable": true,
      "totalCopies": 5,
      "availableCopies": 1,
      "holdQueueLength": 0,
      "dueDate": "2023-10-15T12:00:00Z",
      "lastUpdated": "2023-09-15T12:00:00Z"
    }
  }
}
```

#### Error Responses

- **Code**: 400 Bad Request
  - **Content**: `{ "error": "Item is not available for borrowing" }`
- **Code**: 401 Unauthorized
  - **Content**: `{ "error": "Authentication required" }`
- **Code**: 404 Not Found
  - **Content**: `{ "error": "Item not found" }`
- **Code**: 503 Service Unavailable
  - **Content**: `{ "error": "Library system integration is currently unavailable", "retryAfter": 300 }`
- **Code**: 500 Internal Server Error
  - **Content**: `{ "error": "Failed to borrow item" }`

### Place Hold

Places a hold on a catalog item for the authenticated user.

- **URL**: `/hold/:id`
- **Method**: `POST`
- **URL Parameters**: 
  - `id` (required): The unique identifier of the catalog item
- **Authentication**: Required

#### Success Response

- **Code**: 200 OK
- **Content Example**:

```json
{
  "success": true,
  "message": "Hold placed successfully",
  "holdPosition": 1,
  "estimatedAvailabilityDate": "2023-10-15T12:00:00Z",
  "item": {
    "id": "catalog_001",
    "title": "The Great Gatsby",
    "authors": ["F. Scott Fitzgerald"],
    "availability": {
      "isAvailable": false,
      "totalCopies": 5,
      "availableCopies": 0,
      "holdQueueLength": 1,
      "estimatedWaitDays": 14,
      "lastUpdated": "2023-09-15T12:00:00Z"
    }
  }
}
```

#### Error Responses

- **Code**: 400 Bad Request
  - **Content**: `{ "error": "Item is currently available for borrowing. No need to place a hold.", "suggestion": "Use the borrow endpoint instead" }`
- **Code**: 401 Unauthorized
  - **Content**: `{ "error": "Authentication required" }`
- **Code**: 404 Not Found
  - **Content**: `{ "error": "Item not found" }`
- **Code**: 503 Service Unavailable
  - **Content**: `{ "error": "Library system integration is currently unavailable", "retryAfter": 300 }`
- **Code**: 500 Internal Server Error
  - **Content**: `{ "error": "Failed to place hold" }`