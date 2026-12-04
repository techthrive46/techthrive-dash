"""Creating accounts, shared by password sign-up and Google sign-in."""

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction

User = get_user_model()


def registration_open():
    """Sign-ups are open, or nobody has an account yet."""
    return settings.ALLOW_REGISTRATION or not User.objects.exists()


def create_account(email, password=None, **extra_fields):
    """Create an account that waits for an admin, and tell the admins.

    The very first account runs the workspace, so it is approved as an admin
    straight away. `password=None` gives the account an unusable password
    (Google-only accounts).
    """
    from notifications.services import notify_user_registered

    with transaction.atomic():
        if not User.objects.exists():
            return User.objects.create_user(
                email, password, status=User.Status.APPROVED, is_staff=True, **extra_fields
            )
        user = User.objects.create_user(
            email, password, status=User.Status.PENDING, is_active=False, **extra_fields
        )
        notify_user_registered(user)
    return user
