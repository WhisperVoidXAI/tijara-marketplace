import os
import tempfile
from pathlib import Path

import pytest

_DB = Path(tempfile.mkdtemp()) / "test.db"
os.environ["TIJARA_DATABASE_URL"] = f"sqlite:///{_DB.as_posix()}"
os.environ["TIJARA_AI_PROVIDER"] = "mock"
os.environ.pop("OPENAI_API_KEY", None)

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

PASSWORD = "tijara12345"


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:
        yield c


def login(client, email: str) -> dict:
    r = client.post("/api/auth/login", json={"email": email, "password": PASSWORD})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture(scope="session")
def admin(client):
    return login(client, "admin@tijara.dev")


@pytest.fixture(scope="session")
def vendor(client):
    return login(client, "vendor@tijara.dev")


@pytest.fixture(scope="session")
def other_vendor(client):
    return login(client, "rami@tijara.dev")


@pytest.fixture(scope="session")
def customer(client):
    return login(client, "customer@tijara.dev")
