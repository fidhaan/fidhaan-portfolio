from django.contrib import admin

from .models import Category, ContactMessage, Project, ProjectImage, Service, Stat

admin.site.register(Category)
admin.site.register(ProjectImage)
admin.site.register(ContactMessage)
admin.site.register(Service)
admin.site.register(Stat)


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = ("title", "category", "is_published", "created_at")
    list_filter = ("is_published", "category")
