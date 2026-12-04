import logging

from django.conf import settings
from django.contrib.auth import get_user_model
from rest_framework import exceptions, serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .signup import create_account, registration_open

logger = logging.getLogger(__name__)

User = get_user_model()

PENDING_MESSAGE = "Your account is waiting for an admin to approve it."
REJECTED_MESSAGE = "Your registration wasn't approved. Contact the ArsThrive team if this is a mistake."


class EmailTokenObtainPairSerializer(TokenObtainPairSerializer):
    username_field = User.EMAIL_FIELD

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["email"] = user.email
        return token

    def validate(self, attrs):
        try:
            return super().validate(attrs)
        except exceptions.AuthenticationFailed:
            # Inactive accounts fail like a wrong password. Say why, but only
            # to someone who knows the password, so nobody can probe which
            # emails have signed up.
            user = User.objects.filter(email__iexact=attrs.get(self.username_field, "")).first()
            if user is not None and not user.is_active and user.check_password(attrs.get("password", "")):
                # `code` goes in the body so the client can show the right screen.
                if user.status == User.Status.PENDING:
                    raise exceptions.AuthenticationFailed(
                        {"detail": PENDING_MESSAGE, "code": "account_pending"}
                    )
                if user.status == User.Status.REJECTED:
                    raise exceptions.AuthenticationFailed(
                        {"detail": REJECTED_MESSAGE, "code": "account_rejected"}
                    )
            raise


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ("id", "email", "password", "status")
        read_only_fields = ("status",)

    def validate(self, attrs):
        if not registration_open():
            raise serializers.ValidationError("Registration is disabled.")
        return attrs

    def create(self, validated_data):
        return create_account(**validated_data)


class AccountNotActive(exceptions.PermissionDenied):
    """A proven identity whose account is pending or rejected.

    The body carries `code` too, so the client can tell "pending" apart.
    """

    def __init__(self, message, code):
        super().__init__({"detail": message, "code": code})


def verify_google_credential(credential):
    """Check a Google Identity Services ID token and return its claims.

    Verifies the signature against Google's keys, the issuer, the expiry and
    that the token was issued for our client ID.
    """
    from google.auth.exceptions import GoogleAuthError
    from google.auth.transport.requests import Request
    from google.oauth2 import id_token

    try:
        return id_token.verify_oauth2_token(credential, Request(), audience=settings.GOOGLE_CLIENT_ID)
    except ValueError as exc:
        logger.info("Rejected Google credential: %s", exc)
        raise exceptions.AuthenticationFailed("Google sign-in failed. Try again.", code="google_invalid")
    except GoogleAuthError:
        logger.exception("Couldn't verify a Google credential")
        raise exceptions.AuthenticationFailed(
            "Couldn't reach Google to check your sign-in. Try again.", code="google_unavailable"
        )


class GoogleLoginSerializer(serializers.Serializer):
    """Sign in, or sign up, with a Google ID token.

    Approved accounts get the same token pair as password login. Anyone else
    gets 403 saying why: Google has proven they own the email, so saying it's
    pending doesn't let anyone probe which emails have signed up.
    """

    credential = serializers.CharField(write_only=True)

    def validate(self, attrs):
        claims = verify_google_credential(attrs["credential"])
        if not claims.get("email_verified") or not claims.get("email"):
            raise exceptions.AuthenticationFailed(
                "Your Google account's email isn't verified.", code="google_unverified"
            )

        user = self.find_or_create_user(claims["sub"], claims["email"])
        if not user.is_active:
            if user.status == User.Status.REJECTED:
                raise AccountNotActive(REJECTED_MESSAGE, code="account_rejected")
            raise AccountNotActive(PENDING_MESSAGE, code="account_pending")

        refresh = EmailTokenObtainPairSerializer.get_token(user)
        return {"refresh": str(refresh), "access": str(refresh.access_token)}

    def find_or_create_user(self, sub, email):
        user = User.objects.filter(google_sub=sub).first()
        if user is not None:
            return user

        user = User.objects.filter(email__iexact=email).first()
        if user is not None:
            # An existing account (e.g. one with a password) with the same
            # verified email: link it. Its approval status is unchanged.
            if user.google_sub:
                raise exceptions.AuthenticationFailed(
                    "This email is linked to a different Google account.", code="google_conflict"
                )
            user.google_sub = sub
            user.save(update_fields=["google_sub"])
            return user

        if not registration_open():
            raise exceptions.PermissionDenied("Registration is disabled.", code="registration_closed")
        return create_account(email, google_sub=sub)


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "email")


class CurrentUserSerializer(serializers.ModelSerializer):
    """The signed-in user. `is_staff` decides who can review sign-ups."""

    class Meta:
        model = User
        fields = ("id", "email", "is_staff")


class ManagedUserSerializer(serializers.ModelSerializer):
    """An account as admins see it on the users page."""

    reviewed_by = UserSerializer(read_only=True)
    auth_methods = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id",
            "email",
            "status",
            "is_staff",
            "date_joined",
            "last_login",
            "reviewed_by",
            "reviewed_at",
            "auth_methods",
        )

    def get_auth_methods(self, user):
        """How the account can sign in: "password", "google", or both."""
        methods = []
        if user.has_usable_password():
            methods.append("password")
        if user.google_sub:
            methods.append("google")
        return methods


class ReviewUserSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=[User.Status.APPROVED, User.Status.REJECTED])
