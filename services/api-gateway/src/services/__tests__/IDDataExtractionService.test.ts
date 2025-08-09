import { IDDataExtractionService } from '../IDDataExtractionService';
import { ExtractedIDData } from '../../shared/src/types/idProcessing';

describe('IDDataExtractionService', () => {
  let service: IDDataExtractionService;

  beforeEach(() => {
    service = new IDDataExtractionService();
  });

  describe('extractIDData', () => {
    it('extracts data from California driver license text', async () => {
      const ocrText = `
        CALIFORNIA
        DRIVER LICENSE
        DL A1234567
        DOE, JOHN
        123 MAIN STREET
        ANYTOWN, CA 90210
        DOB 01/01/1990
        SEX M
        HAIR BRN
        EYES BRN
        HGT 5-10
        WGT 180
        RSTR NONE
      `;

      const result = await service.extractIDData(ocrText);

      expect(result).toEqual({
        documentType: 'DRIVERS_LICENSE',
        firstName: 'JOHN',
        lastName: 'DOE',
        fullName: 'JOHN DOE',
        address: '123 MAIN STREET',
        city: 'ANYTOWN',
        state: 'CA',
        zipCode: '90210',
        dateOfBirth: '1990-01-01',
        imageUrl: '',
        ocrConfidence: expect.any(Number)
      });
    });

    it('extracts data from state ID text', async () => {
      const ocrText = `
        CALIFORNIA
        IDENTIFICATION CARD
        ID A9876543
        SMITH, JANE
        456 OAK AVENUE
        SACRAMENTO, CA 95814
        DOB 05/15/1985
        SEX F
      `;

      const result = await service.extractIDData(ocrText);

      expect(result).toEqual({
        documentType: 'STATE_ID',
        firstName: 'JANE',
        lastName: 'SMITH',
        fullName: 'JANE SMITH',
        address: '456 OAK AVENUE',
        city: 'SACRAMENTO',
        state: 'CA',
        zipCode: '95814',
        dateOfBirth: '1985-05-15',
        imageUrl: '',
        ocrConfidence: expect.any(Number)
      });
    });

    it('handles different date formats', async () => {
      const testCases = [
        { input: 'DOB 01/01/1990', expected: '1990-01-01' },
        { input: 'DOB 1/1/1990', expected: '1990-01-01' },
        { input: 'DOB 12/31/1985', expected: '1985-12-31' },
        { input: 'DOB 01-01-1990', expected: '1990-01-01' },
        { input: 'DOB 1990-01-01', expected: '1990-01-01' }
      ];

      for (const testCase of testCases) {
        const ocrText = `
          CALIFORNIA DRIVER LICENSE
          DOE, JOHN
          123 MAIN ST
          ANYTOWN, CA 90210
          ${testCase.input}
        `;

        const result = await service.extractIDData(ocrText);
        expect(result.dateOfBirth).toBe(testCase.expected);
      }
    });

    it('handles different name formats', async () => {
      const testCases = [
        { input: 'DOE, JOHN', expectedFirst: 'JOHN', expectedLast: 'DOE' },
        { input: 'SMITH, JANE MARIE', expectedFirst: 'JANE MARIE', expectedLast: 'SMITH' },
        { input: 'JOHN DOE', expectedFirst: 'JOHN', expectedLast: 'DOE' },
        { input: 'JANE MARIE SMITH', expectedFirst: 'JANE MARIE', expectedLast: 'SMITH' }
      ];

      for (const testCase of testCases) {
        const ocrText = `
          CALIFORNIA DRIVER LICENSE
          ${testCase.input}
          123 MAIN ST
          ANYTOWN, CA 90210
          DOB 01/01/1990
        `;

        const result = await service.extractIDData(ocrText);
        expect(result.firstName).toBe(testCase.expectedFirst);
        expect(result.lastName).toBe(testCase.expectedLast);
      }
    });

    it('extracts address components correctly', async () => {
      const testCases = [
        {
          input: '123 MAIN STREET\nANYTOWN, CA 90210',
          expectedAddress: '123 MAIN STREET',
          expectedCity: 'ANYTOWN',
          expectedState: 'CA',
          expectedZip: '90210'
        },
        {
          input: '456 OAK AVE APT 2B\nSACRAMENTO CA 95814',
          expectedAddress: '456 OAK AVE APT 2B',
          expectedCity: 'SACRAMENTO',
          expectedState: 'CA',
          expectedZip: '95814'
        },
        {
          input: '789 PINE BLVD\nLOS ANGELES, CA 90001-1234',
          expectedAddress: '789 PINE BLVD',
          expectedCity: 'LOS ANGELES',
          expectedState: 'CA',
          expectedZip: '90001-1234'
        }
      ];

      for (const testCase of testCases) {
        const ocrText = `
          CALIFORNIA DRIVER LICENSE
          DOE, JOHN
          ${testCase.input}
          DOB 01/01/1990
        `;

        const result = await service.extractIDData(ocrText);
        expect(result.address).toBe(testCase.expectedAddress);
        expect(result.city).toBe(testCase.expectedCity);
        expect(result.state).toBe(testCase.expectedState);
        expect(result.zipCode).toBe(testCase.expectedZip);
      }
    });

    it('handles missing or incomplete data gracefully', async () => {
      const ocrText = `
        CALIFORNIA DRIVER LICENSE
        DOE, JOHN
        123 MAIN ST
        DOB 01/01/1990
      `;

      const result = await service.extractIDData(ocrText);

      expect(result.firstName).toBe('JOHN');
      expect(result.lastName).toBe('DOE');
      expect(result.address).toBe('123 MAIN ST');
      expect(result.city).toBe('');
      expect(result.state).toBe('');
      expect(result.zipCode).toBe('');
      expect(result.dateOfBirth).toBe('1990-01-01');
    });

    it('detects document type correctly', async () => {
      const driverLicenseText = `
        CALIFORNIA DRIVER LICENSE
        DOE, JOHN
        123 MAIN ST
        DOB 01/01/1990
      `;

      const stateIdText = `
        CALIFORNIA IDENTIFICATION CARD
        DOE, JOHN
        123 MAIN ST
        DOB 01/01/1990
      `;

      const dlResult = await service.extractIDData(driverLicenseText);
      expect(dlResult.documentType).toBe('DRIVERS_LICENSE');

      const idResult = await service.extractIDData(stateIdText);
      expect(idResult.documentType).toBe('STATE_ID');
    });

    it('handles poor quality OCR text', async () => {
      const poorQualityText = `
        CAL1F0RN1A
        DR1VER L1CENSE
        D0E, J0HN
        123 MA1N ST
        ANYT0WN, CA 902l0
        D0B 0l/0l/l990
      `;

      const result = await service.extractIDData(poorQualityText);

      expect(result.documentType).toBe('DRIVERS_LICENSE');
      expect(result.firstName).toBe('J0HN'); // Should preserve OCR output
      expect(result.lastName).toBe('D0E');
      expect(result.ocrConfidence).toBeLessThan(0.8); // Lower confidence for poor quality
    });

    it('throws error for unrecognizable text', async () => {
      const invalidText = `
        RANDOM TEXT
        NOT AN ID
        GIBBERISH
      `;

      await expect(service.extractIDData(invalidText)).rejects.toThrow('Unable to extract ID data from provided text');
    });

    it('calculates confidence score based on extracted fields', async () => {
      const completeText = `
        CALIFORNIA DRIVER LICENSE
        DOE, JOHN
        123 MAIN STREET
        ANYTOWN, CA 90210
        DOB 01/01/1990
      `;

      const incompleteText = `
        CALIFORNIA DRIVER LICENSE
        DOE, JOHN
        DOB 01/01/1990
      `;

      const completeResult = await service.extractIDData(completeText);
      const incompleteResult = await service.extractIDData(incompleteText);

      expect(completeResult.ocrConfidence).toBeGreaterThan(incompleteResult.ocrConfidence);
    });

    it('handles different state formats', async () => {
      const testStates = [
        { input: 'NEW YORK DRIVER LICENSE', expectedState: 'NY' },
        { input: 'TEXAS DRIVER LICENSE', expectedState: 'TX' },
        { input: 'FLORIDA IDENTIFICATION CARD', expectedState: 'FL' }
      ];

      for (const testState of testStates) {
        const ocrText = `
          ${testState.input}
          DOE, JOHN
          123 MAIN ST
          ANYTOWN, ${testState.expectedState} 12345
          DOB 01/01/1990
        `;

        const result = await service.extractIDData(ocrText);
        expect(result.state).toBe(testState.expectedState);
      }
    });
  });
});