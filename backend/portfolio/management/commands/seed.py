"""Create the admin user and a few demo projects.

Usage: python manage.py seed
Credentials come from ADMIN_USERNAME / ADMIN_PASSWORD (defaults below).
"""
import io
import os

from django.contrib.auth import get_user_model
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand
from PIL import Image, ImageDraw

from portfolio.models import Category, Project, Service, Stat

PALETTES = [
    ((99, 102, 241), (236, 72, 153)),
    ((16, 185, 129), (59, 130, 246)),
    ((245, 158, 11), (239, 68, 68)),
    ((14, 165, 233), (139, 92, 246)),
    ((244, 63, 94), (251, 146, 60)),
    ((20, 184, 166), (132, 204, 22)),
]

DEMO = [
    ("Lumen Banking App", "Web Development", "A calm, accessible mobile banking experience.",
     "Lumen needed a banking app people actually enjoyed using.\n\nWe ran user research, rebuilt the information architecture and shipped a React Native app with biometric login.\n\nResult: onboarding time dropped by 41% and app-store rating rose to 4.8."),
    ("Orbit Analytics Dashboard", "UI/UX Design", "Real-time analytics for a SaaS growth team.",
     "Orbit's team was drowning in spreadsheets.\n\nWe designed a modular dashboard system with live charts, saved views and role-based access.\n\nResult: weekly reporting time fell from 6 hours to 20 minutes."),
    ("Verde Coffee Rebrand", "Branding", "Visual identity for a specialty coffee roaster.",
     "Verde wanted to stand out on crowded shelves.\n\nWe created a bold identity, packaging system and a small brand site.\n\nResult: 28% sales uplift in the first quarter after relaunch."),
    ("Atlas Travel Marketplace", "Web Development", "A two-sided marketplace for local travel guides.",
     "Atlas connects travellers with independent guides.\n\nWe built search, booking, payments and a guide dashboard on Django and React.\n\nResult: 3,000 bookings in the first 60 days."),
    ("Pulse Fitness Campaign", "Marketing", "Launch campaign for a connected fitness brand.",
     "Pulse launched a new wearable and needed momentum.\n\nWe produced a landing page, social creative and an email journey.\n\nResult: 12k pre-orders before launch day."),
    ("Nimbus Design System", "UI/UX Design", "A scalable design system for a fintech suite.",
     "Nimbus had five products and five inconsistent UIs.\n\nWe audited, tokenised and documented a shared component library.\n\nResult: 60% faster design-to-dev handoff."),
]


DEFAULT_SERVICES = [
    ("◐", "Frontend Development", "Responsive, accessible interfaces built with React, with smooth animations."),
    ("◧", "Backend & APIs", "Secure REST APIs and authentication built with Django and Django REST Framework."),
    ("✦", "Database Design", "Clean, well-structured PostgreSQL databases that are easy to maintain."),
    ("↗", "Full-stack Projects", "End-to-end web apps with admin panels, from idea to working product."),
]

DEFAULT_STATS = [
    (5, "+", "Projects built"),
    (2, "", "Years of learning"),
    (3, "", "Technologies used"),
    (100, "%", "Dedication"),
]


def gradient_image(c1, c2, label, size=(1200, 800)):
    w, h = size
    img = Image.new("RGB", size)
    px = img.load()
    for y in range(h):
        for x in range(w):
            t = (x / w + y / h) / 2
            px[x, y] = tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))
    d = ImageDraw.Draw(img)
    d.ellipse((w * 0.55, -h * 0.2, w * 1.1, h * 0.5), fill=(255, 255, 255))
    img = Image.blend(Image.new("RGB", size, (255, 255, 255)), img, 0.92)
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=85)
    return ContentFile(buf.getvalue(), name=f"{label}.jpg")


class Command(BaseCommand):
    help = "Create admin user and demo portfolio data"

    def handle(self, *args, **opts):
        User = get_user_model()
        username = os.environ.get("ADMIN_USERNAME", "admin")
        password = os.environ.get("ADMIN_PASSWORD", "Admin@12345")
        user, created = User.objects.get_or_create(
            username=username, defaults={"is_staff": True, "is_superuser": True})
        if created:
            user.set_password(password)
            user.save()
            self.stdout.write(self.style.SUCCESS(f"Created admin '{username}'"))
        else:
            self.stdout.write(f"Admin '{username}' already exists (password unchanged)")

        if not Service.objects.exists():
            for i, (icon, title, desc) in enumerate(DEFAULT_SERVICES):
                Service.objects.create(icon=icon, title=title, description=desc, order=i)
            self.stdout.write("Added starter services (edit them in the admin panel)")
        if not Stat.objects.exists():
            for i, (value, suffix, label) in enumerate(DEFAULT_STATS):
                Stat.objects.create(value=value, suffix=suffix, label=label, order=i)
            self.stdout.write("Added starter stats (edit them in the admin panel)")

        if Project.objects.exists():
            self.stdout.write("Projects already exist, skipping demo data")
            return
        for i, (title, cat, summary, desc) in enumerate(DEMO):
            category, _ = Category.objects.get_or_create(name=cat)
            c1, c2 = PALETTES[i % len(PALETTES)]
            project = Project(
                title=title, category=category, summary=summary, description=desc,
                client=title.split()[0], is_published=i != 5)  # last one is a draft
            project.cover_image.save(f"demo-{i}.jpg", gradient_image(c1, c2, f"demo-{i}"), save=False)
            project.save()
        self.stdout.write(self.style.SUCCESS("Seeded demo projects (one left as draft)"))
