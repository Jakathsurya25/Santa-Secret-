# Secret Santa, Sorted

A modern, hackathon-ready Secret Santa gift exchange platform built for friends, families, and teams — featuring the **FairDraw Engine**, **Dropout Recovery**, and **Smart Wishlist**.

Works out of the box locally with **Node.js + Express + MongoDB** (no AWS credentials required), and deploys cleanly to **AWS Cognito, API Gateway, Lambda, and DynamoDB** using the included AWS SAM template.

---

## Key Features

### Core Platform
- **User Registration & Login** — Salted `bcrypt` password hashing + JWT sessions locally; seamless **AWS Cognito** integration in production.
- **Create & Manage Events** — Set gift budget, currency (`USD`, `EUR`, `GBP`, `INR`, `CAD`, `AUD`), exchange date, location/video link, and welcome notes.
- **Invitation Codes** — Share unique codes like `DEMO-2026`. Invitees preview event details before confirming.
- **Participant Management** — Host can add guests by name/email (automatically linked when they sign up) and remove members before the draw.
- **Exclusion Rules** — Mutual or one-way exclusion rules to prevent partners, roommates, or managers from drawing each other, with live feasibility checks.
- **Private Gift Reveal** — Strictly isolated `/my-assignment` endpoint backed by an interactive wax-seal envelope reveal. **Not even the event host can peek at other people's secret matches.**

### Signature Engines
1. **FairDraw Engine** (`server/src/services/fairDraw.js`)  
   Randomized Minimum-Remaining-Values (MRV) backtracking solver that guarantees:
   - Bijection (every active member gives once & receives once)
   - Zero self-assignments
   - Zero exclusion rule violations
   - Single-cycle preference & explicit post-solve verification
   - Impossible configurations detected cleanly before locking

2. **Dropout Recovery** (`server/src/services/dropoutRecovery.js`)  
   Safely handles cancellations *after* names have been drawn without spoiling anyone else's match:
   - **Splice Repair** (preferred): Rewires `A → Dropped → B` directly to `A → B` — only 1 giver changes!
   - **Swap Repair**: Performs a single 2-edge swap if the direct splice violates an exclusion rule.
   - **Full FairDraw Re-solve**: Falls back to a clean re-draw when tight constraints require it.
   - Preserves privacy (the recovery log records *strategy & count*, never secret pairs).

3. **Smart Wishlist** (`server/src/services/smartWishlist.js`)  
   Discovers curated gift ideas automatically filtered to the event's budget and currency, searchable by keyword or category, with one-click addition to your wishlist.

---

## Architecture

```
Secret Santa/
├── client/                  # React 18 + Vite + React Router + Lucide Icons
│   └── src/
│       ├── api/             # Fetch wrapper & formatting helpers
│       ├── components/      # Layout, ProtectedRoute, RevealCard, Modal, Toast
│       ├── context/         # AuthContext (local JWT / Cognito)
│       └── pages/           # Landing, Login, Register, Dashboard, CreateEvent, JoinEvent, EventDetail
├── server/                  # Node.js + Express REST API
│   ├── src/
│   │   ├── config/          # Validated environment variables
│   │   ├── db/              # Clean repository adapters: mongodb, dynamodb, memory (tests)
│   │   ├── models/          # Mongoose schemas
│   │   ├── middleware/      # Auth verification, Zod validation, error handling
│   │   ├── routes/          # health, auth, events, wishlists
│   │   └── services/        # authService, fairDraw, dropoutRecovery, smartWishlist
│   └── tests/               # Unit + end-to-end API flow tests (node:test)
├── infra/                   # AWS SAM deployment stack
│   ├── lambda.js            # serverless-http wrapper reusing Express app
│   └── template.yaml        # Cognito, DynamoDB (4 tables + GSIs), Lambda, API Gateway HTTP API
└── scripts/dev.js           # Runs backend and frontend together locally
```

---

## Local Development Setup

### Prerequisites
- Node.js **20+**
- MongoDB running locally on `mongodb://127.0.0.1:27017` (or a MongoDB Atlas URI)

### 1. Install dependencies
```bash
npm run install:all
```

### 2. Configure environment variables
Copy the example env files:
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```
(On Windows PowerShell: `Copy-Item server/.env.example server/.env` and `Copy-Item client/.env.example client/.env`)

For local development, keep:
```env
DATA_PROVIDER=mongodb
MONGODB_URI=mongodb://127.0.0.1:27017/secret_santa_sorted
AUTH_PROVIDER=local
JWT_SECRET=replace-with-a-strong-random-string
```

### 3. (Optional) Seed sample development data
```bash
npm run seed
```
Demo credentials created by the seed script (development only):
- **Email:** `clara@demo.local`
- **Password:** `Santa2026!`
- **Invite Code:** `DEMO-2026`

### 4. Start frontend and backend together
```bash
npm run dev
```
- Frontend: `http://localhost:5173` (proxies `/api` to backend automatically)
- Backend API: `http://localhost:5000`
- Health check: `http://localhost:5000/api/health`

---

## Running Tests

The test suite covers the FairDraw Engine, Dropout Recovery strategies, Smart Wishlist budget filtering, authentication, authorization, strict assignment secrecy, and end-to-end event lifecycle:

```bash
npm test
```

*(Tests run automatically against `DATA_PROVIDER=memory` so they are fast, isolated, and never mutate your local MongoDB.)*

---

## API Overview

| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| `GET` | `/api/health` | Public | Server, DB & auth provider status |
| `POST` | `/api/auth/register` | Public | Register account (bcrypt or Cognito) |
| `POST` | `/api/auth/confirm` | Public | Confirm Cognito email verification code |
| `POST` | `/api/auth/resend-code` | Public | Resend Cognito email verification code |
| `POST` | `/api/auth/login` | Public | Sign in and receive token |
| `POST` | `/api/auth/logout` | Public | Sign out (calls Cognito `GlobalSignOut` when enabled) |
| `GET` | `/api/auth/me` | Auth | Current user profile |
| `GET` | `/api/events` | Auth | List hosted and joined events |
| `POST` | `/api/events` | Auth | Create event & generate invite code |
| `GET` | `/api/events/preview/:code` | Auth | Preview event before joining |
| `POST` | `/api/events/join` | Auth | Join event via invite code |
| `GET/PUT/DELETE` | `/api/events/:id` | Member / Host | View, edit (host), or delete (host) |
| `POST` | `/api/events/:id/participants` | Host | Add guest/member pre-draw |
| `DELETE` | `/api/events/:id/participants/:pid` | Host / Self | Remove participant pre-draw |
| `POST` | `/api/events/:id/participants/:pid/dropout` | Host / Self | Safe Dropout Recovery post-draw |
| `POST/DELETE` | `/api/events/:id/exclusions(/:ruleId)` | Host | Manage mutual/one-way exclusions |
| `GET` | `/api/events/:id/draw-feasibility` | Host | Verify FairDraw is solvable |
| `POST` | `/api/events/:id/draw` | Host | Lock FairDraw assignments (no duplicates) |
| `GET` | `/api/events/:id/my-assignment` | Active Member | Reveal **only your own** match & wishlist |
| `GET` | `/api/wishlists/suggestions` | Auth | Smart Wishlist budget-matched gift ideas |
| `GET/POST` | `/api/wishlists/event/:id(/mine)` | Member | Manage own wishlist items |
| `PUT/DELETE` | `/api/wishlists/:itemId` | Owner | Edit or remove own wishlist item |

---

## AWS Deployment (Optional — Cognito + Lambda + API Gateway + DynamoDB)

> **Status:** The AWS infrastructure is implemented and ready to deploy, but **live AWS deployment is optional and has not yet been performed**. Local development works completely with MongoDB and requires no AWS credentials.

The repository includes a ready-to-deploy AWS SAM template at `infra/template.yaml` and a Lambda handler at `server/src/lambda.js` (re-exported by `infra/lambda.js`) that runs the **exact same Express application** switched to `DATA_PROVIDER=dynamodb` and `AUTH_PROVIDER=cognito`.

### Deploy Steps
1. Install the [AWS CLI](https://aws.amazon.com/cli/) and [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html).
2. Configure your AWS credentials (`aws configure`).
3. Validate, build, and deploy the backend stack (`CodeUri: ../server`, `Handler: src/lambda.handler`):
   ```bash
   sam validate -t infra/template.yaml
   sam build -t infra/template.yaml
   sam deploy --guided \
     --parameter-overrides StageName=prod AllowedOrigin=https://your-app.example.com
   ```
4. Verify **API Gateway + Lambda** health check using the `HealthCheckUrl` stack output:
   ```bash
   curl https://<api-id>.execute-api.<region>.amazonaws.com/prod/api/health
   ```
   Expected JSON includes `"database": { "ok": true, "provider": "dynamodb" }` and `"authProvider": "cognito"`.
5. Verify **Amazon Cognito User Pool** and App Client:
   ```bash
   aws cognito-idp describe-user-pool --user-pool-id <CognitoUserPoolId>
   aws cognito-idp describe-user-pool-client --user-pool-id <CognitoUserPoolId> --client-id <CognitoClientId>
   ```
   Confirm `ALLOW_USER_PASSWORD_AUTH` is enabled and `GenerateSecret` is `false`.
6. Verify **Amazon DynamoDB** tables and GSIs:
   ```bash
   aws dynamodb list-tables
   aws dynamodb describe-table --table-name sss-prod-users --query "Table.GlobalSecondaryIndexes[].IndexName"
   aws dynamodb describe-table --table-name sss-prod-events --query "Table.GlobalSecondaryIndexes[].IndexName"
   aws dynamodb describe-table --table-name sss-prod-wishlists --query "Table.GlobalSecondaryIndexes[].IndexName"
   ```
   Expected indexes: `email-index`, `cognitoSub-index`, `inviteCode-index`, `eventId-index`.
7. Set `VITE_API_URL=<ApiEndpoint>` in `client/.env` (without a trailing slash) and build the frontend:
   ```bash
   npm run build
   ```
8. Host `client/dist/` on **AWS Amplify**, **S3 + CloudFront**, or **Vercel/Netlify**, ensuring the deployed domain matches `AllowedOrigin`.

> **Note:** On the backend, `server/src/lambda.js` wraps the exact same Express app as local dev, `server/src/db/dynamodb.js` implements the exact same repository interface as `server/src/db/mongo.js` (including GSI pagination, conditional writes, batch retries, and null GSI-key omission), and `server/src/services/authService.js` strictly enforces **AWS Cognito** JWKS ID-token verification (`iss`, `aud`, `exp`, `token_use`) with zero fallback to local auth.

---

## Security Highlights
- Password hashing with `bcryptjs` (12 salt rounds) in local mode; managed Cognito password policies in AWS mode.
- Strict input validation with `zod` on every mutating route.
- Helmet security headers, CORS allowlist, and API rate limiting.
- Role- and ownership-based authorization across every event, participant, exclusion, and wishlist route.
- Assignments are stored separately and **never returned** from list, detail, draw, or dropout endpoints.
- Duplicate draws and invalid exclusion rules are rejected at the API level.
