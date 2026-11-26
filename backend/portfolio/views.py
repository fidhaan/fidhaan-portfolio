from django.db.models import ProtectedError
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import Category, ContactMessage, Project, ProjectImage, Service, Stat
from .serializers import (
    CategorySerializer, ContactMessageSerializer, ProjectDetailSerializer,
    ProjectImageSerializer, ProjectListSerializer, ServiceSerializer, StatSerializer,
)


class LoginView(TokenObtainPairView):
    """JWT login, rate limited to slow down brute force."""
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"


class MeView(APIView):
    permission_classes = [IsAuthenticated, IsAdminUser]

    def get(self, request):
        from .profile import profile_data
        return Response(profile_data(request.user))


class ProjectViewSet(viewsets.ModelViewSet):
    """Public: list/retrieve published projects only.
    Staff: full CRUD, plus publish toggle and gallery management."""
    lookup_field = "slug"
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def _is_staff(self):
        u = self.request.user
        return bool(u and u.is_authenticated and u.is_staff)

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [AllowAny()]
        return [IsAuthenticated(), IsAdminUser()]

    def get_queryset(self):
        qs = Project.objects.select_related("category").prefetch_related("gallery")
        # Staff see drafts too: always on detail/write actions, and on the
        # list only when they ask for it with ?all=1 (the admin dashboard).
        sees_drafts = self._is_staff() and (
            self.action != "list" or self.request.query_params.get("all") == "1"
        )
        if not sees_drafts:
            qs = qs.filter(is_published=True)
        category = self.request.query_params.get("category")
        if category:
            qs = qs.filter(category__slug=category)
        return qs

    def get_serializer_class(self):
        return ProjectListSerializer if self.action == "list" else ProjectDetailSerializer

    @action(detail=True, methods=["post"])
    def toggle_publish(self, request, slug=None):
        project = self.get_object()
        project.is_published = not project.is_published
        project.save(update_fields=["is_published"])
        return Response(ProjectDetailSerializer(project, context={"request": request}).data)

    @action(detail=True, methods=["post"], url_path="gallery")
    def add_gallery(self, request, slug=None):
        project = self.get_object()
        serializer = ProjectImageSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        serializer.save(project=project)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["delete"], url_path=r"gallery/(?P<image_id>\d+)")
    def remove_gallery(self, request, slug=None, image_id=None):
        project = self.get_object()
        deleted, _ = ProjectImage.objects.filter(project=project, pk=image_id).delete()
        if not deleted:
            return Response(status=status.HTTP_404_NOT_FOUND)
        return Response(status=status.HTTP_204_NO_CONTENT)


class CategoryViewSet(viewsets.ModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [AllowAny()]
        return [IsAuthenticated(), IsAdminUser()]

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response(
                {"detail": "Category has projects. Move or delete them first."},
                status=status.HTTP_409_CONFLICT,
            )


class ContactView(viewsets.GenericViewSet):
    queryset = ContactMessage.objects.all()
    serializer_class = ContactMessageSerializer

    def get_permissions(self):
        if self.action == "create":
            return [AllowAny()]
        return [IsAuthenticated(), IsAdminUser()]

    def get_throttles(self):
        if self.action == "create":
            self.throttle_scope = "contact"
            return [ScopedRateThrottle()]
        return []

    def create(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({"detail": "Thanks, your message was sent."}, status=status.HTTP_201_CREATED)

    def list(self, request):
        return Response(self.get_serializer(self.get_queryset(), many=True).data)


class PublicReadAdminWriteViewSet(viewsets.ModelViewSet):
    """Anyone can read; only staff can create, edit or delete."""

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [AllowAny()]
        return [IsAuthenticated(), IsAdminUser()]


class ServiceViewSet(PublicReadAdminWriteViewSet):
    queryset = Service.objects.all()
    serializer_class = ServiceSerializer


class StatViewSet(PublicReadAdminWriteViewSet):
    queryset = Stat.objects.all()
    serializer_class = StatSerializer
