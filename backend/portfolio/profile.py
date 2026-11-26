"""Admin profile: edit name directly; username / email / password need an OTP e-mailed to the address."""
import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model, password_validation
from django.contrib.auth.hashers import make_password
from django.contrib.auth.validators import UnicodeUsernameValidator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import send_mail
from django.utils import timezone
from django.utils.crypto import constant_time_compare, salted_hmac
from rest_framework import serializers
from rest_framework.permissions import IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
from rest_framework_simplejwt.tokens import RefreshToken

from .models import ProfileChangeRequest

User = get_user_model()
OTP_LIFETIME = timedelta(minutes=10)
RESEND_AFTER = timedelta(seconds=60)
MAX_ATTEMPTS = 5


def profile_data(user):
    return {"username": user.username, "name": user.first_name, "email": user.email}


def hash_code(code):
    return salted_hmac("profile-otp", code).hexdigest()


def mask(email):
    local, _, domain = email.partition("@")
    return f"{local[:1]}***@{domain}"


class AdminOnly(APIView):
    permission_classes = [IsAuthenticated, IsAdminUser]


class ProfileView(AdminOnly):
    def get(self, request):
        return Response(profile_data(request.user))

    def patch(self, request):
        """Changing only the display name needs no verification."""
        name = str(request.data.get("name", "")).strip()
        if len(name) > 150:
            raise serializers.ValidationError({"name": "Keep the name under 150 characters."})
        request.user.first_name = name
        request.user.save(update_fields=["first_name"])
        return Response(profile_data(request.user))


class ChangeRequestSerializer(serializers.Serializer):
    username = serializers.CharField(required=False, allow_blank=True, max_length=150,
                                     validators=[UnicodeUsernameValidator()])
    email = serializers.EmailField(required=False, allow_blank=True)
    new_password = serializers.CharField(required=False, allow_blank=True, write_only=True)

    def validate(self, data):
        user = self.context["user"]
        username = data.get("username", "").strip()
        email = data.get("email", "").strip().lower()
        new_password = data.get("new_password", "")
        out = {}
        if username and username != user.username:
            if User.objects.filter(username__iexact=username).exclude(pk=user.pk).exists():
                raise serializers.ValidationError({"username": "That username is already taken."})
            out["new_username"] = username
        if email and email != user.email.lower():
            if User.objects.filter(email__iexact=email).exclude(pk=user.pk).exists():
                raise serializers.ValidationError({"email": "That email is already used by another account."})
            out["new_email"] = email
        if new_password:
            try:
                password_validation.validate_password(new_password, user)
            except DjangoValidationError as e:
                raise serializers.ValidationError({"new_password": list(e.messages)})
            out["new_password_hash"] = make_password(new_password)
        if not out:
            raise serializers.ValidationError("Nothing to change.")
        # The code goes to the NEW email if one is being set, otherwise to the email on file.
        out["sent_to"] = out.get("new_email") or user.email
        if not out["sent_to"]:
            raise serializers.ValidationError({"email": "Add an email address first so we can send you the code."})
        return out


class RequestOtpView(AdminOnly):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "otp"

    def post(self, request):
        ser = ChangeRequestSerializer(data=request.data, context={"user": request.user})
        ser.is_valid(raise_exception=True)
        pending = ProfileChangeRequest.objects.filter(user=request.user).first()
        if pending and timezone.now() - pending.created_at < RESEND_AFTER:
            wait = int((RESEND_AFTER - (timezone.now() - pending.created_at)).total_seconds()) + 1
            raise serializers.ValidationError(f"Please wait {wait}s before asking for another code.")
        code = f"{secrets.randbelow(10**6):06d}"
        data = ser.validated_data
        ProfileChangeRequest.objects.update_or_create(user=request.user, defaults={
            "new_username": data.get("new_username", ""),
            "new_email": data.get("new_email", ""),
            "new_password_hash": data.get("new_password_hash", ""),
            "sent_to": data["sent_to"],
            "code_hash": hash_code(code),
            "attempts": 0,
            "created_at": timezone.now(),
        })
        send_mail(
            "Your verification code",
            f"Your code is {code}. It expires in 10 minutes.\n\n"
            "If you didn't ask to change your admin account, ignore this email.",
            settings.DEFAULT_FROM_EMAIL, [data["sent_to"]],
        )
        return Response({"sent_to": mask(data["sent_to"]), "expires_in_minutes": 10})


class VerifyOtpView(AdminOnly):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "otp"

    def post(self, request):
        user = request.user
        pending = ProfileChangeRequest.objects.filter(user=user).first()
        if not pending:
            raise serializers.ValidationError("No change is waiting for a code. Start again.")
        if timezone.now() - pending.created_at > OTP_LIFETIME:
            pending.delete()
            raise serializers.ValidationError("That code has expired. Request a new one.")
        code = str(request.data.get("code", "")).strip()
        if not constant_time_compare(hash_code(code), pending.code_hash):
            pending.attempts += 1
            if pending.attempts >= MAX_ATTEMPTS:
                pending.delete()
                raise serializers.ValidationError("Too many wrong codes. Start again.")
            pending.save(update_fields=["attempts"])
            raise serializers.ValidationError(f"Wrong code. {MAX_ATTEMPTS - pending.attempts} tries left.")

        # Re-check uniqueness in case someone grabbed the name meanwhile.
        if pending.new_username and User.objects.filter(username__iexact=pending.new_username).exclude(pk=user.pk).exists():
            pending.delete()
            raise serializers.ValidationError("That username was just taken. Start again.")
        if pending.new_email and User.objects.filter(email__iexact=pending.new_email).exclude(pk=user.pk).exists():
            pending.delete()
            raise serializers.ValidationError("That email was just taken. Start again.")

        if pending.new_username:
            user.username = pending.new_username
        if pending.new_email:
            user.email = pending.new_email
        password_changed = bool(pending.new_password_hash)
        if password_changed:
            user.password = pending.new_password_hash
        user.save()
        pending.delete()

        body = {"profile": profile_data(user)}
        if password_changed:
            # Sign out every other session, then hand this browser a fresh token pair.
            for t in OutstandingToken.objects.filter(user=user):
                BlacklistedToken.objects.get_or_create(token=t)
            fresh = RefreshToken.for_user(user)
            body["tokens"] = {"access": str(fresh.access_token), "refresh": str(fresh)}
        return Response(body)