# Design Document

**Version:** 1.0  
**Date:** July 30, 2025  
**Last Updated:** July 30, 2025

## Overview

This design document outlines the architecture for migrating the AI Chess Trainer from React Native to Qt WebEngine. The solution maintains the existing FastAPI backend while replacing the React Native frontend with a Qt C++ application that embeds a web view for the chess interface. This hybrid approach leverages Qt's native desktop capabilities while preserving the web-based chess UI components.

### Key Design Principles

1. **Backend Preservation**: Maintain the existing FastAPI backend without modifications
2. **Hybrid Architecture**: Combine Qt native controls with web-based chess interface
3. **Performance Optimization**: Minimize resource usage while maintaining smooth gameplay
4. **Cross-Platform Compatibility**: Design for Windows with potential Linux/macOS support
5. **Developer Experience**: Simple build process and clear separation of concerns

## Architecture

### High-Level Architecture

```mermaid
graph TB
    subgraph "Qt Application"
        A[Main Window] --> B[Menu Widget]
        A --> C[Game Widget]
        A --> D[Stats Widget]
        C --> E[WebEngine View]
        C --> F[Native Controls]
        E --> G[Chess Interface HTML/CSS/JS]
    end
    
    subgraph "Communication Layer"
        H[Qt Network Manager] --> I[HTTP Client]
        J[WebChannel Bridge] --> K[JavaScript Bridge]
    end
    
    subgraph "Backend Services"
        L[FastAPI Server] --> M[Puzzle Manager]
        L --> N[LLM Client]
        L --> O[Stockfish Engine]
    end
    
    A --> H
    E --> J
    I --> L
    K --> G
```

### Component Architecture

The application follows a layered architecture:

1. **Presentation Layer**: Qt widgets and WebEngine view
2. **Communication Layer**: HTTP client and WebChannel bridge
3. **Business Logic Layer**: Game state management and API integration
4. **Backend Layer**: Existing FastAPI services (unchanged)

## Components and Interfaces

### 1. Main Application Components

#### MainWindow (Qt Widget)
- **Purpose**: Primary application window and navigation controller
- **Responsibilities**:
  - Window management (resize, minimize, close)
  - View switching between menu, game, and stats
  - Application lifecycle management
  - Global keyboard shortcuts

```cpp
class MainWindow : public QMainWindow {
    Q_OBJECT
public:
    explicit MainWindow(QWidget *parent = nullptr);
    
private slots:
    void showMenu();
    void showGame();
    void showStats();
    void handleWindowClose();
    
private:
    QStackedWidget *centralStack;
    MenuWidget *menuWidget;
    GameWidget *gameWidget;
    StatsWidget *statsWidget;
    ApiClient *apiClient;
};
```

#### MenuWidget (Qt Widget)
- **Purpose**: Main menu interface with native Qt controls
- **Responsibilities**:
  - Game settings configuration
  - Difficulty selection
  - Navigation to game modes
  - User preferences

```cpp
class MenuWidget : public QWidget {
    Q_OBJECT
public:
    explicit MenuWidget(QWidget *parent = nullptr);
    
signals:
    void startGameRequested(const GameSettings &settings);
    void showStatsRequested();
    
private slots:
    void onStartButtonClicked();
    void onDifficultyChanged();
    
private:
    QPushButton *startButton;
    QComboBox *difficultyCombo;
    QLabel *titleLabel;
    GameSettings currentSettings;
};
```

#### GameWidget (Qt Widget)
- **Purpose**: Game interface combining native controls with web chess board
- **Responsibilities**:
  - Game session management
  - Timer display and control
  - Score and statistics display
  - WebEngine view hosting

```cpp
class GameWidget : public QWidget {
    Q_OBJECT
public:
    explicit GameWidget(ApiClient *client, QWidget *parent = nullptr);
    
public slots:
    void startGame(const GameSettings &settings);
    void endGame();
    
private slots:
    void onTimerUpdate();
    void onMoveSubmitted(const QString &move);
    void onHintRequested();
    
private:
    QWebEngineView *chessView;
    QLabel *timerLabel;
    QLabel *scoreLabel;
    QPushButton *hintButton;
    QPushButton *backButton;
    GameSession *gameSession;
    QTimer *gameTimer;
};
```

### 2. Web Interface Components

#### ChessBoard (HTML/CSS/JavaScript)
- **Purpose**: Interactive chess board rendered in WebEngine
- **Responsibilities**:
  - Chess piece rendering and animations
  - Move input handling
  - Board state visualization
  - Communication with Qt layer via WebChannel

```javascript
class ChessBoard {
    constructor(webChannel) {
        this.webChannel = webChannel;
        this.game = new Chess();
        this.selectedSquare = null;
        this.initializeBoard();
        this.setupWebChannelBridge();
    }
    
    setupWebChannelBridge() {
        this.webChannel.objects.qtBridge.puzzleLoaded.connect(this.loadPuzzle.bind(this));
        this.webChannel.objects.qtBridge.hintReceived.connect(this.showHint.bind(this));
    }
    
    makeMove(from, to) {
        // Validate and execute move
        // Notify Qt layer via WebChannel
        this.webChannel.objects.qtBridge.moveSubmitted(from + to);
    }
}
```

### 3. Communication Components

#### ApiClient (Qt Network)
- **Purpose**: HTTP client for FastAPI backend communication
- **Responsibilities**:
  - RESTful API calls
  - Request/response handling
  - Error management
  - Connection monitoring

```cpp
class ApiClient : public QObject {
    Q_OBJECT
public:
    explicit ApiClient(QObject *parent = nullptr);
    
    void getPuzzle(const QString &difficulty);
    void submitMove(const MoveSubmission &move);
    void getHint(const QString &fen);
    void getUserStats(const QString &userId);
    
signals:
    void puzzleReceived(const Puzzle &puzzle);
    void moveResult(const MoveResult &result);
    void hintReceived(const QString &hint);
    void errorOccurred(const QString &error);
    
private slots:
    void handleNetworkReply();
    
private:
    QNetworkAccessManager *networkManager;
    QString baseUrl;
    void processResponse(QNetworkReply *reply);
};
```

#### WebChannelBridge (Qt WebChannel)
- **Purpose**: Bidirectional communication between Qt and JavaScript
- **Responsibilities**:
  - Exposing Qt objects to JavaScript
  - Handling JavaScript callbacks
  - Data serialization/deserialization

```cpp
class WebChannelBridge : public QObject {
    Q_OBJECT
public:
    explicit WebChannelBridge(QObject *parent = nullptr);
    
public slots:
    void loadPuzzle(const Puzzle &puzzle);
    void showHint(const QString &hint);
    
signals:
    void moveSubmitted(const QString &move);
    void hintRequested();
    
private:
    QWebChannel *webChannel;
};
```

## Data Models

### Core Data Structures

```cpp
struct GameSettings {
    QString difficulty;
    int timeLimit;
    QString userId;
};

struct Puzzle {
    QString id;
    QString fen;
    QString difficulty;
    QStringList solution;
    int rating;
};

struct MoveSubmission {
    QString puzzleId;
    QString move;
    int timeTaken;
    QString userId;
};

struct MoveResult {
    bool correct;
    int points;
    QString feedback;
    bool puzzleComplete;
};

struct GameSession {
    QString sessionId;
    int score;
    int streak;
    int timeRemaining;
    bool active;
    QList<QString> moveHistory;
};
```

### Data Flow

1. **Puzzle Loading**: Qt → API → Qt → WebChannel → JavaScript
2. **Move Submission**: JavaScript → WebChannel → Qt → API → Qt → WebChannel → JavaScript
3. **Hint Request**: Qt → API → Qt → WebChannel → JavaScript
4. **Timer Updates**: Qt Timer → Qt UI + WebChannel → JavaScript

## Error Handling

### Error Categories and Strategies

#### Network Errors
- **Connection Failures**: Display retry dialog with manual retry option
- **Timeout Errors**: Implement exponential backoff with user notification
- **HTTP Errors**: Parse error responses and show user-friendly messages

#### Game Logic Errors
- **Invalid Moves**: Highlight invalid move attempts with visual feedback
- **Puzzle Loading Failures**: Fallback to cached puzzles or offline mode
- **State Corruption**: Implement game state recovery mechanisms

#### WebEngine Errors
- **JavaScript Errors**: Capture and log errors, provide fallback UI
- **WebChannel Failures**: Implement communication health checks
- **Resource Loading**: Handle missing assets gracefully

### Error Recovery Mechanisms

```cpp
class ErrorHandler : public QObject {
    Q_OBJECT
public:
    enum ErrorType {
        NetworkError,
        GameLogicError,
        WebEngineError,
        SystemError
    };
    
    void handleError(ErrorType type, const QString &message);
    
private:
    void showErrorDialog(const QString &title, const QString &message);
    void logError(const QString &error);
    bool attemptRecovery(ErrorType type);
};
```

## Testing Strategy

### Unit Testing Framework
- **Qt Test Framework**: For Qt component testing
- **Google Test**: For core logic testing
- **JavaScript Testing**: Jest for web component testing

### Test Categories

#### Qt Component Tests
```cpp
class TestMainWindow : public QObject {
    Q_OBJECT
private slots:
    void testWindowInitialization();
    void testViewSwitching();
    void testKeyboardShortcuts();
    void testWindowStateManagement();
};
```

#### API Integration Tests
```cpp
class TestApiClient : public QObject {
    Q_OBJECT
private slots:
    void testPuzzleRetrieval();
    void testMoveSubmission();
    void testHintGeneration();
    void testErrorHandling();
};
```

#### WebChannel Communication Tests
```cpp
class TestWebChannelBridge : public QObject {
    Q_OBJECT
private slots:
    void testJavaScriptToQt();
    void testQtToJavaScript();
    void testDataSerialization();
    void testConnectionResilience();
};
```

#### End-to-End Tests
- **Game Flow Testing**: Complete puzzle solving workflows
- **Performance Testing**: Memory usage and response time validation
- **Cross-Platform Testing**: Windows compatibility verification

### Continuous Integration
- **Build Automation**: CMake-based build system
- **Test Automation**: Automated test execution on code changes
- **Performance Monitoring**: Memory and CPU usage tracking
- **Code Quality**: Static analysis and code coverage reporting

## Performance Considerations

### Memory Management
- **Qt Object Lifecycle**: Proper parent-child relationships
- **WebEngine Optimization**: Minimize JavaScript memory footprint
- **Resource Cleanup**: Explicit cleanup of network resources

### Rendering Performance
- **WebEngine Settings**: Optimize for chess board rendering
- **Animation Smoothness**: 60fps target for piece movements
- **Resource Caching**: Cache chess piece images and board assets

### Network Optimization
- **Request Batching**: Combine related API calls where possible
- **Response Caching**: Cache puzzle data and user statistics
- **Connection Pooling**: Reuse HTTP connections

## Logging Strategy

### Multi-Layer Logging Architecture

The application implements comprehensive logging across all layers to facilitate debugging and monitoring:

#### Qt Application Logging
```cpp
class Logger : public QObject {
    Q_OBJECT
public:
    enum LogLevel { Debug, Info, Warning, Error, Critical };
    
    static void setupLogging();
    static void logMessage(LogLevel level, const QString &category, const QString &message);
    
private:
    static QFile *logFile;
    static void messageHandler(QtMsgType type, const QMessageLogContext &context, const QString &msg);
};
```

#### FastAPI Backend Logging
- **Existing Implementation**: Leverage current Python logging configuration
- **Log Correlation**: Include request IDs for tracing Qt→API→Qt flows
- **Performance Metrics**: Log API response times and error rates

#### JavaScript/WebEngine Logging
```javascript
class WebLogger {
    static log(level, message, context = {}) {
        const logEntry = {
            timestamp: new Date().toISOString(),
            level: level,
            message: message,
            context: context,
            userAgent: navigator.userAgent
        };
        
        // Send to Qt layer via WebChannel
        if (window.qtBridge) {
            window.qtBridge.logMessage(JSON.stringify(logEntry));
        }
        
        // Also log to browser console for development
        console[level](message, context);
    }
}
```

#### Cross-Layer Debugging
- **Request Tracing**: Unique IDs for tracking requests across Qt→API→WebEngine
- **State Synchronization**: Log state changes in both Qt and JavaScript layers
- **Performance Profiling**: Measure communication latency between layers

## Security Considerations

### Web Content Security
- **Content Security Policy**: Restrict JavaScript execution context
- **Resource Validation**: Validate all web resources before loading
- **XSS Prevention**: Sanitize all user inputs and API responses

### Network Security
- **HTTPS Enforcement**: Secure communication with backend
- **Input Validation**: Validate all API request parameters
- **Error Information**: Avoid exposing sensitive error details

### Application Security
- **Process Isolation**: Isolate WebEngine process from main application
- **File System Access**: Restrict file system access from web content
- **Update Mechanism**: Secure application update process

## Future Enhancements

### Phase 2 Features (Post-Migration)

#### Offline Mode Support
- **Puzzle Caching**: Local SQLite database for offline puzzle storage
- **State Persistence**: Save game progress during network interruptions
- **Sync Mechanism**: Synchronize offline progress when connection restored

```cpp
class OfflineManager : public QObject {
    Q_OBJECT
public:
    void cachePuzzles(const QList<Puzzle> &puzzles);
    QList<Puzzle> getCachedPuzzles(const QString &difficulty);
    void saveGameState(const GameSession &session);
    GameSession restoreGameState();
    
private:
    QSqlDatabase database;
    void initializeDatabase();
};
```

#### Enhanced Performance Features
- **Puzzle Preloading**: Background loading of next puzzles
- **Smart Caching**: Adaptive cache size based on available memory
- **Connection Pooling**: Persistent HTTP connections for better performance

#### Cross-Platform Expansion
- **Linux Support**: GTK theme integration and native file dialogs
- **macOS Support**: Native menu bar and Cocoa integration
- **Mobile Consideration**: Potential Qt for Android/iOS adaptation

#### Advanced UI Features
- **Theme System**: Dark/light mode with user preferences
- **Accessibility**: Screen reader support and keyboard navigation
- **Customization**: User-configurable board themes and piece sets

### Migration Roadmap

1. **Phase 1**: Core Qt WebEngine implementation (current spec)
2. **Phase 2**: Offline mode and enhanced caching
3. **Phase 3**: Cross-platform optimization and native integrations
4. **Phase 4**: Advanced UI features and accessibility improvements