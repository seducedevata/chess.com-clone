#ifndef GAMESESSION_H
#define GAMESESSION_H

#include <QObject>
#include <QTimer>
#include <QDateTime>
#include "models.h"

class GameSession : public QObject
{
    Q_OBJECT

public:
    explicit GameSession(QObject *parent = nullptr);
    ~GameSession();

    void startSession(const GameSettings &settings);
    void endSession();
    void pauseSession();
    void resumeSession();
    
    bool isActive() const;
    int getScore() const;
    int getStreak() const;
    int getTimeRemaining() const;
    QString getSessionId() const;
    
    void addMove(const QString &move, bool correct, int points);
    void resetStreak();

signals:
    void scoreChanged(int score);
    void streakChanged(int streak);
    void timeChanged(int timeRemaining);
    void sessionEnded();
    void sessionStarted();

private slots:
    void onTimerTick();

private:
    void updateScore(int points);
    void updateStreak(bool correct);
    void generateSessionId();

    QString m_sessionId;
    int m_score;
    int m_streak;
    int m_timeRemaining;
    int m_initialTime;
    bool m_active;
    bool m_paused;
    
    QStringList m_moveHistory;
    QDateTime m_startTime;
    QTimer *m_timer;
    
    GameSettings m_settings;
};

#endif // GAMESESSION_H