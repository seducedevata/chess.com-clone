#include "logger.h"
#include <QStandardPaths>
#include <QDir>
#include <QDateTime>
#include <QDebug>
#include <QMutexLocker>

// Static member definitions
QFile *Logger::s_logFile = nullptr;
QTextStream *Logger::s_logStream = nullptr;
QMutex Logger::s_logMutex;
bool Logger::s_initialized = false;

void Logger::setupLogging()
{
    QMutexLocker locker(&s_logMutex);
    
    if (s_initialized) {
        return;
    }
    
    // Create logs directory
    QString logDir = QStandardPaths::writableLocation(QStandardPaths::AppDataLocation) + "/logs";
    QDir().mkpath(logDir);
    
    // Create log file with timestamp
    QString timestamp = QDateTime::currentDateTime().toString("yyyy-MM-dd_hh-mm-ss");
    QString logFileName = QString("%1/qt-chess-trainer_%2.log").arg(logDir, timestamp);
    
    s_logFile = new QFile(logFileName);
    if (s_logFile->open(QIODevice::WriteOnly | QIODevice::Append)) {
        s_logStream = new QTextStream(s_logFile);
        s_logStream->setCodec("UTF-8");
        
        // Install custom message handler
        qInstallMessageHandler(messageHandler);
        
        s_initialized = true;
        
        // Log initialization message
        QString initMessage = QString("=== Qt Chess Trainer Log Started at %1 ===")
                             .arg(QDateTime::currentDateTime().toString(Qt::ISODate));
        writeToFile(initMessage);
    }
}

void Logger::cleanup()
{
    QMutexLocker locker(&s_logMutex);
    
    if (s_initialized) {
        QString endMessage = QString("=== Qt Chess Trainer Log Ended at %1 ===")
                            .arg(QDateTime::currentDateTime().toString(Qt::ISODate));
        writeToFile(endMessage);
        
        delete s_logStream;
        s_logStream = nullptr;
        
        if (s_logFile) {
            s_logFile->close();
            delete s_logFile;
            s_logFile = nullptr;
        }
        
        s_initialized = false;
    }
}

void Logger::logMessage(LogLevel level, const QString &category, const QString &message)
{
    QString levelStr;
    switch (level) {
        case Debug: levelStr = "DEBUG"; break;
        case Info: levelStr = "INFO"; break;
        case Warning: levelStr = "WARNING"; break;
        case Error: levelStr = "ERROR"; break;
        case Critical: levelStr = "CRITICAL"; break;
    }
    
    QString logMessage = QString("[%1] [%2] %3: %4")
                        .arg(QDateTime::currentDateTime().toString(Qt::ISODate))
                        .arg(levelStr)
                        .arg(category)
                        .arg(message);
    
    writeToFile(logMessage);
}

void Logger::messageHandler(QtMsgType type, const QMessageLogContext &context, const QString &msg)
{
    QString formattedMessage = formatLogMessage(type, context, msg);
    writeToFile(formattedMessage);
    
    // Also output to console in debug builds
#ifdef QT_DEBUG
    QTextStream(stdout) << formattedMessage << Qt::endl;
#endif
}

QString Logger::formatLogMessage(QtMsgType type, const QMessageLogContext &context, const QString &msg)
{
    QString typeStr;
    switch (type) {
        case QtDebugMsg: typeStr = "DEBUG"; break;
        case QtInfoMsg: typeStr = "INFO"; break;
        case QtWarningMsg: typeStr = "WARNING"; break;
        case QtCriticalMsg: typeStr = "CRITICAL"; break;
        case QtFatalMsg: typeStr = "FATAL"; break;
    }
    
    QString category = context.category ? context.category : "default";
    QString timestamp = QDateTime::currentDateTime().toString(Qt::ISODate);
    
    return QString("[%1] [%2] %3: %4").arg(timestamp, typeStr, category, msg);
}

void Logger::writeToFile(const QString &message)
{
    QMutexLocker locker(&s_logMutex);
    
    if (s_logStream && s_initialized) {
        *s_logStream << message << Qt::endl;
        s_logStream->flush();
    }
}