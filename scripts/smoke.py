"""Pruebas de integracion contra un stack desechable con MySQL real."""
import datetime
import json
import os
import sys
import uuid
from urllib.error import HTTPError
from urllib.request import Request, urlopen

base = sys.argv[1] + "/api/"
def call(path, method="GET", data=None, token=None, expected=200):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    req = Request(base + path, data=json.dumps(data).encode() if data is not None else None,
                  headers=headers, method=method)
    try:
        response = urlopen(req, timeout=15)
    except HTTPError as exc:
        response = exc
    with response:
        raw = response.read()
        assert response.status == expected, (method, path, response.status, expected, raw[:300])
        return json.loads(raw) if raw else None

def account():
    email = uuid.uuid4().hex + "@example.invalid"
    return call("auth/register", "POST", {"email":email,"password":uuid.uuid4().hex}, expected=201)

menu = call("menu")
product = menu["products"][0]
customer, other, employee = account(), account(), account()
token = customer["token"]
admin = call("auth/login","POST",{"email":os.environ["ADMIN_EMAIL"],"password":os.environ["ADMIN_PASSWORD"]})["token"]
call("admin/users",token=token,expected=403)
call("orders",expected=401)
users = call("admin/users",token=admin)
staff = next(u for u in users if u["email"] == employee["email"])
call("admin/users/"+str(staff["id"]),"PATCH",{"role":"EMPLOYEE","active":True},admin)
body = {"requestId":str(uuid.uuid4()), "mode":"DINE_IN","tableNumber":3,"items":[{"productId":product["id"],"quantity":2}]}
receipt = call("orders","POST",body,token,201)
assert receipt["total"] == 2 * product["price"] and receipt["status"] == "RECEIVED"
assert call("orders","POST",body,token,201)["id"] == receipt["id"]
assert all(o["id"] != receipt["id"] for o in call("orders", token=other["token"]))
day = datetime.datetime.fromisoformat(receipt["createdAt"].replace("Z", "+00:00")).astimezone(
    datetime.timezone(datetime.timedelta(hours=-6))).date()
assert receipt["id"] in [o["id"] for o in call("orders?date="+str(day), token=token)]
assert not call("orders?date="+str(day-datetime.timedelta(days=1)), token=token)
path = "orders/"+str(receipt["id"])+"/status"
call(path,"PATCH",{"status":"PREPARING"},other["token"],403)
call(path,"PATCH",{"status":"DELIVERED"},employee["token"],409)
for status in ("PREPARING","READY","DELIVERED"):
    assert call(path,"PATCH",{"status":status},employee["token"])["status"] == status
assert receipt["id"] in [o["id"] for o in call("orders?status=DELIVERED",token=token)]
invalid = dict(body, requestId=str(uuid.uuid4()), items=[{"productId":product["id"],"quantity":1},{"productId":999999999,"quantity":1}])
call("orders","POST",invalid,token,409)
assert len(call("orders",token=token)) == 1
category = call("admin/categories", "POST", {"name":"Temporal-" + uuid.uuid4().hex[:8]}, admin)
draft = {"categoryId":category["id"],"name":"Café de prueba","description":"", "image":"",
         "price":43.50,"available":True}
created = call("admin/products", "POST", draft, admin)
product_path = "admin/products/" + str(created["id"])
call(product_path, "PUT", dict(draft, available=False), admin)
assert all(p["id"] != created["id"] for p in call("menu")["products"])
call(product_path, "DELETE", token=admin)
call("admin/categories/"+str(category["id"]), "DELETE", token=admin)
call("admin/users/"+str(staff["id"]), "PATCH", {"role":"EMPLOYEE","active":False}, admin)
call("orders", token=employee["token"], expected=401)
print("OK: permisos, propiedad, importes, reintentos, transiciones, transacciones, catálogo y desactivación.")

