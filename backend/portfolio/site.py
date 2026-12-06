"""Editable home-page text and logo: public read, admin-only write."""
from rest_framework import serializers
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import SAFE_METHODS, AllowAny, IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import SiteSettings

MAX_LOGO_BYTES = 5 * 1024 * 1024


class SiteSettingsSerializer(serializers.ModelSerializer):
    # "logo" is only used for uploading; the website reads "logo_url" instead.
    logo = serializers.ImageField(write_only=True, required=False, allow_null=True)
    logo_url = serializers.SerializerMethodField()

    class Meta:
        model = SiteSettings
        exclude = ["id"]

    def get_logo_url(self, obj):
        return obj.logo.url if obj.logo else None

    def validate_logo(self, file):
        if file and file.size > MAX_LOGO_BYTES:
            raise serializers.ValidationError("Logo must be 5 MB or smaller.")
        return file


class SiteSettingsView(APIView):
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_permissions(self):
        if self.request.method in SAFE_METHODS:
            return [AllowAny()]
        return [IsAuthenticated(), IsAdminUser()]

    def get(self, request):
        return Response(SiteSettingsSerializer(SiteSettings.load()).data)

    def patch(self, request):
        obj = SiteSettings.load()
        ser = SiteSettingsSerializer(obj, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)

        new_logo = request.FILES.get("logo")
        wants_remove = request.data.get("remove_logo") == "1"

        # Delete the old file from disk when it is replaced or removed.
        if obj.logo and (new_logo or wants_remove):
            obj.logo.delete(save=False)

        if wants_remove and not new_logo:
            ser.save(logo=None)
        else:
            ser.save()
        return Response(ser.data)