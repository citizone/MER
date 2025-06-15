# MER Project

## Description

MER is a NestJS-based project for building efficient and scalable server-side applications.

## Project Information

Name: MER

Version: 0.0.1

License: UNLICENSED (Private)

Package Manager: pnpm

Environment Variables:

Development: .env.dev

MER_API: [http://localhost:3000/api](http://localhost:3000/api)<br/>
HomePage: [http://localhost:5000](http://localhost:5000)<br/>

NEWS_01: [http://localhost:5001](http://localhost:5001)<br/>
NEWS_02: [http://localhost:5002](http://localhost:5002)<br/>
NEWS_02: [http://localhost:5003](http://localhost:5003)<br/>

## Project Setup

```bash
# Install dependencies using pnpm
$ pnpm install

# Run in development mode (watch mode)
$ pnpm run start:dev

# Build the project
$ pnpm run build

# Run in production mode
$ pnpm run start:prod

# Start development environment with Docker
$ pnpm run docker:dev

# Clean up Docker system (caution: removes all unused data)
$ sudo docker system prune -a --volumes -f

# Run unit tests
$ pnpm run test

# Run tests with coverage report
$ pnpm run test:cov

# Run end-to-end tests
$ pnpm run test:e2e

# Lint and fix code
$ pnpm run lint

# Format code with Prettier
$ pnpm run format

```bash

