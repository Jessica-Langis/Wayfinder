# Independent sunrise/sunset reference for the tests, from PyEphem (not the formula the app uses).
# pip install ephem && python tools/make-sun-reference.py
import ephem, json, datetime as dt
from zoneinfo import ZoneInfo
TZ = ZoneInfo("America/Los_Angeles")
days = [dt.date(y, m, d) for y in (2026, 2027) for m in range(1, 13) for d in (1, 15)]
# the day before and the day of each daylight-saving change
days += [dt.date(*x) for x in [(2026,3,7),(2026,3,8),(2026,10,31),(2026,11,1),(2027,3,13),(2027,3,14),(2027,11,6),(2027,11,7)]]
out = {}
for day in sorted(days):
    o = ephem.Observer(); o.lat, o.lon = "47.42", "-120.31"; o.pressure = 0; o.horizon = "-0:34"
    o.date = ephem.Date(dt.datetime.combine(day, dt.time(12), TZ).astimezone(dt.timezone.utc).replace(tzinfo=None))
    def local(t):
        x = t.datetime().replace(tzinfo=dt.timezone.utc).astimezone(TZ); return round(x.hour + x.minute / 60 + x.second / 3600, 4)
    out[day.isoformat()] = {"rise": local(o.previous_rising(ephem.Sun())), "set": local(o.next_setting(ephem.Sun()))}
json.dump(out, open("tests/fixtures/sun-reference.json", "w"), indent=0)
print(len(out), "days")
