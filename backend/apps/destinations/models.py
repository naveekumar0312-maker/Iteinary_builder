from django.db import models


class Destination(models.Model):
    name = models.CharField(max_length=150, db_index=True)
    state = models.CharField(max_length=120, blank=True, db_index=True)
    country = models.CharField(max_length=120, default="India", db_index=True)
    description = models.TextField(blank=True)
    cover_image = models.ImageField(upload_to="destinations/", null=True, blank=True)
    is_active = models.BooleanField(default=True, db_index=True)
    is_deleted = models.BooleanField(default=False, db_index=True)
    deleted_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        unique_together = [("name", "state", "country")]

    def __str__(self):
        parts = [self.name]
        if self.state:
            parts.append(self.state)
        return ", ".join(parts)


class TouristPlace(models.Model):
    destination = models.ForeignKey(
        Destination, on_delete=models.CASCADE, related_name="tourist_places"
    )
    name = models.CharField(max_length=200, db_index=True)
    description = models.TextField(blank=True)
    location = models.CharField(max_length=255, blank=True)
    approximate_duration = models.CharField(max_length=100, blank=True)
    opening_hours = models.CharField(max_length=150, blank=True)
    notes = models.TextField(blank=True)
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


class TouristPlaceImage(models.Model):
    place = models.ForeignKey(TouristPlace, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField(upload_to="tourist_places/")
    caption = models.CharField(max_length=200, blank=True)
    sort_order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["sort_order", "id"]
