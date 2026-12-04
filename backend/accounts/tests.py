from unittest import mock

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import override_settings
from rest_framework.test import APITestCase

from notifications.models import Notification

User = get_user_model()

PASSWORD = "pw-correct-horse-42"


@override_settings(ALLOW_REGISTRATION=True)
class SignUpApprovalTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user("admin@techthrivehq.com", PASSWORD, is_staff=True)
        self.teammate = User.objects.create_user("teammate@example.com", PASSWORD)

    def register(self, email="new@example.com"):
        return self.client.post("/api/auth/register/", {"email": email, "password": PASSWORD})

    def login(self, email="new@example.com", password=PASSWORD):
        return self.client.post("/api/auth/login/", {"email": email, "password": password})

    def review(self, user, new_status, as_user=None):
        self.client.force_authenticate(as_user or self.admin)
        response = self.client.post(f"/api/auth/admin/users/{user.pk}/review/", {"status": new_status})
        self.client.force_authenticate(None)
        return response

    def test_sign_up_waits_for_approval_and_notifies_admins(self):
        response = self.register()
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["status"], "pending")

        user = User.objects.get(email="new@example.com")
        self.assertFalse(user.is_active)

        notifications = Notification.objects.filter(kind=Notification.Kind.USER_REGISTERED)
        self.assertEqual([n.recipient for n in notifications], [self.admin])
        self.assertEqual(notifications[0].actor, user)

    def test_pending_account_cannot_sign_in_and_is_told_why(self):
        self.register()
        response = self.login()
        self.assertEqual(response.status_code, 401)
        self.assertIn("waiting for an admin", response.json()["detail"])
        self.assertEqual(response.json()["code"], "account_pending")

    def test_wrong_password_does_not_reveal_the_account(self):
        self.register()
        response = self.login(password="not-the-password")
        self.assertEqual(response.status_code, 401)
        self.assertNotIn("waiting", response.json()["detail"])

    def test_approved_account_can_sign_in(self):
        self.register()
        user = User.objects.get(email="new@example.com")
        response = self.review(user, "approved")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["reviewed_by"]["email"], self.admin.email)
        self.assertEqual(self.login().status_code, 200)

    def test_rejected_account_is_told_and_cut_off(self):
        self.register()
        user = User.objects.get(email="new@example.com")
        self.review(user, "approved")
        access = self.login().json()["access"]

        self.review(user, "rejected")
        self.assertIn("wasn't approved", self.login().json()["detail"])
        # Tokens issued before the rejection stop working too.
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 401)

    def test_only_admins_can_list_and_review(self):
        self.register()
        user = User.objects.get(email="new@example.com")
        self.client.force_authenticate(self.teammate)
        self.assertEqual(self.client.get("/api/auth/admin/users/").status_code, 403)
        self.assertEqual(self.review(user, "approved", as_user=self.teammate).status_code, 403)

    def test_list_shows_pending_first_with_counts(self):
        self.register()
        self.client.force_authenticate(self.admin)
        data = self.client.get("/api/auth/admin/users/").json()
        self.assertEqual(data["results"][0]["email"], "new@example.com")
        self.assertEqual(data["counts"], {"pending": 1, "approved": 2, "rejected": 0})

        pending = self.client.get("/api/auth/admin/users/", {"status": "pending"}).json()
        self.assertEqual([u["email"] for u in pending["results"]], ["new@example.com"])
        self.assertEqual(self.client.get("/api/auth/admin/users/", {"status": "x"}).status_code, 400)

    def test_admins_cannot_lock_out_themselves_or_other_admins(self):
        other_admin = User.objects.create_user("other@techthrivehq.com", PASSWORD, is_staff=True)
        self.assertEqual(self.review(self.admin, "rejected").status_code, 400)
        self.assertEqual(self.review(other_admin, "rejected").status_code, 400)

    def test_me_says_who_is_an_admin(self):
        self.client.force_authenticate(self.admin)
        self.assertTrue(self.client.get("/api/auth/me/").json()["is_staff"])
        self.client.force_authenticate(self.teammate)
        self.assertFalse(self.client.get("/api/auth/me/").json()["is_staff"])

    def test_pending_accounts_cannot_be_found_or_added_to_projects(self):
        self.register()
        self.client.force_authenticate(self.teammate)
        self.assertEqual(self.client.get("/api/auth/users/", {"q": "new@"}).json(), [])


class FirstAccountTests(APITestCase):
    def test_first_account_on_an_empty_workspace_is_the_admin(self):
        response = self.client.post(
            "/api/auth/register/", {"email": "founder@example.com", "password": PASSWORD}
        )
        self.assertEqual(response.json()["status"], "approved")
        self.assertTrue(User.objects.get(email="founder@example.com").is_staff)


class GrantAdminCommandTests(APITestCase):
    def test_grant_and_revoke(self):
        user = User.objects.create_user("lead@example.com", PASSWORD)
        call_command("grant_admin", "LEAD@example.com", stdout=None)
        user.refresh_from_db()
        self.assertTrue(user.is_staff)
        call_command("grant_admin", "lead@example.com", "--revoke", stdout=None)
        user.refresh_from_db()
        self.assertFalse(user.is_staff)


GOOGLE_CLIENT_ID = "test-client.apps.googleusercontent.com"


def google_claims(sub="google-123", email="new@example.com", email_verified=True):
    return {"sub": sub, "email": email, "email_verified": email_verified, "aud": GOOGLE_CLIENT_ID}


@override_settings(ALLOW_REGISTRATION=True, GOOGLE_CLIENT_ID=GOOGLE_CLIENT_ID)
class GoogleSignInTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user("admin@techthrivehq.com", PASSWORD, is_staff=True)
        patcher = mock.patch("google.oauth2.id_token.verify_oauth2_token")
        self.verify = patcher.start()
        self.addCleanup(patcher.stop)
        self.verify.return_value = google_claims()

    def sign_in(self, **claims):
        if claims:
            self.verify.return_value = google_claims(**claims)
        return self.client.post("/api/auth/google/", {"credential": "id-token"})

    def registration_notifications(self):
        return Notification.objects.filter(kind=Notification.Kind.USER_REGISTERED)

    def test_checks_the_token_was_issued_for_our_client(self):
        self.sign_in()
        self.assertEqual(self.verify.call_args.kwargs["audience"], GOOGLE_CLIENT_ID)
        self.assertEqual(self.verify.call_args.args[0], "id-token")

    def test_new_google_user_waits_for_approval_and_admins_hear_once(self):
        response = self.sign_in()
        self.assertEqual(response.status_code, 403)
        self.assertIn("waiting for an admin", response.json()["detail"])
        self.assertEqual(response.json()["code"], "account_pending")

        user = User.objects.get(email="new@example.com")
        self.assertEqual(user.status, User.Status.PENDING)
        self.assertFalse(user.is_active)
        self.assertEqual(user.google_sub, "google-123")
        self.assertFalse(user.has_usable_password())
        self.assertEqual([n.recipient for n in self.registration_notifications()], [self.admin])

        # Trying again doesn't create a second account or notify again.
        self.assertEqual(self.sign_in().status_code, 403)
        self.assertEqual(User.objects.filter(email="new@example.com").count(), 1)
        self.assertEqual(self.registration_notifications().count(), 1)

    def test_approved_google_user_gets_tokens(self):
        self.sign_in()
        User.objects.filter(email="new@example.com").update(status=User.Status.APPROVED, is_active=True)
        response = self.sign_in()
        self.assertEqual(response.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.json()['access']}")
        self.assertEqual(self.client.get("/api/auth/me/").json()["email"], "new@example.com")

    def test_rejected_google_user_is_told(self):
        self.sign_in()
        User.objects.filter(email="new@example.com").update(status=User.Status.REJECTED)
        response = self.sign_in()
        self.assertEqual(response.status_code, 403)
        self.assertIn("wasn't approved", response.json()["detail"])
        self.assertEqual(response.json()["code"], "account_rejected")

    def test_links_an_existing_password_account_by_verified_email(self):
        teammate = User.objects.create_user("teammate@example.com", PASSWORD)
        response = self.sign_in(sub="google-tm", email="Teammate@Example.com")
        self.assertEqual(response.status_code, 200)
        teammate.refresh_from_db()
        self.assertEqual(teammate.google_sub, "google-tm")
        self.assertTrue(teammate.check_password(PASSWORD))
        self.assertEqual(User.objects.filter(email__iexact="teammate@example.com").count(), 1)

    def test_linking_keeps_a_pending_account_pending(self):
        self.client.post("/api/auth/register/", {"email": "new@example.com", "password": PASSWORD})
        self.assertEqual(self.sign_in().status_code, 403)
        self.assertEqual(self.registration_notifications().count(), 1)

    def test_matches_by_google_account_after_its_email_changes(self):
        user = User.objects.create_user("old@example.com", PASSWORD, google_sub="google-123")
        response = self.sign_in(email="renamed@example.com")
        self.assertEqual(response.status_code, 200)
        self.assertFalse(User.objects.filter(email="renamed@example.com").exists())
        self.assertEqual(User.objects.get(google_sub="google-123"), user)

    def test_email_linked_to_another_google_account_is_refused(self):
        User.objects.create_user("new@example.com", PASSWORD, google_sub="someone-else")
        self.assertEqual(self.sign_in().status_code, 403)

    def test_unverified_email_is_refused(self):
        response = self.sign_in(email_verified=False)
        self.assertEqual(response.status_code, 403)
        self.assertFalse(User.objects.filter(email="new@example.com").exists())

    def test_invalid_token_is_refused(self):
        self.verify.side_effect = ValueError("Token has wrong audience")
        response = self.sign_in()
        self.assertEqual(response.status_code, 403)
        self.assertFalse(User.objects.filter(email="new@example.com").exists())

    def test_closed_registration_still_lets_existing_accounts_in(self):
        User.objects.create_user("teammate@example.com", PASSWORD)
        with override_settings(ALLOW_REGISTRATION=False):
            self.assertEqual(self.sign_in().status_code, 403)
            self.assertFalse(User.objects.filter(email="new@example.com").exists())
            self.assertEqual(self.sign_in(email="teammate@example.com").status_code, 200)

    def test_off_without_a_client_id(self):
        with override_settings(GOOGLE_CLIENT_ID=""):
            self.assertEqual(self.sign_in().status_code, 404)
        self.verify.assert_not_called()

    def test_stale_bearer_token_does_not_block_sign_in(self):
        User.objects.create_user("new@example.com", PASSWORD)
        self.client.credentials(HTTP_AUTHORIZATION="Bearer expired-garbage")
        self.assertEqual(self.sign_in().status_code, 200)

    def test_users_page_shows_how_each_account_signs_in(self):
        User.objects.create_user("both@example.com", PASSWORD, google_sub="g-both")
        User.objects.create_user("google@example.com", None, google_sub="g-only")
        self.client.force_authenticate(self.admin)
        methods = {
            u["email"]: u["auth_methods"]
            for u in self.client.get("/api/auth/admin/users/").json()["results"]
        }
        self.assertEqual(methods["both@example.com"], ["password", "google"])
        self.assertEqual(methods["google@example.com"], ["google"])
        self.assertEqual(methods["admin@techthrivehq.com"], ["password"])


@override_settings(ALLOW_REGISTRATION=False, GOOGLE_CLIENT_ID=GOOGLE_CLIENT_ID)
class FirstGoogleAccountTests(APITestCase):
    @mock.patch("google.oauth2.id_token.verify_oauth2_token", return_value=google_claims(email="founder@example.com"))
    def test_first_account_on_an_empty_workspace_is_the_admin(self, _verify):
        response = self.client.post("/api/auth/google/", {"credential": "id-token"})
        self.assertEqual(response.status_code, 200)
        user = User.objects.get(email="founder@example.com")
        self.assertTrue(user.is_staff)
        self.assertEqual(user.status, User.Status.APPROVED)
