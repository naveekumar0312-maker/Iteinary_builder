import io
from typing import Any
import openpyxl
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework import status
from rest_framework.test import APIClient, APITestCase

from apps.accounts.models import User
from apps.itineraries.views import get_or_create_company_setting
from apps.templates.models import Template


class EndToEndWorkflowTests(APITestCase):
    def setUp(self):
        self.api_client = APIClient()
        get_or_create_company_setting()
        Template.objects.create(name="Aspire Editorial Navy", slug="editorial-navy", is_default=True)
        self.admin = User.objects.create_user(
            username="superadmin",
            email="admin@test.com",
            password="Password@123",
            first_name="Super",
            last_name="Admin",
            role=User.Role.SUPER_ADMIN,
        )

    def _login(self, email: str, password: str) -> Any:
        res: Any = self.api_client.post("/api/auth/login/", {"email": email, "password": password}, format="json")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
        return res.data

    def test_full_20_step_workflow_and_excel_import(self):
        # 1. Super Admin logs in
        self._login("admin@test.com", "Password@123")

        # 2. Super Admin creates an employee
        emp_res: Any = self.api_client.post(
            "/api/employees/",
            {
                "employee_code": "EMP-101",
                "email": "shobana@test.com",
                "first_name": "Shobana",
                "last_name": "P",
                "role": "EMPLOYEE",
                "password": "Password@123",
            },
            format="json",
        )
        self.assertEqual(emp_res.status_code, status.HTTP_201_CREATED)
        emp_id = emp_res.data["id"]

        # 3. Admin adds destination and tourist place
        dest_res: Any = self.api_client.post(
            "/api/master/destinations/",
            {"name": "Valparai", "state": "Tamil Nadu", "country": "India"},
            format="json",
        )
        self.assertEqual(dest_res.status_code, status.HTTP_201_CREATED)
        dest_id = dest_res.data["id"]

        place_res: Any = self.api_client.post(
            "/api/master/tourist-places/",
            {"destination": dest_id, "name": "Aliyar Dam", "location": "Pollachi Road", "approximate_duration": "1 Hour"},
            format="json",
        )
        self.assertEqual(place_res.status_code, status.HTTP_201_CREATED)
        place_id = place_res.data["id"]

        # Test Excel import with duplicate detection
        wb = openpyxl.Workbook()
        ws = wb.active
        assert ws is not None
        ws.append(["name", "state", "country", "description"])
        ws.append(["Valparai", "Tamil Nadu", "India", "Duplicate"])
        ws.append(["Munnar", "Kerala", "India", "Tea hills"])
        buf = io.BytesIO()
        wb.save(buf)
        buf.seek(0)
        xlsx_file = SimpleUploadedFile("dest.xlsx", buf.read(), content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
        imp_res: Any = self.api_client.post("/api/imports/upload/", {"module": "destinations", "file": xlsx_file}, format="multipart")
        self.assertEqual(imp_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(imp_res.data["created_count"], 1)
        self.assertEqual(imp_res.data["skipped_count"], 1)

        # 4. Employee logs in
        self._login("shobana@test.com", "Password@123")

        # 5. Employee creates customer
        cust_res: Any = self.api_client.post(
            "/api/customers/",
            {"name": "Mr Abishek", "mobile": "9876543210", "email": "abishek@example.com", "followup_employee": emp_id},
            format="json",
        )
        self.assertEqual(cust_res.status_code, status.HTTP_201_CREATED)
        cust_id = cust_res.data["id"]

        # 6-11. Employee creates itinerary with days, places, hotels, transport, pricing, inclusions & terms
        it_res: Any = self.api_client.post(
            "/api/itineraries/",
            {
                "title": "Valparai 2N/3D",
                "customer": cust_id,
                "followup_employee": emp_id,
                "starting_location": "Coimbatore",
                "destination": dest_id,
                "destination_name": "Valparai",
                "number_of_days": 2,
                "number_of_nights": 1,
                "adults": 4,
                "show_bank_details": False,
                "days": [
                    {
                        "day_number": 1,
                        "title": "Transfer to Valparai",
                        "pickup_details": "Coimbatore",
                        "night_stay": "Hotel",
                        "places": [{"tourist_place": place_id, "name": "Aliyar Dam", "duration": "1 Hour", "sort_order": 0}],
                    },
                    {"day_number": 2, "title": "Departure", "notes": "Drop Coimbatore", "places": []},
                ],
                "hotels": [{"hotel_name": "Hilltop Residency", "room_category": "Deluxe", "sharing_basis": "2 Sharing", "number_of_rooms": 2, "number_of_nights": 1, "meal_plan": "Breakfast"}],
                "vehicles": [{"vehicle_type": "Tempo traveller", "seating_capacity": 12, "pickup_location": "Coimbatore", "drop_location": "Coimbatore"}],
                "cost": {"pricing_mode": "GROUP", "passengers_summary": "4 Adults", "package_cost": 40000, "gst_percentage": 5},
                "inclusions": [{"text": "Pickup and drop from Coimbatore", "sort_order": 0}],
                "exclusions": [{"text": "Entry tickets", "sort_order": 0}],
                "terms": [{"category": "NOTE", "content": "Confirm 1 week prior", "sort_order": 0}],
            },
            format="json",
        )
        self.assertEqual(it_res.status_code, status.HTTP_201_CREATED)
        it_id = it_res.data["id"]
        self.assertEqual(it_res.data["cost"]["final_total"], "42000.00")

        # 12. Preview website
        prev_res: Any = self.api_client.get(f"/api/itineraries/{it_id}/preview/")
        self.assertEqual(prev_res.status_code, status.HTTP_200_OK)
        self.assertIsNone(prev_res.data["snapshot"]["bank_details"])

        # 13-14. Publish itinerary -> unique customer-based public link
        pub_res: Any = self.api_client.post(f"/api/itineraries/{it_id}/publish/", {"confirm_warnings": True}, format="json")
        self.assertEqual(pub_res.status_code, status.HTTP_200_OK)
        token = pub_res.data["share_token"]
        self.assertTrue(token.startswith("mr-abishek-"))
        self.assertEqual(pub_res.data["version"], 1)

        # 16-17. Customer opens link without login
        self.api_client.credentials()
        anon_res: Any = self.api_client.get(f"/api/sharing/public/{token}/")
        self.assertEqual(anon_res.status_code, status.HTTP_200_OK)
        self.assertEqual(anon_res.data["trip"]["customer_name"], "Mr Abishek")
        self.assertNotIn("customer", anon_res.data)

        # 18. Customer downloads PDF (standard + single-page + double-page options)
        pdf_res: Any = self.api_client.get(f"/api/pdf/public/{token}/")
        self.assertEqual(pdf_res.status_code, status.HTTP_200_OK)
        self.assertEqual(pdf_res["Content-Type"], "application/pdf")
        self.assertTrue(pdf_res.content.startswith(b"%PDF"))

        pdf_1p: Any = self.api_client.get(f"/api/pdf/public/{token}/?pages=1")
        self.assertEqual(pdf_1p.status_code, status.HTTP_200_OK)
        self.assertTrue(pdf_1p.content.startswith(b"%PDF"))

        # 19-20. Employee updates & republishes -> preserves v1 and creates v2
        self._login("shobana@test.com", "Password@123")
        self.api_client.patch(f"/api/itineraries/{it_id}/", {"title": "Valparai Updated"}, format="json")
        repub_res: Any = self.api_client.post(f"/api/itineraries/{it_id}/publish/", {"confirm_warnings": True}, format="json")
        self.assertEqual(repub_res.status_code, status.HTTP_200_OK)
        self.assertEqual(repub_res.data["version"], 2)

        versions_res: Any = self.api_client.get(f"/api/itineraries/{it_id}/versions/")
        self.assertEqual(len(versions_res.data), 2)
