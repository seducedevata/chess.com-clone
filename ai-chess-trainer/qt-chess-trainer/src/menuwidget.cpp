#include "menuwidget.h"
#include <QVBoxLayout>
#include <QHBoxLayout>
#include <QLabel>
#include <QPushButton>
#include <QComboBox>
#include <QFont>

MenuWidget::MenuWidget(QWidget *parent)
    : QWidget(parent)
    , m_titleLabel(nullptr)
    , m_difficultyCombo(nullptr)
    , m_startButton(nullptr)
    , m_statsButton(nullptr)
    , m_exitButton(nullptr)
    , m_mainLayout(nullptr)
    , m_buttonLayout(nullptr)
{
    setupUI();
    connectSignals();
}

void MenuWidget::setupUI()
{
    m_mainLayout = new QVBoxLayout(this);
    m_mainLayout->setAlignment(Qt::AlignCenter);
    m_mainLayout->setSpacing(20);
    
    // Title
    m_titleLabel = new QLabel("Qt Chess Trainer", this);
    QFont titleFont = m_titleLabel->font();
    titleFont.setPointSize(24);
    titleFont.setBold(true);
    m_titleLabel->setFont(titleFont);
    m_titleLabel->setAlignment(Qt::AlignCenter);
    
    // Difficulty selection
    QLabel *difficultyLabel = new QLabel("Difficulty:", this);
    m_difficultyCombo = new QComboBox(this);
    m_difficultyCombo->addItems({"Easy", "Medium", "Hard"});
    m_difficultyCombo->setCurrentText("Medium");
    
    // Buttons
    m_startButton = new QPushButton("Start Game", this);
    m_statsButton = new QPushButton("View Statistics", this);
    m_exitButton = new QPushButton("Exit", this);
    
    // Layout
    m_mainLayout->addWidget(m_titleLabel);
    m_mainLayout->addSpacing(30);
    m_mainLayout->addWidget(difficultyLabel);
    m_mainLayout->addWidget(m_difficultyCombo);
    m_mainLayout->addSpacing(20);
    m_mainLayout->addWidget(m_startButton);
    m_mainLayout->addWidget(m_statsButton);
    m_mainLayout->addWidget(m_exitButton);
    
    setLayout(m_mainLayout);
}

void MenuWidget::connectSignals()
{
    connect(m_startButton, &QPushButton::clicked, this, &MenuWidget::onStartButtonClicked);
    connect(m_statsButton, &QPushButton::clicked, this, &MenuWidget::onShowStatsClicked);
    connect(m_exitButton, &QPushButton::clicked, qApp, &QApplication::quit);
    connect(m_difficultyCombo, QOverload<int>::of(&QComboBox::currentIndexChanged),
            this, &MenuWidget::onDifficultyChanged);
}

void MenuWidget::onStartButtonClicked()
{
    GameSettings settings = getCurrentSettings();
    emit startGameRequested(settings);
}

void MenuWidget::onDifficultyChanged()
{
    // Handle difficulty change if needed
}

void MenuWidget::onShowStatsClicked()
{
    emit showStatsRequested();
}

GameSettings MenuWidget::getCurrentSettings() const
{
    GameSettings settings;
    settings.difficulty = m_difficultyCombo->currentText().toLower();
    settings.timeLimit = 300; // 5 minutes default
    settings.userId = "default";
    return settings;
}