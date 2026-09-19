// SolarEnergyMonitoringSystem.ino: decides by unloaded voltage, lets go when the panel sags.
const CONNECT_VOLTS = 15, DISCONNECT_VOLTS = 11.5, MIN_WATTS = 1, CONNECT_HOLD_MS = 10000, SAG_HOLD_MS = 3000, RETRY_MS = 60000;

export default {
  speed: 5,
  note: 'Time runs 5 times faster here. Take away sunlight, or pick a heavier load, and watch it let go.',
  controls: [
    { type: 'range', id: 'sun', label: 'Sunlight', min: 0, max: 100, value: 60, unit: '%' },
    { type: 'choice', id: 'load', label: 'Load', value: 8, options: [[0, 'None'], [3, 'Phone, 3 W'], [8, 'Lamp, 8 W'], [18, 'Pump, 18 W']] },
  ],
  create: () => ({ state: 'waiting', since: 0, condition: 0, volts: 0, amps: 0, watts: 0, wattHours: 0, nextSample: 0 }),
  step(s, c, dt, now) {
    if (now < s.nextSample) return;
    s.nextSample = now + 500;
    [s.volts, s.amps] = panel(c.sun / 100, s.state === 'connected' ? c.load : 0);
    s.watts = s.volts * s.amps;
    s.wattHours += s.watts * 500 / 3600000;
    const change = (state) => { s.state = state; s.since = s.condition = now; };
    if (s.state === 'resting') {
      if (now - s.since >= RETRY_MS) change('waiting');
    } else if (s.state === 'waiting') {
      if (s.volts < CONNECT_VOLTS) s.condition = now;
      else if (now - s.condition >= CONNECT_HOLD_MS) change('connected');
    } else if (s.volts >= DISCONNECT_VOLTS && s.watts >= MIN_WATTS) s.condition = now;
    else if (now - s.condition >= SAG_HOLD_MS) change('resting');
  },
  get: {
    '/api/state': (s) => ({ volts: s.volts, amps: s.amps, watts: s.watts, wattHours: s.wattHours, connected: s.state === 'connected', status: status(s) }),
  },
  outputs: (s) => [['Load relay', s.state === 'connected']],
};

function status(s) {
  if (s.state === 'connected') return 'The panel is carrying the load.';
  if (s.state === 'resting') return 'The panel could not hold the load. Trying again within a minute.';
  return s.volts < CONNECT_VOLTS ? 'Waiting for more sunlight.' : 'Enough light. Checking that it lasts.';
}

/** A 20 W, "12 V" panel: about 21 V with nothing connected and 1.25 A at most, both falling with the light. */
export function panel(light, watts) {
  if (light < 0.01) return [0, 0];
  const open = 21 + 1.6 * Math.log(light), short = 1.25 * light;
  if (!watts) return [Math.max(0, open), 0];
  const resistance = 144 / watts; // a load that draws its rated power at 12 V
  let low = 0, high = open;
  for (let i = 0; i < 30; i++) {
    const volts = (low + high) / 2;
    if (short * (1 - Math.exp((volts - open) / 1.4)) > volts / resistance) low = volts;
    else high = volts;
  }
  return [low, low / resistance];
}
