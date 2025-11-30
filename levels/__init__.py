from .level1 import level1_bp, register_level1_socketio
from .level2 import level2_bp
from .level3 import level3_bp
from .level4 import level4_bp
from .level5 import level5_bp


def init_levels(app, socketio):
	app.register_blueprint(level1_bp)
	app.register_blueprint(level2_bp)
	app.register_blueprint(level3_bp)
	app.register_blueprint(level4_bp)
	app.register_blueprint(level5_bp)

	register_level1_socketio(socketio)
