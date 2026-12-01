"""
Test donor consent metadata mapping for payment routes.
Tests that camelCase frontend fields correctly map to snake_case backend/Stripe metadata.
Run from backend/: python -m pytest tests/test_payment_consent.py -v
"""
import sys
from pathlib import Path
from unittest.mock import Mock, patch

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "app"))

from routers.payment import CreateSessionBody, DonorConsent, CheckoutItem  # noqa: E402


@pytest.fixture
def mock_stripe_session():
	"""Mock Stripe checkout session response."""
	with patch("routers.payment.stripe.checkout.Session.create") as mock_create:
		mock_session = Mock()
		mock_session.url = "https://checkout.stripe.com/test-session"
		mock_create.return_value = mock_session
		yield mock_create


@pytest.fixture
def mock_settings():
	"""Mock settings dependency."""
	settings = Mock()
	settings.stripe_secret_key = "sk_test_mock"
	settings.frontend_url = "https://example.com"
	return settings


def test_one_time_consent_with_camelcase_fields(mock_stripe_session, mock_settings):
	"""Test that consent with display name records public_listing=true."""
	from routers.payment import create_payment_session
	
	# Frontend sends camelCase fields (after route mapping)
	body = CreateSessionBody(
		items={"s": CheckoutItem(quantity=1)},
		donor_consent=DonorConsent(
			public_listing=True,
			display_name="Test User",
			affiliation="Test Corp"
		)
	)
	
	# Mock async context
	import asyncio
	asyncio.run(_test_session_metadata(body, mock_settings, mock_stripe_session, "payment"))


def test_subscription_consent_with_camelcase_fields(mock_stripe_session, mock_settings):
	"""Test subscription path also records consent correctly."""
	from routers.payment import create_subscription_session
	
	body = CreateSessionBody(
		items={"s": CheckoutItem(quantity=1)},
		donor_consent=DonorConsent(
			public_listing=True,
			display_name="Test Subscriber",
			affiliation=""  # Empty affiliation should be omitted
		)
	)
	
	import asyncio
	asyncio.run(_test_session_metadata(body, mock_settings, mock_stripe_session, "subscription"))


def test_empty_display_name_records_no_consent(mock_stripe_session, mock_settings):
	"""Test that empty display_name results in public_listing=false."""
	from routers.payment import create_payment_session
	
	# Checkbox ticked but name is empty/whitespace
	body = CreateSessionBody(
		items={"s": CheckoutItem(quantity=1)},
		donor_consent=DonorConsent(
			public_listing=True,
			display_name="   ",  # Whitespace only
			affiliation="Test Corp"
		)
	)
	
	import asyncio
	result = asyncio.run(create_payment_session(body, mock_settings))
	
	# Should record as no consent
	call_kwargs = mock_stripe_session.call_args[1]
	assert call_kwargs["metadata"]["public_listing"] == "false"
	assert "display_name" not in call_kwargs["metadata"]
	assert result["url"] == "https://checkout.stripe.com/test-session"


def test_no_consent_when_checkbox_unchecked(mock_stripe_session, mock_settings):
	"""Test that unchecked consent records public_listing=false."""
	from routers.payment import create_payment_session
	
	# No donor_consent or public_listing=False
	body = CreateSessionBody(
		items={"s": CheckoutItem(quantity=1)},
		donor_consent=None
	)
	
	import asyncio
	result = asyncio.run(create_payment_session(body, mock_settings))
	
	call_kwargs = mock_stripe_session.call_args[1]
	assert call_kwargs["metadata"]["public_listing"] == "false"
	assert "display_name" not in call_kwargs["metadata"]


def test_placeholder_policy_version_prevents_consent(mock_stripe_session, mock_settings):
	"""Test that placeholder PRIVACY_POLICY_VERSION prevents consent recording."""
	from routers.payment import create_payment_session
	import routers.payment as payment_module
	
	# Save original and set placeholder
	original_version = payment_module.PRIVACY_POLICY_VERSION
	payment_module.PRIVACY_POLICY_VERSION = "2026-MM-DD"
	
	try:
		# Consent provided but policy version is placeholder
		body = CreateSessionBody(
			items={"s": CheckoutItem(quantity=1)},
			donor_consent=DonorConsent(
				public_listing=True,
				display_name="Test User",
				affiliation="Test Corp"
			)
		)
		
		import asyncio
		result = asyncio.run(create_payment_session(body, mock_settings))
		
		# Should record NO consent due to invalid policy version
		call_kwargs = mock_stripe_session.call_args[1]
		assert call_kwargs["metadata"]["public_listing"] == "false"
		assert "display_name" not in call_kwargs["metadata"]
		assert "affiliation" not in call_kwargs["metadata"]
		assert "consent_ts" not in call_kwargs["metadata"]
		assert "policy_version" not in call_kwargs["metadata"]
	finally:
		payment_module.PRIVACY_POLICY_VERSION = original_version


def test_invalid_policy_version_prevents_consent(mock_stripe_session, mock_settings):
	"""Test that invalid PRIVACY_POLICY_VERSION format prevents consent recording."""
	from routers.payment import create_payment_session
	import routers.payment as payment_module
	
	# Save original and set invalid format
	original_version = payment_module.PRIVACY_POLICY_VERSION
	payment_module.PRIVACY_POLICY_VERSION = "2026/12/01"  # Wrong format
	
	try:
		body = CreateSessionBody(
			items={"s": CheckoutItem(quantity=1)},
			donor_consent=DonorConsent(
				public_listing=True,
				display_name="Test User"
			)
		)
		
		import asyncio
		result = asyncio.run(create_payment_session(body, mock_settings))
		
		# Should record NO consent due to invalid format
		call_kwargs = mock_stripe_session.call_args[1]
		assert call_kwargs["metadata"]["public_listing"] == "false"
		assert "display_name" not in call_kwargs["metadata"]
	finally:
		payment_module.PRIVACY_POLICY_VERSION = original_version


def test_valid_policy_version_records_consent(mock_stripe_session, mock_settings):
	"""Test that valid PRIVACY_POLICY_VERSION allows consent recording."""
	from routers.payment import create_payment_session
	import routers.payment as payment_module
	
	# Save original and set valid date
	original_version = payment_module.PRIVACY_POLICY_VERSION
	payment_module.PRIVACY_POLICY_VERSION = "2026-12-15"
	
	try:
		body = CreateSessionBody(
			items={"s": CheckoutItem(quantity=1)},
			donor_consent=DonorConsent(
				public_listing=True,
				display_name="Test User",
				affiliation="Test Corp"
			)
		)
		
		import asyncio
		result = asyncio.run(create_payment_session(body, mock_settings))
		
		# Should record consent with valid policy version
		call_kwargs = mock_stripe_session.call_args[1]
		assert call_kwargs["metadata"]["public_listing"] == "true"
		assert call_kwargs["metadata"]["display_name"] == "Test User"
		assert call_kwargs["metadata"]["affiliation"] == "Test Corp"
		assert call_kwargs["metadata"]["policy_version"] == "2026-12-15"
		assert "consent_ts" in call_kwargs["metadata"]
	finally:
		payment_module.PRIVACY_POLICY_VERSION = original_version


async def _test_session_metadata(body, settings, mock_create, session_type):
	"""Helper to test metadata for both session types."""
	if session_type == "payment":
		from routers.payment import create_payment_session
		result = await create_payment_session(body, settings)
	else:
		from routers.payment import create_subscription_session
		result = await create_subscription_session(body, settings)
	
	# Verify Stripe was called with correct metadata
	call_kwargs = mock_create.call_args[1]
	metadata = call_kwargs["metadata"]
	
	# Check consent was recorded
	assert metadata["public_listing"] == "true"
	assert metadata["display_name"] == body.donor_consent.display_name.strip()
	
	# Affiliation only included if non-empty
	if body.donor_consent.affiliation and body.donor_consent.affiliation.strip():
		assert metadata["affiliation"] == body.donor_consent.affiliation.strip()
	else:
		assert "affiliation" not in metadata
	
	# Timestamp and version should be present
	assert "consent_ts" in metadata
	assert "policy_version" in metadata
	
	# For subscriptions, check subscription_data metadata too
	if session_type == "subscription":
		sub_metadata = call_kwargs["subscription_data"]["metadata"]
		assert sub_metadata["public_listing"] == "true"
		assert sub_metadata["display_name"] == body.donor_consent.display_name.strip()
	
	assert result["url"] == "https://checkout.stripe.com/test-session"
