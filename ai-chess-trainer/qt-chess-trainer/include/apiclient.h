#ifndef APICLIENT_H
#define APICLIENT_H

#include <QObject>
#include <QNetworkAccessManager>
#include <QNetworkReply>
#include <QTimer>
#include <QUrl>
#include "models.h"

class ApiClient : public QObject
{
    Q_OBJECT

public:
    explicit ApiClient(QObject *parent = nullptr);
    ~ApiClient();

    void setBaseUrl(const QString &url);
    QString baseUrl() const;
    
    bool isConnected() const;

public slots:
    void getPuzzle(const QString &difficulty);
    void submitMove(const MoveSubmission &move);
    void getHint(const QString &fen);
    void getUserStats(const QString &userId);
    void checkConnection();

signals:
    void puzzleReceived(const Puzzle &puzzle);
    void moveResult(const MoveResult &result);
    void hintReceived(const QString &hint);
    void userStatsReceived(const UserStats &stats);
    void errorOccurred(const QString &error);
    void connectionStatusChanged(bool connected);

private slots:
    void handleNetworkReply();
    void handleNetworkError(QNetworkReply::NetworkError error);
    void onConnectionCheckTimeout();

private:
    void processResponse(QNetworkReply *reply, const QString &requestType);
    void sendRequest(const QString &endpoint, const QJsonObject &data = QJsonObject(), const QString &method = "GET");
    void handleApiError(const QString &error, const QString &context);

    QNetworkAccessManager *m_networkManager;
    QString m_baseUrl;
    bool m_connected;
    QTimer *m_connectionTimer;
    
    static const int CONNECTION_TIMEOUT = 5000;
    static const int REQUEST_TIMEOUT = 10000;
};

#endif // APICLIENT_H