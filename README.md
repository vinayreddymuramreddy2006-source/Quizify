# QUIZIFY – Interactive Quiz and Learning Platform

Full-stack interactive quiz, analytics, and real-time competition platform built with **React + Vite + Tailwind CSS** on the frontend and **Node.js + Express.js + MongoDB/Mongoose + Socket.IO** on the backend.

## Architecture

- `client/` — React 19 SPA (Vite, Tailwind CSS v4, React Router, Axios, Socket.IO Client, Recharts, Lucide React)
- `server/` — REST API & Socket.IO server (Express, Mongoose, JWT HTTP-only cookies, CSRF protection, bcryptjs)

## Environment Variables

### Server (`server/.env`)

Copy `server/.env.example` to `server/.env` and provide real values:

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
MONGO_URI=mongodb+srv://<username>:<password>@<cluster-url>/quizify?retryWrites=true&w=majority
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d
```

> **macOS note:** On macOS, AirPlay Receiver frequently occupies port `5000`. If `PORT=5000` reports `EADDRINUSE`, set `PORT=5001` in `server/.env` and update `VITE_API_URL` / `VITE_SOCKET_URL` in `client/.env` accordingly.

### Client (`client/.env`)

Copy `client/.env.example` to `client/.env`:

```env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

## MongoDB Atlas Configuration

1. Create a MongoDB Atlas cluster and database named `quizify`.
2. Under **Database Access**, create a database user with read/write permissions on `quizify`.
3. Under **Network Access**, allow your development IP (or your hosting provider's outbound IPs in production).
4. Copy theSRV connection string (`mongodb+srv://...`) into `server/.env` as `MONGO_URI`.

## Local Development

```bash
# Install dependencies for both client and server
npm run install:all

# Start backend server
npm run server

# Start frontend Vite dev server (in a separate terminal)
npm run client
```

Health check endpoint: `GET /api/health`

## Production Build & Deployment Checklist

### 1. Build Frontend (`client/`)

```bash
npm run build --prefix client
```

This generates static assets in `client/dist/`. Deploy `client/dist/` to Vercel, Netlify, or any static/CDN host with SPA fallback routing (`/* -> /index.html`).

Set production build-time environment variables on the frontend host:
- `VITE_API_URL=https://api.yourdomain.com/api`
- `VITE_SOCKET_URL=https://api.yourdomain.com`

### 2. Deploy Backend (`server/`)

Deploy `server/` to Render, Railway, Fly.io, or a Node.js host with WebSocket support:
- Start command: `npm start --prefix server`
- Environment variables:
  - `NODE_ENV=production`
  - `PORT=5000` (or platform-assigned `PORT`)
  - `CLIENT_URL=https://app.yourdomain.com` (comma-separated if multiple origins)
  - `MONGO_URI=<your-mongodb-atlas-uri>`
  - `JWT_SECRET=<strong-64-char-random-secret>`
  - `JWT_EXPIRES_IN=7d`

### 3. Security Notes for Production

- HTTPS is required in production because `quizify_token` and `quizify_csrf` cookies use `Secure` and `SameSite=None` when `NODE_ENV=production`.
- `app.set('trust proxy', 1)` is enabled in production for reverse-proxy HTTPS termination.
- Public registration permits `student` and `host` roles only; administrator accounts must be provisioned directly in the database or by an existing administrator.
