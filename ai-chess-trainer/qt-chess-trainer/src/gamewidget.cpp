#include "gamewidget.h"
#include "apiclient.h"
#include "webchannelbridge.h"
#include "gamesession.h"
#include <QVBoxLayout>
#include <QHBoxLayout>
#include <QLabel>
#include <QPushButton>
#include <QWebEngineView>
#include <QTimer>

GameWidget::GameWidget(ApiClient *client, QWidget *parent)
    : QWidget(parent)
    , m_chessView(nullptr)
    , m_timerLabel(nullptr)
    , m_scoreLabel(nullptr)
    , m_streakLabel(nullptr)
    , m_hintButton(nullptr)
    , m_backButton(nullptr)
    , m_mainLayout(nullptr)
    , m_controlsLayout(nullptr)
    , m_statsLayout(nullptr)
    , m_apiClient(client)
    , m_webChannelBridge(nullptr)
    , m_gameSession(nullptr)
    , m_gameTimer(nullptr)
{
    setupUI();
    setupWebEngine();
    connectSignals();
}

GameWidget::~GameWidget()
{
    if (m_gameSession && m_gameSession->isActive()) {
        m_gameSession->endSession();
    }
}

void GameWidget::setupUI()
{
    m_mainLayout = new QVBoxLayout(this);
    
    // Stats layout
    m_statsLayout = new QHBoxLayout();
    m_timerLabel = new QLabel("Time: 5:00", this);
    m_scoreLabel = new QLabel("Score: 0", this);
    m_streakLabel = new QLabel("Streak: 0", this);
    
    m_statsLayout->addWidget(m_timerLabel);
    m_statsLayout->addStretch();
    m_statsLayout->addWidget(m_scoreLabel);
    m_statsLayout->addStretch();
    m_statsLayout->addWidget(m_streakLabel);
    
    // WebEngine view for chess board
    m_chessView = new QWebEngineView(this);
    m_chessView->setMinimumSize(400, 400);
    
    // Controls layout
    m_controlsLayout = new QHBoxLayout();
    m_hintButton = new QPushButton("Get Hint", this);
    m_backButton = new QPushButton("Back to Menu", this);
    
    m_controlsLayout->addWidget(m_hintButton);
    m_controlsLayout->addStretch();
    m_controlsLayout->addWidget(m_backButton);
    
    // Main layout
    m_mainLayout->addLayout(m_statsLayout);
    m_mainLayout->addWidget(m_chessView);
    m_mainLayout->addLayout(m_controlsLayout);
    
    setLayout(m_mainLayout);
}

void GameWidget::setupWebEngine()
{
    m_webChannelBridge = new WebChannelBridge(this);
    m_chessView->page()->setWebChannel(m_webChannelBridge->webChannel());
    
    // Load placeholder HTML for now
    QString html = R"(
    <!DOCTYPE html>
    <html>
    <head>
        <title>Chess Board</title>
        <style>
            body { margin: 0; padding: 20px; font-family: Arial, sans-serif; }
            .chess-board { width: 400px; height: 400px; border: 2px solid #333; margin: 0 auto; }
            .placeholder { text-align: center; line-height: 400px; font-size: 18px; color: #666; }
        </style>
    </head>
    <body>
        <div class="chess-board">
            <div class="placeholder">Chess Board Placeholder</div>
        </div>
    </body>
    </html>
    )";
    
    m_chessView->setHtml(html);
}

void GameWidget::connectSignals()
{
    connect(m_backButton, &QPushButton::clicked, this, &GameWidget::onBackButtonClicked);
    connect(m_hintButton, &QPushButton::clicked, this, &GameWidget::onHintRequested);
    
    if (m_webChannelBridge) {
        connect(m_webChannelBridge, &WebChannelBridge::moveSubmitted,
                this, &GameWidget::onMoveSubmitted);
        connect(m_webChannelBridge, &WebChannelBridge::hintRequested,
                this, &GameWidget::onHintRequested);
    }
}

void GameWidget::startGame(const GameSettings &settings)
{
    if (!m_gameSession) {
        m_gameSession = new GameSession(this);
        connect(m_gameSession, &GameSession::scoreChanged, this, &GameWidget::updateScoreDisplay);
        connect(m_gameSession, &GameSession::timeChanged, this, &GameWidget::updateTimerDisplay);
    }
    
    m_gameSession->startSession(settings);
    
    if (!m_gameTimer) {
        m_gameTimer = new QTimer(this);
        connect(m_gameTimer, &QTimer::timeout, this, &GameWidget::onTimerUpdate);
    }
    
    m_gameTimer->start(1000); // Update every second
}

void GameWidget::endGame()
{
    if (m_gameSession) {
        m_gameSession->endSession();
    }
    
    if (m_gameTimer) {
        m_gameTimer->stop();
    }
}

void GameWidget::onTimerUpdate()
{
    updateTimerDisplay();
}

void GameWidget::onMoveSubmitted(const QString &move)
{
    // Handle move submission
    Q_UNUSED(move)
}

void GameWidget::onHintRequested()
{
    // Handle hint request
}

void GameWidget::onBackButtonClicked()
{
    endGame();
    emit backToMenuRequested();
}

void GameWidget::updateTimerDisplay()
{
    if (m_gameSession) {
        int timeRemaining = m_gameSession->getTimeRemaining();
        int minutes = timeRemaining / 60;
        int seconds = timeRemaining % 60;
        m_timerLabel->setText(QString("Time: %1:%2").arg(minutes).arg(seconds, 2, 10, QChar('0')));
    }
}

void GameWidget::updateScoreDisplay()
{
    if (m_gameSession) {
        m_scoreLabel->setText(QString("Score: %1").arg(m_gameSession->getScore()));
        m_streakLabel->setText(QString("Streak: %1").arg(m_gameSession->getStreak()));
    }
}