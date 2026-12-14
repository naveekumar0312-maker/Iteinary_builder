from django.db import models


class Restaurant(models.Model):
    destination = models.ForeignKey(
        "destinations.Destination", on_delete=models.CASCADE, related_name="restaurants"
    )
    name = models.CharField(max_length=200, db_index=True)
    food_category = models.CharField(max_length=120, blank=True)
    description = models.TextField(blank=True)
    image = models.ImageField(upload_to="restaurants/", null=True, blank=True)
    is_active = models.BooleanField(default=True, db_index=True)
    is_deleted = models.BooleanField(default=False, db_index=True)
    deleted_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        unique_together = [("destination", "name")]

    def __str__(self):
        return f"{self.name} ({self.destination.name})"


class Activity(models.Model):
    destination = models.ForeignKey(
        "destinations.Destination", on_delete=models.CASCADE, related_name="activities"
    )
    name = models.CharField(max_length=200, db_index=True)
    description = models.TextField(blank=True)
    price = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    image = models.ImageField(upload_to="activities/", null=True, blank=True)
    is_active = models.BooleanField(default=True, db_index=True)
    is_deleted = models.BooleanField(default=False, db_index=True)
    deleted_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = "Activities"
        ordering = ["name"]
        unique_together = [("destination", "name")]

    def __str__(self):
        return f"{self.name} ({self.destination.name})"


class Package(models.Model):
    destination = models.ForeignKey(
        "destinations.Destination", on_delete=models.CASCADE, related_name="packages"
    )
    name = models.CharField(max_length=200, db_index=True)
    duration = models.CharField(max_length=60, help_text="e.g. 2 Nights / 3 Days")
    description = models.TextField(blank=True)
    included_services = models.JSONField(default=list, blank=True)
    package_price = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    image = models.ImageField(upload_to="packages/", null=True, blank=True)
    is_active = models.BooleanField(default=True, db_index=True)
    is_deleted = models.BooleanField(default=False, db_index=True)
    deleted_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        unique_together = [("destination", "name")]

    def __str__(self):
        return f"{self.name} ({self.duration})"
