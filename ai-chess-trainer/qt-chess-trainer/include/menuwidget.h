#ifndef MENUWIDGET_H
#define MENUWIDGET_H

#include <QWidget>
#include <QPushButton>
#include <QComboBox>
#include <QLabel>
#include <QVBoxLayout>
#include <QHBoxLayout>
#include "models.h"

class MenuWidget : public QWidget
{
    Q_OBJECT

public:
    explicit MenuWidget(QWidget *parent = nullptr);

signals:
    void startGameRequested(const GameSettings &settings);
    void showStatsRequested();

private slots:
    void onStartButtonClicked();
    void onDifficultyChanged();
    void onShowStatsClicked();

private:
    void setupUI();
    void connectSignals();
    GameSettings getCurrentSettings() const;

    QLabel *m_titleLabel;
    QComboBox *m_difficultyCombo;
    QPushButton *m_startButton;
    QPushButton *m_statsButton;
    QPushButton *m_exitButton;
    
    QVBoxLayout *m_mainLayout;
    QHBoxLayout *m_buttonLayout;
};

#endif // MENUWIDGET_H