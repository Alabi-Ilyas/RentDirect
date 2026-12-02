# RentDirect

Plain HTML, CSS and JavaScript. Open `index.html` (login) to start.

```
index.html          login (choose tenant or landlord)
css/  js/           login page styles and script
tenant/             tenant screens (listings, property, compare, inspect, slots, verify, rate)
  css/  js/         one stylesheet and script per page, plus data.js
landlord/           landlord screens (KYC, listing wizard, dashboard)
admin/              admin trust queue and metrics
```

Each folder keeps its own `css/` and `js/`, so a teammate can work in one folder without touching the others.
