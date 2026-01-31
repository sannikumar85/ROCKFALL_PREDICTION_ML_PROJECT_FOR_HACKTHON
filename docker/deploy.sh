#!/bin/bash

# Docker deployment script for Rockfall Detection System
# This script provides easy commands to manage the Docker deployment

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
PROJECT_NAME="rockfall"
ENV_FILE=".env.docker"

# Helper functions
print_header() {
    echo -e "${BLUE}================================${NC}"
    echo -e "${BLUE} Rockfall Detection System${NC}"
    echo -e "${BLUE} Docker Deployment Manager${NC}"
    echo -e "${BLUE}================================${NC}"
    echo
}

print_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠ $1${NC}"
}

print_error() {
    echo -e "${RED}✗ $1${NC}"
}

print_info() {
    echo -e "${BLUE}ℹ $1${NC}"
}

check_requirements() {
    print_info "Checking requirements..."
    
    # Check Docker
    if ! command -v docker &> /dev/null; then
        print_error "Docker is not installed!"
        exit 1
    fi
    
    # Check Docker Compose
    if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null; then
        print_error "Docker Compose is not installed!"
        exit 1
    fi
    
    print_success "Requirements check passed"
}

check_env_file() {
    if [ ! -f "$ENV_FILE" ]; then
        print_warning "Environment file $ENV_FILE not found!"
        print_info "Creating from template..."
        cp "$ENV_FILE.example" "$ENV_FILE" 2>/dev/null || {
            print_error "Could not create environment file. Please create $ENV_FILE manually."
            exit 1
        }
        print_warning "Please edit $ENV_FILE with your configuration before proceeding."
        exit 1
    fi
}

# Command functions
cmd_build() {
    print_info "Building Docker images..."
    docker-compose --env-file "$ENV_FILE" build "$@"
    print_success "Build completed"
}

cmd_up() {
    print_info "Starting services..."
    docker-compose --env-file "$ENV_FILE" up -d "$@"
    print_success "Services started"
    
    print_info "Service status:"
    docker-compose --env-file "$ENV_FILE" ps
}

cmd_down() {
    print_info "Stopping services..."
    docker-compose --env-file "$ENV_FILE" down "$@"
    print_success "Services stopped"
}

cmd_restart() {
    cmd_down
    sleep 2
    cmd_up
}

cmd_logs() {
    if [ -z "$1" ]; then
        docker-compose --env-file "$ENV_FILE" logs -f
    else
        docker-compose --env-file "$ENV_FILE" logs -f "$1"
    fi
}

cmd_status() {
    print_info "Service status:"
    docker-compose --env-file "$ENV_FILE" ps
    
    echo
    print_info "Resource usage:"
    docker stats --no-stream --format "table {{.Container}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.NetIO}}\t{{.BlockIO}}"
}

cmd_shell() {
    if [ -z "$1" ]; then
        print_error "Please specify a service name (backend, ml-backend, mongodb, redis, nginx)"
        exit 1
    fi
    
    print_info "Opening shell in $1..."
    docker-compose --env-file "$ENV_FILE" exec "$1" /bin/bash 2>/dev/null || \
    docker-compose --env-file "$ENV_FILE" exec "$1" /bin/sh
}

cmd_backup() {
    print_info "Creating database backup..."
    timestamp=$(date +%Y%m%d_%H%M%S)
    backup_file="backup/mongodb_backup_$timestamp.gz"
    
    mkdir -p backup
    docker-compose --env-file "$ENV_FILE" exec mongodb mongodump --gzip --archive > "$backup_file"
    print_success "Backup created: $backup_file"
}

cmd_restore() {
    if [ -z "$1" ]; then
        print_error "Please specify backup file path"
        exit 1
    fi
    
    print_info "Restoring database from $1..."
    docker-compose --env-file "$ENV_FILE" exec -T mongodb mongorestore --gzip --archive < "$1"
    print_success "Database restored"
}

cmd_clean() {
    print_warning "This will remove all containers, volumes, and images. Are you sure? (y/N)"
    read -r response
    if [[ "$response" =~ ^[Yy]$ ]]; then
        print_info "Cleaning up..."
        docker-compose --env-file "$ENV_FILE" down -v --rmi all
        docker system prune -f
        print_success "Cleanup completed"
    else
        print_info "Cleanup cancelled"
    fi
}

cmd_update() {
    print_info "Updating services..."
    cmd_down
    docker-compose --env-file "$ENV_FILE" pull
    cmd_build
    cmd_up
    print_success "Update completed"
}

cmd_health() {
    print_info "Checking service health..."
    
    services=("backend:5000/health" "ml-backend:8000/health" "frontend:80/health")
    
    for service in "${services[@]}"; do
        name=$(echo "$service" | cut -d: -f1)
        url="http://localhost:$(echo "$service" | cut -d: -f2-)"
        
        if curl -f -s "$url" > /dev/null 2>&1; then
            print_success "$name is healthy"
        else
            print_error "$name is unhealthy"
        fi
    done
}

show_help() {
    print_header
    echo "Usage: $0 [COMMAND] [OPTIONS]"
    echo
    echo "Commands:"
    echo "  build        Build Docker images"
    echo "  up           Start all services"
    echo "  down         Stop all services"
    echo "  restart      Restart all services"
    echo "  logs [svc]   Show logs (optionally for specific service)"
    echo "  status       Show service status and resource usage"
    echo "  shell <svc>  Open shell in service container"
    echo "  backup       Create MongoDB backup"
    echo "  restore <f>  Restore MongoDB from backup file"
    echo "  health       Check service health"
    echo "  update       Update and restart services"
    echo "  clean        Remove all containers, volumes, and images"
    echo "  help         Show this help message"
    echo
    echo "Services: frontend, backend, ml-backend, mongodb, redis, nginx"
    echo
    echo "Examples:"
    echo "  $0 up                    # Start all services"
    echo "  $0 logs backend          # Show backend logs"
    echo "  $0 shell backend         # Open shell in backend container"
    echo "  $0 backup                # Create database backup"
    echo
}

# Main script
print_header

# Parse arguments
case "$1" in
    build)
        check_requirements
        check_env_file
        cmd_build "${@:2}"
        ;;
    up|start)
        check_requirements
        check_env_file
        cmd_up "${@:2}"
        ;;
    down|stop)
        check_requirements
        check_env_file
        cmd_down "${@:2}"
        ;;
    restart)
        check_requirements
        check_env_file
        cmd_restart
        ;;
    logs)
        check_requirements
        check_env_file
        cmd_logs "$2"
        ;;
    status)
        check_requirements
        check_env_file
        cmd_status
        ;;
    shell|exec)
        check_requirements
        check_env_file
        cmd_shell "$2"
        ;;
    backup)
        check_requirements
        check_env_file
        cmd_backup
        ;;
    restore)
        check_requirements
        check_env_file
        cmd_restore "$2"
        ;;
    health|check)
        cmd_health
        ;;
    update)
        check_requirements
        check_env_file
        cmd_update
        ;;
    clean)
        check_requirements
        check_env_file
        cmd_clean
        ;;
    help|-h|--help)
        show_help
        ;;
    "")
        show_help
        ;;
    *)
        print_error "Unknown command: $1"
        echo
        show_help
        exit 1
        ;;
esac