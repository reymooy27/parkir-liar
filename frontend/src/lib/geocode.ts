const token: string = import.meta.env.VITE_MAPBOX_TOKEN ?? '';

export async function reverseGeocode(lng: number, lat: number): Promise<string | null> {
  if (!token) return null;
  try {
    const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?limit=1&language=id&access_token=${token}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = (await res.json()) as { features?: { place_name?: string }[] };
    return data.features?.[0]?.place_name ?? null;
  } catch {
    return null;
  }
}
