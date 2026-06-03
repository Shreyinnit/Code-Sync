# Stage 1: Build the project
FROM node:18-alpine AS builder
ARG VITE_BACKEND_URL
ARG VITE_API_KEY
ARG VITE_API_PROVIDER

WORKDIR /build

# Copy package files and install dependencies
COPY package*.json .

RUN npm ci

# Copy the rest of the source code and build
COPY . .

ENV VITE_BACKEND_URL=$VITE_BACKEND_URL
ENV VITE_API_KEY=$VITE_API_KEY
ENV VITE_API_PROVIDER=$VITE_API_PROVIDER

RUN npm run build

# Stage 2: Serve the `dist` folder
FROM node:18-alpine AS runner

WORKDIR /app

RUN npm install -g serve

# Copy the built frontend from the builder stage
COPY --from=builder /build/dist dist/

# Expose the port
EXPOSE 5173

# Start the server
CMD ["serve", "-s", "dist", "-l", "5173"]
