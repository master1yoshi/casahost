import type { PropertyDetailsSnapshot, PropertyDetailsImagePosition } from '../interfaces';

type PropertySeed = {
  readonly id: string;
  readonly aliases: readonly string[];
  readonly name: string;
  readonly code: string;
  readonly owner: string;
  readonly ownerUserId: string;
  readonly city: string;
  readonly position: PropertyDetailsImagePosition;
  readonly online: number;
  readonly total: number;
  readonly energy: number;
};

const seeds: readonly PropertySeed[] = [
  { id: 'house-villa-anfa', aliases: ['anfa', 'villa-anfa'], name: "Villa d'Anfa", code: 'VH-0064', owner: 'Youssef Benkirane', ownerUserId: 'user-youssef-benkirane', city: 'Casablanca, Morocco', position: 1, online: 2, total: 2, energy: 18.6 },
  { id: 'house-villa-oceanic', aliases: ['oceanic', 'villa-oceanic'], name: 'Villa Oceanic', code: 'VH-0021', owner: 'Youssef Benkirane', ownerUserId: 'user-youssef-benkirane', city: 'Casablanca, Morocco', position: 1, online: 38, total: 42, energy: 22.4 },
  { id: 'house-villa-noor', aliases: ['noor', 'villa-noor'], name: 'Villa Noor', code: 'VH-0018', owner: 'Fatima Zahra', ownerUserId: 'user-fatima-zahra', city: 'Marrakech, Morocco', position: 0, online: 42, total: 45, energy: 28.4 },
  { id: 'atlas-view', aliases: [], name: 'Villa Atlas View', code: 'VH-0033', owner: 'Amina El Idrissi', ownerUserId: 'user-amina-el-idrissi', city: 'Marrakech, Morocco', position: 2, online: 35, total: 40, energy: 15.2 },
  { id: 'palmier', aliases: [], name: 'Villa Palmier', code: 'VH-0048', owner: 'Hicham Aboui', ownerUserId: 'user-hicham-aboui', city: 'Rabat, Morocco', position: 3, online: 29, total: 32, energy: 11.8 },
  { id: 'azure', aliases: [], name: 'Villa Azure', code: 'VH-0056', owner: 'Karim Bennani', ownerUserId: 'user-karim-bennani', city: 'Tangier, Morocco', position: 4, online: 31, total: 35, energy: 13.1 },
] as const;

const equipment: PropertyDetailsSnapshot['installedEquipment'] = [
  { instanceId: 'device-ac-ms-001', displayName: 'Master Suite AC', runtimeStatus: 'ONLINE', installedDate: '12 Aug 2026', roomId: 'room-master-suite', roomName: 'Master Suite', catalogItemId: 'catalog-ac', modelId: 'model-ac-controller', modelName: 'AC Controller', modelCode: 'CH-AC300', inventoryItemId: 'inventory-ac-001', inventorySerial: 'AC-0001', inventoryCondition: 'NEW', ownerAccess: 'ALLOWED', allowedCommands: [{ code: 'VIEW_STATUS', label: 'View status' }, { code: 'SET_TEMPERATURE', label: 'Set temperature' }, { code: 'SET_MODE', label: 'Set mode' }] },
  { instanceId: 'device-temp-ms-001', displayName: 'Master Suite Temperature', runtimeStatus: 'ONLINE', installedDate: '12 Aug 2026', roomId: 'room-master-suite', roomName: 'Master Suite', catalogItemId: 'catalog-temp', modelId: 'model-temperature-sensor', modelName: 'Temperature Sensor', modelCode: 'CH-TS100', inventoryItemId: 'inventory-temp-001', inventorySerial: 'TS-0001', inventoryCondition: 'NEW', ownerAccess: 'READ_ONLY', allowedCommands: [{ code: 'READ_STATE', label: 'Read temperature' }, { code: 'READ_EVENTS', label: 'Read events' }] },
  { instanceId: 'device-lock-entry-001', displayName: 'Main Entrance Lock', runtimeStatus: 'ONLINE', installedDate: '18 Jun 2026', roomId: 'room-entrance', roomName: 'Entrance', catalogItemId: 'catalog-lock', modelId: 'model-smart-lock', modelName: 'Secure Smart Lock', modelCode: 'CH-SL220', inventoryItemId: 'inventory-lock-014', inventorySerial: 'SL-0142', inventoryCondition: 'NEW', ownerAccess: 'ALLOWED', allowedCommands: [{ code: 'VIEW_STATUS', label: 'View status' }, { code: 'LOCK', label: 'Lock' }, { code: 'UNLOCK', label: 'Unlock' }] },
  { instanceId: 'device-gateway-001', displayName: 'Property Gateway', runtimeStatus: 'ONLINE', installedDate: '12 Jan 2024', roomId: 'room-utility', roomName: 'Utility Room', catalogItemId: 'catalog-gateway', modelId: 'model-property-gateway', modelName: 'CASAHOST Gateway', modelCode: 'CH-GW320', inventoryItemId: 'inventory-gateway-021', inventorySerial: 'GW-0021', inventoryCondition: 'NEW', ownerAccess: 'DENIED', allowedCommands: [] },
];

const anfaEquipment: PropertyDetailsSnapshot['installedEquipment'] = [
  {
    instanceId: 'device-esp32-door-01',
    displayName: 'CSHOST-DOOR-01 · Entrée Principale (Servo CLOSED, Clavier 4×4, QR GM65, PIR)',
    runtimeStatus: 'ONLINE',
    installedDate: '14 Aug 2026',
    roomId: 'room-anfa-entrance',
    roomName: 'Entrée Principale',
    catalogItemId: 'catalog-esp32-door',
    modelId: 'model-esp32-door-01',
    modelName: 'ESP32-S3 Smart Door Controller',
    modelCode: 'CSHOST-DOOR-01',
    inventoryItemId: 'inventory-esp32-door-01',
    inventorySerial: 'CSHOST-DOOR-01',
    inventoryCondition: 'NEW',
    ownerAccess: 'ALLOWED',
    allowedCommands: [
      { code: 'VIEW_STATUS', label: 'Serrure Servo (CLOSED/OPEN)' },
      { code: 'LOCK', label: 'Fermer Serrure (CLOSED)' },
      { code: 'UNLOCK', label: 'Ouvrir Serrure (OPEN)' },
      { code: 'READ_EVENTS', label: 'Journal Clavier 4×4 / QR GM65 / PIR / LOCKOUT_ALARM' },
    ],
  },
  {
    instanceId: 'device-esp32-kitchen-02',
    displayName: 'CSHOST-KITCHEN-02 · Cuisine (DHT22 23.5°C/52%, MQ-2 3850/4095, MH-RD OK, PIR)',
    runtimeStatus: 'ONLINE',
    installedDate: '14 Aug 2026',
    roomId: 'room-anfa-kitchen',
    roomName: 'Cuisine',
    catalogItemId: 'catalog-esp32-kitchen',
    modelId: 'model-esp32-kitchen-02',
    modelName: 'ESP32-S3 Kitchen Safety Hub',
    modelCode: 'CSHOST-KITCHEN-02',
    inventoryItemId: 'inventory-esp32-kitchen-02',
    inventorySerial: 'CSHOST-KITCHEN-02',
    inventoryCondition: 'NEW',
    ownerAccess: 'READ_ONLY',
    allowedCommands: [
      { code: 'READ_STATE', label: 'Lire DHT22 / Gaz MQ-2 / Fuite MH-RD / PIR' },
      { code: 'READ_EVENTS', label: 'Priorités GAS_DANGER / WATER_ALERT / HIGH_TEMP / NORMAL' },
    ],
  },
];

function snapshotFor(seed: PropertySeed): PropertyDetailsSnapshot {
  const isAnfa = seed.id === 'house-villa-anfa';
  const setup = seed.id === 'azure';
  const factor = seed.position;

  return {
    property: { id: seed.id, name: seed.name, code: seed.code, lifecycleStatus: setup ? 'IN_SETUP' : 'LIVE', ownerName: seed.owner, ...(seed.position < 3 ? { ownerTier: 'VIP' as const } : {}), location: seed.city, contractTier: setup ? 'Deployment' : 'Premium', rooms: isAnfa ? 2 : 4 + factor, onlineDevices: seed.online, totalDevices: seed.total, gatewayStatus: setup ? 'ATTENTION' : 'HEALTHY', servicePlan: setup ? 'Deployment Care' : 'Premium Care', imageAssetId: `villa.${seed.id}.hero`, imagePosition: seed.position },
    kpis: [
      { id: 'ONLINE_DEVICES', label: 'Online Devices', value: String(seed.online), detail: `${Math.round(seed.online / seed.total * 100)}% of ${seed.total} devices`, health: 'HEALTHY', points: [2, 4, 3, 7, 5, 9, 6, 10] },
      { id: 'ACTIVE_ALERTS', label: 'Active Alerts', value: isAnfa ? '0' : seed.id === 'oceanic' ? '1' : '3', detail: isAnfa ? 'NORMAL · 4 niveaux configurés' : 'View alerts', health: isAnfa ? 'HEALTHY' : 'ATTENTION', points: [2, 5, 3, 6, 4, 8, 5, 6] },
      { id: 'ENERGY_TODAY', label: 'Energy Today', value: seed.energy.toFixed(1), detail: 'kWh · 8.4% vs yesterday', health: 'HEALTHY', points: [1, 2, 1, 5, 2, 7, 3, 8] },
      { id: 'AUTOMATION_RULES', label: 'Automation Rules', value: '12', detail: '8 active · 4 scheduled', health: 'HEALTHY', points: [1, 2, 2, 4, 3, 7, 2, 6] },
    ],
    energyUsage: { totalKwh: seed.energy, comparisonPercent: -8.4, categories: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], current: [16, 28, 21, 44, 12, 2, 0], previous: [29, 39, 32, 27, 45, 36, 30] },
    activities: isAnfa
      ? [
          { id: 'a1', time: 'Today, 10:15', event: 'NORMAL · Télémétrie Cuisine OK (23.5°C / 52%, MQ-2 3850/4095, MH-RD OK)', source: 'CSHOST-KITCHEN-02', actor: 'ESP32-S3' },
          { id: 'a2', time: 'Today, 09:48', event: 'Serrure Servo CLOSED · Clavier 4×4 & Scanner QR GM65 prêts', source: 'CSHOST-DOOR-01', actor: 'ESP32-S3' },
          { id: 'a3', time: 'Today, 09:12', event: 'Présence PIR détectée · Aucune alarme LOCKOUT_ALARM', source: 'CSHOST-DOOR-01', actor: 'ESP32-S3' },
        ]
      : [
          { id: 'a1', time: 'Today, 10:15', event: 'Device online', source: 'Smart Plug – Kitchen', actor: 'System' },
          { id: 'a2', time: 'Today, 09:42', event: 'Automation executed', source: 'Sunset Lighting', actor: 'System' },
          { id: 'a3', time: 'Today, 08:33', event: 'Energy threshold alert', source: 'Energy Monitor', actor: 'System' },
          { id: 'a4', time: 'Today, 07:21', event: 'Device offline', source: 'AC Unit – Master Bed', actor: 'System' },
          { id: 'a5', time: 'Yesterday, 22:18', event: 'Firmware updated', source: 'Gateway v3.2.1', actor: 'System' },
        ],
    telemetry: isAnfa
      ? [
          { label: 'DHT22 Température / Humidité', value: '23.5°C / 52%', unit: 'NORMAL', state: 'Alerte ≥ 29°C · HIGH_TEMP (Bleu)' },
          { label: 'Gaz MQ-2 (ADC)', value: '3850/4095', unit: 'NORMAL', state: 'Danger ≤ 1500 · Retour ≥ 3000' },
          { label: "Fuite d'eau MH-RD", value: 'OK', unit: 'NORMAL', state: 'WATER_ALERT (Orange) si fuite' },
          { label: 'Serrure Servo & PIR (DOOR-01)', value: 'CLOSED', unit: 'NORMAL', state: 'Clavier 4×4 · QR GM65 · LOCKOUT_ALARM 3 essais' },
        ]
      : [
          { label: 'Indoor temperature', value: '23.6', unit: '°C', state: 'Comfort range' },
          { label: 'Current load', value: '2.48', unit: 'kW', state: 'Normal' },
          { label: 'Solar battery', value: '76', unit: '%', state: 'Charging' },
          { label: 'Water reserve', value: '85', unit: '%', state: 'Normal' },
        ],
    rooms: isAnfa
      ? [
          { id: 'room-anfa-entrance', name: 'Entrée Principale', floor: 'Rez-de-chaussée', deviceCount: 1, health: 'HEALTHY' },
          { id: 'room-anfa-kitchen', name: 'Cuisine', floor: 'Rez-de-chaussée', deviceCount: 1, health: 'HEALTHY' },
        ]
      : [
          { id: 'room-master-suite', name: 'Master Suite', floor: 'Floor 2', deviceCount: 2, health: 'HEALTHY' },
          { id: 'room-entrance', name: 'Entrance', floor: 'Ground floor', deviceCount: 1, health: 'HEALTHY' },
          { id: 'room-utility', name: 'Utility Room', floor: 'Ground floor', deviceCount: 1, health: 'HEALTHY' },
          { id: 'room-kitchen', name: 'Kitchen', floor: 'Ground floor', deviceCount: 8, health: 'ATTENTION' },
        ],
    gateway: { displayName: isAnfa ? 'ESP32-S3 Telemetry Bridge' : 'Property Gateway', status: setup ? 'ATTENTION' : 'HEALTHY', firmware: isAnfa ? 'ESP32-S3 v1.4.0' : 'v3.2.1', lastHeartbeat: '48 seconds ago', signalQuality: 'Strong · 92%', connectedDevices: seed.online },
    installedEquipment: (isAnfa ? anfaEquipment : equipment).map((item) => ({ ...item })),
    owner: { userId: seed.ownerUserId, name: seed.owner, email: `${seed.owner.toLowerCase().replaceAll(' ', '.')}@email.com`, phone: '+212 6 12 34 56 78', ...(seed.position < 3 ? { tier: 'VIP' as const } : {}) },
    alerts: isAnfa
      ? [
          { id: 'alert-gas', severity: 'CRITICAL', title: 'GAS_DANGER · Capteur Gaz MQ-2 (≤ 1500 ADC)', time: 'Priorité 1 · Rouge', detail: 'Actuel : 3850/4095 NORMAL (retour ≥ 3000)' },
          { id: 'alert-lockout', severity: 'CRITICAL', title: 'LOCKOUT_ALARM · Blocage après 3 essais', time: 'CSHOST-DOOR-01 · Rouge', detail: 'Serrure Servo CLOSED · Clavier 4×4' },
          { id: 'alert-water', severity: 'WARNING', title: "WATER_ALERT · Capteur Fuite d'eau MH-RD", time: 'Priorité 2 · Orange', detail: 'Cuisine · État actuel : OK' },
          { id: 'alert-temp', severity: 'INFO', title: 'HIGH_TEMP · Seuil DHT22 (≥ 29°C)', time: 'Priorité 3 · Bleu', detail: 'Cuisine · Actuel : 23.5°C / 52% NORMAL' },
        ]
      : [
          { id: 'alert-1', severity: 'CRITICAL', title: 'Living Room Temperature High', time: 'Today, 09:42', detail: '28.6°C' },
          { id: 'alert-2', severity: 'WARNING', title: 'Pool Pump Offline', time: 'Today, 07:21' },
          { id: 'alert-3', severity: 'INFO', title: 'Energy Usage Threshold', time: 'Yesterday, 22:10', detail: '80% of daily limit' },
        ],
    readiness: { percent: setup ? 78 : 96, checks: [{ label: 'Devices Online', value: `${seed.online} / ${seed.total}`, complete: seed.online === seed.total }, { label: 'Automations', value: '12 / 14', complete: true }, { label: 'Alerts Configured', value: '7 / 8', complete: true }, { label: 'Maintenance', value: 'Up to date', complete: true }] },
    updatedAt: '2026-08-13T09:31:00.000Z',
  };
}

export const mockPropertyDetailsSnapshots = seeds.map((seed) => ({ seed, snapshot: snapshotFor(seed) }));

export function findMockPropertyDetailsSnapshot(houseId: string): PropertyDetailsSnapshot | undefined {
  const match = mockPropertyDetailsSnapshots.find(({ seed }) => seed.id === houseId || seed.aliases.includes(houseId));
  return match ? structuredClone(match.snapshot) : undefined;
}