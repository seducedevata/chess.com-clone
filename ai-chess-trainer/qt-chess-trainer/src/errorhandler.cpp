#include "errorhandler.h"
#include <QApplication>
#include <QMessageBox>
#include <QDebug>

ErrorHandler *ErrorHandler::s_instance = nullptr;

ErrorHandler::ErrorHandler(QObject *parent)
    : QObject(parent)
{
}

ErrorHandler* ErrorHandler::instance()
{
    if (!s_instance) {
        s_instance = new ErrorHandler(qApp);
    }
    return s_instance;
}

void ErrorHandler::handleError(ErrorType type, const QString &message, const QString &context)
{
    QString fullMessage = QString("[%1] %2").arg(getErrorTypeString(type), message);
    
    logError(fullMessage, context);
    
    // Attempt recovery first
    if (!attemptRecovery(type)) {
        // If recovery fails, show error dialog
        QString title = QString("%1 Error").arg(getErrorTypeString(type));
        showErrorDialog(title, message);
    }
    
    emit errorHandled(type, message);
}

void ErrorHandler::showErrorDialog(const QString &title, const QString &message, QMessageBox::Icon icon)
{
    QMessageBox msgBox;
    msgBox.setIcon(icon);
    msgBox.setWindowTitle(title);
    msgBox.setText(message);
    msgBox.setStandardButtons(QMessageBox::Ok);
    msgBox.exec();
}

void ErrorHandler::showRetryDialog(const QString &message, std::function<void()> retryCallback)
{
    m_retryCallback = retryCallback;
    
    QMessageBox msgBox;
    msgBox.setIcon(QMessageBox::Warning);
    msgBox.setWindowTitle("Connection Error");
    msgBox.setText(message);
    msgBox.setInformativeText("Would you like to retry?");
    msgBox.setStandardButtons(QMessageBox::Retry | QMessageBox::Cancel);
    msgBox.setDefaultButton(QMessageBox::Retry);
    
    int ret = msgBox.exec();
    if (ret == QMessageBox::Retry) {
        onRetryRequested();
    }
}

void ErrorHandler::onRetryRequested()
{
    if (m_retryCallback) {
        m_retryCallback();
        emit recoveryAttempted(NetworkError); // Assume network error for retry
    }
}

void ErrorHandler::logError(const QString &error, const QString &context)
{
    QString logMessage = QString("ERROR: %1").arg(error);
    if (!context.isEmpty()) {
        logMessage += QString(" (Context: %1)").arg(context);
    }
    
    qCritical() << logMessage;
}

bool ErrorHandler::attemptRecovery(ErrorType type)
{
    switch (type) {
        case NetworkError:
            // For network errors, we might want to retry connection
            return false; // Let the caller handle retry logic
            
        case GameLogicError:
            // Game logic errors usually can't be automatically recovered
            return false;
            
        case WebEngineError:
            // WebEngine errors might be recoverable by reloading
            return false; // Would need WebEngine instance to reload
            
        case SystemError:
            // System errors are usually not recoverable
            return false;
    }
    
    return false;
}

QString ErrorHandler::getErrorTypeString(ErrorType type) const
{
    switch (type) {
        case NetworkError: return "Network";
        case GameLogicError: return "Game Logic";
        case WebEngineError: return "WebEngine";
        case SystemError: return "System";
    }
    return "Unknown";
}