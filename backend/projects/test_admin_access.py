from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from canvases.models import Canvas
from docs.models import Doc
from kanban.models import Board, Card, Column

from .models import Milestone, Project

User = get_user_model()


class AdminAccessTests(APITestCase):
    """Admins can read what anyone creates, but not change it."""

    def setUp(self):
        self.admin = User.objects.create_user("admin@example.com", "pw-admin-123", is_staff=True)
        self.owner = User.objects.create_user("owner@example.com", "pw-owner-123")
        self.outsider = User.objects.create_user("out@example.com", "pw-out-123")
        self.project = Project.objects.create(user=self.owner, name="Launch")
        self.milestone = Milestone.objects.create(project=self.project, title="Ship")
        self.board = Board.objects.create(user=self.owner, title="Work")
        self.column = Column.objects.create(board=self.board, name="Extra", position=99)
        self.card = Card.objects.create(column=self.column, title="Ticket", position=0)
        self.doc = Doc.objects.create(user=self.owner, title="Notes")
        self.canvas = Canvas.objects.create(user=self.owner, title="Sketch")
        self.lists = {
            "/api/projects/": self.project,
            "/api/boards/": self.board,
            "/api/docs/": self.doc,
            "/api/canvases/": self.canvas,
        }
        project, board = f"/api/projects/{self.project.id}/", f"/api/boards/{self.board.id}/"
        self.card_url = f"/api/boards/cards/{self.card.id}/"
        self.nested = [
            f"{project}milestones/",
            f"{project}milestones/{self.milestone.id}/comments/",
            f"{project}phases/design/updates/",
            f"{board}columns/",
            self.card_url,
            f"{self.card_url}comments/",
        ]

    def ids(self, url, **params):
        return [item["id"] for item in self.client.get(url, params).json()["results"]]

    def test_admin_lists_everything_only_when_asked(self):
        self.client.force_authenticate(self.admin)
        for url, obj in self.lists.items():
            with self.subTest(url):
                self.assertEqual(self.ids(url), [])
                self.assertEqual(self.ids(url, scope="all"), [str(obj.id)])

    def test_admin_can_open_everything(self):
        self.client.force_authenticate(self.admin)
        for url in [*(f"{url}{obj.id}/" for url, obj in self.lists.items()), *self.nested]:
            with self.subTest(url):
                self.assertEqual(self.client.get(url).status_code, 200)

    def test_admin_cannot_change_or_delete_other_peoples_work(self):
        self.client.force_authenticate(self.admin)
        details = [f"{url}{obj.id}/" for url, obj in self.lists.items()]
        for url in [*details, self.card_url]:
            with self.subTest(url):
                # ?scope=all must not open up writes.
                response = self.client.patch(f"{url}?scope=all", {"title": "x"}, format="json")
                self.assertEqual(response.status_code, 404)
                self.assertEqual(self.client.delete(url).status_code, 404)
        comment = self.client.post(f"{self.card_url}comments/", {"body": "hi"}, format="json")
        self.assertEqual(comment.status_code, 404)

    def test_other_users_still_see_nothing(self):
        self.client.force_authenticate(self.outsider)
        for url, obj in self.lists.items():
            with self.subTest(url):
                self.assertEqual(self.ids(url, scope="all"), [])
                self.assertEqual(self.client.get(f"{url}{obj.id}/").status_code, 404)

    def test_can_edit_tells_owners_from_viewing_admins(self):
        for user, expected in ((self.owner, True), (self.admin, False)):
            self.client.force_authenticate(user)
            for url, obj in self.lists.items():
                with self.subTest(url, user=user.email):
                    data = self.client.get(f"{url}{obj.id}/").json()
                    self.assertEqual(data.get("can_edit", data["is_owner"]), expected)

    def test_admin_who_is_a_member_can_edit(self):
        self.project.members.add(self.admin)
        self.client.force_authenticate(self.admin)
        url = f"/api/projects/{self.project.id}/"
        self.assertTrue(self.client.get(url).json()["can_edit"])
        self.assertEqual(self.client.patch(url, {"name": "New"}, format="json").status_code, 200)
