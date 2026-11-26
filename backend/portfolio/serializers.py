from rest_framework import serializers

from .models import Category, ContactMessage, Project, ProjectImage, Service, Stat

MAX_IMAGE_BYTES = 5 * 1024 * 1024


class RelativeImageField(serializers.ImageField):
    """Serve /media/... paths so URLs work behind any host or reverse proxy."""

    def to_representation(self, value):
        return value.url if value else None


def validate_image(file):
    if file.size > MAX_IMAGE_BYTES:
        raise serializers.ValidationError("Image must be 5 MB or smaller.")
    return file


class CategorySerializer(serializers.ModelSerializer):
    project_count = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = ["id", "name", "slug", "project_count"]
        read_only_fields = ["slug"]

    def get_project_count(self, obj):
        return obj.projects.filter(is_published=True).count()


class ProjectImageSerializer(serializers.ModelSerializer):
    image = RelativeImageField(validators=[validate_image])

    class Meta:
        model = ProjectImage
        fields = ["id", "image", "caption"]


class ProjectListSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    category_slug = serializers.CharField(source="category.slug", read_only=True)
    cover_image = RelativeImageField(validators=[validate_image])

    class Meta:
        model = Project
        fields = [
            "id", "title", "slug", "summary", "category", "category_name",
            "category_slug", "cover_image", "is_published", "created_at",
        ]


class ProjectDetailSerializer(ProjectListSerializer):
    gallery = ProjectImageSerializer(many=True, read_only=True)

    class Meta(ProjectListSerializer.Meta):
        fields = ProjectListSerializer.Meta.fields + [
            "description", "client", "project_url", "updated_at", "gallery",
        ]
        read_only_fields = ["slug"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # On partial updates the cover image is optional.
        if self.partial:
            self.fields["cover_image"].required = False


class ContactMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactMessage
        fields = ["id", "name", "email", "message", "created_at", "is_read"]
        read_only_fields = ["created_at", "is_read"]


class ServiceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Service
        fields = ["id", "title", "description", "icon", "order"]


class StatSerializer(serializers.ModelSerializer):
    class Meta:
        model = Stat
        fields = ["id", "value", "suffix", "label", "order"]
