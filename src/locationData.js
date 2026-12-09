import { normalizeArea } from './bangladeshAreas'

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
  [division.toLowerCase(), division],
  [`${division.toLowerCase()} division`, division],
]))
divisionAliases.set('chittagong', 'Chattogram')
divisionAliases.set('chittagong division', 'Chattogram')
const districtAliases = new Map(Object.entries(districtsByDivision).flatMap(([, districts]) =>
  districts.flatMap((district) => [[district.toLowerCase(), district], [`${district.toLowerCase()} district`, district]])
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
]) districtAliases.set(alias, district)

export function normalizeDivision(value = '') {
  return divisionAliases.get(value.trim().toLowerCase()) || ''
}

export function normalizeDistrict(value = '') {
  return districtAliases.get(value.trim().toLowerCase()) || ''
}

export async function reverseGeocodeBangladesh(latitude, longitude) {
  const elapsed = Date.now() - lastReverseLookup
  if (elapsed < 1000) await new Promise((resolve) => window.setTimeout(resolve, 1000 - elapsed))
  lastReverseLookup = Date.now()
  const query = new URLSearchParams({
    format: 'jsonv2',
    addressdetails: '1',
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
  const division = normalizeDivision(address.state || '')
  const district = normalizeDistrict(address.county || address.state_district || address.city_district || '')
  const area = normalizeArea(district,
    address.subdistrict,
    address.sub_district,
    address.city_district,
    address.suburb,
    address.neighbourhood,
    address.quarter,
    address.village,
    address.town,
    address.city,
    address.county,
  )
  return {
    division,
    district,
    area,
    detailLocation: result.display_name || '',
    latitude,
    longitude,
  }
}
