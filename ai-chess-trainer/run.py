#!/usr/bin/env python3
"""
Single entry point for AI Chess Trainer desktop application.
Serves the React frontend with embedded FastAPI backend.
"""

import os
import sys
import subprocess
import threading
import time
import webbrowser
from pathlib import Path

# Add backend to Python path
backend_path = Path(__file__).parent / "backend"
sys.path.insert(0, str(backend_path))

from backend.app.main import app
import uvicorn

def build_frontend():
    """Build the React frontend for production."""
    frontend_dir = Path(__file__).parent / "frontend"
    
    print("📦 Building React frontend...")
    try:
        subprocess.run(["npm", "run", "build"], cwd=frontend_dir, check=True)
        print("✅ Frontend build complete")
        return True
    except subprocess.CalledProcessError:
        print("❌ Frontend build failed")
        return False
    except FileNotFoundError:
        print("❌ npm not found. Please install Node.js")
        return False

def serve_static_files():
    """Configure FastAPI to serve React build files."""
    from fastapi.staticfiles import StaticFiles
    from fastapi.responses import FileResponse
    
    build_dir = Path(__file__).parent / "frontend" / "build"
    
    if not build_dir.exists():
        print("❌ Frontend build directory not found. Building...")
        if not build_frontend():
            return False
    
    # Serve static files
    app.mount("/static", StaticFiles(directory=str(build_dir / "static")), name="static")
    
    # Serve React app for all non-API routes
    @app.get("/{full_path:path}")
    async def serve_react_app(full_path: str):
        # If it's an API route, let FastAPI handle it
        if full_path.startswith("api/") or full_path in ["docs", "redoc", "openapi.json"]:
            return {"error": "Not found"}
        
        # Serve index.html for all other routes (React Router)
        return FileResponse(str(build_dir / "index.html"))
    
    return True

def open_browser(port=8000):
    """Open the application in the default browser."""
    def delayed_open():
        time.sleep(2)  # Wait for server to start
        webbrowser.open(f"http://localhost:{port}")
    
    threading.Thread(target=delayed_open, daemon=True).start()

def main():
    """Main entry point for the desktop application."""
    print("🚀 Starting AI Chess Trainer...")
    
    # Check if Ollama is running
    try:
        import requests
        requests.get("http://localhost:11434/api/tags", timeout=2)
        print("✅ Ollama server detected")
    except:
        print("⚠️  Ollama not detected. Please start Ollama and pull phi:latest")
        print("   Run: ollama pull phi:latest")
    
    # Setup static file serving
    if not serve_static_files():
        print("❌ Failed to setup frontend serving")
        return
    
    # Open browser
    open_browser()
    
    print("🎯 AI Chess Trainer running at http://localhost:8000")
    print("📱 The app will open in your browser automatically")
    print("🛑 Press Ctrl+C to stop")
    
    # Start the server
    try:
        uvicorn.run(
            app,
            host="127.0.0.1",
            port=8000,
            log_level="info",
            access_log=False
        )
    except KeyboardInterrupt:
        print("\n👋 Shutting down AI Chess Trainer")

if __name__ == "__main__":
    main()