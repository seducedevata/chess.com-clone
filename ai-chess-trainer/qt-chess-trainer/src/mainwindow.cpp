#include "mainwindow.h"
#include "menuwidget.h"
#include "gamewidget.h"
#include "statswidget.h"
#include "apiclient.h"
#include "logger.h"
#include <QApplication>
#include <QMenuBar>
#include <QStatusBar>
#include <QMessageBox>
#include <QCloseEvent>
#include <QLoggingCategory>

Q_LOGGING_CATEGORY(mainWindow, "mainwindow")

MainWindow::MainWindow(QWidget *parent)
    : QMainWindow(parent)
    , m_centralStack(nullptr)
    , m_menuWidget(nullptr)
    , m_gameWidget(nullptr)
    , m_statsWidget(nullptr)
    , m_apiClient(nullptr)
    , m_exitAction(nullptr)
    , m_aboutAction(nullptr)
{
    qCInfo(mainWindow) << "Initializing MainWindow";
    
    // Initialize API client
    m_apiClient = new ApiClient(this);
    m_apiClient->setBaseUrl("http://localhost:8000");
    
    setupUI();
    setupMenuBar();
    setupStatusBar();
    connectSignals();
    
    // Set window properties
    setWindowTitle("Qt Chess Trainer");
    setMinimumSize(800, 600);
    resize(1024, 768);
    
    // Start with menu view
    showMenu();
    
    qCInfo(mainWindow) << "MainWindow initialized successfully";
}

MainWindow::~MainWindow()
{
    qCInfo(mainWindow) << "Destroying MainWindow";
}

void MainWindow::setupUI()
{
    // Create central stacked widget
    m_centralStack = new QStackedWidget(this);
    setCentralWidget(m_centralStack);
    
    // Create widgets
    m_menuWidget = new MenuWidget(this);
    m_gameWidget = new GameWidget(m_apiClient, this);
    m_statsWidget = new StatsWidget(m_apiClient, this);
    
    // Add widgets to stack
    m_centralStack->addWidget(m_menuWidget);
    m_centralStack->addWidget(m_gameWidget);
    m_centralStack->addWidget(m_statsWidget);
}

void MainWindow::setupMenuBar()
{
    // File menu
    QMenu *fileMenu = menuBar()->addMenu("&File");
    
    m_exitAction = new QAction("E&xit", this);
    m_exitAction->setShortcut(QKeySequence::Quit);
    m_exitAction->setStatusTip("Exit the application");
    fileMenu->addAction(m_exitAction);
    
    // Help menu
    QMenu *helpMenu = menuBar()->addMenu("&Help");
    
    m_aboutAction = new QAction("&About", this);
    m_aboutAction->setStatusTip("Show information about the application");
    helpMenu->addAction(m_aboutAction);
}

void MainWindow::setupStatusBar()
{
    statusBar()->showMessage("Ready", 2000);
}

void MainWindow::connectSignals()
{
    // Menu actions
    connect(m_exitAction, &QAction::triggered, this, &MainWindow::handleApplicationExit);
    connect(m_aboutAction, &QAction::triggered, this, [this]() {
        QMessageBox::about(this, "About Qt Chess Trainer",
            "Qt Chess Trainer v1.0\n\n"
            "An interactive chess puzzle trainer with AI-powered hints.\n"
            "Built with Qt WebEngine and FastAPI backend.");
    });
    
    // Widget navigation signals
    connect(m_menuWidget, &MenuWidget::startGameRequested, this, [this](const GameSettings &settings) {
        m_gameWidget->startGame(settings);
        showGame();
    });
    
    connect(m_menuWidget, &MenuWidget::showStatsRequested, this, &MainWindow::showStats);
    
    connect(m_gameWidget, &GameWidget::backToMenuRequested, this, &MainWindow::showMenu);
    connect(m_statsWidget, &StatsWidget::backToMenuRequested, this, &MainWindow::showMenu);
    
    // API client connection status
    connect(m_apiClient, &ApiClient::connectionStatusChanged, this, [this](bool connected) {
        QString status = connected ? "Connected to backend" : "Backend disconnected";
        statusBar()->showMessage(status, 5000);
    });
}

void MainWindow::showMenu()
{
    qCInfo(mainWindow) << "Switching to menu view";
    m_centralStack->setCurrentWidget(m_menuWidget);
    statusBar()->showMessage("Menu", 2000);
}

void MainWindow::showGame()
{
    qCInfo(mainWindow) << "Switching to game view";
    m_centralStack->setCurrentWidget(m_gameWidget);
    statusBar()->showMessage("Game in progress", 2000);
}

void MainWindow::showStats()
{
    qCInfo(mainWindow) << "Switching to stats view";
    m_statsWidget->refreshStats();
    m_centralStack->setCurrentWidget(m_statsWidget);
    statusBar()->showMessage("Statistics", 2000);
}

void MainWindow::handleApplicationExit()
{
    qCInfo(mainWindow) << "Application exit requested";
    close();
}

void MainWindow::closeEvent(QCloseEvent *event)
{
    qCInfo(mainWindow) << "Close event received";
    
    // Check if game is in progress
    if (m_centralStack->currentWidget() == m_gameWidget) {
        int ret = QMessageBox::question(this, "Exit Application",
            "A game is in progress. Are you sure you want to exit?",
            QMessageBox::Yes | QMessageBox::No,
            QMessageBox::No);
        
        if (ret == QMessageBox::No) {
            event->ignore();
            return;
        }
        
        // End the current game
        m_gameWidget->endGame();
    }
    
    qCInfo(mainWindow) << "Application closing";
    event->accept();
}