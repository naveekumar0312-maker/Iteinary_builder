from django.db import models


class Hotel(models.Model):
    destination = models.ForeignKey(
        "destinations.Destination", on_delete=models.CASCADE, related_name="hotels"
    )
    name = models.CharField(max_length=200, db_index=True)
    city = models.CharField(max_length=120, blank=True, default="")
    address = models.TextField(blank=True)
    facilities = models.JSONField(default=list, blank=True)
    description = models.TextField(blank=True)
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


class HotelImage(models.Model):
    hotel = models.ForeignKey(Hotel, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField(upload_to="hotels/")
    caption = models.CharField(max_length=200, blank=True)
    sort_order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["sort_order", "id"]


class HotelRoomType(models.Model):
    hotel = models.ForeignKey(Hotel, on_delete=models.CASCADE, related_name="room_types")
    room_category = models.CharField(max_length=120)
    sharing_type = models.CharField(max_length=120, default="2 Sharing Basis")
    price = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    meal_plan = models.CharField(max_length=100, default="Breakfast Only")
    star_rating = models.CharField(max_length=50, blank=True, default="3 Star")
    season_price = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    off_season_price = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    extra_bed = models.BooleanField(default=False)
    mattress = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["room_category", "sharing_type"]

    def __str__(self):
        return f"{self.hotel.name} - {self.room_category} ({self.sharing_type})"
