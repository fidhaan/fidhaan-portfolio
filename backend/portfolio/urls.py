from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenBlacklistView, TokenRefreshView
from .profile import ProfileView, RequestOtpView, VerifyOtpView
from .site import SiteSettingsView
from .views import (
    CategoryViewSet, ContactView, LoginView, MeView, ProjectViewSet, ServiceViewSet, StatViewSet,
)

router = DefaultRouter()
router.register("projects", ProjectViewSet, basename="project")
router.register("categories", CategoryViewSet, basename="category")
router.register("services", ServiceViewSet, basename="service")
router.register("stats", StatViewSet, basename="stat")
router.register("contact", ContactView, basename="contact")

urlpatterns = [
    path("auth/login/", LoginView.as_view()),
    path("auth/refresh/", TokenRefreshView.as_view()),
    path("auth/logout/", TokenBlacklistView.as_view()),
    path("auth/me/", MeView.as_view()),
    path("auth/profile/", ProfileView.as_view()),
    path("auth/profile/request-otp/", RequestOtpView.as_view()),
    path("auth/profile/verify-otp/", VerifyOtpView.as_view()),
    path("site/", SiteSettingsView.as_view()),
    path("", include(router.urls)),
]
