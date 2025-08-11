#include "models.h"
#include <QJsonObject>
#include <QJsonArray>

// GameSettings implementation
QJsonObject GameSettings::toJson() const
{
    QJsonObject obj;
    obj["difficulty"] = difficulty;
    obj["timeLimit"] = timeLimit;
    obj["userId"] = userId;
    return obj;
}

GameSettings GameSettings::fromJson(const QJsonObject &json)
{
    GameSettings settings;
    settings.difficulty = json["difficulty"].toString();
    settings.timeLimit = json["timeLimit"].toInt(300);
    settings.userId = json["userId"].toString("default");
    return settings;
}

// Puzzle implementation
QJsonObject Puzzle::toJson() const
{
    QJsonObject obj;
    obj["id"] = id;
    obj["fen"] = fen;
    obj["difficulty"] = difficulty;
    obj["rating"] = rating;
    
    QJsonArray solutionArray;
    for (const QString &move : solution) {
        solutionArray.append(move);
    }
    obj["solution"] = solutionArray;
    
    return obj;
}

Puzzle Puzzle::fromJson(const QJsonObject &json)
{
    Puzzle puzzle;
    puzzle.id = json["id"].toString();
    puzzle.fen = json["fen"].toString();
    puzzle.difficulty = json["difficulty"].toString();
    puzzle.rating = json["rating"].toInt(1200);
    
    QJsonArray solutionArray = json["solution"].toArray();
    for (const QJsonValue &value : solutionArray) {
        puzzle.solution.append(value.toString());
    }
    
    return puzzle;
}

bool Puzzle::isValid() const
{
    return !id.isEmpty() && !fen.isEmpty() && !solution.isEmpty();
}

// MoveSubmission implementation
QJsonObject MoveSubmission::toJson() const
{
    QJsonObject obj;
    obj["puzzleId"] = puzzleId;
    obj["move"] = move;
    obj["timeTaken"] = timeTaken;
    obj["userId"] = userId;
    return obj;
}

MoveSubmission MoveSubmission::fromJson(const QJsonObject &json)
{
    MoveSubmission submission;
    submission.puzzleId = json["puzzleId"].toString();
    submission.move = json["move"].toString();
    submission.timeTaken = json["timeTaken"].toInt();
    submission.userId = json["userId"].toString();
    return submission;
}

// MoveResult implementation
QJsonObject MoveResult::toJson() const
{
    QJsonObject obj;
    obj["correct"] = correct;
    obj["points"] = points;
    obj["feedback"] = feedback;
    obj["puzzleComplete"] = puzzleComplete;
    return obj;
}

MoveResult MoveResult::fromJson(const QJsonObject &json)
{
    MoveResult result;
    result.correct = json["correct"].toBool();
    result.points = json["points"].toInt();
    result.feedback = json["feedback"].toString();
    result.puzzleComplete = json["puzzleComplete"].toBool();
    return result;
}

// GameSession implementation
QJsonObject GameSession::toJson() const
{
    QJsonObject obj;
    obj["sessionId"] = sessionId;
    obj["score"] = score;
    obj["streak"] = streak;
    obj["timeRemaining"] = timeRemaining;
    obj["active"] = active;
    obj["startTime"] = startTime.toString(Qt::ISODate);
    
    QJsonArray historyArray;
    for (const QString &move : moveHistory) {
        historyArray.append(move);
    }
    obj["moveHistory"] = historyArray;
    
    return obj;
}

GameSession GameSession::fromJson(const QJsonObject &json)
{
    GameSession session;
    session.sessionId = json["sessionId"].toString();
    session.score = json["score"].toInt();
    session.streak = json["streak"].toInt();
    session.timeRemaining = json["timeRemaining"].toInt();
    session.active = json["active"].toBool();
    session.startTime = QDateTime::fromString(json["startTime"].toString(), Qt::ISODate);
    
    QJsonArray historyArray = json["moveHistory"].toArray();
    for (const QJsonValue &value : historyArray) {
        session.moveHistory.append(value.toString());
    }
    
    return session;
}

void GameSession::reset()
{
    sessionId.clear();
    score = 0;
    streak = 0;
    timeRemaining = 300;
    active = false;
    moveHistory.clear();
    startTime = QDateTime();
}

// UserStats implementation
QJsonObject UserStats::toJson() const
{
    QJsonObject obj;
    obj["userId"] = userId;
    obj["totalPuzzlesSolved"] = totalPuzzlesSolved;
    obj["bestStreak"] = bestStreak;
    obj["totalScore"] = totalScore;
    obj["averageRating"] = averageRating;
    obj["lastPlayed"] = lastPlayed.toString(Qt::ISODate);
    return obj;
}

UserStats UserStats::fromJson(const QJsonObject &json)
{
    UserStats stats;
    stats.userId = json["userId"].toString();
    stats.totalPuzzlesSolved = json["totalPuzzlesSolved"].toInt();
    stats.bestStreak = json["bestStreak"].toInt();
    stats.totalScore = json["totalScore"].toInt();
    stats.averageRating = json["averageRating"].toDouble(1200.0);
    stats.lastPlayed = QDateTime::fromString(json["lastPlayed"].toString(), Qt::ISODate);
    return stats;
}