# Stromfresser

**A Home Assistant card that shows where your power goes, using only your main meter.** [Deutsch](#deutsch)

![Screenshot with demo data](bilder/en.png)

- Splits your usage into always-on, cycling devices such as fridges, large appliances, everything else, and optionally your car
- Shows what each part costs per year
- **Find a device:** measures a single device by switching it on or off, no plug-in meter needed
- German and English, light and dark, one to three phases
- Runs in your browser. Sends nothing out, needs no extra integration

## Install

1. Copy `stromfresser.js` to `/config/www/`.
2. Settings → Dashboards → three dots → Resources → add `/local/stromfresser.js` as *JavaScript module*.
3. Add a card with this configuration. A dashboard view of type *Panel* works best.

```yaml
type: custom:stromfresser-card
power: sensor.house_power          # required, total power in W
phases:                            # optional, power per phase in W
  - sensor.house_power_l1
  - sensor.house_power_l2
  - sensor.house_power_l3
car: sensor.wallbox_power          # optional, shown separately
price: 0.30                        # per kWh, number or a sensor
days: 7                            # 1 to 10
known:                             # optional, always-on devices with a power sensor
  - name: Router and switch
    entities: [sensor.router_power, sensor.switch_power]
```

The sensors need `state_class: measurement`, because the card reads the 5-minute statistics. It needs at least one full day of data.

## Good to know

- The groups are recognised by pattern, not measured one by one. The total matches your meter, but a single device can end up in the wrong group.
- Yearly costs are projected from the last days, so holidays or winter will change them.
- With solar power, use a sensor for house consumption, not for grid power. Solar has not been tested.
- "Find a device" depends on how often your meter updates. Every 10 seconds or faster works well.
- Do not simply unplug servers, routers or medical devices.

Tests: `node --test test/` (invented household with known values).

---

## Deutsch

**Eine Karte für Home Assistant, die zeigt, wofür der Strom draufgeht. Dafür reicht der Hauptzähler.**

![Bildschirmfoto mit erfundenen Daten](bilder/de-handy.png)

- Teilt den Verbrauch auf: läuft immer, springt an und aus (Kühlgeräte), große Geräte, Rest und auf Wunsch das Auto
- Zeigt, was jeder Teil im Jahr kostet
- **Suchhilfe:** misst ein einzelnes Gerät durch Ein- oder Ausschalten, ganz ohne Messgerät
- Deutsch und Englisch, hell und dunkel, eine bis drei Phasen
- Rechnet im Browser und sendet nichts nach außen

**Einbauen:** `stromfresser.js` nach `/config/www/` kopieren, unter Einstellungen → Dashboards → drei Punkte → Ressourcen `/local/stromfresser.js` als JavaScript-Modul eintragen und die Karte wie oben im Beispiel anlegen. Die Sensoren brauchen `state_class: measurement`.

**Gut zu wissen:** Die Gruppen werden am Muster erkannt, nicht einzeln gemessen. Die Jahreskosten sind aus den letzten Tagen hochgerechnet. Mit Solarstrom ist die Karte nicht getestet.

---

Built with Claude Code. Shared as is, without promised support. MIT license.
