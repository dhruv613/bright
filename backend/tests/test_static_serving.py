"""Static file types served by the unified local server."""
from __future__ import annotations

import mimetypes

import main  # noqa: F401  (registers the MIME types on import)


def test_built_asset_mime_types_do_not_depend_on_the_os_registry():
    assert mimetypes.guess_type("hero.webp")[0] == "image/webp"
    assert mimetypes.guess_type("hero.mp4")[0] == "video/mp4"
    assert mimetypes.guess_type("index.js")[0] == "text/javascript"
    assert mimetypes.guess_type("index.css")[0] == "text/css"
