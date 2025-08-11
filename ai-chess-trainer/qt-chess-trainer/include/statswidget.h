#ifndef STATSWIDGET_H
#define STATSWIDGET_H

#include <QWidget>
#include <QLabel>
#include <QPushButton>
#include <QVBoxLayout>
#include <QHBoxLayout>
#include <QGridLayout>
#include "models.h"

class ApiClient;

class StatsWidget : public QWidget
{
    Q_OBJECT

public:
    explicit StatsWidget(ApiClient *client, QWidget *parent = nullptr);

public slots:
    void refreshStats();
    void updateStats(const UserStats &stats);

signals:
    void backToMenuRequested();

private slots:
    void onBackButtonClicked();
    void onRefreshButtonClicked();

private:
    void setupUI();
    void connectSignals();
    void displayStats(const UserStats &stats);

    QLabel *m_titleLabel;
    QLabel *m_totalPuzzlesLabel;
    QLabel *m_bestStreakLabel;
    QLabel *m_totalScoreLabel;
    QLabel *m_averageRatingLabel;
    QLabel *m_lastPlayedLabel;
    
    QPushButton *m_backButton;
    QPushButton *m_refreshButton;
    
    QVBoxLayout *m_mainLayout;
    QGridLayout *m_statsLayout;
    QHBoxLayout *m_buttonLayout;
    
    ApiClient *m_apiClient;
};

#endif // STATSWIDGET_H