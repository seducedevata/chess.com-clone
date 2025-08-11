#include "webchannelbridge.h"
#include <QWebChannel>
#include <QJsonDocument>
#include <QJsonObject>

WebChannelBridge::WebChannelBridge(QObject *parent)
    : QObject(parent)
    , m_webChannel(new QWebChannel(this))
{
    setupWebChannel();
}

WebChannelBridge::~WebChannelBridge()
{
}

QWebChannel* WebChannelBridge::webChannel() const
{
    return m_webChannel;
}

void WebChannelBridge::setupWebChannel()
{
    // Register this object with the web channel
    m_webChannel->registerObject("qtBridge", this);
}

void WebChannelBridge::loadPuzzle(const Puzzle &puzzle)
{
    QJsonObject data;
    data["id"] = puzzle.id;
    data["fen"] = puzzle.fen;
    data["difficulty"] = puzzle.difficulty;
    data["rating"] = puzzle.rating;
    
    sendToJavaScript("loadPuzzle", data);
}

void WebChannelBridge::showHint(const QString &hint)
{
    QJsonObject data;
    data["hint"] = hint;
    
    sendToJavaScript("showHint", data);
}

void WebChannelBridge::updateTimer(int timeRemaining)
{
    QJsonObject data;
    data["timeRemaining"] = timeRemaining;
    
    sendToJavaScript("updateTimer", data);
}

void WebChannelBridge::updateScore(int score, int streak)
{
    QJsonObject data;
    data["score"] = score;
    data["streak"] = streak;
    
    sendToJavaScript("updateScore", data);
}

void WebChannelBridge::logMessage(const QString &message)
{
    // Handle JavaScript log messages
    qDebug() << "JavaScript Log:" << message;
}

void WebChannelBridge::onJavaScriptMessage(const QString &message)
{
    QJsonDocument doc = QJsonDocument::fromJson(message.toUtf8());
    QJsonObject obj = doc.object();
    
    QString type = obj["type"].toString();
    
    if (type == "moveSubmitted") {
        QString move = obj["move"].toString();
        emit moveSubmitted(move);
    } else if (type == "hintRequested") {
        emit hintRequested();
    } else if (type == "gameStateChanged") {
        QString state = obj["state"].toString();
        emit gameStateChanged(state);
    }
}

void WebChannelBridge::sendToJavaScript(const QString &method, const QJsonObject &data)
{
    // This would typically involve calling JavaScript functions
    // For now, we'll just emit signals that can be handled by the web page
    Q_UNUSED(method)
    Q_UNUSED(data)
}