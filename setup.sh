#!/bin/bash

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}AI Support Backend - Docker Setup${NC}"
echo -e "${BLUE}========================================${NC}\n"

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo -e "${RED}❌ Docker is not installed. Please install Docker first.${NC}"
    exit 1
fi

echo -e "${GREEN}✓ Docker is installed${NC}"

# Check if Docker Compose is installed
if ! command -v docker-compose &> /dev/null; then
    echo -e "${RED}❌ Docker Compose is not installed. Please install Docker Compose first.${NC}"
    exit 1
fi

echo -e "${GREEN}✓ Docker Compose is installed${NC}\n"

# Check if .env file exists
if [ ! -f .env ]; then
    echo -e "${YELLOW}⚠ .env file not found. Creating from .env.example...${NC}"
    cp .env.example .env
    echo -e "${YELLOW}Please update .env with your OpenAI API key!${NC}"
    echo -e "${YELLOW}${NC}"
    echo -e "${BLUE}Edit .env and set OPENAI_API_KEY:${NC}"
    echo -e "OPENAI_API_KEY=sk-your-actual-key-here"
    echo ""
fi

# Check if OPENAI_API_KEY is set
if grep -q "OPENAI_API_KEY=your-openai-api-key-here" .env || grep -q "OPENAI_API_KEY=$" .env || ! grep -q "OPENAI_API_KEY=" .env; then
    echo -e "${YELLOW}⚠ OPENAI_API_KEY is not set in .env file!${NC}"
    echo -e "${BLUE}Please update .env file with your OpenAI API key${NC}"
    echo -e "${YELLOW}Get your API key from: https://platform.openai.com/api-keys${NC}\n"
    exit 1
fi

echo -e "${GREEN}✓ Environment variables are set${NC}\n"

# Build images
echo -e "${BLUE}Building Docker images...${NC}"
docker-compose build --no-cache

if [ $? -ne 0 ]; then
    echo -e "${RED}❌ Docker build failed${NC}"
    exit 1
fi

echo -e "${GREEN}✓ Docker images built successfully${NC}\n"

# Start containers
echo -e "${BLUE}Starting services...${NC}"
docker-compose up -d

if [ $? -ne 0 ]; then
    echo -e "${RED}❌ Failed to start services${NC}"
    exit 1
fi

echo -e "${GREEN}✓ Services started${NC}\n"

# Wait for services to be ready
echo -e "${BLUE}Waiting for services to be ready...${NC}"
sleep 10

# Check if database is ready
echo -e "${BLUE}Checking database status...${NC}"
docker-compose exec -T db pg_isready -U postgres -d ai_support > /dev/null 2>&1

while [ $? -ne 0 ]; do
    echo -e "${YELLOW}Waiting for database...${NC}"
    sleep 2
    docker-compose exec -T db pg_isready -U postgres -d ai_support > /dev/null 2>&1
done

echo -e "${GREEN}✓ Database is ready${NC}\n"

# Check if API is running
echo -e "${BLUE}Checking API status...${NC}"
for i in {1..30}; do
    HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/health)
    if [ "$HTTP_STATUS" = "200" ]; then
        echo -e "${GREEN}✓ API is running${NC}\n"
        break
    fi
    if [ $i -eq 30 ]; then
        echo -e "${YELLOW}⚠ API is taking longer than expected to start${NC}\n"
        break
    fi
    echo -e "${YELLOW}Waiting for API to start... (attempt $i/30)${NC}"
    sleep 1
done

# Display summary
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}✓ Setup Complete!${NC}"
echo -e "${GREEN}========================================${NC}\n"

echo -e "${BLUE}📍 Service URLs:${NC}"
echo -e "API:       ${GREEN}http://localhost:3000${NC}"
echo -e "pgAdmin:   ${GREEN}http://localhost:5050${NC}"
echo -e "Database:  ${GREEN}localhost:5432${NC}"
echo -e "Redis:     ${GREEN}localhost:6379${NC}\n"

echo -e "${BLUE}🔐 Database Credentials:${NC}"
echo -e "Username: ${GREEN}postgres${NC}"
echo -e "Password: ${GREEN}postgres${NC}"
echo -e "Database: ${GREEN}ai_support${NC}\n"

echo -e "${BLUE}🔐 pgAdmin Credentials:${NC}"
echo -e "Email:    ${GREEN}admin@example.com${NC}"
echo -e "Password: ${GREEN}admin${NC}\n"

echo -e "${BLUE}🚀 Next Steps:${NC}"
echo -e "1. Test API health:"
echo -e "   ${YELLOW}curl http://localhost:3000/health${NC}"
echo -e ""
echo -e "2. Create a conversation:"
echo -e "   ${YELLOW}curl -X POST http://localhost:3000/api/v1/conversations -H 'Content-Type: application/json' -d '{\"customerName\":\"John Doe\"}'${NC}"
echo -e ""
echo -e "3. Send a message:"
echo -e "   ${YELLOW}curl -X POST http://localhost:3000/api/v1/conversations/1/messages -H 'Content-Type: application/json' -d '{\"message\":\"What is your refund policy?\"}'${NC}"
echo -e ""
echo -e "4. View logs:"
echo -e "   ${YELLOW}docker-compose logs -f api${NC}"
echo -e ""
echo -e "5. Stop services:"
echo -e "   ${YELLOW}docker-compose down${NC}\n"

echo -e "${BLUE}📚 Documentation:${NC}"
echo -e "Full setup guide: ${GREEN}./DOCKER_SETUP.md${NC}"
echo -e "README:           ${GREEN}./README.md${NC}\n"

echo -e "${GREEN}Happy coding! 🎉${NC}"
