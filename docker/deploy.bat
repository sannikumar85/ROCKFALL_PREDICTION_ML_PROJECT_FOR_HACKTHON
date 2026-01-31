@echo off
REM Docker deployment script for Rockfall Detection System (Windows)
REM This script provides easy commands to manage the Docker deployment

setlocal enabledelayedexpansion

REM Configuration
set PROJECT_NAME=rockfall
set ENV_FILE=.env.docker

REM Helper functions
:print_header
echo ================================
echo  Rockfall Detection System
echo  Docker Deployment Manager
echo ================================
echo.
goto :eof

:print_success
echo [92m✓ %~1[0m
goto :eof

:print_warning
echo [93m⚠ %~1[0m
goto :eof

:print_error
echo [91m✗ %~1[0m
goto :eof

:print_info
echo [94mℹ %~1[0m
goto :eof

:check_requirements
call :print_info "Checking requirements..."

REM Check Docker
docker --version >nul 2>&1
if !errorlevel! neq 0 (
    call :print_error "Docker is not installed!"
    exit /b 1
)

REM Check Docker Compose
docker-compose --version >nul 2>&1
if !errorlevel! neq 0 (
    docker compose version >nul 2>&1
    if !errorlevel! neq 0 (
        call :print_error "Docker Compose is not installed!"
        exit /b 1
    )
)

call :print_success "Requirements check passed"
goto :eof

:check_env_file
if not exist "%ENV_FILE%" (
    call :print_warning "Environment file %ENV_FILE% not found!"
    call :print_info "Creating from template..."
    if exist "%ENV_FILE%.example" (
        copy "%ENV_FILE%.example" "%ENV_FILE%" >nul
        call :print_warning "Please edit %ENV_FILE% with your configuration before proceeding."
        exit /b 1
    ) else (
        call :print_error "Could not create environment file. Please create %ENV_FILE% manually."
        exit /b 1
    )
)
goto :eof

:cmd_build
call :print_info "Building Docker images..."
docker-compose --env-file "%ENV_FILE%" build %*
if !errorlevel! equ 0 (
    call :print_success "Build completed"
) else (
    call :print_error "Build failed"
)
goto :eof

:cmd_up
call :print_info "Starting services..."
docker-compose --env-file "%ENV_FILE%" up -d %*
if !errorlevel! equ 0 (
    call :print_success "Services started"
    call :print_info "Service status:"
    docker-compose --env-file "%ENV_FILE%" ps
) else (
    call :print_error "Failed to start services"
)
goto :eof

:cmd_down
call :print_info "Stopping services..."
docker-compose --env-file "%ENV_FILE%" down %*
if !errorlevel! equ 0 (
    call :print_success "Services stopped"
) else (
    call :print_error "Failed to stop services"
)
goto :eof

:cmd_restart
call :cmd_down
timeout /t 2 /nobreak >nul
call :cmd_up
goto :eof

:cmd_logs
if "%~1"=="" (
    docker-compose --env-file "%ENV_FILE%" logs -f
) else (
    docker-compose --env-file "%ENV_FILE%" logs -f "%~1"
)
goto :eof

:cmd_status
call :print_info "Service status:"
docker-compose --env-file "%ENV_FILE%" ps
echo.
call :print_info "Resource usage:"
docker stats --no-stream --format "table {{.Container}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.NetIO}}\t{{.BlockIO}}"
goto :eof

:cmd_shell
if "%~1"=="" (
    call :print_error "Please specify a service name (backend, ml-backend, mongodb, redis, nginx)"
    exit /b 1
)

call :print_info "Opening shell in %~1..."
docker-compose --env-file "%ENV_FILE%" exec "%~1" /bin/bash 2>nul
if !errorlevel! neq 0 (
    docker-compose --env-file "%ENV_FILE%" exec "%~1" /bin/sh
)
goto :eof

:cmd_backup
call :print_info "Creating database backup..."
for /f "tokens=1-4 delims=/ " %%a in ('date /t') do set mydate=%%c%%a%%b
for /f "tokens=1-2 delims=: " %%a in ('time /t') do set mytime=%%a%%b
set timestamp=!mydate!_!mytime!
set backup_file=backup\mongodb_backup_!timestamp!.gz

if not exist backup mkdir backup
docker-compose --env-file "%ENV_FILE%" exec mongodb mongodump --gzip --archive > "!backup_file!"
if !errorlevel! equ 0 (
    call :print_success "Backup created: !backup_file!"
) else (
    call :print_error "Backup failed"
)
goto :eof

:cmd_restore
if "%~1"=="" (
    call :print_error "Please specify backup file path"
    exit /b 1
)

call :print_info "Restoring database from %~1..."
docker-compose --env-file "%ENV_FILE%" exec -T mongodb mongorestore --gzip --archive < "%~1"
if !errorlevel! equ 0 (
    call :print_success "Database restored"
) else (
    call :print_error "Restore failed"
)
goto :eof

:cmd_clean
call :print_warning "This will remove all containers, volumes, and images. Are you sure? (y/N)"
set /p response=
if /i "!response!"=="y" (
    call :print_info "Cleaning up..."
    docker-compose --env-file "%ENV_FILE%" down -v --rmi all
    docker system prune -f
    call :print_success "Cleanup completed"
) else (
    call :print_info "Cleanup cancelled"
)
goto :eof

:cmd_update
call :print_info "Updating services..."
call :cmd_down
docker-compose --env-file "%ENV_FILE%" pull
call :cmd_build
call :cmd_up
call :print_success "Update completed"
goto :eof

:cmd_health
call :print_info "Checking service health..."

set services=backend:5000/health ml-backend:8000/health frontend:80/health

for %%s in (%services%) do (
    for /f "tokens=1,2 delims=:" %%a in ("%%s") do (
        set name=%%a
        set url=http://localhost:%%b
        
        curl -f -s "!url!" >nul 2>&1
        if !errorlevel! equ 0 (
            call :print_success "!name! is healthy"
        ) else (
            call :print_error "!name! is unhealthy"
        )
    )
)
goto :eof

:show_help
call :print_header
echo Usage: %~nx0 [COMMAND] [OPTIONS]
echo.
echo Commands:
echo   build        Build Docker images
echo   up           Start all services
echo   down         Stop all services
echo   restart      Restart all services
echo   logs [svc]   Show logs (optionally for specific service)
echo   status       Show service status and resource usage
echo   shell ^<svc^>  Open shell in service container
echo   backup       Create MongoDB backup
echo   restore ^<f^>  Restore MongoDB from backup file
echo   health       Check service health
echo   update       Update and restart services
echo   clean        Remove all containers, volumes, and images
echo   help         Show this help message
echo.
echo Services: frontend, backend, ml-backend, mongodb, redis, nginx
echo.
echo Examples:
echo   %~nx0 up                    # Start all services
echo   %~nx0 logs backend          # Show backend logs
echo   %~nx0 shell backend         # Open shell in backend container
echo   %~nx0 backup                # Create database backup
echo.
goto :eof

REM Main script
call :print_header

REM Parse arguments
if "%~1"=="build" (
    call :check_requirements
    call :check_env_file
    call :cmd_build %*
) else if "%~1"=="up" (
    call :check_requirements
    call :check_env_file
    call :cmd_up %*
) else if "%~1"=="start" (
    call :check_requirements
    call :check_env_file
    call :cmd_up %*
) else if "%~1"=="down" (
    call :check_requirements
    call :check_env_file
    call :cmd_down %*
) else if "%~1"=="stop" (
    call :check_requirements
    call :check_env_file
    call :cmd_down %*
) else if "%~1"=="restart" (
    call :check_requirements
    call :check_env_file
    call :cmd_restart
) else if "%~1"=="logs" (
    call :check_requirements
    call :check_env_file
    call :cmd_logs "%~2"
) else if "%~1"=="status" (
    call :check_requirements
    call :check_env_file
    call :cmd_status
) else if "%~1"=="shell" (
    call :check_requirements
    call :check_env_file
    call :cmd_shell "%~2"
) else if "%~1"=="exec" (
    call :check_requirements
    call :check_env_file
    call :cmd_shell "%~2"
) else if "%~1"=="backup" (
    call :check_requirements
    call :check_env_file
    call :cmd_backup
) else if "%~1"=="restore" (
    call :check_requirements
    call :check_env_file
    call :cmd_restore "%~2"
) else if "%~1"=="health" (
    call :cmd_health
) else if "%~1"=="check" (
    call :cmd_health
) else if "%~1"=="update" (
    call :check_requirements
    call :check_env_file
    call :cmd_update
) else if "%~1"=="clean" (
    call :check_requirements
    call :check_env_file
    call :cmd_clean
) else if "%~1"=="help" (
    call :show_help
) else if "%~1"=="-h" (
    call :show_help
) else if "%~1"=="--help" (
    call :show_help
) else if "%~1"=="" (
    call :show_help
) else (
    call :print_error "Unknown command: %~1"
    echo.
    call :show_help
    exit /b 1
)

endlocal