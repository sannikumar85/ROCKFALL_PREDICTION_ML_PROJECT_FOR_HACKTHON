#!/bin/bash

#!/bin/bash

# Initial setup script for Rockfall Detection System
# This script helps users get started quickly with the system

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Configuration
PROJECT_NAME="Rockfall Detection System"
ENV_FILE=".env.docker"
ENV_EXAMPLE=".env.docker.example"

print_header() {
    clear
    echo -e "${CYAN}╔══════════════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${CYAN}║                                                                      ║${NC}"
    echo -e "${CYAN}║                  🏔️  ROCKFALL DETECTION SYSTEM  ⚠️                  ║${NC}"
    echo -e "${CYAN}║                                                                      ║${NC}"
    echo -e "${CYAN}║                   Initial Setup & Configuration                     ║${NC}"
    echo -e "${CYAN}║                                                                      ║${NC}"
    echo -e "${CYAN}╚══════════════════════════════════════════════════════════════════════╝${NC}"
    echo
}

print_section() {
    echo
    echo -e "${PURPLE}═══════════════════════════════════════════════════════════════════════${NC}"
    echo -e "${PURPLE}  $1${NC}"
    echo -e "${PURPLE}═══════════════════════════════════════════════════════════════════════${NC}"
    echo
}

print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

print_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

print_step() {
    echo -e "${CYAN}👉 $1${NC}"
}

# Check system requirements
check_requirements() {
    print_section "SYSTEM REQUIREMENTS CHECK"
    
    local requirements_met=true
    
    # Check Docker
    print_step "Checking Docker installation..."
    if command -v docker &> /dev/null; then
        local docker_version=$(docker --version | cut -d' ' -f3 | cut -d',' -f1)
        print_success "Docker found: v$docker_version"
    else
        print_error "Docker is not installed!"
        print_info "Please install Docker from: https://docs.docker.com/get-docker/"
        requirements_met=false
    fi
    
    # Check Docker Compose
    print_step "Checking Docker Compose installation..."
    if command -v docker-compose &> /dev/null; then
        local compose_version=$(docker-compose --version | cut -d' ' -f3 | cut -d',' -f1)
        print_success "Docker Compose found: v$compose_version"
    elif docker compose version &> /dev/null; then
        local compose_version=$(docker compose version --short)
        print_success "Docker Compose (plugin) found: v$compose_version"
    else
        print_error "Docker Compose is not installed!"
        print_info "Please install Docker Compose from: https://docs.docker.com/compose/install/"
        requirements_met=false
    fi
    
    # Check Git
    print_step "Checking Git installation..."
    if command -v git &> /dev/null; then
        local git_version=$(git --version | cut -d' ' -f3)
        print_success "Git found: v$git_version"
    else
        print_warning "Git is not installed (optional for updates)"
    fi
    
    # Check system resources
    print_step "Checking system resources..."
    
    # Check available memory (Linux/macOS)
    if [[ "$OSTYPE" == "linux-gnu"* ]]; then
        local total_mem=$(free -g | awk '/^Mem:/{print $2}')
        if [ "$total_mem" -ge 4 ]; then
            print_success "Memory: ${total_mem}GB (recommended: 4GB+)"
        else
            print_warning "Memory: ${total_mem}GB (recommended: 4GB+)"
        fi
    elif [[ "$OSTYPE" == "darwin"* ]]; then
        local total_mem=$(($(sysctl -n hw.memsize) / 1024 / 1024 / 1024))
        if [ "$total_mem" -ge 4 ]; then
            print_success "Memory: ${total_mem}GB (recommended: 4GB+)"
        else
            print_warning "Memory: ${total_mem}GB (recommended: 4GB+)"
        fi
    fi
    
    # Check available disk space
    local available_space=$(df -BG . | awk 'NR==2 {print $4}' | sed 's/G//')
    if [ "$available_space" -ge 10 ]; then
        print_success "Disk space: ${available_space}GB available (recommended: 10GB+)"
    else
        print_warning "Disk space: ${available_space}GB available (recommended: 10GB+)"
    fi
    
    if [ "$requirements_met" = false ]; then
        print_error "Please install missing requirements before proceeding."
        exit 1
    fi
    
    print_success "All system requirements met!"
}

# Setup environment configuration
setup_environment() {
    print_section "ENVIRONMENT CONFIGURATION"
    
    if [ -f "$ENV_FILE" ]; then
        print_warning "Environment file $ENV_FILE already exists!"
        echo -n "Do you want to reconfigure it? (y/N): "
        read -r response
        if [[ ! "$response" =~ ^[Yy]$ ]]; then
            print_info "Skipping environment configuration."
            return
        fi
        print_step "Backing up existing configuration..."
        cp "$ENV_FILE" "${ENV_FILE}.backup.$(date +%Y%m%d_%H%M%S)"
        print_success "Backup created"
    fi
    
    print_step "Creating environment configuration from template..."
    if [ -f "$ENV_EXAMPLE" ]; then
        cp "$ENV_EXAMPLE" "$ENV_FILE"
        print_success "Environment file created: $ENV_FILE"
    else
        print_error "Template file $ENV_EXAMPLE not found!"
        create_default_env
    fi
    
    print_step "Configuring essential settings..."
    configure_environment_interactive
}

create_default_env() {
    print_step "Creating default environment configuration..."
    
    cat > "$ENV_FILE" << 'EOF'
# Rockfall Detection System - Environment Configuration
# Generated by setup script

# Application
NODE_ENV=production
APP_NAME=Rockfall Detection System
APP_VERSION=1.0.0

# Ports
FRONTEND_PORT=80
BACKEND_PORT=5000
ML_BACKEND_PORT=8000
MONGODB_PORT=27017
REDIS_PORT=6379

# Database Configuration
MONGODB_URI=mongodb://mongodb:27017/rockfall
MONGODB_USERNAME=rockfall_user
MONGODB_PASSWORD=your_secure_mongodb_password_here
MONGODB_DATABASE=rockfall

# Redis Configuration (Optional)
REDIS_URL=redis://redis:6379
REDIS_PASSWORD=

# Security
JWT_SECRET=your_super_secure_jwt_secret_key_here_minimum_32_characters
JWT_EXPIRE=24h
JWT_REFRESH_EXPIRE=7d
ENCRYPTION_KEY=your_32_character_encryption_key

# File Upload
UPLOAD_DIR=/app/uploads
MAX_FILE_SIZE=10485760
ALLOWED_EXTENSIONS=jpg,jpeg,png,gif,webp

# Email Configuration (Nodemailer)
EMAIL_SERVICE=gmail
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-gmail-app-password
EMAIL_FROM=noreply@rockfall-system.com

# SMS Configuration (Twilio)
TWILIO_ACCOUNT_SID=your_twilio_account_sid
TWILIO_AUTH_TOKEN=your_twilio_auth_token
TWILIO_PHONE_NUMBER=+1234567890

# ML Backend Configuration
ML_BACKEND_URL=http://ml-backend:8000
MODEL_PATH=/app/models
MOCK_PREDICTIONS=true
CONFIDENCE_THRESHOLD=0.7

# Logging
LOG_LEVEL=info
LOG_FILE=/app/logs/app.log

# External APIs (Optional)
WEATHER_API_KEY=
WEATHER_API_URL=https://api.openweathermap.org/data/2.5
GEO_API_KEY=

# Development (set to false for production)
DEBUG=false
FLASK_DEBUG=false
EOF
    
    print_success "Default environment file created"
}

configure_environment_interactive() {
    print_info "Let's configure the essential settings for your system."
    echo
    
    # MongoDB Password
    echo -n "Enter a secure password for MongoDB (or press Enter to generate one): "
    read -r -s mongodb_password
    echo
    if [ -z "$mongodb_password" ]; then
        mongodb_password=$(openssl rand -base64 32 | tr -d "=+/" | cut -c1-25)
        print_info "Generated MongoDB password: $mongodb_password"
    fi
    sed -i.bak "s/your_secure_mongodb_password_here/$mongodb_password/" "$ENV_FILE"
    
    # JWT Secret
    echo -n "Enter JWT secret (or press Enter to generate one): "
    read -r -s jwt_secret
    echo
    if [ -z "$jwt_secret" ]; then
        jwt_secret=$(openssl rand -base64 64 | tr -d "=+/" | cut -c1-50)
        print_info "Generated JWT secret"
    fi
    sed -i.bak "s/your_super_secure_jwt_secret_key_here_minimum_32_characters/$jwt_secret/" "$ENV_FILE"
    
    # Encryption Key
    encryption_key=$(openssl rand -base64 32 | tr -d "=+/" | cut -c1-32)
    sed -i.bak "s/your_32_character_encryption_key/$encryption_key/" "$ENV_FILE"
    print_info "Generated encryption key"
    
    # Email Configuration
    echo
    echo -n "Enter your email address for notifications (optional): "
    read -r email_user
    if [ -n "$email_user" ]; then
        sed -i.bak "s/your-email@gmail.com/$email_user/" "$ENV_FILE"
        echo -n "Enter your email app password (for Gmail): "
        read -r -s email_pass
        echo
        sed -i.bak "s/your-gmail-app-password/$email_pass/" "$ENV_FILE"
        print_success "Email configuration updated"
    fi
    
    # Twilio Configuration
    echo
    echo -n "Enter Twilio Account SID for SMS notifications (optional): "
    read -r twilio_sid
    if [ -n "$twilio_sid" ]; then
        sed -i.bak "s/your_twilio_account_sid/$twilio_sid/" "$ENV_FILE"
        echo -n "Enter Twilio Auth Token: "
        read -r -s twilio_token
        echo
        sed -i.bak "s/your_twilio_auth_token/$twilio_token/" "$ENV_FILE"
        echo -n "Enter Twilio Phone Number (with country code, e.g., +1234567890): "
        read -r twilio_phone
        sed -i.bak "s/+1234567890/$twilio_phone/" "$ENV_FILE"
        print_success "Twilio configuration updated"
    fi
    
    # Clean up backup files
    rm -f "${ENV_FILE}.bak"
    
    print_success "Environment configuration completed!"
    
    echo
    print_info "You can edit $ENV_FILE manually to adjust other settings."
}

# Docker setup and initial deployment
setup_docker() {
    print_section "DOCKER SETUP AND DEPLOYMENT"
    
    print_step "Making deployment scripts executable..."
    chmod +x docker/deploy.sh 2>/dev/null || true
    chmod +x docker/deploy.bat 2>/dev/null || true
    print_success "Scripts are now executable"
    
    print_step "Validating Docker Compose configuration..."
    if docker-compose --env-file "$ENV_FILE" config > /dev/null 2>&1; then
        print_success "Docker Compose configuration is valid"
    else
        print_error "Docker Compose configuration has errors!"
        print_info "Running configuration check..."
        docker-compose --env-file "$ENV_FILE" config
        exit 1
    fi
    
    echo
    echo -n "Do you want to build and start the services now? (Y/n): "
    read -r response
    if [[ "$response" =~ ^[Nn]$ ]]; then
        print_info "Skipping Docker deployment. You can run it later with:"
        print_info "./docker/deploy.sh up"
        return
    fi
    
    print_step "Building Docker images (this may take several minutes)..."
    if ./docker/deploy.sh build; then
        print_success "Docker images built successfully"
    else
        print_error "Failed to build Docker images"
        exit 1
    fi
    
    print_step "Starting all services..."
    if ./docker/deploy.sh up; then
        print_success "All services started successfully"
    else
        print_error "Failed to start services"
        print_info "Check logs with: ./docker/deploy.sh logs"
        exit 1
    fi
    
    print_step "Waiting for services to be ready..."
    sleep 10
    
    print_step "Checking service health..."
    ./docker/deploy.sh health || true
    
    echo
    print_success "🎉 Deployment completed!"
    
    echo
    print_info "Your Rockfall Detection System is now running at:"
    echo -e "  ${GREEN}🌐 Frontend:${NC} http://localhost"
    echo -e "  ${GREEN}🔧 Backend API:${NC} http://localhost:5000"
    echo -e "  ${GREEN}🤖 ML API:${NC} http://localhost:8000"
}

# Show post-installation information
show_completion_info() {
    print_section "SETUP COMPLETED SUCCESSFULLY! 🎉"
    
    echo -e "${GREEN}Your Rockfall Detection System is now ready to use!${NC}"
    echo
    
    echo -e "${CYAN}📊 Access URLs:${NC}"
    echo -e "  🌐 Web Application:    http://localhost"
    echo -e "  🔧 Backend API:        http://localhost:5000"
    echo -e "  🤖 ML Backend API:     http://localhost:8000"
    echo -e "  📄 API Docs:          http://localhost:5000/api/docs"
    echo
    
    echo -e "${CYAN}🛠️ Management Commands:${NC}"
    echo -e "  View logs:           ${YELLOW}./docker/deploy.sh logs${NC}"
    echo -e "  Check status:        ${YELLOW}./docker/deploy.sh status${NC}"
    echo -e "  Stop services:       ${YELLOW}./docker/deploy.sh down${NC}"
    echo -e "  Restart services:    ${YELLOW}./docker/deploy.sh restart${NC}"
    echo -e "  Health check:        ${YELLOW}./docker/deploy.sh health${NC}"
    echo
    
    echo -e "${CYAN}📚 Documentation:${NC}"
    echo -e "  Main README:         ${YELLOW}README.md${NC}"
    echo -e "  Deployment Guide:    ${YELLOW}docker/DEPLOYMENT.md${NC}"
    echo -e "  Environment Config:  ${YELLOW}.env.docker${NC}"
    echo
    
    echo -e "${CYAN}🔐 Default Login:${NC}"
    echo -e "  Create an account through the web interface"
    echo -e "  The first registered user becomes an admin"
    echo
    
    echo -e "${CYAN}🚀 Next Steps:${NC}"
    echo -e "  1. Open http://localhost in your web browser"
    echo -e "  2. Create your admin account"
    echo -e "  3. Upload test images to verify ML functionality"
    echo -e "  4. Configure notification settings in your profile"
    echo -e "  5. Review and customize environment variables in .env.docker"
    echo
    
    echo -e "${YELLOW}⚠️  Important Notes:${NC}"
    echo -e "  • Keep your .env.docker file secure (contains sensitive data)"
    echo -e "  • The ML backend uses mock predictions by default"
    echo -e "  • Configure real ML models in the ml-backend/models/ directory"
    echo -e "  • Set up SSL/HTTPS for production deployments"
    echo -e "  • Regularly backup your MongoDB database"
    echo
    
    echo -e "${GREEN}🆘 Need Help?${NC}"
    echo -e "  • Check the troubleshooting section in docker/DEPLOYMENT.md"
    echo -e "  • View service logs: ./docker/deploy.sh logs [service-name]"
    echo -e "  • Open a shell in any service: ./docker/deploy.sh shell [service-name]"
    echo -e "  • Visit the project repository for issues and documentation"
    echo
    
    echo -e "${PURPLE}Thank you for using the Rockfall Detection System!${NC}"
    echo -e "${PURPLE}Stay safe and monitor smart! 🏔️⚠️${NC}"
}

# Main setup flow
main() {
    print_header
    
    echo -e "${BLUE}Welcome to the Rockfall Detection System setup!${NC}"
    echo -e "${BLUE}This script will help you configure and deploy the system.${NC}"
    echo
    
    # Confirm before starting
    echo -n "Ready to begin setup? (Y/n): "
    read -r response
    if [[ "$response" =~ ^[Nn]$ ]]; then
        print_info "Setup cancelled by user."
        exit 0
    fi
    
    # Run setup steps
    check_requirements
    setup_environment
    setup_docker
    show_completion_info
}

# Run main function if script is executed directly
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi

echo "🚀 Rockfall Detection System Setup"
echo "=================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

print_header() {
    echo -e "\n${BLUE}$1${NC}"
    echo "$(printf '=%.0s' {1..50})"
}

# Check if Node.js is installed
check_nodejs() {
    if command -v node &> /dev/null; then
        NODE_VERSION=$(node --version)
        print_status "Node.js is installed: $NODE_VERSION"
        if [[ ${NODE_VERSION:1:2} -lt 16 ]]; then
            print_warning "Node.js version should be 16 or higher"
        fi
    else
        print_error "Node.js is not installed. Please install Node.js 16+ first."
        exit 1
    fi
}

# Check if Python is installed
check_python() {
    if command -v python3 &> /dev/null; then
        PYTHON_VERSION=$(python3 --version)
        print_status "Python is installed: $PYTHON_VERSION"
    elif command -v python &> /dev/null; then
        PYTHON_VERSION=$(python --version)
        print_status "Python is installed: $PYTHON_VERSION"
    else
        print_error "Python is not installed. Please install Python 3.8+ first."
        exit 1
    fi
}

# Setup Node.js backend
setup_nodejs_backend() {
    print_header "Setting up Node.js Backend"
    
    if [ -d "server" ]; then
        cd server
        
        # Install dependencies
        print_status "Installing Node.js dependencies..."
        npm install
        
        # Create uploads directory
        mkdir -p uploads/images
        mkdir -p public/uploads/images
        
        # Copy environment file
        if [ ! -f ".env" ]; then
            cp .env.example .env
            print_status "Created .env file from template"
            print_warning "Please configure your .env file with actual values"
        else
            print_status ".env file already exists"
        fi
        
        cd ..
        print_status "Node.js backend setup completed"
    else
        print_error "Server directory not found!"
        exit 1
    fi
}

# Setup Python ML backend
setup_python_backend() {
    print_header "Setting up Python ML Backend"
    
    if [ -d "ml-backend" ]; then
        cd ml-backend
        
        # Create virtual environment
        if [ ! -d "venv" ]; then
            print_status "Creating Python virtual environment..."
            python3 -m venv venv
        fi
        
        # Activate virtual environment
        print_status "Activating virtual environment..."
        source venv/bin/activate || source venv/Scripts/activate
        
        # Upgrade pip
        print_status "Upgrading pip..."
        pip install --upgrade pip
        
        # Install dependencies
        print_status "Installing Python dependencies..."
        pip install -r requirements.txt
        
        # Create necessary directories
        mkdir -p uploads
        mkdir -p temp
        mkdir -p models
        mkdir -p logs
        
        # Copy environment file
        if [ ! -f ".env" ]; then
            cp .env.example .env
            print_status "Created .env file from template"
        else
            print_status ".env file already exists"
        fi
        
        cd ..
        print_status "Python ML backend setup completed"
    else
        print_error "ml-backend directory not found!"
        exit 1
    fi
}

# Setup React frontend
setup_react_frontend() {
    print_header "Setting up React Frontend"
    
    if [ -d "client" ]; then
        cd client
        
        # Install dependencies
        print_status "Installing React dependencies..."
        npm install
        
        # Copy environment file
        if [ ! -f ".env" ]; then
            if [ -f ".env.example" ]; then
                cp .env.example .env
                print_status "Created .env file from template"
            else
                # Create basic .env for React
                cat > .env << EOL
REACT_APP_API_URL=http://localhost:5000
REACT_APP_SOCKET_URL=http://localhost:5000
REACT_APP_ML_API_URL=http://localhost:8000
REACT_APP_APP_NAME=Rockfall Detection System
EOL
                print_status "Created basic .env file"
            fi
        else
            print_status ".env file already exists"
        fi
        
        cd ..
        print_status "React frontend setup completed"
    else
        print_warning "Client directory not found. Frontend not set up."
    fi
}

# Create startup scripts
create_startup_scripts() {
    print_header "Creating Startup Scripts"
    
    # Development startup script
    cat > start-dev.sh << 'EOL'
#!/bin/bash

echo "🚀 Starting Rockfall Detection System (Development Mode)"

# Start ML Backend
echo "Starting ML Backend..."
cd ml-backend
source venv/bin/activate || source venv/Scripts/activate
python app.py &
ML_PID=$!
cd ..

# Wait a bit for ML backend to start
sleep 5

# Start Node.js Backend
echo "Starting Node.js Backend..."
cd server
npm run dev &
NODE_PID=$!
cd ..

# Start React Frontend (if exists)
if [ -d "client" ]; then
    echo "Starting React Frontend..."
    cd client
    npm start &
    REACT_PID=$!
    cd ..
fi

echo "🌟 All services started!"
echo "📊 Frontend: http://localhost:3000"
echo "🖥️  Backend API: http://localhost:5000"
echo "🧠 ML API: http://localhost:8000"
echo ""
echo "Press Ctrl+C to stop all services"

# Function to cleanup on exit
cleanup() {
    echo "Stopping services..."
    kill $ML_PID 2>/dev/null
    kill $NODE_PID 2>/dev/null
    if [ ! -z "$REACT_PID" ]; then
        kill $REACT_PID 2>/dev/null
    fi
    exit
}

trap cleanup INT

# Wait for user to stop
wait
EOL

    chmod +x start-dev.sh
    
    # Production startup script
    cat > start-prod.sh << 'EOL'
#!/bin/bash

echo "🚀 Starting Rockfall Detection System (Production Mode)"

# Start ML Backend
echo "Starting ML Backend..."
cd ml-backend
source venv/bin/activate || source venv/Scripts/activate
export FLASK_ENV=production
gunicorn --bind 0.0.0.0:8000 --workers 4 app:app &
ML_PID=$!
cd ..

# Start Node.js Backend
echo "Starting Node.js Backend..."
cd server
export NODE_ENV=production
npm start &
NODE_PID=$!
cd ..

echo "🌟 Production services started!"
echo "🖥️  Backend API: http://localhost:5000"
echo "🧠 ML API: http://localhost:8000"

# Function to cleanup on exit
cleanup() {
    echo "Stopping services..."
    kill $ML_PID 2>/dev/null
    kill $NODE_PID 2>/dev/null
    exit
}

trap cleanup INT
wait
EOL

    chmod +x start-prod.sh
    
    print_status "Startup scripts created: start-dev.sh, start-prod.sh"
}

# Main execution
main() {
    print_status "Starting setup process..."
    
    # Check prerequisites
    check_nodejs
    check_python
    
    # Setup components
    setup_nodejs_backend
    setup_python_backend
    setup_react_frontend
    create_startup_scripts
    
    print_header "Setup Complete!"
    
    echo -e "${GREEN}✅ Setup completed successfully!${NC}"
    echo ""
    echo "📋 Next Steps:"
    echo "1. Configure your .env files in both server/ and ml-backend/"
    echo "2. Set up your MongoDB database"
    echo "3. Configure email and SMS services"
    echo "4. Run: ./start-dev.sh (for development)"
    echo "5. Run: ./start-prod.sh (for production)"
    echo ""
    echo "📖 Documentation:"
    echo "- Backend API: server/README.md"
    echo "- ML Backend: ml-backend/README.md"
    echo "- Main Project: README.md"
    echo ""
    echo "🔗 Default URLs:"
    echo "- Frontend: http://localhost:3000"
    echo "- Backend API: http://localhost:5000"
    echo "- ML API: http://localhost:8000"
    
    print_warning "Remember to configure your environment variables before starting!"
}

# Run main function
main