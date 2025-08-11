#ifndef GAMEWIDGET_H
#define GAMEWIDGET_H

#include <QWidget>
#include <QWebEngineView>
#include <QLabel>
#include <QPushButton>
#include <QTimer>
#include <QVBoxLayout>
#include <QHBoxLayout>
#include "models.h"

class ApiClient;
class WebChannelBridge;
class GameSession;

class GameWidget : public QWidget
{
    Q_OBJECT

public:
    explicit GameWidget(ApiClient *client, QWidget *parent = nullptr);
    ~GameWidget();

public slots:
    void startGame(const GameSettings &settings);
    void endGame();

signals:
    void backToMenuRequested();
    void gameEnded(const GameSession &session);

private slots:
    void onTimerUpdate();
    void onMoveSubmitted(const QString &move);
    void onHintRequested();
    void onBackButtonClicked();

private:
    void setupUI();
    void setupWebEngine();
    void connectSignals();
    void updateTimerDisplay();
    void updateScoreDisplay();

    QWebEngineView *m_chessView;
    QLabel *m_timerLabel;
    QLabel *m_scoreLabel;
    QLabel *m_streakLabel;
    QPushButton *m_hintButton;
    QPushButton *m_backButton;
    
    QVBoxLayout *m_mainLayout;
    QHBoxLayout *m_controlsLayout;
    QHBoxLayout *m_statsLayout;
    
    ApiClient *m_apiClient;
    WebChannelBridge *m_webChannelBridge;
    GameSession *m_gameSession;
    QTimer *m_gameTimer;
};

#endif // GAMEWIDGET_H