import json
import os
import urllib.parse
import urllib.request
from decimal import Decimal
from wsgiref import headers

from functions.db import table
from functions.towns import town_from_address

OCM_URL = "https://api.openchargemap.io/v3/poi"

def _to_decimal(value, default=None):
    if value is None or value == "":
        return default
    if isinstance(value, bool):
        return default
    return Decimal(str(value))

def fetch_chargers():
    """Downloads every charger in Serbia from Open Charge Map, as a list of dicts."""
    # TODO: the same URL you called with curl: key, countrycode, maxresults, compact, verbose.
    #       The key comes from os.environ["OCM_API_KEY"], never write it into the code.
    # TODO: download it with urllib.request and return json.load(response)
    params = {
        "key": os.environ["OCM_API_KEY"],
        "countrycode": "RS",
        "maxresults": 10000,
        "compact": True,
        "verbose": False,
    }
    headers = {
    "User-Agent": "rvt-matf26-charging-map/1.0",
    "Accept": "application/json",
    "X-API-Key": params["key"],
    }
    request = urllib.request.Request(
        OCM_URL + "?" + urllib.parse.urlencode(params),
        headers=headers,
    )
    with urllib.request.urlopen(request, timeout=20) as response:
        data = json.load(response)
    return data if isinstance(data, list) else []


def to_item(charger):
    """One OCM charger (see docs/ocm-primer.json) -> one item for our DynamoDB table."""
    # TODO: keep only what the page needs ("Prikaz na mapi" in projekat.pdf):
    #       chargerId (the primary key, a string), town (town_from_address, for searching), townRaw (as OCM wrote it),
    #       title, addressLine1, postcode, latitude, longitude, numberOfPoints, isRecentlyVerified
    # Hint: boto3 refuses Python floats; DynamoDB numbers must be Decimal(str(value)).
    # Hint: DynamoDB refuses an empty string as an index key.
    address = charger.get("AddressInfo") or {}
    town_raw = address.get("Town")
    town = town_from_address(address)

    item = {
        "chargerId": str(charger["ID"]),
        "town": town,
        "townRaw": town_raw,
        "title": address.get("Title"),
        "addressLine1": address.get("AddressLine1"),
        "postcode": address.get("Postcode"),
        "latitude": _to_decimal(address.get("Latitude")),
        "longitude": _to_decimal(address.get("Longitude")),
        "numberOfPoints": _to_decimal(charger.get("NumberOfPoints"), default=Decimal("0")),
        "isRecentlyVerified": bool(charger.get("IsRecentlyVerified", False)),
    }

    cleaned = {}
    for key, value in item.items():
        if value is None or value == "":
            continue
        cleaned[key] = value

    # DynamoDB GSI hash key (town) cannot be empty; keep chargerId always.
    if "town" not in cleaned:
        cleaned["town"] = "unknown"
    return cleaned


def handler(event, context):
    # TODO: fetch the chargers, turn each one into an item and write them all into the table.
    #       table.batch_writer() writes many items at once.
    # TODO: return something short to look at in the logs, for example how many chargers were written
    items = [to_item(charger) for charger in fetch_chargers() if charger.get("ID") is not None]
    with table.batch_writer() as batch:
        for item in items:
            batch.put_item(Item=item)
    print(f"Written {len(items)} chargers.")
    return {"written": len(items)}
