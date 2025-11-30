from flask import Flask
from flask_socketio import SocketIO

from levels import init_levels

socketio = SocketIO()


def create_app() -> Flask:
    app = Flask(__name__)
    app.config['SECRET_KEY'] = '*********'

    socketio.init_app(app, cors_allowed_origins="*")
    init_levels(app, socketio)
    return app


app = create_app()


if __name__ == '__main__':
    socketio.run(app, host='0.0.0.0', port=5000, debug=True)