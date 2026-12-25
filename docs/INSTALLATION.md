# Installation

Run commands from the repository root unless a folder is specified.

## Docker Compose

Copy `.env.example` to `.env`, replace the password placeholders, and run `docker compose up --build`. Open http://localhost:3000. Change the initial administrator password and remove bootstrap credentials from `.env` after provisioning.

## Local development

Install Node.js 20+, Java 21, PostgreSQL 16 and Docker for backend integration tests. Follow the environment setup in the [root README](../README.md#run-without-compose).

From `frontend/`, run `npm ci` followed by `npm run dev`. From `backend/`, run `bash ./mvnw spring-boot:run` or `.\mvnw.cmd spring-boot:run` on Windows.

## Verification

Run `npm run lint`, `npm run typecheck`, `npm run test:unit`, and `npm run build` from `frontend/`. Run `bash ./mvnw verify` and `bash ./mvnw spotless:check` from `backend/`. Browser acceptance tests require an isolated deployment as described in the root README.
