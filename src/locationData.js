import { normalizeArea, normalizeGeographyName } from './bangladeshAreas'

export const districtsByDivision = {
  Dhaka: ['Dhaka', 'Faridpur', 'Gazipur', 'Gopalganj', 'Kishoreganj', 'Madaripur', 'Manikganj', 'Munshiganj', 'Narsingdi', 'Narayanganj', 'Rajbari', 'Shariatpur', 'Tangail'],
  Chattogram: ['Bandarban', 'Brahmanbaria', 'Chandpur', 'Chattogram', 'Cumilla', 'Coxs Bazar', 'Feni', 'Khagrachhari', 'Lakshmipur', 'Noakhali', 'Rangamati'],
  Rajshahi: ['Bogura', 'Chapainawabganj', 'Joypurhat', 'Naogaon', 'Natore', 'Pabna', 'Rajshahi', 'Sirajganj'],
  Khulna: ['Bagerhat', 'Chuadanga', 'Jashore', 'Jhenaidah', 'Khulna', 'Kushtia', 'Magura', 'Meherpur', 'Narail', 'Satkhira'],
  Barishal: ['Barguna', 'Barishal', 'Bhola', 'Jhalokati', 'Patuakhali', 'Pirojpur'],
  Sylhet: ['Habiganj', 'Moulvibazar', 'Sunamganj', 'Sylhet'],
  Rangpur: ['Dinajpur', 'Gaibandha', 'Kurigram', 'Lalmonirhat', 'Nilphamari', 'Panchagarh', 'Rangpur', 'Thakurgaon'],
  Mymensingh: ['Jamalpur', 'Mymensingh', 'Netrokona', 'Sherpur'],
}

export const divisions = Object.keys(districtsByDivision)
let lastReverseLookup = 0

const divisionAliases = new Map(divisions.flatMap((division) => [
  [normalizeGeographyName(division), division],
  [normalizeGeographyName(`${division} division`), division],
]))
divisionAliases.set(normalizeGeographyName('Chittagong'), 'Chattogram')
divisionAliases.set(normalizeGeographyName('Chittagong division'), 'Chattogram')
const districtAliases = new Map(Object.entries(districtsByDivision).flatMap(([, districts]) =>
  districts.flatMap((district) => [
    [normalizeGeographyName(district), district],
    [normalizeGeographyName(`${district} district`), district],
  ])
))
for (const [alias, district] of [
  ["cox's bazar", 'Coxs Bazar'],
  ["cox's bazar district", 'Coxs Bazar'],
  ['chapai nawabganj', 'Chapainawabganj'],
  ['khagrachari', 'Khagrachhari'],
  ['barisal', 'Barishal'],
  ['chittagong', 'Chattogram'],
  ['chittagong district', 'Chattogram'],
  ['comilla', 'Cumilla'],
  ['jessore', 'Jashore'],
]) districtAliases.set(normalizeGeographyName(alias), district)

export function normalizeDivision(value = '') {
  return divisionAliases.get(normalizeGeographyName(value)) || ''
}

export function normalizeDistrict(value = '') {
  return districtAliases.get(normalizeGeographyName(value)) || ''
}

function findGeocodedArea(address, district) {
  const districtName = normalizeGeographyName(district)
  const candidates = [
    address.neighbourhood,
    address.quarter,
    address.suburb,
    address.village,
    address.subdistrict,
    address.sub_district,
    address.upazila,
    address.upazilla,
    address.town,
  ]
  return candidates.map((value) => String(value || '')
    .trim()
    .replace(/\s+(?:upazila|upazilla|thana|district|division)$/i, '')
    .trim()
  ).find((value) => {
    const name = normalizeGeographyName(value)
    return name && name !== districtName && value.length <= 80
  }) || ''
}

export async function reverseGeocodeBangladesh(latitude, longitude) {
  const elapsed = Date.now() - lastReverseLookup
  if (elapsed < 1000) await new Promise((resolve) => window.setTimeout(resolve, 1000 - elapsed))
  lastReverseLookup = Date.now()
  const query = new URLSearchParams({
    format: 'jsonv2',
    addressdetails: '1',
    'accept-language': 'en',
    zoom: '18',
    lat: String(latitude),
    lon: String(longitude),
  })
  const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${query}`, {
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) throw new Error('Could not look up this location. Enter it manually.')
  const result = await response.json()
  const address = result.address || {}
  if ((address.country_code || '').toLowerCase() !== 'bd') {
    throw new Error('Automatic address fill is currently available only for Bangladesh.')
  }
  const district = [
    address.state_district,
    address.county,
    address.city_district,
    address.district,
    address.municipality,
  ].map(normalizeDistrict).find(Boolean) || ''
  const division = normalizeDivision(address.state || '') ||
    Object.entries(districtsByDivision).find(([, districts]) => districts.includes(district))?.[0] || ''
  const areaCandidates = [
    address.subdistrict,
    address.sub_district,
    address.upazila,
    address.upazilla,
    address.city_district,
    address.suburb,
    address.neighbourhood,
    address.quarter,
    address.village,
    address.town,
    address.city,
    address.county,
  ]
  const area = normalizeArea(district, ...areaCandidates) || findGeocodedArea(address, district)
  return {
    division,
    district,
    area,
    detailLocation: result.display_name || '',
    latitude,
    longitude,
  }
}
