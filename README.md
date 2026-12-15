# Rastro Frontend

Frontend application for Rastro, a platform for reporting lost and found animals.

## Tech Stack

- React 19
- TypeScript
- Vite 8
- Tailwind CSS 4
- React Router
- Axios
- Vitest
- React Testing Library

## Requirements

- Node.js compatible with Vite 8
- npm

## Getting Started

Install dependencies:

    npm install

Start the development server:

    npm run dev

## Available Scripts

- `npm run dev` - Start the development server.
- `npm run build` - Build the application for production.
- `npm run preview` - Preview the production build.
- `npm run lint` - Run ESLint.
- `npm run test` - Run tests in watch mode.
- `npm run test:run` - Run tests once.

## Backend Integration

The frontend communicates with the Rastro Spring Boot REST API.

During development, Vite proxies requests from `/api` to `http://localhost:8081`.

### Geoapify map tiles

Create a Geoapify browser API key and restrict it to the application domains in the Geoapify dashboard. Copy `.env.example` to `.env.local` and set `VITE_GEOAPIFY_API_KEY` before starting Vite. The key is included in the browser bundle, so it is public and must not be treated as a backend secret. The map displays the required Geoapify and OpenStreetMap attribution.

## Project Status

Initial frontend configuration completed.

Migration of the UI components generated with v0 is pending.
