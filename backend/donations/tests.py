from django.contrib.auth.models import User
from rest_framework import status
from rest_framework.test import APITestCase
from unittest.mock import patch

from .models import (
    DeliveryPartner,
    Donation,
    Donor,
    Receiver,
    Shelter,
)
from .serializers import DonationSerializer


class DonationCreationTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="donor",
            email="donor@example.test",
            password="test-password",
        )
        Donor.objects.create(
            user=self.user,
            username=self.user.username,
            email=self.user.email,
            phone="1112223333",
            address="Test Road",
            donor_type="Individual",
        )
        self.client.force_authenticate(user=self.user)

    def test_create_donation_keeps_food_item(self):
        with patch("donations.views.get_lat_lng_from_address", return_value=(19.076, 72.8777)), patch(
            "donations.views.reverse_geocode", return_value="Mumbai"
        ):
            response = self.client.post(
                "/api/donations/",
                {
                    "food_item": "Rice",
                    "quantity": 3,
                    "pickup_location": "Test Road",
                    "status": "delivered",
                    "is_available": False,
                    "is_active": False,
                    "pickup_latitude": 12.5,
                },
                format="json",
            )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["food_item"], "Rice")
        self.assertEqual(response.data["status"], "pending")
        self.assertTrue(response.data["is_available"])
        self.assertTrue(response.data["is_active"])
        self.assertEqual(response.data["pickup_latitude"], 19.076)

    def test_create_donation_rejects_unlocatable_address(self):
        with patch("donations.views.get_lat_lng_from_address", return_value=(None, None)):
            response = self.client.post(
                "/api/donations/",
                {
                    "food_item": "Rice",
                    "quantity": 3,
                    "pickup_location": "Unknown Road",
                },
                format="json",
            )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("pickup_location", response.data)

    def test_create_donation_rejects_non_positive_quantity(self):
        response = self.client.post(
            "/api/donations/",
            {
                "food_item": "Rice",
                "quantity": 0,
                "pickup_location": "Test Road",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("quantity", response.data)

    def test_donor_cannot_update_another_donors_donation(self):
        donation = Donation.objects.create(
            donor=self.user,
            food_item="Rice",
            quantity=3,
        )
        other_user = User.objects.create_user(
            username="other-donor",
            email="other-donor@example.test",
            password="test-password",
        )
        Donor.objects.create(
            user=other_user,
            username=other_user.username,
            email=other_user.email,
            phone="1112223333",
            address="Test Road",
            donor_type="Individual",
        )
        self.client.force_authenticate(user=other_user)

        response = self.client.patch(
            f"/api/donations/update/{donation.id}/",
            {"food_item": "Changed"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        donation.refresh_from_db()
        self.assertEqual(donation.food_item, "Rice")

    def test_receiver_can_find_and_confirm_donation(self):
        donation = Donation.objects.create(
            donor=self.user,
            food_item="Rice",
            quantity=3,
            pickup_latitude=19.076,
            pickup_longitude=72.8777,
            donor_location="Mumbai",
        )
        Donation.objects.create(
            donor=self.user,
            food_item="Bread",
            quantity=2,
            pickup_latitude=19.3,
            pickup_longitude=72.8777,
            donor_location="Outside the 20 km radius",
        )
        response = self.client.post(
            f"/api/confirm-donation/{donation.id}/",
            {"delivery_partner_id": 1},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        response = self.client.get("/api/nearby-donations/?lat=19.076&lng=72.8777")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        response = self.client.get("/api/receiver-impact/")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        receiver_user = User.objects.create_user(
            username="receiver",
            email="receiver@example.test",
            password="test-password",
        )
        receiver = Receiver.objects.create(
            user=receiver_user,
            organization_type="NGO",
            organization_name="Test NGO",
            email=receiver_user.email,
            contact_number="1112223333",
            location="Mumbai",
        )
        self.client.force_authenticate(user=receiver_user)
        response = self.client.get("/api/receiver-impact/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["assigned_donations"], 0)

        response = self.client.get(
            "/api/nearby-donations/?lat=19.076&lng=72.8777"
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            [item["id"] for item in response.json()],
            [donation.id],
        )

        shelter = Shelter.objects.create(
            name="Test Shelter",
            number_of_people=10,
            address="Test Road",
            contact_number="1112223333",
            latitude=19.076,
            longitude=72.8777,
            added_by=receiver_user,
        )
        partner = DeliveryPartner.objects.create(
            name="Test Partner",
            contact_number="1112223333",
            receiver=receiver,
        )
        self.client.force_authenticate(user=receiver_user)

        response = self.client.post(
            "/api/send-notification/",
            {
                "donor_id": donation.id,
                "shelter_id": shelter.id,
                "delivery_partner_id": partner.id,
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        response = self.client.post(
            f"/api/confirm-donation/{donation.id}/",
            {"delivery_partner_id": partner.id},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        donation.refresh_from_db()
        partner.refresh_from_db()
        self.assertFalse(donation.is_available)
        self.assertEqual(donation.status, "assigned")
        self.assertEqual(donation.delivery_partner_id, partner.id)
        self.assertFalse(partner.is_available)
        self.assertEqual(
            DonationSerializer(donation).data["delivery_partner_username"],
            partner.name,
        )
        response = self.client.get("/api/receiver-impact/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["assigned_donations"], 1)


class RegistrationFlowTests(APITestCase):
    def test_registration_rejects_weak_password(self):
        response = self.client.post(
            "/api/donors/register/",
            {
                "username": "weak-password-user",
                "email": "weak-password@example.test",
                "phone": "1112223333",
                "address": "Test Road",
                "password": "123",
                "donor_type": "Individual",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("password", response.data)

    def test_donor_can_register_and_log_in(self):
        response = self.client.post(
            "/api/donors/register/",
            {
                "username": "new-donor",
                "email": "new-donor@example.test",
                "phone": "1112223333",
                "address": "Test Road",
                "password": "StrongPass123!",
                "donor_type": "Individual",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        response = self.client.post(
            "/api/donors/login/",
            {"email": "new-donor@example.test", "password": "StrongPass123!"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("access", response.data)

    def test_receiver_can_register_and_log_in(self):
        response = self.client.post(
            "/api/register-receiver/",
            {
                "organization_type": "NGO",
                "organization_name": "New NGO",
                "email": "new-ngo@example.test",
                "contact_number": "1112223333",
                "location": "Test Road",
                "password": "StrongPass123!",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        response = self.client.post(
            "/api/donors/login/",
            {"email": "new-ngo@example.test", "password": "StrongPass123!"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("access", response.data)
