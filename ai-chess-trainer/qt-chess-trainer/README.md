# Qt Chess Trainer

A Qt WebEngine-based chess puzzle trainer application.

## Prerequisites

- Qt 6.5 or later with WebEngine support
- CMake 3.16 or later
- Visual Studio 2019 or later (Windows)
- C++17 compatible compiler

## Required Qt Modules

- Qt6::Core
- Qt6::Widgets
- Qt6::WebEngineWidgets
- Qt6::Network
- Qt6::WebChannel

## Building

### Windows (Visual Studio)

1. Ensure Qt6 is installed and in your PATH
2. Open a Visual Studio Developer Command Prompt
3. Navigate to the project directory
4. Run the build script:

```cmd
build.bat
```

### Manual Build

```cmd
mkdir build
cd build
cmake .. -G "Visual Studio 16 2019" -A x64
cmake --build . --config Release
```

## Running

The built executable will be located at `build/Release/QtChessTrainer.exe`.

Make sure the FastAPI backend is running on `http://localhost:8000` before starting the application.

## Project Structure

```
qt-chess-trainer/
├── CMakeLists.txt          # CMake build configuration
├── build.bat               # Windows build script
├── include/                # Header files
│   ├── mainwindow.h
│   ├── menuwidget.h
│   ├── gamewidget.h
│   ├── statswidget.h
│   ├── apiclient.h
│   ├── webchannelbridge.h
│   ├── gamesession.h
│   ├── errorhandler.h
│   ├── logger.h
│   └── models.h
├── src/                    # Source files
│   ├── main.cpp
│   ├── mainwindow.cpp
│   ├── menuwidget.cpp
│   ├── gamewidget.cpp
│   ├── statswidget.cpp
│   ├── apiclient.cpp
│   ├── webchannelbridge.cpp
│   ├── gamesession.cpp
│   ├── errorhandler.cpp
│   ├── logger.cpp
│   └── models.cpp
└── resources/              # Resource files
    ├── chess.qrc
    ├── html/
    │   └── chessboard.html
    ├── css/
    │   └── chessboard.css
    ├── js/
    │   ├── chessboard.js
    │   └── chess.min.js
    └── icons/
        └── app.ico
```

## Features

- Native Qt desktop interface
- WebEngine-based chess board
- HTTP API client for backend communication
- WebChannel bridge for Qt-JavaScript communication
- Comprehensive logging system
- Error handling and recovery
- Game session management

## Development Status

This is the initial project structure setup. The application provides:

- Basic Qt application framework
- Window management and navigation
- Placeholder UI components
- API client structure
- WebEngine integration setup
- Resource management
- Build system configuration

Further development tasks will implement the complete chess functionality, WebChannel communication, and web-based chess interface.