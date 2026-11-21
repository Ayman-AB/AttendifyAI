import asyncio
import inspect
import os
import sys
import tempfile
import types
import unittest
from io import BytesIO
from pathlib import Path
from unittest.mock import AsyncMock, Mock

from fastapi import HTTPException, Response, UploadFile
from starlette.datastructures import Headers


BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

_original_cwd = os.getcwd()
_isolated_cwd = tempfile.TemporaryDirectory(prefix="attendify-tests-")
os.chdir(_isolated_cwd.name)

try:
    import dotenv

    dotenv.load_dotenv = lambda *args, **kwargs: False
except ImportError:
    pass

utils_package = types.ModuleType("utils")
utils_package.__path__ = [str(BACKEND_ROOT / "utils")]
sys.modules["utils"] = utils_package

face_module = types.ModuleType("utils.face_recognition")
face_module.face_engine = Mock()
sys.modules["utils.face_recognition"] = face_module

file_handler_module = types.ModuleType("utils.file_handler")


async def validate_image_file(_upload):
    return object(), ""


file_handler_module.validate_image_file = validate_image_file
sys.modules["utils.file_handler"] = file_handler_module

try:
    import mysql.connector
except ModuleNotFoundError:
    mysql_module = types.ModuleType("mysql")
    mysql_module.__path__ = []
    mysql_connector_module = types.ModuleType("mysql.connector")
    mysql_pooling_module = types.ModuleType("mysql.connector.pooling")

    class MySQLUnavailableError(Exception):
        pass

    class MySQLConnectionPool:
        def __init__(self, *args, **kwargs):
            raise MySQLUnavailableError("Database connections are disabled in unit tests")

    mysql_connector_module.Error = MySQLUnavailableError
    mysql_connector_module.pooling = mysql_pooling_module
    mysql_pooling_module.MySQLConnectionPool = MySQLConnectionPool
    mysql_module.connector = mysql_connector_module
    sys.modules["mysql"] = mysql_module
    sys.modules["mysql.connector"] = mysql_connector_module
    sys.modules["mysql.connector.pooling"] = mysql_pooling_module

try:
    import numpy
except ModuleNotFoundError:
    numpy_module = types.ModuleType("numpy")
    numpy_module.float32 = "float32"

    class ZeroArray(list):
        def tolist(self):
            return list(self)

    numpy_module.zeros = lambda size, dtype=None: ZeroArray([0.0] * size)
    sys.modules["numpy"] = numpy_module

from routes import attendance, auth, classes, dashboard, justifications, professors, students
from core.deps import get_current_user, require_roles

os.chdir(_original_cwd)
_isolated_cwd.cleanup()

CURRENT_USER = {"user_id": 1, "role": "admin"}


def current_user_override():
    return CURRENT_USER


def run_async(awaitable):
    return asyncio.run(awaitable)


def make_upload(
    filename="document.png",
    content=b"test-upload",
    content_type="image/png",
):
    return UploadFile(
        file=BytesIO(content),
        filename=filename,
        headers=Headers({"content-type": content_type}),
    )


def find_route(router, path, method):
    return next(
        route
        for route in router.routes
        if route.path == path and method in route.methods
    )


def route_has_role_guard(router, path, method, roles):
    route = find_route(router, path, method)
    for dependency in route.dependant.dependencies:
        call = dependency.call
        if getattr(call, "__name__", "") != "role_checker":
            continue
        if inspect.getclosurevars(call).nonlocals.get("roles") == roles:
            return True
    return False


class BackendTestCase(unittest.TestCase):
    def setUp(self):
        CURRENT_USER.clear()
        CURRENT_USER.update({"user_id": 1, "role": "admin"})

    def assert_http_error(self, status_code, callable_, *args, **kwargs):
        with self.assertRaises(HTTPException) as raised:
            callable_(*args, **kwargs)
        self.assertEqual(raised.exception.status_code, status_code)
        return raised.exception


__all__ = [
    "AsyncMock",
    "BackendTestCase",
    "CURRENT_USER",
    "HTTPException",
    "Mock",
    "Response",
    "UploadFile",
    "attendance",
    "auth",
    "classes",
    "dashboard",
    "find_route",
    "justifications",
    "make_upload",
    "professors",
    "require_roles",
    "route_has_role_guard",
    "run_async",
    "students",
]
