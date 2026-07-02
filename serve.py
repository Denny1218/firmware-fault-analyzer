#!/usr/bin/env python3
"""펌웨어 장애 분석 도구 로컬 서버"""

import http.server
import os
import webbrowser
from functools import partial

PORT = 8766
DIR = os.path.dirname(os.path.abspath(__file__))


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIR, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def main():
    os.chdir(DIR)
    server = http.server.HTTPServer(("", PORT), partial(Handler))
    url = f"http://localhost:{PORT}/"
    print(f"펌웨어 장애 분석 도구: {url}")
    print("종료: Ctrl+C")
    webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n서버 종료")


if __name__ == "__main__":
    main()
