import io
import shutil
import tempfile

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from PIL import Image
from rest_framework.test import APITestCase

from .models import Category, Project, Service, Stat

TMP_MEDIA = tempfile.mkdtemp()


def make_image(name="t.jpg"):
    buf = io.BytesIO()
    Image.new("RGB", (20, 20), "red").save(buf, "JPEG")
    return SimpleUploadedFile(name, buf.getvalue(), content_type="image/jpeg")


@override_settings(MEDIA_ROOT=TMP_MEDIA)
class PortfolioApiTests(APITestCase):
    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(TMP_MEDIA, ignore_errors=True)

    def setUp(self):
        cache.clear()  # reset rate-limit counters so tests don't throttle each other
        User = get_user_model()
        self.admin = User.objects.create_user("boss", password="pw-12345-x", is_staff=True)
        self.plain = User.objects.create_user("user", password="pw-12345-x")
        self.cat = Category.objects.create(name="Web")
        self.pub = Project.objects.create(
            title="Live One", summary="s", description="d", category=self.cat,
            cover_image=make_image(), is_published=True)
        self.draft = Project.objects.create(
            title="Draft One", summary="s", description="d", category=self.cat,
            cover_image=make_image(), is_published=False)

    def login(self, username="boss"):
        r = self.client.post("/api/auth/login/", {"username": username, "password": "pw-12345-x"})
        self.assertEqual(r.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {r.data['access']}")

    def test_public_list_hides_drafts(self):
        r = self.client.get("/api/projects/")
        self.assertEqual([p["slug"] for p in r.data], ["live-one"])

    def test_image_urls_are_relative(self):
        r = self.client.get("/api/projects/")
        self.assertTrue(r.data[0]["cover_image"].startswith("/media/"))

    def test_public_cannot_see_draft_detail_or_use_all_flag(self):
        self.assertEqual(self.client.get("/api/projects/draft-one/").status_code, 404)
        r = self.client.get("/api/projects/?all=1")
        self.assertEqual(len(r.data), 1)

    def test_public_cannot_write(self):
        r = self.client.post("/api/projects/", {"title": "x"})
        self.assertEqual(r.status_code, 401)

    def test_non_staff_forbidden(self):
        self.login("user")
        self.assertEqual(self.client.post("/api/projects/", {"title": "x"}).status_code, 403)

    def test_bad_login_rejected(self):
        r = self.client.post("/api/auth/login/", {"username": "boss", "password": "nope"})
        self.assertEqual(r.status_code, 401)

    def test_admin_create_edit_toggle_delete(self):
        self.login()
        r = self.client.post("/api/projects/", {
            "title": "Brand New", "summary": "sum", "description": "desc",
            "category": self.cat.id, "cover_image": make_image(), "is_published": "false",
        }, format="multipart")
        self.assertEqual(r.status_code, 201, r.data)
        slug = r.data["slug"]
        self.assertEqual(self.client.get(f"/api/projects/{slug}/").status_code, 200)

        self.client.credentials()  # anonymous: draft is invisible
        self.assertEqual(self.client.get(f"/api/projects/{slug}/").status_code, 404)

        self.login()
        r = self.client.post(f"/api/projects/{slug}/toggle_publish/")
        self.assertTrue(r.data["is_published"])
        self.client.credentials()
        self.assertEqual(self.client.get(f"/api/projects/{slug}/").status_code, 200)  # appears publicly

        self.login()
        r = self.client.patch(f"/api/projects/{slug}/", {"title": "Renamed"}, format="multipart")
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(r.data["title"], "Renamed")
        self.assertEqual(self.client.delete(f"/api/projects/{slug}/").status_code, 204)

    def test_admin_list_all_includes_drafts(self):
        self.login()
        r = self.client.get("/api/projects/?all=1")
        self.assertEqual(len(r.data), 2)

    def test_gallery_upload_and_remove(self):
        self.login()
        r = self.client.post("/api/projects/live-one/gallery/", {"image": make_image()}, format="multipart")
        self.assertEqual(r.status_code, 201)
        r2 = self.client.delete(f"/api/projects/live-one/gallery/{r.data['id']}/")
        self.assertEqual(r2.status_code, 204)

    def test_category_with_projects_cannot_be_deleted(self):
        self.login()
        self.assertEqual(self.client.delete(f"/api/categories/{self.cat.id}/").status_code, 409)

    def test_contact_form_public_but_inbox_private(self):
        r = self.client.post("/api/contact/", {"name": "A", "email": "a@b.co", "message": "hi"})
        self.assertEqual(r.status_code, 201)
        self.assertEqual(self.client.get("/api/contact/").status_code, 401)
        self.login()
        self.assertEqual(len(self.client.get("/api/contact/").data), 1)

    def test_logout_blacklists_refresh_token(self):
        r = self.client.post("/api/auth/login/", {"username": "boss", "password": "pw-12345-x"})
        out = self.client.post("/api/auth/logout/", {"refresh": r.data["refresh"]})
        self.assertEqual(out.status_code, 200)
        again = self.client.post("/api/auth/refresh/", {"refresh": r.data["refresh"]})
        self.assertEqual(again.status_code, 401)

    def test_services_public_read_admin_write_ordered(self):
        Service.objects.create(title="B", description="d", order=2)
        Service.objects.create(title="A", description="d", order=1)
        self.assertEqual([s["title"] for s in self.client.get("/api/services/").data], ["A", "B"])
        self.assertEqual(self.client.post("/api/services/", {"title": "x", "description": "y"}).status_code, 401)
        self.login("user")
        self.assertEqual(self.client.post("/api/services/", {"title": "x", "description": "y"}).status_code, 403)
        self.login()
        r = self.client.post("/api/services/", {"title": "C", "description": "d"}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        sid = r.data["id"]
        self.assertEqual(self.client.patch(f"/api/services/{sid}/", {"title": "C2"}, format="json").data["title"], "C2")
        self.assertEqual(self.client.delete(f"/api/services/{sid}/").status_code, 204)

    def test_stats_public_read_admin_write(self):
        self.assertEqual(self.client.get("/api/stats/").status_code, 200)
        self.assertEqual(self.client.post("/api/stats/", {"value": 5, "label": "x"}).status_code, 401)
        self.login()
        r = self.client.post("/api/stats/", {"value": 5, "suffix": "+", "label": "Projects built"}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(self.client.get("/api/stats/").data[0]["suffix"], "+")
        bad = self.client.post("/api/stats/", {"value": -1, "label": "x"}, format="json")
        self.assertEqual(bad.status_code, 400)
        self.assertEqual(self.client.delete(f"/api/stats/{r.data['id']}/").status_code, 204)
