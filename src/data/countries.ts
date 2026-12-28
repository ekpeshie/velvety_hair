/*
 * Countries we deliver to: Nigeria, plus the United Kingdom, the United States and
 * Canada for international shipping. The server refuses orders to anywhere else
 * (api/_lib/pricing.ts). To add a country, add its ISO code here.
 */
export const SHIPPING_COUNTRIES: readonly string[] = ['NG', 'GB', 'US', 'CA'];

let names: Intl.DisplayNames | null = null;
export function countryName(code: string) {
  try {
    names ??= new Intl.DisplayNames(['en'], { type: 'region' });
    return names.of(code) ?? code;
  } catch {
    return code;
  }
}

/** For the checkout's country list, in the order above. */
export const countriesForSelect = () => SHIPPING_COUNTRIES.map((code) => ({ code, name: countryName(code) }));

/** Nigerian states, for the checkout address. */
export const NIGERIAN_STATES: readonly string[] = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu',
  'FCT (Abuja)', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo',
  'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara',
];
