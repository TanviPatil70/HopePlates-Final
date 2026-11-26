import logging
import requests

logger = logging.getLogger(__name__)


def geocode_address(address):
    try:
        url = "https://nominatim.openstreetmap.org/search"
        params = {
            'q': address,
            'format': 'json',
            'limit': 1,
        }

        headers = {
            'User-Agent': 'HopePlates/1.0'
        }

        response = requests.get(url, params=params, headers=headers, timeout=10)
        response.raise_for_status()

        data = response.json()

        if data:
            return float(data[0]['lat']), float(data[0]['lon'])
        else:
            return None, None
    except (requests.RequestException, ValueError, KeyError) as e:
        logger.warning("Geocoding failed (%s).", type(e).__name__)
        return None, None
