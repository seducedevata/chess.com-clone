#include <QApplication>
#include <QDir>
#include <QStandardPaths>
#include <QLoggingCategory>
#include <QWebEngineProfile>
#include <QWebEngineSettings>
#include "mainwindow.h"
#include "logger.h"

Q_LOGGING_CATEGORY(main, "main")

int main(int argc, char *argv[])
{
    // Initialize Qt application
    QApplication app(argc, argv);
    
    // Set application properties
    app.setApplicationName("Qt Chess Trainer");
    app.setApplicationVersion("1.0.0");
    app.setOrganizationName("AI Chess Trainer");
    app.setOrganizationDomain("aichesstrainer.local");
    
    // Initialize logging system
    Logger::setupLogging();
    qCInfo(main) << "Starting Qt Chess Trainer application";
    
    // Configure WebEngine settings
    QWebEngineProfile *profile = QWebEngineProfile::defaultProfile();
    profile->settings()->setAttribute(QWebEngineSettings::LocalContentCanAccessRemoteUrls, true);
    profile->settings()->setAttribute(QWebEngineSettings::LocalContentCanAccessFileUrls, true);
    profile->settings()->setAttribute(QWebEngineSettings::JavascriptEnabled, true);
    profile->settings()->setAttribute(QWebEngineSettings::LocalStorageEnabled, true);
    
    // Set up application data directory
    QString appDataPath = QStandardPaths::writableLocation(QStandardPaths::AppDataLocation);
    QDir().mkpath(appDataPath);
    qCInfo(main) << "Application data directory:" << appDataPath;
    
    // Create and show main window
    MainWindow window;
    window.show();
    
    qCInfo(main) << "Application initialized successfully";
    
    // Start event loop
    int result = app.exec();
    
    qCInfo(main) << "Application shutting down with exit code:" << result;
    return result;
}