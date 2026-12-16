"""Shared helpers for the v1 API."""

import logging
from decimal import Decimal

from django.conf import settings
from django.core.mail import send_mail

from customer.models import CU_CAMPUS_COORDS, CU_CAMPUS_ZONES

logger = logging.getLogger(__name__)


def safe_send_mail(subject: str, message: str, recipient_list, html_message: str | None = None):
    """Send an email without ever breaking the request flow."""
    if not recipient_list:
        return False
    try:
        send_mail(
            subject,
            message,
            settings.DEFAULT_FROM_EMAIL,
            recipient_list,
            fail_silently=True,
            html_message=html_message,
        )
        return True
    except Exception:  # pragma: no cover - defensive
        logger.exception("Failed to send email to %s", recipient_list)
        return False


def resolve_campus_coords(campus_zone: str = "", campus_block: str = ""):
    """Resolve coordinates strictly within Chandigarh University, Gharuan campus."""
    zone_q = (campus_zone or "").strip().lower()
    block_q = (campus_block or "").strip().lower()
    for zone in CU_CAMPUS_ZONES:
        if block_q and any(block_q in b.lower() or b.lower() in block_q for b in zone["blocks"]):
            return zone["lat"], zone["lng"]
        if zone_q and zone_q in zone["zone"].lower():
            return zone["lat"], zone["lng"]
    return CU_CAMPUS_COORDS


def to_float(value):
    if value is None:
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def to_decimal(value):
    return Decimal(str(value))


def file_url(file_field):
    if not file_field:
        return None
    try:
        return file_field.url
    except Exception:
        return None
