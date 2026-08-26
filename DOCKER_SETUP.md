# 🚀 Quick Start Guide - AI Support Backend with RAG

Complete step-by-step instructions to run the AI Support Chatbot locally using Docker.

## Prerequisites

- **Docker** (v20.10+) - [Install Docker](https://docs.docker.com/get-docker/)
- **Docker Compose** (v1.29+) - [Install Docker Compose](https://docs.docker.com/compose/install/)
- **OpenAI API Key** - [Get your API key](https://platform.openai.com/api-keys)
- **Git** - For cloning the repository

## 🎯 Step 1: Clone and Setup

```bash
# Clone the repository
git clone https://github.com/Sftxt/ai-support-backend.git
cd ai-support-backend

# Create .env file for environment variables
cp .env.example .env
```

## 🔐 Step 2: Configure Environment Variables

Edit `.env` file and add your OpenAI API key:

```env
PORT=3000
DATABASE_URL=postgresql://postgres:postgres@db:5432/ai_support
OPENAI_API_KEY=sk-your-actual-openai-api-key-here
OPENAI_CHAT_MODEL=gpt-4o-mini
OPENAI_EMBEDDING_MODEL=text-embedding-3-small
NODE_ENV=development
```

**Important:** Never commit the `.env` file. It's already in `.gitignore`.

## 🐳 Step 3: Build and Start Docker Containers

### Option A: Full Docker Setup (Recommended)

```bash
# Build and start all services
docker-compose up -d

# Check if all services are running
docker-compose ps

# View logs
docker-compose logs -f api
```

### Option B: Development Mode (Hot Reload)

```bash
# Start database and Redis only
docker-compose up -d db redis

# Install dependencies (if not already done)
npm install

# Start the API in development mode
npm run start:dev
```

## ✅ Step 4: Verify Everything is Working

### Check Container Status
```bash
docker-compose ps
# All services should show "Up" status
```

### Test API Health
```bash
# Check if API is running
curl http://localhost:3000/health

# Expected response:
# {"status":"ok","timestamp":"2026-08-26T17:00:00Z"}

# Check API status
curl http://localhost:3000/status
```

### View Logs
```bash
# API logs
docker-compose logs api

# Database logs
docker-compose logs db

# Redis logs
docker-compose logs redis
```

## 🔌 Step 5: Access Services

| Service | URL | Credentials |
|---------|-----|------------|
| **API** | http://localhost:3000 | - |
| **pgAdmin** | http://localhost:5050 | admin@example.com / admin |
| **PostgreSQL** | localhost:5432 | postgres / postgres |
| **Redis** | localhost:6379 | - |

## 📊 Step 6: Test the AI Chat API

### Create a Conversation
```bash
curl -X POST http://localhost:3000/api/v1/conversations \
  -H "Content-Type: application/json" \
  -d '{
    "customerName": "John Doe"
  }'

# Response:
# {
#   "success": true,
#   "data": {
#     "id": 1,
#     "customerName": "John Doe",
#     "createdAt": "2026-08-26T17:00:00Z",
#     "updatedAt": "2026-08-26T17:00:00Z"
#   }
# }
```

### Send a Message with RAG Processing
```bash
curl -X POST http://localhost:3000/api/v1/conversations/1/messages \
  -H "Content-Type: application/json" \
  -d '{
    "message": "What is your refund policy?"
  }'

# Response:
# {
#   "success": true,
#   "data": {
#     "message": {
#       "id": 1,
#       "conversationId": 1,
#       "role": "assistant",
#       "content": "According to our refund policy...",
#       "timestamp": "2026-08-26T17:00:00Z"
#     },
#     "sources": [
#       "Our refund policy allows returns within 30 days..."
#     ],
#     "sourceCount": 1
#   }
# }
```

### Get Conversation History
```bash
curl http://localhost:3000/api/v1/conversations/1/history

# Response:
# {
#   "success": true,
#   "data": [
#     {"role": "user", "content": "What is your refund policy?"},
#     {"role": "assistant", "content": "According to our refund policy..."}
#   ],
#   "messageCount": 2
# }
```

### Get All Conversations
```bash
curl http://localhost:3000/api/v1/conversations

# Response:
# {
#   "success": true,
#   "data": [
#     {
#       "id": 1,
#       "customerName": "John Doe",
#       "lastMessage": "What is your refund policy?",
#       "createdAt": "2026-08-26T17:00:00Z",
#       "updatedAt": "2026-08-26T17:00:00Z"
#     }
#   ]
# }
```

## 🗄️ Step 7: Access Database (pgAdmin)

1. Open http://localhost:5050 in your browser
2. Login with `admin@example.com` / `admin`
3. Add Server:
   - **Host:** `db`
   - **Username:** `postgres`
   - **Password:** `postgres`
   - **Database:** `ai_support`

## 📁 Step 8: View Database Schema

```bash
# Connect to PostgreSQL
docker-compose exec db psql -U postgres -d ai_support

# View tables
\dt

# View conversations
SELECT * FROM conversations;

# View messages
SELECT * FROM messages;

# View knowledge base
SELECT id, title, category FROM knowledge_base;

# Exit
\q
```

## 🐛 Troubleshooting

### Port Already in Use
```bash
# Find and stop the process using port 3000
lsof -i :3000
kill -9 <PID>

# Or use a different port
docker-compose up -d -p 3001:3000 api
```

### Database Connection Error
```bash
# Check database status
docker-compose logs db

# Restart database
docker-compose restart db

# Wait for health check to pass
docker-compose ps db
```

### OpenAI API Key Error
```bash
# Verify .env file exists
cat .env | grep OPENAI_API_KEY

# Update .env with correct key
nano .env

# Restart API
docker-compose restart api
```

### Rebuild Everything
```bash
# Stop and remove all containers and volumes
docker-compose down -v

# Remove built images
docker-compose down --rmi all

# Start fresh
docker-compose up -d
```

## 🧪 Development Workflow

### Hot Reload Setup
```bash
# Terminal 1: Start services
docker-compose up -d db redis

# Terminal 2: Start API in watch mode
npm run start:dev

# Make changes to src/ - API will auto-reload
```

### Running Tests
```bash
# Unit tests
npm run test

# Watch mode
npm run test:watch

# With coverage
npm run test:cov

# E2E tests
npm run test:e2e
```

### Database Migrations
```bash
# Generate Prisma client
npx prisma generate

# Run migrations
npx prisma migrate dev

# View database in Prisma Studio
npx prisma studio
```

## 📦 Useful Docker Commands

```bash
# View all containers
docker-compose ps

# View logs (real-time)
docker-compose logs -f

# View specific service logs
docker-compose logs -f api

# Execute command in container
docker-compose exec api npm run build

# SSH into container
docker-compose exec api sh

# Stop all services
docker-compose stop

# Restart all services
docker-compose restart

# Remove all containers
docker-compose down

# Remove containers and volumes
docker-compose down -v

# Rebuild images
docker-compose build --no-cache

# View resource usage
docker stats
```

## 🚀 Production Deployment

### Build Production Image
```bash
docker build -t ai-support-backend:1.0.0 .
```

### Push to Registry
```bash
docker tag ai-support-backend:1.0.0 your-registry/ai-support-backend:1.0.0
docker push your-registry/ai-support-backend:1.0.0
```

### Deploy with Kubernetes
```bash
kubectl apply -f k8s/
```

## 📚 API Documentation

### Endpoints Overview

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Health check |
| GET | `/status` | API status |
| GET | `/api/v1/conversations` | Get all conversations |
| POST | `/api/v1/conversations` | Create conversation |
| GET | `/api/v1/conversations/:id` | Get specific conversation |
| POST | `/api/v1/conversations/:id/messages` | Send message with RAG |
| GET | `/api/v1/conversations/:id/history` | Get conversation history |
| PUT | `/api/v1/conversations/:id` | Update conversation |
| DELETE | `/api/v1/conversations/:id` | Delete conversation |

### RAG Pipeline Flow
```
User Message
    ↓
Generate Embedding (OpenAI)
    ↓
Vector Search (PostgreSQL + pgvector)
    ↓
Retrieve Relevant Context
    ↓
Build Prompt with Context
    ↓
Call LLM (OpenAI)
    ↓
Return Response + Sources
```

## 💡 Tips & Tricks

1. **Use pgAdmin for data exploration** - Easier than SQL CLI
2. **Check logs first for errors** - Most issues are in logs
3. **Keep .env out of git** - Use .env.example as template
4. **Test API with Postman** - Import collection from `/postman`
5. **Monitor logs in real-time** - `docker-compose logs -f`

## 📞 Support & Resources

- [NestJS Documentation](https://docs.nestjs.com)
- [OpenAI API Docs](https://platform.openai.com/docs)
- [PostgreSQL + pgvector](https://github.com/pgvector/pgvector)
- [Docker Documentation](https://docs.docker.com)

## 🎉 You're All Set!

Your AI Support Backend is now running with:
- ✅ RAG (Retrieval-Augmented Generation) enabled
- ✅ Vector similarity search with pgvector
- ✅ PostgreSQL database with persistent storage
- ✅ Redis for caching and job queues
- ✅ OpenAI integration for embeddings and chat
- ✅ Real-time API with health checks

Start building amazing AI-powered support systems! 🚀
