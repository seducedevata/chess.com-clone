cmake_minimum_required(VERSION 3.16)

project(QtChessTrainer VERSION 1.0.0 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Find Qt6 components
find_package(Qt6 REQUIRED COMPONENTS
    Core
    Widgets
    WebEngineWidgets
    Network
    WebChannel
)

# Enable automatic MOC, UIC, and RCC processing
set(CMAKE_AUTOMOC ON)
set(CMAKE_AUTOUIC ON)
set(CMAKE_AUTORCC ON)

# Set up include directories
include_directories(${CMAKE_CURRENT_SOURCE_DIR}/include)

# Source files
set(SOURCES
    src/main.cpp
    src/mainwindow.cpp
    src/menuwidget.cpp
    src/gamewidget.cpp
    src/statswidget.cpp
    src/apiclient.cpp
    src/webchannelbridge.cpp
    src/gamesession.cpp
    src/errorhandler.cpp
    src/logger.cpp
    src/models.cpp
)

# Header files
set(HEADERS
    include/mainwindow.h
    include/menuwidget.h
    include/gamewidget.h
    include/statswidget.h
    include/apiclient.h
    include/webchannelbridge.h
    include/gamesession.h
    include/errorhandler.h
    include/logger.h
    include/models.h
)

# Resource files
set(RESOURCES
    resources/chess.qrc
)

# Create the executable
add_executable(QtChessTrainer
    ${SOURCES}
    ${HEADERS}
    ${RESOURCES}
)

# Link Qt6 libraries
target_link_libraries(QtChessTrainer
    Qt6::Core
    Qt6::Widgets
    Qt6::WebEngineWidgets
    Qt6::Network
    Qt6::WebChannel
)

# Set target properties
set_target_properties(QtChessTrainer PROPERTIES
    WIN32_EXECUTABLE TRUE
    MACOSX_BUNDLE TRUE
)

# Windows-specific configuration
if(WIN32)
    set_target_properties(QtChessTrainer PROPERTIES
        LINK_FLAGS "/SUBSYSTEM:WINDOWS"
    )
endif()

# Install configuration
install(TARGETS QtChessTrainer
    BUNDLE DESTINATION .
    RUNTIME DESTINATION bin
)

# Qt deployment
if(WIN32)
    find_program(QT_WINDEPLOYQT_EXECUTABLE windeployqt HINTS ${Qt6_DIR}/../../../bin)
    if(QT_WINDEPLOYQT_EXECUTABLE)
        add_custom_command(TARGET QtChessTrainer POST_BUILD
            COMMAND ${QT_WINDEPLOYQT_EXECUTABLE} $<TARGET_FILE:QtChessTrainer>
            COMMENT "Deploying Qt libraries"
        )
    endif()
endif()