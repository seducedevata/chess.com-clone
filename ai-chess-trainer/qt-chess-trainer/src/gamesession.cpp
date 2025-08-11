#include "gamesession.h"
#include <QUuid>
#include <QDateTime>

GameSession::GameSession(QObject *parent)
    : QObject(parent)
    , m_score(0)
    , m_streak(0)
    , m_timeRemaining(300)
    , m_initialTime(300)
    , m_active(false)
    , m_paused(false)
    , m_timer(new QTimer(this))
{
    connect(m_timer, &QTimer::timeout, this, &GameSession::onTimerTick);
}

GameSession::~GameSession()
{
    if (m_active) {
        endSession();
    }
}

void GameSession::startSession(const GameSettings &settings)
{
    m_settings = settings;
    m_initialTime = settings.timeLimit;
    m_timeRemaining = m_initialTime;
    m_score = 0;
    m_streak = 0;
    m_active = true;
    m_paused = false;
    m_moveHistory.clear();
    m_startTime = QDateTime::currentDateTime();
    
    generateSessionId();
    
    m_timer->start(1000); // 1 second intervals
    
    emit sessionStarted();
    emit scoreChanged(m_score);
    emit streakChanged(m_streak);
    emit timeChanged(m_timeRemaining);
}

void GameSession::endSession()
{
    if (!m_active) return;
    
    m_active = false;
    m_paused = false;
    m_timer->stop();
    
    emit sessionEnded();
}

void GameSession::pauseSession()
{
    if (m_active && !m_paused) {
        m_paused = true;
        m_timer->stop();
    }
}

void GameSession::resumeSession()
{
    if (m_active && m_paused) {
        m_paused = false;
        m_timer->start(1000);
    }
}

bool GameSession::isActive() const
{
    return m_active;
}

int GameSession::getScore() const
{
    return m_score;
}

int GameSession::getStreak() const
{
    return m_streak;
}

int GameSession::getTimeRemaining() const
{
    return m_timeRemaining;
}

QString GameSession::getSessionId() const
{
    return m_sessionId;
}

void GameSession::addMove(const QString &move, bool correct, int points)
{
    m_moveHistory.append(move);
    
    if (correct) {
        updateScore(points);
        updateStreak(true);
    } else {
        updateScore(-2); // Penalty for incorrect move
        updateStreak(false);
    }
}

void GameSession::resetStreak()
{
    m_streak = 0;
    emit streakChanged(m_streak);
}

void GameSession::onTimerTick()
{
    if (m_active && !m_paused && m_timeRemaining > 0) {
        m_timeRemaining--;
        emit timeChanged(m_timeRemaining);
        
        if (m_timeRemaining <= 0) {
            endSession();
        }
    }
}

void GameSession::updateScore(int points)
{
    m_score += points;
    if (m_score < 0) m_score = 0; // Don't allow negative scores
    emit scoreChanged(m_score);
}

void GameSession::updateStreak(bool correct)
{
    if (correct) {
        m_streak++;
    } else {
        m_streak = 0;
    }
    emit streakChanged(m_streak);
}

void GameSession::generateSessionId()
{
    m_sessionId = QUuid::createUuid().toString(QUuid::WithoutBraces);
}