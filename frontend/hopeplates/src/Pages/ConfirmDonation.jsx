import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import ReceiverSidebar from "../Components/ReceiverSidebar";
import { apiUrl } from "../services/api";

const ConfirmDonation = () => {
  const { state } = useLocation();
  const navigate = useNavigate();
  const donor = state?.donor;

  const [filteredShelters, setFilteredShelters] = useState([]);
  const [selectedShelterId, setSelectedShelterId] = useState(null);
  const [loadingShelters, setLoadingShelters] = useState(true);
  const [shelterMessage, setShelterMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setSelectedShelterId(null);
    setFilteredShelters([]);
    setShelterMessage("");
    setError("");
    setLoadingShelters(true);

    if (!donor) {
      setError("Choose a donation from the receiver dashboard to begin.");
      setLoadingShelters(false);
      return;
    }

    if (donor.pickup_latitude == null || donor.pickup_longitude == null) {
      setError("This donation has no location, so nearby shelters cannot be found.");
      setLoadingShelters(false);
      return;
    }

    const fetchShelters = async () => {
      const token = localStorage.getItem("receiverToken");

      try {
        if (!token) {
          throw new Error("Please log in with a receiver account to continue.");
        }

        const res = await fetch(
          `${apiUrl("/api/my-shelters/")}?lat=${donor.pickup_latitude}&lon=${donor.pickup_longitude}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to load your shelters.");
        }
        if (!Array.isArray(data)) {
          setShelterMessage(
            data.message === "You have not added any shelters yet."
              ? "You have not added a shelter yet. Add one to continue this donation."
              : "No nearby shelters were returned. Add a shelter near the donation to continue."
          );
          setFilteredShelters([]);
          return;
        }

        const nearby = data.filter((shelter) => {
          return (
            shelter.latitude != null &&
            shelter.longitude != null &&
            getDistanceFromLatLonInKm(
              donor.pickup_latitude,
              donor.pickup_longitude,
              shelter.latitude,
              shelter.longitude
            ) <= 50
          );
        });

        setFilteredShelters(nearby);
        if (nearby.length === 0) {
          setShelterMessage("No nearby shelters found. Add a shelter near this donation to continue.");
        }
      } catch (err) {
        setError(err.message || "Failed to fetch shelters.");
      } finally {
        setLoadingShelters(false);
      }
    };

    fetchShelters();
  }, [donor, navigate]);

  // Function to calculate the distance between donor and shelter in km
  const getDistanceFromLatLonInKm = (lat1, lon1, lat2, lon2) => {
    const toRad = (value) => (value * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const handleContinue = () => {
    const selectedShelter = filteredShelters.find(
      (shelter) => String(shelter.id) === String(selectedShelterId)
    );

    if (!selectedShelter) {
      setError("Select a shelter before continuing.");
      return;
    }

    navigate("/contact-delivery", {
      state: {
        donor,
        shelter: selectedShelter,
      },
    });
  };

  return (
    <div className="flex">
      <ReceiverSidebar />

      <div className="flex-1 p-6">
        <h2 className="text-2xl font-semibold mb-2">Step 2 of 3: Choose a shelter</h2>
        <p className="mb-4 text-gray-600">
          Review the donation, select the shelter that will receive it, then continue to choose delivery.
        </p>

        <div className="bg-white p-6 rounded shadow mb-6 border">
          <h3 className="text-xl font-bold mb-3">Donation details</h3>
          <p className="text-lg font-semibold">{donor?.donor_name || "No Name Provided"}</p>
          <p>📍 {donor?.donor_location || "Location not provided"}</p>
          <p>🍱 {donor?.food_item || "Food Item not provided"}</p>
          <p>Quantity: {donor?.quantity || "Not specified"}</p>
        </div>

        <div className="bg-white p-6 rounded shadow mb-6 border">
          <h3 className="text-xl font-bold mb-3">Shelters near this donation</h3>

          {loadingShelters ? (
            <p className="text-gray-600">Loading nearby shelters...</p>
          ) : error ? (
            <p className="text-red-600" role="alert">{error}</p>
          ) : filteredShelters.length === 0 ? (
            <div className="bg-yellow-100 p-4 rounded text-yellow-800 border border-yellow-400 text-center">
              <p>{shelterMessage || "No shelters found near this donation."}</p>
              <button
                onClick={() => navigate("/add-shelter", { state: { donor } })}
                className="mt-2 bg-yellow-500 text-white px-4 py-2 rounded hover:bg-yellow-600"
              >
                ➕ Add Shelter
              </button>
            </div>
          ) : (
            <div role="radiogroup" aria-label="Choose a shelter">
              <p className="mb-3 text-gray-600">Select one shelter to enable the next step.</p>
              <ul className="space-y-2">
                {filteredShelters.map((shelter, index) => (
                  <li
                    key={shelter.id || `${shelter.name}-${index}`} // fallback key
                    className={`border p-3 rounded cursor-pointer transition ${
                      String(selectedShelterId) === String(shelter.id)
                        ? "bg-green-100 border-green-500"
                        : "hover:bg-gray-100"
                    }`}
                    onClick={() => setSelectedShelterId(shelter.id)}
                  >
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="shelter"
                        value={shelter.id}
                        checked={String(selectedShelterId) === String(shelter.id)}
                        onChange={() => setSelectedShelterId(shelter.id)}
                      />
                      <div>
                        <strong>{shelter.name}</strong>
                        <p>📍 {shelter.address}</p>
                        {shelter.number_of_people && <p>👥 People: {shelter.number_of_people}</p>}
                        {shelter.contact_number && <p>📞 Contact: {shelter.contact_number}</p>}
                      </div>
                    </label>
                  </li>
                ))}
              </ul>

              <button
                className="mt-4 rounded bg-green-600 px-5 py-2 text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:bg-gray-400"
                onClick={handleContinue}
                disabled={selectedShelterId === null}
              >
                Continue to delivery
              </button>
            </div>
          )}
        </div>

      </div>
    </div>
  );
};

export default ConfirmDonation;
