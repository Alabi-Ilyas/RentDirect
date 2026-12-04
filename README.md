# RentDirect

Plain HTML, CSS and JavaScript. Open `index.html` (login) to start.

```
index.html          login (choose tenant or landlord)
css/  js/           login page styles and script
tenant/             tenant screens (listings, property, compare, inspect, slots, verify, rate)
  css/  js/         one stylesheet and script per page, plus data.js
landlord/           landlord screens (KYC, listing wizard, dashboard)
admin/              admin trust queue and metrics
shared/             config.js (API address and switches) and api.js (the only file that calls fetch)
```

Each folder keeps its own `css/` and `js/`, so a teammate can work in one folder without touching the others.

## Backend

All server calls go through `shared/api.js`. Change the API address, property types and the
not-yet-available endpoints in `shared/config.js`. Pages never build URLs themselves.
