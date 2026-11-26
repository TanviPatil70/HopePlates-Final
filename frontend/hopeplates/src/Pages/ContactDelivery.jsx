import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import ReceiverSidebar from "../Components/ReceiverSidebar";
import { apiUrl } from "../services/api";

const ContactDelivery = () => {
  const { state } = useLocation();
  const navigate = useNavigate();

  const donorFromState = useMemo(
    () => state?.donor || JSON.parse(localStorage.getItem("donor")),
    [state?.donor]
  );
  const shelterFromState = useMemo(
    () => state?.shelter || JSON.parse(localStorage.getItem("shelter")),
    [state?.shelter]
  );

  const [deliveryPartners, setDeliveryPartners] = useState([]);
  const [selectedPartnerId, setSelectedPartnerId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [notificationLoading, setNotificationLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!donorFromState || !shelterFromState) {
      setError("Start by choosing a donation from the receiver dashboard.");
      setLoading(false);
      return;
    }

    const currentDonor = localStorage.getItem("donor");
    const currentShelter = localStorage.getItem("shelter");

    if (
      JSON.stringify(donorFromState) !== currentDonor ||
      JSON.stringify(shelterFromState) !== currentShelter
    ) {
      localStorage.setItem("donor", JSON.stringify(donorFromState));
      localStorage.setItem("shelter", JSON.stringify(shelterFromState));
    }

    const fetchDeliveryPartners = async () => {
      setLoading(true);
      try {
        const token = localStorage.getItem("receiverToken");
        if (!token) throw new Error("Authentication token is missing.");

        const res = await fetch(apiUrl("/api/receiver-delivery-partners/"), {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || data.detail || "Failed to fetch delivery partners. Please re-login.");
        }

        setDeliveryPartners(data?.available_partners || []);
      } catch (error) {
        setError(error.message);
      } finally {
        setLoading(false);
      }
    };

    fetchDeliveryPartners();
  }, [donorFromState, shelterFromState, navigate]);

  const handleNotify = async () => {
    if (!selectedPartnerId) {
      alert("Please select a delivery partner.");
      return;
    }

    const payload = {
      shelter_id: shelterFromState?.id,
      donor_id: donorFromState?.id,
      delivery_partner_id: selectedPartnerId,
    };

    try {
      setNotificationLoading(true);
      const token = localStorage.getItem("receiverToken");

      // Step 1: Send Notification
      const res = await fetch(apiUrl("/api/send-notification/"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || data.message !== "Notification sent successfully") {
        throw new Error(data.error || data.message || "Notification failed.");
      }

      // ✅ Step 2: Mark donation and delivery partner unavailable
      const confirmRes = await fetch(apiUrl(`/api/confirm-donation/${donorFromState.id}/`), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          delivery_partner_id: selectedPartnerId,
        }),
      });

      const confirmData = await confirmRes.json();
      if (!confirmRes.ok) {
        throw new Error(confirmData.error || confirmData.message || "Failed to confirm donation.");
      }

      alert("✅ Notification sent & donation confirmed!");
      localStorage.removeItem("donor");
      localStorage.removeItem("shelter");
      navigate("/receiver-home");
    } catch (err) {
      alert(err.message || "Failed to send notification.");
    } finally {
      setNotificationLoading(false);
    }
  };

  return (
    <div className="flex">
      <ReceiverSidebar />
      <div className="flex-1 p-6">
        <h2 className="text-2xl font-bold mb-2">Step 3 of 3: Choose delivery</h2>
        <p className="mb-4 text-gray-600">
          Choose a delivery partner. Sending the notification assigns the donation and makes it unavailable to other receivers.
        </p>

        {error && (!donorFromState || !shelterFromState) && (
          <button
            onClick={() => navigate("/receiver-home")}
            className="mb-4 rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
          >
            Browse donations
          </button>
        )}

        <div className="mb-6 bg-gray-100 p-4 rounded-lg shadow">
          <h3 className="font-semibold text-lg">Selected Shelter</h3>
          <p>{shelterFromState?.name || "N/A"} – {shelterFromState?.address || "N/A"}</p>
        </div>

        <div className="mb-6 bg-gray-100 p-4 rounded-lg shadow">
          <h3 className="font-semibold text-lg">Donor Info</h3>
          <p><strong>{donorFromState?.donor_name || "Unknown Donor"}</strong></p>
          <p>📍 {donorFromState?.donor_location || "No location"}</p>
          <p>🍱 {donorFromState?.food_item}</p>
          <p>Quantity: {donorFromState?.quantity}</p>
        </div>

        {donorFromState && shelterFromState && (
          <div className="flex justify-between items-center mt-6 mb-2">
            <h3 className="font-semibold text-lg">Choose a delivery partner</h3>
            <button
              onClick={() => navigate("/add-delivery-partner")}
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm"
            >
              ➕ Add Delivery Partner
            </button>
          </div>
        )}

        {loading && <p>Loading delivery partners...</p>}
        {error && <p className="text-red-500">{error}</p>}

        {!loading && !error && deliveryPartners.length === 0 && (
          <div className="bg-yellow-100 p-4 rounded-lg shadow mt-4">
            <p className="mb-2">No delivery partners are registered yet. Add one to continue.</p>
            <button
              onClick={() => navigate("/add-delivery-partner")}
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
            >
              ➕ Add Delivery Partner
            </button>
          </div>
        )}

        {!loading && !error && deliveryPartners.length > 0 && (
          <p className="mt-4 text-gray-600">Select one available partner to enable confirmation.</p>
        )}

        <ul className="space-y-4 mt-4">
          {deliveryPartners.map((partner) => (
            <li
              key={partner.id}
              className={`cursor-pointer p-4 rounded-lg border ${
                String(selectedPartnerId) === String(partner.id)
                  ? "bg-green-100 border-green-500"
                  : "hover:bg-gray-100"
              }`}
              onClick={() => setSelectedPartnerId(partner.id)}
            >
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="deliveryPartner"
                  value={partner.id}
                  checked={String(selectedPartnerId) === String(partner.id)}
                  disabled={!partner.is_available}
                  onChange={() => setSelectedPartnerId(partner.id)}
                />
                <span>
                  <strong>{partner.name}</strong> – 📞 {partner.contact_number} –{" "}
                  <span className={partner.is_available ? "text-green-600" : "text-red-600"}>
                    {partner.is_available ? "Available" : "Unavailable"}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>

        {selectedPartnerId && (
          <button
            onClick={handleNotify}
          className="mt-6 px-6 py-3 bg-green-600 text-white font-semibold rounded-lg shadow hover:bg-green-700 disabled:opacity-50"
            disabled={notificationLoading}
          >
          {notificationLoading ? "Sending and confirming..." : "Notify partner & confirm donation"}
          </button>
        )}
      </div>
    </div>
  );
};

export default ContactDelivery;
