from django.db import models


class Vehicle(models.Model):
    name = models.CharField(max_length=150, db_index=True)
    vehicle_type = models.CharField(max_length=100, db_index=True)
    seating_capacity = models.PositiveIntegerField(default=4)
    day_rent = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    per_km_rate = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    above_400_per_km = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    driver_bata = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    pricing_details = models.CharField(max_length=255, blank=True)
    base_price = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True, db_index=True)
    is_deleted = models.BooleanField(default=False, db_index=True)
    deleted_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["vehicle_type", "name"]
        unique_together = [("name", "vehicle_type")]

    def __str__(self):
        return f"{self.name} ({self.vehicle_type}, {self.seating_capacity} seater)"


class VehicleImage(models.Model):
    vehicle = models.ForeignKey(Vehicle, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField(upload_to="vehicles/")
    caption = models.CharField(max_length=200, blank=True)
    sort_order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["sort_order", "id"]
