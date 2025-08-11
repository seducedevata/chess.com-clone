#ifndef WEBCHANNELBRIDGE_H
#define WEBCHANNELBRIDGE_H

#include <QObject>
#include <QWebChannel>
#include <QJsonObject>
#include "models.h"

class WebChannelBridge : public QObject
{
    Q_OBJECT

public:
    explicit WebChannelBridge(QObject *parent = nullptr);
    ~WebChannelBridge();

    QWebChannel* webChannel() const;

public slots:
    void loadPuzzle(const Puzzle &puzzle);
    void showHint(const QString &hint);
    void updateTimer(int timeRemaining);
    void updateScore(int score, int streak);
    void logMessage(const QString &message);

signals:
    void moveSubmitted(const QString &move);
    void hintRequested();
    void gameStateChanged(const QString &state);

private slots:
    void onJavaScriptMessage(const QString &message);

private:
    void setupWebChannel();
    void sendToJavaScript(const QString &method, const QJsonObject &data);

    QWebChannel *m_webChannel;
};

#endif // WEBCHANNELBRIDGE_H