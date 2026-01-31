#!/bin/bash

# Frontend startup script for Docker container
# This script handles environment variable injection at runtime

echo "Starting Rockfall Detection Frontend..."

# Create runtime config file for JavaScript to access environment variables
cat > /usr/share/nginx/html/runtime-config.js << EOF
window.RUNTIME_CONFIG = {
  REACT_APP_SERVER_URL: "${REACT_APP_SERVER_URL}",
  REACT_APP_ML_BACKEND_URL: "${REACT_APP_ML_BACKEND_URL}"
};
EOF

echo "Runtime configuration created"
echo "Frontend ready to serve traffic"