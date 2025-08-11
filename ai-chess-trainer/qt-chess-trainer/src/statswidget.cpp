#include "statswidget.h"
#include "apiclient.h"
#include <QVBoxLayout>
#include <QHBoxLayout>
#include <QGridLayout>
#include <QLabel>
#include <QPushButton>

StatsWidget::StatsWidget(ApiClient *client, QWidget *parent)
    : QWidget(parent)
    , m_apiClient(client)
{
    setupUI();
    connectSignals();
}

void StatsWidget::setupUI()
{
    m_mainLayout = new QVBoxLayout(this);
    
    // Title
    m_titleLabel = new QLabel("Statistics", this);
    QFont titleFont = m_titleLabel->font();
    titleFont.setPointSize(18);
    titleFont.setBold(true);
    m_titleLabel->setFont(titleFont);
    m_titleLabel->setAlignment(Qt::AlignCenter);
    
    // Stats grid
    m_statsLayout = new QGridLayout();
    
    m_totalPuzzlesLabel = new QLabel("Total Puzzles: 0", this);
    m_bestStreakLabel = new QLabel("Best Streak: 0", this);
    m_totalScoreLabel = new QLabel("Total Score: 0", this);
    m_averageRatingLabel = new QLabel("Average Rating: 1200", this);
    m_lastPlayedLabel = new QLabel("Last Played: Never", this);
    
    m_statsLayout->addWidget(m_totalPuzzlesLabel, 0, 0);
    m_statsLayout->addWidget(m_bestStreakLabel, 0, 1);
    m_statsLayout->addWidget(m_totalScoreLabel, 1, 0);
    m_statsLayout->addWidget(m_averageRatingLabel, 1, 1);
    m_statsLayout->addWidget(m_lastPlayedLabel, 2, 0, 1, 2);
    
    // Buttons
    m_buttonLayout = new QHBoxLayout();
    m_refreshButton = new QPushButton("Refresh", this);
    m_backButton = new QPushButton("Back to Menu", this);
    
    m_buttonLayout->addWidget(m_refreshButton);
    m_buttonLayout->addStretch();
    m_buttonLayout->addWidget(m_backButton);
    
    // Main layout
    m_mainLayout->addWidget(m_titleLabel);
    m_mainLayout->addSpacing(20);
    m_mainLayout->addLayout(m_statsLayout);
    m_mainLayout->addStretch();
    m_mainLayout->addLayout(m_buttonLayout);
    
    setLayout(m_mainLayout);
}

void StatsWidget::connectSignals()
{
    connect(m_backButton, &QPushButton::clicked, this, &StatsWidget::onBackButtonClicked);
    connect(m_refreshButton, &QPushButton::clicked, this, &StatsWidget::onRefreshButtonClicked);
    
    if (m_apiClient) {
        connect(m_apiClient, &ApiClient::userStatsReceived, this, &StatsWidget::updateStats);
    }
}

void StatsWidget::refreshStats()
{
    if (m_apiClient) {
        m_apiClient->getUserStats("default");
    }
}

void StatsWidget::updateStats(const UserStats &stats)
{
    displayStats(stats);
}

void StatsWidget::onBackButtonClicked()
{
    emit backToMenuRequested();
}

void StatsWidget::onRefreshButtonClicked()
{
    refreshStats();
}

void StatsWidget::displayStats(const UserStats &stats)
{
    m_totalPuzzlesLabel->setText(QString("Total Puzzles: %1").arg(stats.totalPuzzlesSolved));
    m_bestStreakLabel->setText(QString("Best Streak: %1").arg(stats.bestStreak));
    m_totalScoreLabel->setText(QString("Total Score: %1").arg(stats.totalScore));
    m_averageRatingLabel->setText(QString("Average Rating: %1").arg(stats.averageRating, 0, 'f', 0));
    
    QString lastPlayed = stats.lastPlayed.isValid() ? 
                        stats.lastPlayed.toString("yyyy-MM-dd hh:mm") : "Never";
    m_lastPlayedLabel->setText(QString("Last Played: %1").arg(lastPlayed));
}