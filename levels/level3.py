from flask import Blueprint, render_template

level3_bp = Blueprint('level3', __name__)


@level3_bp.route('/level3')
def level3_page():
    return render_template('level3.html')
