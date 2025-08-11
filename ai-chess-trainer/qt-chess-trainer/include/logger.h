#ifndef LOGGER_H
#define LOGGER_H

#include <QObject>
#include <QFile>
#include <QTextStream>
#include <QLoggingCategory>
#include <QMutex>

class Logger : public QObject
{
    Q_OBJECT

public:
    enum LogLevel {
        Debug,
        Info,
        Warning,
        Error,
        Critical
    };

    static void setupLogging();
    static void logMessage(LogLevel level, const QString &category, const QString &message);
    static void cleanup();

private:
    static void messageHandler(QtMsgType type, const QMessageLogContext &context, const QString &msg);
    static QString formatLogMessage(QtMsgType type, const QMessageLogContext &context, const QString &msg);
    static void writeToFile(const QString &message);
    
    static QFile *s_logFile;
    static QTextStream *s_logStream;
    static QMutex s_logMutex;
    static bool s_initialized;
};

// Convenience macros for logging
#define LOG_DEBUG(category, message) Logger::logMessage(Logger::Debug, #category, message)
#define LOG_INFO(category, message) Logger::logMessage(Logger::Info, #category, message)
#define LOG_WARNING(category, message) Logger::logMessage(Logger::Warning, #category, message)
#define LOG_ERROR(category, message) Logger::logMessage(Logger::Error, #category, message)
#define LOG_CRITICAL(category, message) Logger::logMessage(Logger::Critical, #category, message)

#endif // LOGGER_H