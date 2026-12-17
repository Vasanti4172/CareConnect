import math
import time

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query

from app.core.dependencies import get_current_patient
from app.models.user import User

router = APIRouter(prefix="/facilities", tags=["Nearby Healthcare Facilities"])

_CACHE: dict[tuple[float, float, int], tuple[float, dict]] = {}
CACHE_TTL_SECONDS = 600
STALE_CACHE_MAX_AGE_SECONDS = 24 * 60 * 60

# Use multiple community Overpass instances. A temporary outage or rate limit
# at one provider should not make the whole facility lookup fail.
OVERPASS_ENDPOINTS = (
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
)


def distance_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    radius = 6371.0
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    delta_lat = math.radians(lat2 - lat1)
    delta_lon = math.radians(lon2 - lon1)
    value = (
        math.sin(delta_lat / 2) ** 2
        + math.cos(p1) * math.cos(p2) * math.sin(delta_lon / 2) ** 2
    )
    return 2 * radius * math.asin(math.sqrt(value))


def build_query(lat: float, lon: float, radius: int) -> str:
    return (
        f'[out:json][timeout:18];'
        f'(nwr(around:{radius},{lat},{lon})'
        f'[amenity~"^(hospital|clinic|doctors|dentist|pharmacy)$"];'
        f'nwr(around:{radius},{lat},{lon})'
        f'[healthcare~"^(hospital|clinic|doctor|centre|center|pharmacy)$"];);'
        f'out center tags;'
    )


def normalize_facilities(payload: dict, lat: float, lon: float) -> list[dict]:
    facilities = []
    seen = set()

    for item in payload.get("elements", []):
        tags = item.get("tags") or {}
        center = item.get("center") or {}
        facility_lat = item.get("lat", center.get("lat"))
        facility_lon = item.get("lon", center.get("lon"))
        name = tags.get("name") or tags.get("name:en") or tags.get("operator")

        if facility_lat is None or facility_lon is None or not name:
            continue

        facility_lat = float(facility_lat)
        facility_lon = float(facility_lon)
        identity = (str(name).casefold(), round(facility_lat, 4), round(facility_lon, 4))
        if identity in seen:
            continue
        seen.add(identity)

        facility_type = tags.get("amenity") or tags.get("healthcare") or "health facility"
        address = " ".join(filter(None, [
            tags.get("addr:housenumber"),
            tags.get("addr:street"),
            tags.get("addr:suburb"),
            tags.get("addr:city") or tags.get("addr:town") or tags.get("addr:village"),
        ]))

        facilities.append({
            "name": str(name),
            "type": str(facility_type).replace("_", " "),
            "address": address or "Address not listed",
            "phone": tags.get("phone") or tags.get("contact:phone"),
            "latitude": facility_lat,
            "longitude": facility_lon,
            "distance_km": round(distance_km(lat, lon, facility_lat, facility_lon), 1),
            "map_url": (
                f"https://www.openstreetmap.org/?mlat={facility_lat}"
                f"&mlon={facility_lon}#map=17/{facility_lat}/{facility_lon}"
            ),
            "directions_url": (
                f"https://www.google.com/maps/dir/?api=1"
                f"&destination={facility_lat}%2C{facility_lon}"
            ),
        })

    facilities.sort(key=lambda facility: facility["distance_km"])
    return facilities[:30]


@router.get("/nearby")
async def nearby(
    lat: float = Query(ge=-90, le=90),
    lon: float = Query(ge=-180, le=180),
    radius: int = Query(default=10000, ge=500, le=20000),
    current_user: User = Depends(get_current_patient),
):
    # The browser only exposes this feature after patient login, and the API
    # independently enforces the same access rule.
    cache_key = (round(lat, 3), round(lon, 3), radius)
    now = time.time()
    cached = _CACHE.get(cache_key)

    if cached and now - cached[0] < CACHE_TTL_SECONDS:
        return cached[1]

    query = build_query(lat, lon, radius)
    headers = {
        "User-Agent": "CareConnectRuralHealth/1.0 (community facility lookup)",
        "Accept": "application/json",
    }
    last_error = None
    payload = None

    async with httpx.AsyncClient(timeout=httpx.Timeout(14.0, connect=6.0), headers=headers) as client:
        for endpoint in OVERPASS_ENDPOINTS:
            try:
                response = await client.post(endpoint, data={"data": query})
                response.raise_for_status()
                candidate = response.json()
                if not isinstance(candidate, dict):
                    raise RuntimeError("The map provider returned an unexpected response.")

                # Overpass may return HTTP 200 with a timeout remark.
                if candidate.get("remark") and not candidate.get("elements"):
                    raise RuntimeError("The map provider did not finish the query.")

                payload = candidate
                break
            except (httpx.HTTPError, ValueError, RuntimeError) as exc:
                last_error = exc
                continue

    if payload is None:
        if cached and now - cached[0] <= STALE_CACHE_MAX_AGE_SECONDS:
            stale_result = dict(cached[1])
            stale_result["notice"] = (
                "Live map providers are temporarily unavailable. Showing recently "
                "cached community listings; call before travelling. For immediate "
                "danger in India, call 112."
            )
            stale_result["is_cached_fallback"] = True
            return stale_result

        raise HTTPException(
            status_code=503,
            detail=(
                "Nearby facility providers are temporarily unavailable. Check your "
                "internet connection or search for a hospital in your map app. "
                "For immediate danger in India, call 112."
            ),
        ) from last_error

    facilities = normalize_facilities(payload, lat, lon)
    result = {
        "source": "OpenStreetMap contributors",
        "radius_m": radius,
        "count": len(facilities),
        "facilities": facilities,
        "notice": (
            "Community-mapped listings may be incomplete or outdated. Call before "
            "travelling. For immediate danger in India, call 112; this list is not "
            "an emergency dispatch service."
        ),
        "is_cached_fallback": False,
    }
    _CACHE[cache_key] = (now, result)
    return result
