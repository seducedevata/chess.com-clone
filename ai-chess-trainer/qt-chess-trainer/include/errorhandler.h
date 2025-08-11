#ifndef ERRORHANDLER_H
#define ERRORHANDLER_H

#include <QObject>
#include <QMessageBox>
#include <QTimer>

class ErrorHandler : public QObject
{
    Q_OBJECT

public:
    enum ErrorType {
        NetworkError,
        GameLogicError,
        WebEngineError,
        SystemError
    };

    explicit ErrorHandler(QObject *parent = nullptr);
    
    static ErrorHandler* instance();
    
    void handleError(ErrorType type, const QString &message, const QString &context = QString());
    void showErrorDialog(const QString &title, const QString &message, QMessageBox::Icon icon = QMessageBox::Critical);
    void showRetryDialog(const QString &message, std::function<void()> retryCallback);

signals:
    void errorHandled(ErrorType type, const QString &message);
    void recoveryAttempted(ErrorType type);

private slots:
    void onRetryRequested();

private:
    void logError(const QString &error, const QString &context);
    bool attemptRecovery(ErrorType type);
    QString getErrorTypeString(ErrorType type) const;

    static ErrorHandler *s_instance;
    std::function<void()> m_retryCallback;
};

// Convenience macros for error handling
#define HANDLE_ERROR(type, message) ErrorHandler::instance()->handleError(type, message, Q_FUNC_INFO)
#define HANDLE_NETWORK_ERROR(message) HANDLE_ERROR(ErrorHandler::NetworkError, message)
#define HANDLE_GAME_ERROR(message) HANDLE_ERROR(ErrorHandler::GameLogicError, message)
#define HANDLE_WEBENGINE_ERROR(message) HANDLE_ERROR(ErrorHandler::WebEngineError, message)
#define HANDLE_SYSTEM_ERROR(message) HANDLE_ERROR(ErrorHandler::SystemError, message)

#endif // ERRORHANDLER_H