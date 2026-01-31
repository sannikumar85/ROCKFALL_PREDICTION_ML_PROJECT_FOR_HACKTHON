@echo off
setlocal enabledelayedexpansion

echo 🚀 Rockfall Detection System Setup (Windows)
echo ==================================

REM Function to print colored status messages
set "GREEN=[92m"
set "YELLOW=[93m"
set "RED=[91m"
set "BLUE=[94m"
set "NC=[0m"

echo %GREEN%[INFO]%NC% Starting setup process...

REM Check if Node.js is installed
echo.
echo %BLUE%Checking Prerequisites%NC%
echo =========================
node --version >nul 2>&1
if !errorlevel! neq 0 (
    echo %RED%[ERROR]%NC% Node.js is not installed. Please install Node.js 16+ first.
    pause
    exit /b 1
) else (
    for /f "tokens=*" %%i in ('node --version') do set NODE_VERSION=%%i
    echo %GREEN%[INFO]%NC% Node.js is installed: !NODE_VERSION!
)

REM Check if Python is installed
python --version >nul 2>&1
if !errorlevel! neq 0 (
    python3 --version >nul 2>&1
    if !errorlevel! neq 0 (
        echo %RED%[ERROR]%NC% Python is not installed. Please install Python 3.8+ first.
        pause
        exit /b 1
    ) else (
        for /f "tokens=*" %%i in ('python3 --version') do set PYTHON_VERSION=%%i
        echo %GREEN%[INFO]%NC% Python is installed: !PYTHON_VERSION!
        set PYTHON_CMD=python3
    )
) else (
    for /f "tokens=*" %%i in ('python --version') do set PYTHON_VERSION=%%i
    echo %GREEN%[INFO]%NC% Python is installed: !PYTHON_VERSION!
    set PYTHON_CMD=python
)

REM Setup Node.js Backend
echo.
echo %BLUE%Setting up Node.js Backend%NC%
echo ==========================
if exist "server\" (
    cd server
    
    echo %GREEN%[INFO]%NC% Installing Node.js dependencies...
    npm install
    
    REM Create directories
    if not exist "uploads\images" mkdir uploads\images
    if not exist "public\uploads\images" mkdir public\uploads\images
    
    REM Copy environment file
    if not exist ".env" (
        copy .env.example .env >nul
        echo %GREEN%[INFO]%NC% Created .env file from template
        echo %YELLOW%[WARN]%NC% Please configure your .env file with actual values
    ) else (
        echo %GREEN%[INFO]%NC% .env file already exists
    )
    
    cd ..
    echo %GREEN%[INFO]%NC% Node.js backend setup completed
) else (
    echo %RED%[ERROR]%NC% Server directory not found!
    pause
    exit /b 1
)

REM Setup Python ML Backend
echo.
echo %BLUE%Setting up Python ML Backend%NC%
echo =============================
if exist "ml-backend\" (
    cd ml-backend
    
    REM Create virtual environment
    if not exist "venv\" (
        echo %GREEN%[INFO]%NC% Creating Python virtual environment...
        %PYTHON_CMD% -m venv venv
    )
    
    REM Activate virtual environment and install packages
    echo %GREEN%[INFO]%NC% Activating virtual environment...
    call venv\Scripts\activate.bat
    
    echo %GREEN%[INFO]%NC% Upgrading pip...
    python -m pip install --upgrade pip
    
    echo %GREEN%[INFO]%NC% Installing Python dependencies...
    pip install -r requirements.txt
    
    REM Create directories
    if not exist "uploads" mkdir uploads
    if not exist "temp" mkdir temp
    if not exist "models" mkdir models
    if not exist "logs" mkdir logs
    
    REM Copy environment file
    if not exist ".env" (
        copy .env.example .env >nul
        echo %GREEN%[INFO]%NC% Created .env file from template
    ) else (
        echo %GREEN%[INFO]%NC% .env file already exists
    )
    
    call venv\Scripts\deactivate.bat
    cd ..
    echo %GREEN%[INFO]%NC% Python ML backend setup completed
) else (
    echo %RED%[ERROR]%NC% ml-backend directory not found!
    pause
    exit /b 1
)

REM Setup React Frontend
echo.
echo %BLUE%Setting up React Frontend%NC%
echo =========================
if exist "client\" (
    cd client
    
    echo %GREEN%[INFO]%NC% Installing React dependencies...
    npm install
    
    REM Copy environment file
    if not exist ".env" (
        if exist ".env.example" (
            copy .env.example .env >nul
            echo %GREEN%[INFO]%NC% Created .env file from template
        ) else (
            REM Create basic .env for React
            (
                echo REACT_APP_API_URL=http://localhost:5000
                echo REACT_APP_SOCKET_URL=http://localhost:5000
                echo REACT_APP_ML_API_URL=http://localhost:8000
                echo REACT_APP_APP_NAME=Rockfall Detection System
            ) > .env
            echo %GREEN%[INFO]%NC% Created basic .env file
        )
    ) else (
        echo %GREEN%[INFO]%NC% .env file already exists
    )
    
    cd ..
    echo %GREEN%[INFO]%NC% React frontend setup completed
) else (
    echo %YELLOW%[WARN]%NC% Client directory not found. Frontend not set up.
)

REM Create startup scripts
echo.
echo %BLUE%Creating Startup Scripts%NC%
echo ========================

REM Development startup script
(
echo @echo off
echo echo 🚀 Starting Rockfall Detection System ^(Development Mode^)
echo.
echo REM Start ML Backend
echo echo Starting ML Backend...
echo cd ml-backend
echo call venv\Scripts\activate.bat
echo start /b python app.py
echo cd ..
echo.
echo REM Wait a bit for ML backend to start
echo timeout /t 5 /nobreak ^>nul
echo.
echo REM Start Node.js Backend
echo echo Starting Node.js Backend...
echo cd server
echo start /b npm run dev
echo cd ..
echo.
echo REM Start React Frontend ^(if exists^)
echo if exist "client\" ^(
echo     echo Starting React Frontend...
echo     cd client
echo     start npm start
echo     cd ..
echo ^)
echo.
echo echo 🌟 All services started!
echo echo 📊 Frontend: http://localhost:3000
echo echo 🖥️  Backend API: http://localhost:5000
echo echo 🧠 ML API: http://localhost:8000
echo echo.
echo echo Press any key to stop...
echo pause ^>nul
) > start-dev.bat

REM Production startup script
(
echo @echo off
echo echo 🚀 Starting Rockfall Detection System ^(Production Mode^)
echo.
echo REM Start ML Backend
echo echo Starting ML Backend...
echo cd ml-backend
echo call venv\Scripts\activate.bat
echo set FLASK_ENV=production
echo start /b gunicorn --bind 0.0.0.0:8000 --workers 4 app:app
echo cd ..
echo.
echo REM Start Node.js Backend
echo echo Starting Node.js Backend...
echo cd server
echo set NODE_ENV=production
echo start /b npm start
echo cd ..
echo.
echo echo 🌟 Production services started!
echo echo 🖥️  Backend API: http://localhost:5000
echo echo 🧠 ML API: http://localhost:8000
echo echo.
echo echo Press any key to stop...
echo pause ^>nul
) > start-prod.bat

echo %GREEN%[INFO]%NC% Startup scripts created: start-dev.bat, start-prod.bat

REM Final completion message
echo.
echo %BLUE%Setup Complete!%NC%
echo ===============
echo.
echo %GREEN%✅ Setup completed successfully!%NC%
echo.
echo 📋 Next Steps:
echo 1. Configure your .env files in both server\ and ml-backend\
echo 2. Set up your MongoDB database
echo 3. Configure email and SMS services
echo 4. Run: start-dev.bat (for development)
echo 5. Run: start-prod.bat (for production)
echo.
echo 📖 Documentation:
echo - Backend API: server\README.md
echo - ML Backend: ml-backend\README.md
echo - Main Project: README.md
echo.
echo 🔗 Default URLs:
echo - Frontend: http://localhost:3000
echo - Backend API: http://localhost:5000
echo - ML API: http://localhost:8000
echo.
echo %YELLOW%[WARN]%NC% Remember to configure your environment variables before starting!

pause