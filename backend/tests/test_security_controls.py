import io
from unittest.mock import Mock

import numpy as np
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from PIL import Image
from starlette.requests import Request

import app
from middleware import auth as auth_module
from middleware.rate_limiter import _client_ip
from routes.scan import _validate_image_header
from services.pipeline import ScanPipeline, ScanResult
from services.price_service import PriceService


def _png_bytes(size=(10, 10)):
    buffer = io.BytesIO()
    Image.new("RGB", size, "white").save(buffer, format="PNG")
    return buffer.getvalue()


def test_request_body_limit_rejects_before_multipart_parsing():
    client = TestClient(app.app)
    response = client.post(
        "/scan",
        content=b"x" * 11_534_337,
        headers={"Content-Type": "image/jpeg"},
    )
    assert response.status_code == 413
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["cache-control"] == "no-store"


def test_health_response_does_not_expose_model_details():
    client = TestClient(app.app)
    response = client.get("/scan/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert response.json()["model_loaded"] is False
    assert response.json()["device"] == "unknown"


def test_image_header_limit_is_checked_before_decode():
    with pytest.raises(HTTPException) as raised:
        _validate_image_header(_png_bytes(), max_pixels=99)
    assert raised.value.status_code == 413


def test_optional_auth_does_not_swallow_authorization_failures(monkeypatch):
    request = Request(
        {
            "type": "http",
            "headers": [(b"authorization", b"Bearer invalid")],
            "client": ("127.0.0.1", 1234),
            "scheme": "http",
            "server": ("test", 80),
            "path": "/scan",
            "query_string": b"",
        }
    )

    def reject(*args, **kwargs):
        raise HTTPException(status_code=403, detail="Account is deactivated")

    monkeypatch.setattr(auth_module, "get_current_user", reject)
    with pytest.raises(HTTPException) as raised:
        auth_module.get_optional_user(request, Mock())
    assert raised.value.status_code == 403


def test_forwarded_chain_uses_rightmost_untrusted_address(monkeypatch):
    settings = auth_module.get_settings()
    monkeypatch.setattr(settings, "TRUSTED_PROXIES", "10.0.0.1", raising=False)
    request = Request(
        {
            "type": "http",
            "headers": [(b"x-forwarded-for", b"1.1.1.1, 2.2.2.2")],
            "client": ("10.0.0.1", 1234),
            "scheme": "http",
            "server": ("test", 80),
            "path": "/",
            "query_string": b"",
        }
    )
    assert _client_ip(request) == "2.2.2.2"


def test_price_values_reject_non_finite_and_negative_numbers():
    assert PriceService._coerce_price(float("nan")) is None
    assert PriceService._coerce_price(float("inf")) is None
    assert PriceService._coerce_price(-1) is None
    assert PriceService._coerce_price(4.25) == 4.25


def test_pipeline_skips_price_lookup_when_disabled():
    pipeline = ScanPipeline.__new__(ScanPipeline)
    pipeline.top_k = 5
    pipeline.localizer = Mock()
    pipeline.classifier = Mock()
    pipeline.ocr = Mock()
    pipeline.price_service = Mock()
    pipeline.localizer.localize.return_value = Mock(
        success=True,
        warped_card=np.zeros((10, 10, 3), dtype=np.uint8),
        confidence=1.0,
    )
    classification = Mock()
    classification.to_dict.return_value = [
        {"rank": 1, "class": "base1-4_Charizard", "confidence": 0.99}
    ]
    pipeline.classifier.classify.return_value = classification
    pipeline.ocr.extract.return_value = Mock(
        success=False,
        card_name=None,
        card_number=None,
    )
    pipeline.ocr.cross_reference.return_value = classification.to_dict()
    result = pipeline.scan(np.zeros((10, 10, 3), dtype=np.uint8), include_price=False)
    pipeline.price_service.get_price.assert_not_called()
    assert isinstance(result, ScanResult)
    assert result.price_usd is None


def test_safe_checkpoint_loader_fails_closed():
    from services.classifier import CardClassifier

    with pytest.raises(RuntimeError):
        CardClassifier._safe_torch_load(_png_bytes())
