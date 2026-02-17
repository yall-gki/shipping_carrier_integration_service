# Carrier Integration Service (UPS Rating)

## Overview
This project implements a carrier integration service in TypeScript that normalizes UPS Rating API responses behind a clean domain model. It is built to be extensible for future carriers and operations (labels, tracking, address validation) without rewriting existing integrations.

## Design Highlights
- Clean separation between domain models and UPS-specific request/response shapes.
- UPS OAuth token lifecycle (acquire, cache, refresh) is encapsulated and transparent to callers.
- Runtime validation with `zod` for incoming requests and for parsing UPS responses.
- Structured errors with meaningful types and retry hints.
- Integration tests that stub HTTP responses using realistic UPS payloads.

## Project Structure
- `src/domain` - Domain types and runtime schemas.
- `src/carriers` - Carrier registry and UPS integration.
- `src/http` - HTTP client abstraction with timeout/network handling.
- `src/services` - Service layer (rate shopping).
- `tests` - Integration tests with stubbed HTTP layer.

## Getting Started
1. Install dependencies:

```bash
npm install
```

2. Create your environment file:

```bash
cp .env.example .env
```

3. Run the server:

```bash
npm run dev
```

4. Run tests:

```bash
npm test
```

## API Usage
`POST /rates`

Request body (normalized domain model):

```json
{
  "carrier": "UPS",
  "origin": {
    "line1": "1000 UPS Dr",
    "city": "New York",
    "stateProvince": "NY",
    "postalCode": "10001",
    "countryCode": "US"
  },
  "destination": {
    "line1": "123 Market St",
    "city": "Chicago",
    "stateProvince": "IL",
    "postalCode": "60601",
    "countryCode": "US"
  },
  "packages": [
    {
      "weight": { "value": 5, "unit": "LB" },
      "dimensions": { "length": 10, "width": 8, "height": 4, "unit": "IN" }
    }
  ],
  "serviceLevel": "GROUND"
}
```

Example response:

```json
{
  "quotes": [
    {
      "carrier": "UPS",
      "serviceCode": "03",
      "serviceLevel": "GROUND",
      "serviceName": "UPS Ground",
      "totalCharge": { "amount": "72.36", "currency": "USD" },
      "deliveryDays": 3,
      "guaranteed": false
    }
  ]
}
```

## Environment Variables
See `.env.example` for the full list. Required:
- `UPS_CLIENT_ID`
- `UPS_CLIENT_SECRET`

## What I Would Improve With More Time
- Add dedicated modules for label purchase and tracking to validate the operation registry pattern.
- Expand UPS service-level mapping and add international service codes.
- Add logging/metrics hooks and structured request IDs.
- Add retries with backoff for transient upstream errors.
