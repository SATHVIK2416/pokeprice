import pytest
from typing import Generator
from unittest.mock import Mock
import numpy as np
import cv2

# Adjust these imports according to your actual project structure
# from fastapi.testclient import TestClient
# from sqlalchemy.orm import Session
# from models.user import User
# from models.card import Card

@pytest.fixture
def test_client() -> Generator: # Replace Generator with Generator[TestClient, None, None]
    """FastAPI TestClient with test database."""
    # client = TestClient(app)
    # yield client
    yield Mock()

@pytest.fixture
def test_db() -> Generator: # Replace Generator with Generator[Session, None, None]
    """Test database session with rollback."""
    yield Mock()

@pytest.fixture
def valid_token() -> str:
    """Mock valid Clerk JWT token."""
    return "mock_valid_token_string"

@pytest.fixture
def invalid_token() -> str:
    """Mock invalid/expired JWT token."""
    return "mock_invalid_token_string"

@pytest.fixture
def sample_card_image() -> np.ndarray:
    """Generate a synthetic card-like image for testing."""
    # Create a green rectangle (simulating a card)
    image = np.zeros((1000, 800, 3), dtype=np.uint8)
    cv2.rectangle(image, (100, 100), (700, 900), (0, 255, 0), -1)
    return image

@pytest.fixture
def sample_card_image_bytes(sample_card_image: np.ndarray) -> bytes:
    """Return image as bytes (e.g., jpeg format) for multipart uploads."""
    success, encoded_image = cv2.imencode('.jpg', sample_card_image)
    return encoded_image.tobytes()

@pytest.fixture
def mock_classifier():
    """Mock CardClassifier for unit tests."""
    mock = Mock()
    mock.classify.return_value = {"success": True, "predictions": [{"class_name": "Pikachu", "confidence": 0.99, "rank": 1}]}
    return mock

@pytest.fixture
def mock_ocr_verifier():
    """Mock OCRVerifier for unit tests."""
    mock = Mock()
    mock.verify.return_value = {"success": True, "name": "Pikachu", "card_number": "25/102"}
    return mock

@pytest.fixture
def mock_price_service():
    """Mock PriceService for unit tests."""
    mock = Mock()
    mock.get_price.return_value = {"market_usd": 10.50, "currency": "USD"}
    return mock

@pytest.fixture
def test_user(test_db):
    """Create a test user in the database."""
    # user = User(clerk_id="test_user_id", email="test@example.com")
    # test_db.add(user)
    # test_db.commit()
    # return user
    pass

@pytest.fixture
def test_card(test_db):
    """Create a test card in the database."""
    pass

@pytest.fixture
def mock_clerk_client():
    """Mock Clerk client for authentication tests."""
    mock_client = Mock()
    mock_auth_response = Mock()
    mock_auth_response.is_signed_in = True
    mock_auth_response.payload = {"sub": "test_user_123"}
    mock_client.authenticate_request.return_value = mock_auth_response

    mock_user = Mock()
    mock_user.email_addresses = [Mock(email_address="test@example.com")]
    mock_user.first_name = "Test"
    mock_user.username = "testuser"
    mock_user.image_url = "https://example.com/avatar.jpg"
    mock_client.users.get.return_value = mock_user

    return mock_client
