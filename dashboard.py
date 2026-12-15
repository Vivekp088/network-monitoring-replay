from flask import Flask, jsonify, render_template, request
from contextlib import closing
from fleet import connect, snapshot


def create_app(database='fleet.sqlite'):
    app = Flask(__name__)

    @app.get('/')
    @app.get('/api/status')
    def index():
        with closing(connect(database)) as db:
            report = snapshot(db)
        if request.path == '/api/status':
            return jsonify(report)
        return render_template('index.html', **report)
    return app


if __name__ == '__main__':
    create_app().run(host='127.0.0.1', port=5050)
