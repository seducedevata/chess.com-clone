#ifndef MAINWINDOW_H
#define MAINWINDOW_H

#include <QMainWindow>
#include <QStackedWidget>
#include <QMenuBar>
#include <QStatusBar>
#include <QCloseEvent>

class MenuWidget;
class GameWidget;
class StatsWidget;
class ApiClient;

class MainWindow : public QMainWindow
{
    Q_OBJECT

public:
    explicit MainWindow(QWidget *parent = nullptr);
    ~MainWindow();

protected:
    void closeEvent(QCloseEvent *event) override;

private slots:
    void showMenu();
    void showGame();
    void showStats();
    void handleApplicationExit();

private:
    void setupUI();
    void setupMenuBar();
    void setupStatusBar();
    void connectSignals();

    QStackedWidget *m_centralStack;
    MenuWidget *m_menuWidget;
    GameWidget *m_gameWidget;
    StatsWidget *m_statsWidget;
    ApiClient *m_apiClient;
    
    QAction *m_exitAction;
    QAction *m_aboutAction;
};

#endif // MAINWINDOW_H