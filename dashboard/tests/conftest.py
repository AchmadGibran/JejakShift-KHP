import json
import pathlib
import sys

import pytest

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))


@pytest.fixture(scope="session")
def payload() -> dict:
    """Respons nyata GET /reports/dashboard dari data contoh (nama karyawan fiktif)."""
    return json.loads((ROOT / "tests" / "fixtures" / "dashboard_payload.json").read_text())
