import {
  CustomMeasurementInput,
  SizeChartAudience,
  SizeChartMeasurementRow,
} from '../types/marketplace';

export const SIZE_CHART_AUDIENCES: Array<{
  id: SizeChartAudience;
  label: string;
  subtitle: string;
}> = [
  {
    id: 'men',
    label: 'Men Apparel',
    subtitle: 'Hoodies, T-shirts, polo shirts, tracksuits & jackets (US / UK / EU standard grading)',
  },
  {
    id: 'women',
    label: 'Women Apparel',
    subtitle: 'Streetwear fleece, activewear tops, tailored outerwear & tracksets',
  },
  {
    id: 'children',
    label: 'Children & Youth',
    subtitle: 'Academy kits, youth hoodies & school teamwear graded by chest & length',
  },
  {
    id: 'sportswear',
    label: 'Pro Sportswear',
    subtitle: 'Football match jerseys, basketball uniforms & athletic cut compression/outerwear',
  },
];

export const INTERNATIONAL_SIZE_CHARTS: Record<SizeChartAudience, SizeChartMeasurementRow[]> = {
  men: [
    { size: 'XS', us: '34', uk: '34', eu: '44', chestIn: '34–36', chestCm: '86–91', waistIn: '28–30', waistCm: '71–76', shoulderIn: '16.5', shoulderCm: '42', sleeveIn: '24.0', sleeveCm: '61', lengthIn: '26.5', lengthCm: '67' },
    { size: 'S', us: '36', uk: '36', eu: '46', chestIn: '36–38', chestCm: '91–97', waistIn: '30–32', waistCm: '76–81', shoulderIn: '17.3', shoulderCm: '44', sleeveIn: '24.5', sleeveCm: '62', lengthIn: '27.5', lengthCm: '70' },
    { size: 'M', us: '38–40', uk: '38–40', eu: '48–50', chestIn: '38–40', chestCm: '97–102', waistIn: '32–34', waistCm: '81–86', shoulderIn: '18.1', shoulderCm: '46', sleeveIn: '25.2', sleeveCm: '64', lengthIn: '28.5', lengthCm: '72' },
    { size: 'L', us: '42', uk: '42', eu: '52', chestIn: '41–43', chestCm: '104–109', waistIn: '34–36', waistCm: '86–91', shoulderIn: '18.9', shoulderCm: '48', sleeveIn: '25.8', sleeveCm: '65.5', lengthIn: '29.5', lengthCm: '75' },
    { size: 'XL', us: '44–46', uk: '44–46', eu: '54–56', chestIn: '44–46', chestCm: '112–117', waistIn: '36–39', waistCm: '91–99', shoulderIn: '19.7', shoulderCm: '50', sleeveIn: '26.4', sleeveCm: '67', lengthIn: '30.5', lengthCm: '77.5' },
    { size: 'XXL', us: '48', uk: '48', eu: '58', chestIn: '47–49', chestCm: '119–124', waistIn: '40–42', waistCm: '102–107', shoulderIn: '20.5', shoulderCm: '52', sleeveIn: '27.0', sleeveCm: '68.5', lengthIn: '31.5', lengthCm: '80' },
    { size: '3XL', us: '50–52', uk: '50–52', eu: '60', chestIn: '50–53', chestCm: '127–135', waistIn: '43–46', waistCm: '109–117', shoulderIn: '21.3', shoulderCm: '54', sleeveIn: '27.5', sleeveCm: '70', lengthIn: '32.3', lengthCm: '82' },
  ],
  women: [
    { size: 'XS', us: '0–2', uk: '4–6', eu: '32–34', chestIn: '31–32', chestCm: '79–81', waistIn: '24–25', waistCm: '61–64', shoulderIn: '14.5', shoulderCm: '37', sleeveIn: '22.5', sleeveCm: '57', lengthIn: '23.5', lengthCm: '60' },
    { size: 'S', us: '4–6', uk: '8–10', eu: '36–38', chestIn: '33–34', chestCm: '84–86', waistIn: '26–27', waistCm: '66–69', shoulderIn: '15.2', shoulderCm: '38.5', sleeveIn: '23.0', sleeveCm: '58.5', lengthIn: '24.5', lengthCm: '62' },
    { size: 'M', us: '8–10', uk: '12–14', eu: '40–42', chestIn: '35–36.5', chestCm: '89–93', waistIn: '28–29.5', waistCm: '71–75', shoulderIn: '15.8', shoulderCm: '40', sleeveIn: '23.6', sleeveCm: '60', lengthIn: '25.5', lengthCm: '65' },
    { size: 'L', us: '12–14', uk: '16–18', eu: '44–46', chestIn: '37.5–39', chestCm: '95–99', waistIn: '30.5–32', waistCm: '77–81', shoulderIn: '16.5', shoulderCm: '42', sleeveIn: '24.2', sleeveCm: '61.5', lengthIn: '26.5', lengthCm: '67' },
    { size: 'XL', us: '16–18', uk: '20', eu: '48', chestIn: '40.5–42', chestCm: '103–107', waistIn: '33.5–35', waistCm: '85–89', shoulderIn: '17.3', shoulderCm: '44', sleeveIn: '24.8', sleeveCm: '63', lengthIn: '27.5', lengthCm: '70' },
    { size: 'XXL', us: '20', uk: '22', eu: '50', chestIn: '43.5–45', chestCm: '110–114', waistIn: '36.5–38', waistCm: '93–97', shoulderIn: '18.0', shoulderCm: '46', sleeveIn: '25.2', sleeveCm: '64', lengthIn: '28.0', lengthCm: '71' },
  ],
  children: [
    { size: 'XS', us: '4–5Y', uk: '4–5Y', eu: '110', chestIn: '22–23', chestCm: '56–58', waistIn: '20–21', waistCm: '51–53', shoulderIn: '11.5', shoulderCm: '29', sleeveIn: '15.5', sleeveCm: '39', lengthIn: '17.5', lengthCm: '44' },
    { size: 'S', us: '6–7Y', uk: '6–7Y', eu: '122', chestIn: '24–25', chestCm: '61–64', waistIn: '21.5–22.5', waistCm: '55–57', shoulderIn: '12.5', shoulderCm: '32', sleeveIn: '17.0', sleeveCm: '43', lengthIn: '19.5', lengthCm: '49.5' },
    { size: 'M', us: '8–10Y', uk: '8–10Y', eu: '134', chestIn: '26–28', chestCm: '66–71', waistIn: '23–24.5', waistCm: '58–62', shoulderIn: '13.5', shoulderCm: '34.5', sleeveIn: '19.0', sleeveCm: '48', lengthIn: '21.5', lengthCm: '54.5' },
    { size: 'L', us: '11–12Y', uk: '11–12Y', eu: '146', chestIn: '29–31', chestCm: '74–79', waistIn: '25–26.5', waistCm: '64–67', shoulderIn: '14.5', shoulderCm: '37', sleeveIn: '20.5', sleeveCm: '52', lengthIn: '23.0', lengthCm: '58.5' },
    { size: 'XL', us: '13–14Y', uk: '13–14Y', eu: '158', chestIn: '32–34', chestCm: '81–86', waistIn: '27–28.5', waistCm: '69–72', shoulderIn: '15.5', shoulderCm: '39.5', sleeveIn: '22.0', sleeveCm: '56', lengthIn: '25.0', lengthCm: '63.5' },
  ],
  sportswear: [
    { size: 'XS', us: '34 Athletic', uk: '34', eu: '44', chestIn: '34–36', chestCm: '86–91', waistIn: '27–29', waistCm: '69–74', shoulderIn: '16.5', shoulderCm: '42', sleeveIn: '8.5 (Short) / 24.0', sleeveCm: '21.5 / 61', lengthIn: '27.0', lengthCm: '68.5' },
    { size: 'S', us: '36 Athletic', uk: '36', eu: '46', chestIn: '36–38', chestCm: '91–97', waistIn: '29–31', waistCm: '74–79', shoulderIn: '17.3', shoulderCm: '44', sleeveIn: '9.0 / 24.8', sleeveCm: '23 / 63', lengthIn: '28.0', lengthCm: '71' },
    { size: 'M', us: '38–40', uk: '38–40', eu: '48–50', chestIn: '39–41', chestCm: '99–104', waistIn: '31–33', waistCm: '79–84', shoulderIn: '18.2', shoulderCm: '46', sleeveIn: '9.5 / 25.5', sleeveCm: '24 / 65', lengthIn: '29.0', lengthCm: '73.5' },
    { size: 'L', us: '42', uk: '42', eu: '52', chestIn: '42–44', chestCm: '107–112', waistIn: '34–36', waistCm: '86–91', shoulderIn: '19.0', shoulderCm: '48', sleeveIn: '10.0 / 26.2', sleeveCm: '25.5 / 66.5', lengthIn: '30.0', lengthCm: '76' },
    { size: 'XL', us: '44–46', uk: '44–46', eu: '54–56', chestIn: '45–47', chestCm: '114–119', waistIn: '37–39', waistCm: '94–99', shoulderIn: '19.8', shoulderCm: '50.5', sleeveIn: '10.5 / 26.8', sleeveCm: '26.5 / 68', lengthIn: '31.0', lengthCm: '78.5' },
    { size: 'XXL', us: '48–50', uk: '48–50', eu: '58', chestIn: '48–51', chestCm: '122–130', waistIn: '40–43', waistCm: '102–109', shoulderIn: '20.8', shoulderCm: '53', sleeveIn: '11.0 / 27.5', sleeveCm: '28 / 70', lengthIn: '32.0', lengthCm: '81' },
    { size: '3XL', us: '52–54', uk: '52–54', eu: '60', chestIn: '52–55', chestCm: '132–140', waistIn: '44–47', waistCm: '112–119', shoulderIn: '21.8', shoulderCm: '55.5', sleeveIn: '11.5 / 28.0', sleeveCm: '29 / 71', lengthIn: '33.0', lengthCm: '84' },
  ],
};

export function formatCustomMeasurements(input?: CustomMeasurementInput): string {
  if (!input) return '';
  const unit = input.unit === 'cm' ? 'cm' : 'in';
  const parts: string[] = [];
  if (input.chest?.trim()) parts.push(`Chest: ${input.chest.trim()} ${unit}`);
  if (input.waist?.trim()) parts.push(`Waist: ${input.waist.trim()} ${unit}`);
  if (input.hip?.trim()) parts.push(`Hip: ${input.hip.trim()} ${unit}`);
  if (input.shoulder?.trim()) parts.push(`Shoulder: ${input.shoulder.trim()} ${unit}`);
  if (input.sleeve?.trim()) parts.push(`Sleeve: ${input.sleeve.trim()} ${unit}`);
  if (input.length?.trim()) parts.push(`Length: ${input.length.trim()} ${unit}`);
  if (input.notes?.trim()) parts.push(`Notes: ${input.notes.trim()}`);
  return parts.join(' | ');
}
