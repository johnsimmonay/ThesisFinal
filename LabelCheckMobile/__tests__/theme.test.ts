import { getComplianceColor, getComplianceLabelKey, getComplianceIcon, complianceColors } from '../src/styles/theme';

test('every compliance status maps to one shared colour, label and icon', () => {
  expect(getComplianceColor('GREEN')).toBe(complianceColors.GREEN);
  expect(getComplianceColor('RED')).toBe(complianceColors.RED);
  expect(getComplianceColor('NoData')).toBe(complianceColors.UNKNOWN);
  expect(getComplianceLabelKey('GREEN')).toBe('alwaysAvailable');
  expect(getComplianceLabelKey('YELLOW')).toBe('sometimesAvailable');
  expect(getComplianceLabelKey('RED')).toBe('notAllowed');
  expect(getComplianceLabelKey('UNKNOWN')).toBe('noData');
  expect(getComplianceIcon('RED')).toBe('close-circle');
});
