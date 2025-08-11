#ifndef MODELS_H
#define MODELS_H

#include <QString>
#include <QStringList>
#include <QJsonObject>
#include <QJsonDocument>
#include <QDateTime>

// Forward declarations
class QJsonObject;

struct GameSettings {
    QString difficulty;
    int timeLimit;
    QString userId;
    
    GameSettings() : timeLimit(300), userId("default") {}
    
    QJsonObject toJson() const;
    static GameSettings fromJson(const QJsonObject &json);
};

struct Puzzle {
    QString id;
    QString fen;
    QString difficulty;
    QStringList solution;
    int rating;
    
    Puzzle() : rating(1200) {}
    
    QJsonObject toJson() const;
    static Puzzle fromJson(const QJsonObject &json);
    bool isValid() const;
};

struct MoveSubmission {
    QString puzzleId;
    QString move;
    int timeTaken;
    QString userId;
    
    MoveSubmission() : timeTaken(0) {}
    
    QJsonObject toJson() const;
    static MoveSubmission fromJson(const QJsonObject &json);
};

struct MoveResult {
    bool correct;
    int points;
    QString feedback;
    bool puzzleComplete;
    
    MoveResult() : correct(false), points(0), puzzleComplete(false) {}
    
    QJsonObject toJson() const;
    static MoveResult fromJson(const QJsonObject &json);
};

struct GameSession {
    QString sessionId;
    int score;
    int streak;
    int timeRemaining;
    bool active;
    QStringList moveHistory;
    QDateTime startTime;
    
    GameSession() : score(0), streak(0), timeRemaining(300), active(false) {}
    
    QJsonObject toJson() const;
    static GameSession fromJson(const QJsonObject &json);
    void reset();
};

struct UserStats {
    QString userId;
    int totalPuzzlesSolved;
    int bestStreak;
    int totalScore;
    double averageRating;
    QDateTime lastPlayed;
    
    UserStats() : totalPuzzlesSolved(0), bestStreak(0), totalScore(0), averageRating(1200.0) {}
    
    QJsonObject toJson() const;
    static UserStats fromJson(const QJsonObject &json);
};

#endif // MODELS_H