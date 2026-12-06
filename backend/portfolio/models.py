from django.db import models
from django.utils.text import slugify
from django.conf import settings

class Category(models.Model):
    name = models.CharField(max_length=60, unique=True)
    slug = models.SlugField(max_length=70, unique=True, blank=True)

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "categories"

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class Project(models.Model):
    title = models.CharField(max_length=160)
    slug = models.SlugField(max_length=180, unique=True, blank=True)
    summary = models.CharField(max_length=300, help_text="Short teaser shown on cards")
    description = models.TextField(help_text="Full case study (blank lines separate paragraphs)")
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="projects")
    cover_image = models.ImageField(upload_to="projects/covers/")
    client = models.CharField(max_length=120, blank=True)
    project_url = models.URLField(blank=True)
    is_published = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def _unique_slug(self):
        base = slugify(self.title) or "project"
        slug, n = base, 2
        while Project.objects.filter(slug=slug).exclude(pk=self.pk).exists():
            slug = f"{base}-{n}"
            n += 1
        return slug

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = self._unique_slug()
        super().save(*args, **kwargs)

    def __str__(self):
        return self.title


class ProjectImage(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="gallery")
    image = models.ImageField(upload_to="projects/gallery/")
    caption = models.CharField(max_length=160, blank=True)

    class Meta:
        ordering = ["id"]


class ContactMessage(models.Model):
    name = models.CharField(max_length=100)
    email = models.EmailField()
    message = models.TextField(max_length=3000)
    created_at = models.DateTimeField(auto_now_add=True)
    is_read = models.BooleanField(default=False)

    class Meta:
        ordering = ["-created_at"]


class Service(models.Model):
    """A card in the "What I do" section. Managed from the admin panel."""
    title = models.CharField(max_length=80)
    description = models.CharField(max_length=300)
    icon = models.CharField(max_length=8, blank=True, default="◐", help_text="A symbol or emoji")
    order = models.PositiveIntegerField(default=0, help_text="Lower numbers show first")

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return self.title


class Stat(models.Model):
    """A number card in the About section (e.g. 5+ Projects built)."""
    value = models.PositiveIntegerField()
    suffix = models.CharField(max_length=6, blank=True, help_text="Shown after the number, e.g. + or %")
    label = models.CharField(max_length=60)
    order = models.PositiveIntegerField(default=0, help_text="Lower numbers show first")

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return f"{self.value}{self.suffix} {self.label}"

class ProfileChangeRequest(models.Model):
    """A pending change of username / email / password, waiting for the e-mailed OTP code."""
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="change_request")
    new_username = models.CharField(max_length=150, blank=True)
    new_email = models.EmailField(blank=True)
    new_password_hash = models.CharField(max_length=256, blank=True)
    code_hash = models.CharField(max_length=128)
    sent_to = models.EmailField()
    attempts = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

class SiteSettings(models.Model):
    brand_name = models.CharField(max_length=40, default="Fidhaan")
    logo = models.ImageField(upload_to="site/", blank=True, null=True)  # navbar logo image
    footer_name = models.CharField(max_length=80, default="Muhammad Fidhaan F M")
    hero_eyebrow = models.CharField(max_length=80, default="Full-stack web developer")
    hero_greeting = models.CharField(max_length=120, default="Hi, I'm Muhammad Fidhaan F M")
    hero_headline = models.CharField(max_length=80, default="I build")
    hero_highlight = models.CharField(max_length=80, blank=True, default="modern web experiences.")
    hero_lead = models.CharField(max_length=300, blank=True,
                                 default="I design and develop fast, responsive websites and web apps with React and Django.")
    about_text = models.TextField(blank=True, default=(
        "I'm a full-stack web developer who cares about the details. I build fast, responsive websites and web apps "
        "with React and Django, from the first sketch to the final deploy.\n\n"
        "I like clean code, clear communication and products that are easy to use. When you work with me, "
        "you talk directly to the person building your project."))

    class Meta:
        verbose_name_plural = "site settings"

    def save(self, *args, **kwargs):
        self.pk = 1
        super().save(*args, **kwargs)

    @classmethod
    def load(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj