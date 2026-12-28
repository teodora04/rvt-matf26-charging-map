from decimal import Decimal

from boto3.dynamodb.conditions import Key

from functions.db import table
from functions.responses import json_response
from functions.towns import normalize_town


def handler(event, context):
    # TODO: read ?town=... from event["queryStringParameters"] (it is None when there are no parameters)
    #       and normalize it exactly the way sync_chargers did when writing.
    # TODO: Query the table's GSI for that town. Not a Scan: it would read the whole table.
    # TODO: return json_response(200, {...}) with the chargers and how many there are
    params = (event or {}).get("queryStringParameters") or {}
    town = normalize_town(params.get("town"))
    if not town:
        return json_response(400, {"error": "Add ?town=<town> to the address"})

    verified_raw = params.get("verified")
    if verified_raw is not None and verified_raw not in ("true", "false"):
        return json_response(400, {"error": "verified must be true or false"})
    only_verified = verified_raw == "true"

    min_points = None
    min_points_raw = params.get("minPoints")
    if min_points_raw not in (None, ""):
        try:
            min_points = Decimal(str(min_points_raw))
        except Exception:
            return json_response(400, {"error": "minPoints must be a number"})
        if min_points < 0:
            return json_response(400, {"error": "minPoints must be >= 0"})
        
    result = table.query(
        IndexName="TownIndex",
        KeyConditionExpression=Key("town").eq(town),
    )
    chargers = result["Items"]

    if only_verified:
        chargers = [c for c in chargers if c.get("isRecentlyVerified") is True]

    if min_points is not None:
        chargers = [
            c for c in chargers if Decimal(str(c.get("numberOfPoints", 0))) >= min_points
        ]
        
    print(f"Town {town!r} Count {len(chargers)} ScannedCount {result['ScannedCount']}")    
    return json_response(
        200,
        {
            "town": town,
            "count": len(chargers),
            "chargers": chargers,
        },
    )