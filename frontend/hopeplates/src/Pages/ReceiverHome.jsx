// ReceiverHome.jsx
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import ReceiverSidebar from "../Components/ReceiverSidebar";
import { FaCheckCircle, FaGift, FaTruck, FaSearch } from "react-icons/fa";
import { apiUrl } from "../services/api";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const ReceiverHome = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [donorsData, setDonorsData] = useState([]);
  const [impactStats, setImpactStats] = useState([
    { label: "Meals nearby", value: 0 },
    { label: "Donations nearby", value: 0 },
    { label: "Assigned deliveries", value: 0 },
  ]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const navigate = useNavigate();

  const fetchNearbyDonations = async (latitude, longitude) => {
    const token = localStorage.getItem("receiverToken");

    if (!token) {
      setError("No receiver token found. Please log in again.");
      setLoading(false);
      return;
    }

    try {
      const headers = {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      };
      const [nearbyResponse, impactResponse] = await Promise.all([
        fetch(`${apiUrl("/api/nearby-donations/")}?lat=${latitude}&lng=${longitude}`, {
          headers,
        }),
        fetch(apiUrl("/api/receiver-impact/"), { headers }),
      ]);

      const [data, impact] = await Promise.all([
        nearbyResponse.json(),
        impactResponse.json(),
      ]);

      if (!nearbyResponse.ok) {
        throw new Error(
          data.error || data.detail || `Nearby search failed with status ${nearbyResponse.status}`
        );
      }
      if (!impactResponse.ok) {
        throw new Error(
          impact.error || impact.detail || `Impact summary failed with status ${impactResponse.status}`
        );
      }
      if (!Array.isArray(data) || !Number.isInteger(impact.assigned_donations)) {
        throw new Error("The receiver summary returned invalid data.");
      }

      setDonorsData(data);
      setImpactStats([
        { label: "Meals nearby", value: data.reduce((sum, d) => sum + (d.quantity || 0), 0) },
        { label: "Donations nearby", value: data.length },
        { label: "Assigned deliveries", value: impact.assigned_donations },
      ]);
      setError(null);
      setLoading(false);
    } catch (error) {
      setError(error.message);
      setLoading(false);
    }
  };

  useEffect(() => {
    let intervalId;
    let cancelled = false;

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (cancelled) return;

        const { latitude, longitude } = position.coords;
        fetchNearbyDonations(latitude, longitude);
        intervalId = setInterval(
          () => fetchNearbyDonations(latitude, longitude),
          30000
        );
      },
      () => {
        if (cancelled) return;
        setError("Geolocation access denied. Please enable location.");
        setLoading(false);
      }
    );

    return () => {
      cancelled = true;
      if (intervalId) clearInterval(intervalId);
    };
  }, []);

  const filteredDonors = donorsData
    .filter((donor) => donor.status !== "completed")
    .filter((donor) => {
      const name = donor.donor_name?.toLowerCase() || "";
      const location = donor.donor_location?.toLowerCase() || "";
      const food = donor.food_item?.toLowerCase() || "";
      const search = searchTerm.toLowerCase();
      return (
        name.includes(search) ||
        location.includes(search) ||
        food.includes(search)
      );
    });

  return (
    <div className="flex">
      <ReceiverSidebar />

      <div className="flex-1 p-6 bg-gray-100 min-h-screen">
        <h2 className="text-2xl font-semibold mb-1 text-gray-800">
          🌟 "Every meal you rescue brings hope to someone’s plate."
        </h2>

        <h2 className="text-2xl font-bold mb-4 text-gray-800">
          Hi Receiver, here’s what’s happening today 👋
        </h2>

        <div className="mb-6 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
          <strong>How to request a donation:</strong> choose a donation below, select a nearby shelter,
          then choose a delivery partner. Sending the notification confirms the assignment and removes
          the donation from the available list.
        </div>

        <div className="bg-white p-4 rounded-xl shadow-md mb-6">
          <h3 className="text-lg font-semibold mb-2">Impact Summary</h3>
          <p className="mb-4 text-sm text-gray-600">
            Nearby totals use your 20 km search radius. Assigned deliveries increase after you notify a partner and confirm; delivery completion is not tracked yet.
          </p>
          <div className="flex items-center gap-4 mb-4">
            <div className="flex items-center gap-2 text-sm text-gray-700">
              <FaCheckCircle className="text-green-600" />
              {impactStats[0].value} meals available nearby
            </div>
            <div className="flex items-center gap-2 text-sm text-gray-700">
              <FaGift className="text-orange-500" />
              {impactStats[1].value} donations available nearby
            </div>
            <div className="flex items-center gap-2 text-sm text-gray-700">
              <FaTruck className="text-yellow-500" />
              {impactStats[2].value} deliveries assigned
            </div>
          </div>

          <ResponsiveContainer width="100%" height={150}>
            <BarChart data={impactStats}>
              <XAxis dataKey="label" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="value" fill="#4ade80" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-xl font-semibold">Nearby Donors</h3>
          <div className="relative">
            <FaSearch className="absolute left-3 top-2.5 text-gray-400" />
            <input
              type="text"
              placeholder="Search donor, location or food..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg shadow-sm"
            />
          </div>
        </div>

        {loading ? (
          <p>Loading donations...</p>
        ) : error ? (
          <p className="text-red-500">Error: {error}</p>
        ) : (
          <div className="flex flex-col gap-4">
            {filteredDonors.length === 0 ? (
              <p className="text-gray-500 text-sm">No nearby donors found.</p>
            ) : (
              filteredDonors.map((donor, index) => (
                <div
                  key={donor.id || index}
                  className="bg-white shadow-md rounded-xl p-4 border border-gray-200"
                >
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center">
                    <div>
                      <h4 className="text-lg font-semibold text-gray-800">
                        {donor.donor_name}
                      </h4>
                      <p className="text-sm text-gray-600">
                        📍 {donor.donor_location || "Location not provided"}
                      </p>
                      <p className="text-sm text-gray-600">
                        🍱 Food: {donor.food_item}
                      </p>
                      <p className="text-sm text-gray-600">
                        Quantity: {donor.quantity}
                      </p>
                      <p className="text-sm text-gray-600">
                        Status: {" "}
                        <span
                          className={
                            donor.status === "ready"
                              ? "text-green-600 font-medium"
                              : "text-gray-400"
                          }
                        >
                          {donor.status}
                        </span>
                      </p>
                    </div>

                    <button
                      onClick={() =>
                        navigate("/confirm-donation", { state: { donor } })
                      }
                      className="mt-3 md:mt-0 bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-lg shadow"
                    >
                      Choose donation
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ReceiverHome;