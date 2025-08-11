#include "apiclient.h"
#include <QJsonDocument>
#include <QJsonObject>
#include <QNetworkRequest>
#include <QNetworkReply>
#include <QTimer>

ApiClient::ApiClient(QObject *parent)
    : QObject(parent)
    , m_networkManager(new QNetworkAccessManager(this))
    , m_baseUrl("http://localhost:8000")
    , m_connected(false)
    , m_connectionTimer(new QTimer(this))
{
    connect(m_connectionTimer, &QTimer::timeout, this, &ApiClient::onConnectionCheckTimeout);
    m_connectionTimer->start(5000); // Check connection every 5 seconds
    
    // Initial connection check
    checkConnection();
}

ApiClient::~ApiClient()
{
}

void ApiClient::setBaseUrl(const QString &url)
{
    m_baseUrl = url;
}

QString ApiClient::baseUrl() const
{
    return m_baseUrl;
}

bool ApiClient::isConnected() const
{
    return m_connected;
}

void ApiClient::getPuzzle(const QString &difficulty)
{
    QJsonObject data;
    data["difficulty"] = difficulty;
    sendRequest("/get_puzzle", data, "GET");
}

void ApiClient::submitMove(const MoveSubmission &move)
{
    sendRequest("/submit_move", move.toJson(), "POST");
}

void ApiClient::getHint(const QString &fen)
{
    QJsonObject data;
    data["fen"] = fen;
    sendRequest("/get_hint", data, "POST");
}

void ApiClient::getUserStats(const QString &userId)
{
    sendRequest(QString("/stats/%1").arg(userId), QJsonObject(), "GET");
}

void ApiClient::checkConnection()
{
    sendRequest("/health", QJsonObject(), "GET");
}

void ApiClient::sendRequest(const QString &endpoint, const QJsonObject &data, const QString &method)
{
    QUrl url(m_baseUrl + endpoint);
    QNetworkRequest request(url);
    request.setHeader(QNetworkRequest::ContentTypeHeader, "application/json");
    request.setRawHeader("User-Agent", "Qt Chess Trainer 1.0");
    
    QNetworkReply *reply = nullptr;
    
    if (method == "GET") {
        reply = m_networkManager->get(request);
    } else if (method == "POST") {
        QJsonDocument doc(data);
        reply = m_networkManager->post(request, doc.toJson());
    }
    
    if (reply) {
        reply->setProperty("requestType", endpoint);
        connect(reply, &QNetworkReply::finished, this, &ApiClient::handleNetworkReply);
        connect(reply, QOverload<QNetworkReply::NetworkError>::of(&QNetworkReply::error),
                this, &ApiClient::handleNetworkError);
        
        // Set timeout
        QTimer::singleShot(REQUEST_TIMEOUT, reply, [reply]() {
            if (reply->isRunning()) {
                reply->abort();
            }
        });
    }
}

void ApiClient::handleNetworkReply()
{
    QNetworkReply *reply = qobject_cast<QNetworkReply*>(sender());
    if (!reply) return;
    
    QString requestType = reply->property("requestType").toString();
    
    if (reply->error() == QNetworkReply::NoError) {
        processResponse(reply, requestType);
        
        if (!m_connected) {
            m_connected = true;
            emit connectionStatusChanged(true);
        }
    } else {
        handleApiError(reply->errorString(), requestType);
        
        if (m_connected) {
            m_connected = false;
            emit connectionStatusChanged(false);
        }
    }
    
    reply->deleteLater();
}

void ApiClient::handleNetworkError(QNetworkReply::NetworkError error)
{
    Q_UNUSED(error)
    // Error handling is done in handleNetworkReply
}

void ApiClient::onConnectionCheckTimeout()
{
    checkConnection();
}

void ApiClient::processResponse(QNetworkReply *reply, const QString &requestType)
{
    QByteArray data = reply->readAll();
    QJsonDocument doc = QJsonDocument::fromJson(data);
    QJsonObject obj = doc.object();
    
    if (requestType == "/get_puzzle") {
        Puzzle puzzle = Puzzle::fromJson(obj);
        emit puzzleReceived(puzzle);
    } else if (requestType == "/submit_move") {
        MoveResult result = MoveResult::fromJson(obj);
        emit moveResult(result);
    } else if (requestType == "/get_hint") {
        QString hint = obj["hint"].toString();
        emit hintReceived(hint);
    } else if (requestType.startsWith("/stats/")) {
        UserStats stats = UserStats::fromJson(obj);
        emit userStatsReceived(stats);
    }
    // /health endpoint doesn't need specific handling
}

void ApiClient::handleApiError(const QString &error, const QString &context)
{
    QString errorMessage = QString("API Error in %1: %2").arg(context, error);
    emit errorOccurred(errorMessage);
}